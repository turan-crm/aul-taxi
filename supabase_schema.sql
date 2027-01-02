-- ============================================================================
-- Aul Taxi (Шорнақ ↔ Түркістан) — Supabase PostgreSQL + Realtime Schema
-- Выполните этот скрипт целиком в Supabase Dashboard → SQL Editor.
-- ============================================================================

-- Расширения для UUID и безопасного хеширования паролей водителей
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. ТАБЛИЦА users (пассажиры, водители, администраторы)
-- ============================================================================
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  role text not null default 'passenger'
    check (role in ('passenger', 'driver', 'admin')),
  created_at timestamptz not null default now()
);

create index if not exists idx_users_phone on public.users (phone);
create index if not exists idx_users_role on public.users (role);

-- ============================================================================
-- 2. ТАБЛИЦА drivers (профили водителей, авто, статус модерации и линии)
-- ============================================================================
create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users (id) on delete cascade,
  car_model text not null,
  car_color text not null default '',
  car_number text not null,
  password_hash text not null,
  is_approved boolean not null default false,
  approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  is_online boolean not null default false,
  created_at timestamptz not null default now()
);

-- Миграция для уже существующих проектов Supabase
alter table public.drivers
  add column if not exists approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected'));
alter table public.drivers
  add column if not exists rejection_reason text;
update public.drivers
  set approval_status = case when is_approved then 'approved' else approval_status end
  where is_approved = true and approval_status = 'pending';

create index if not exists idx_drivers_online on public.drivers (is_online, is_approved);
create index if not exists idx_drivers_approval_status on public.drivers (approval_status, created_at desc);
create index if not exists idx_drivers_user_id on public.drivers (user_id);

-- ============================================================================
-- 3. ТАБЛИЦА places (народная база адресов и ориентиров)
-- ============================================================================
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  city_or_area text not null default 'Шорнак'
    check (city_or_area in ('Шорнак', 'Түркістан', 'Басқа')),
  title text not null,
  lat double precision not null,
  lng double precision not null,
  usage_count integer not null default 1 check (usage_count >= 1),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_places_unique_title
  on public.places (lower(trim(title)));

create index if not exists idx_places_ranking
  on public.places (is_pinned desc, usage_count desc);

-- ============================================================================
-- 4. ТАБЛИЦА settings (динамические рекомендованные цены и настройки)
-- ============================================================================
create table if not exists public.settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 5. ТАБЛИЦА orders (заказы поездок в реальном времени)
-- ============================================================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  passenger_name text not null,
  passenger_phone text not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  pickup_text text not null,
  dropoff_lat double precision not null,
  dropoff_lng double precision not null,
  dropoff_text text not null,
  seats_type text not null default '1'
    check (seats_type in ('1', '2', '3', '4', 'full')),
  price integer not null check (price >= 100),
  status text not null default 'searching'
    check (status in ('searching', 'accepted', 'arrived', 'in_progress', 'completed', 'cancelled')),
  driver_id uuid references public.drivers (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_status_created
  on public.orders (status, created_at desc);

create index if not exists idx_orders_driver_id
  on public.orders (driver_id, status);

-- ============================================================================
-- 6. СТАРТОВЫЕ ДАННЫЕ (settings + places Шорнака и Туркестана)
-- ============================================================================
insert into public.settings (key, value) values
  ('price_per_seat', '500'),
  ('price_full_car', '2000'),
  ('price_local', '1000')
on conflict (key) do update set value = excluded.value, updated_at = now();

insert into public.places (city_or_area, title, lat, lng, usage_count, is_pinned) values
  ('Шорнак',    'Шорнақ — Орталық',      43.4702, 68.0951, 100, true),
  ('Шорнак',    'Шорнақ — Мешіт',        43.4728, 68.0982, 95,  true),
  ('Шорнак',    'Шорнақ — Мектеп',       43.4675, 68.0924, 90,  true),
  ('Шорнак',    'Шорнақ — Трасса',       43.4628, 68.0846, 85,  true),
  ('Түркістан', 'Түркістан — Базар',     43.2977, 68.2454, 100, true),
  ('Түркістан', 'Түркістан — Автотұрақ', 43.2962, 68.2508, 92,  true),
  ('Түркістан', 'Түркістан — Тұран',     43.3175, 68.2820, 88,  true),
  ('Түркістан', 'Түркістан — Вокзал',    43.2912, 68.2215, 84,  true),
  ('Басқа',     'Қарашық ауылы',         43.3525, 68.1835, 80,  true),
  ('Басқа',     'Шаға ауылы',            43.4215, 68.1380, 78,  true),
  ('Басқа',     'Оранғай ауылы',         43.3820, 68.3820, 76,  true),
  ('Басқа',     'Ескі Иқан ауылы',       43.1850, 68.4220, 74,  true),
  ('Басқа',     'Жүйнек ауылы',          43.2550, 68.3950, 72,  true),
  ('Басқа',     'Үшқайық ауылы',         43.4420, 68.0320, 70,  true)
on conflict ((lower(trim(title)))) do nothing;

-- ============================================================================
-- 7. RPC-ФУНКЦИИ (безопасная регистрация/вход водителей и автопополнение мест)
-- ============================================================================

-- 7.1. Регистрация нового водителя (хеширует пароль через bcrypt на стороне БД)
create or replace function public.driver_register(
  p_name text,
  p_phone text,
  p_car_model text,
  p_car_color text,
  p_car_number text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid;
  v_driver public.drivers%rowtype;
  v_clean_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
begin
  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'INVALID_NAME';
  end if;
  if length(v_clean_phone) < 11 then
    raise exception 'INVALID_PHONE';
  end if;
  if length(trim(coalesce(p_password, ''))) < 4 then
    raise exception 'INVALID_PASSWORD';
  end if;
  if length(trim(coalesce(p_car_model, ''))) < 2 or length(trim(coalesce(p_car_number, ''))) < 3 then
    raise exception 'INVALID_CAR';
  end if;

  if exists (
    select 1 from public.drivers d
    join public.users u on u.id = d.user_id
    where regexp_replace(u.phone, '\D', '', 'g') = v_clean_phone
  ) then
    raise exception 'PHONE_EXISTS';
  end if;

  -- Создаём или обновляем запись в users с ролью driver
  insert into public.users (name, phone, role)
  values (trim(p_name), trim(p_phone), 'driver')
  on conflict (phone) do update
    set name = excluded.name,
        role = case when public.users.role = 'admin' then 'admin' else 'driver' end
  returning id into v_user_id;

  insert into public.drivers (
    user_id, car_model, car_color, car_number, password_hash,
    is_approved, approval_status, rejection_reason, is_online
  )
  values (
    v_user_id,
    trim(p_car_model),
    trim(coalesce(p_car_color, '')),
    upper(trim(p_car_number)),
    crypt(p_password, gen_salt('bf')),
    false,
    'pending',
    null,
    false
  )
  returning * into v_driver;

  return jsonb_build_object(
    'id', v_driver.id,
    'user_id', v_driver.user_id,
    'name', trim(p_name),
    'phone', trim(p_phone),
    'car_model', v_driver.car_model,
    'car_color', v_driver.car_color,
    'car_number', v_driver.car_number,
    'is_approved', v_driver.is_approved,
    'approval_status', v_driver.approval_status,
    'rejection_reason', v_driver.rejection_reason,
    'is_online', v_driver.is_online,
    'created_at', v_driver.created_at
  );
end;
$$;

-- 7.2. Вход водителя (проверка bcrypt-пароля без утечки password_hash клиенту)
create or replace function public.driver_login(
  p_phone text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_clean_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_row record;
begin
  select
    d.id,
    d.user_id,
    u.name,
    u.phone,
    d.car_model,
    d.car_color,
    d.car_number,
    d.password_hash,
    d.is_approved,
    d.approval_status,
    d.rejection_reason,
    d.is_online,
    d.created_at
  into v_row
  from public.drivers d
  join public.users u on u.id = d.user_id
  where regexp_replace(u.phone, '\D', '', 'g') = v_clean_phone
     or lower(trim(u.name)) = lower(trim(coalesce(p_phone, '')))
  limit 1;

  if not found then
    return null;
  end if;

  if v_row.password_hash <> crypt(coalesce(p_password, ''), v_row.password_hash) then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'user_id', v_row.user_id,
    'name', v_row.name,
    'phone', v_row.phone,
    'car_model', v_row.car_model,
    'car_color', v_row.car_color,
    'car_number', v_row.car_number,
    'is_approved', v_row.is_approved,
    'approval_status', v_row.approval_status,
    'rejection_reason', v_row.rejection_reason,
    'is_online', v_row.is_online,
    'created_at', v_row.created_at
  );
end;
$$;

-- 7.2b. Повторная отправка отклонённой заявки водителя
create or replace function public.driver_resubmit(
  p_driver_id uuid,
  p_name text,
  p_car_model text,
  p_car_color text,
  p_car_number text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_driver public.drivers%rowtype;
  v_user public.users%rowtype;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'INVALID_NAME';
  end if;
  if length(trim(coalesce(p_car_model, ''))) < 2 or length(trim(coalesce(p_car_number, ''))) < 3 then
    raise exception 'INVALID_CAR';
  end if;

  select * into v_driver from public.drivers where id = p_driver_id;
  if not found then
    raise exception 'DRIVER_NOT_FOUND';
  end if;

  update public.users
  set name = trim(p_name)
  where id = v_driver.user_id
  returning * into v_user;

  update public.drivers
  set car_model = trim(p_car_model),
      car_color = trim(coalesce(p_car_color, '')),
      car_number = upper(trim(p_car_number)),
      approval_status = 'pending',
      is_approved = false,
      rejection_reason = null,
      is_online = false
  where id = p_driver_id
  returning * into v_driver;

  return jsonb_build_object(
    'id', v_driver.id,
    'user_id', v_driver.user_id,
    'name', v_user.name,
    'phone', v_user.phone,
    'car_model', v_driver.car_model,
    'car_color', v_driver.car_color,
    'car_number', v_driver.car_number,
    'is_approved', v_driver.is_approved,
    'approval_status', v_driver.approval_status,
    'rejection_reason', v_driver.rejection_reason,
    'is_online', v_driver.is_online,
    'created_at', v_driver.created_at
  );
end;
$$;

grant execute on function public.driver_resubmit(uuid, text, text, text, text) to anon, authenticated;

-- 7.3. Публичный профиль водителя для карточки пассажира (без password_hash)
create or replace function public.get_driver_public(p_driver_id uuid)
returns jsonb
language sql
security definer
stable
set search_path = public, extensions
as $$
  select jsonb_build_object(
    'id', d.id,
    'name', u.name,
    'phone', u.phone,
    'car_model', d.car_model,
    'car_color', d.car_color,
    'car_number', d.car_number,
    'is_approved', d.is_approved,
    'is_online', d.is_online
  )
  from public.drivers d
  join public.users u on u.id = d.user_id
  where d.id = p_driver_id
  limit 1;
$$;

-- 7.4. Атомарное добавление нового места или увеличение usage_count на +1
create or replace function public.upsert_place_usage(
  p_title text,
  p_city_or_area text,
  p_lat double precision,
  p_lng double precision
)
returns public.places
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_clean_title text := trim(coalesce(p_title, ''));
  v_area text := case
    when p_city_or_area in ('Шорнак', 'Түркістан', 'Басқа') then p_city_or_area
    else 'Басқа'
  end;
  v_place public.places%rowtype;
begin
  if length(v_clean_title) < 2 then
    return null;
  end if;

  select * into v_place
  from public.places
  where lower(trim(title)) = lower(v_clean_title)
  limit 1;

  if found then
    update public.places
    set usage_count = usage_count + 1
    where id = v_place.id
    returning * into v_place;
  else
    insert into public.places (city_or_area, title, lat, lng, usage_count, is_pinned)
    values (v_area, v_clean_title, p_lat, p_lng, 1, false)
    returning * into v_place;
  end if;

  return v_place;
end;
$$;

grant execute on function public.driver_register(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.driver_login(text, text) to anon, authenticated;
grant execute on function public.get_driver_public(uuid) to anon, authenticated;
grant execute on function public.upsert_place_usage(text, text, double precision, double precision) to anon, authenticated;

-- ============================================================================
-- 8. ПОЛИТИКИ ДОСТУПА (ROW LEVEL SECURITY)
-- ============================================================================
alter table public.users enable row level security;
alter table public.drivers enable row level security;
alter table public.places enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;

-- settings: публичное чтение тарифов (admin_password_hash скрыт через revoke ниже)
revoke select on public.settings from anon, authenticated;
grant select (key, value, updated_at) on public.settings to anon, authenticated;

drop policy if exists "settings_select_public" on public.settings;
create policy "settings_select_public"
  on public.settings for select
  to anon, authenticated
  using (key not in ('admin_password_hash', 'admin_login'));

-- places: публичное чтение и добавление/обновление народных ориентиров
drop policy if exists "places_select_public" on public.places;
create policy "places_select_public"
  on public.places for select
  to anon, authenticated
  using (true);

drop policy if exists "places_insert_public" on public.places;
create policy "places_insert_public"
  on public.places for insert
  to anon, authenticated
  with check (is_pinned = false);

drop policy if exists "places_update_usage" on public.places;
create policy "places_update_usage"
  on public.places for update
  to anon, authenticated
  using (true)
  with check (true);

-- users: создание и обновление профиля пассажира по телефону
drop policy if exists "users_select_public" on public.users;
create policy "users_select_public"
  on public.users for select
  to anon, authenticated
  using (true);

drop policy if exists "users_insert_passenger" on public.users;
create policy "users_insert_passenger"
  on public.users for insert
  to anon, authenticated
  with check (role = 'passenger');

drop policy if exists "users_update_passenger" on public.users;
create policy "users_update_passenger"
  on public.users for update
  to anon, authenticated
  using (role = 'passenger')
  with check (role = 'passenger');

-- drivers: чтение безопасных колонок (без password_hash!) и переключение статуса is_online
revoke all on public.drivers from anon, authenticated;
grant select (id, user_id, car_model, car_color, car_number, is_approved, approval_status, rejection_reason, is_online, created_at)
  on public.drivers to anon, authenticated;
grant update (is_online) on public.drivers to anon, authenticated;

drop policy if exists "drivers_select_public" on public.drivers;
create policy "drivers_select_public"
  on public.drivers for select
  to anon, authenticated
  using (true);

drop policy if exists "drivers_update_online" on public.drivers;
create policy "drivers_update_online"
  on public.drivers for update
  to anon, authenticated
  using (true)
  with check (true);

-- orders: пассажиры создают и отслеживают заказы; водители принимают и меняют статусы
drop policy if exists "orders_select_all" on public.orders;
create policy "orders_select_all"
  on public.orders for select
  to anon, authenticated
  using (true);

drop policy if exists "orders_insert_passenger" on public.orders;
create policy "orders_insert_passenger"
  on public.orders for insert
  to anon, authenticated
  with check (status = 'searching');

drop policy if exists "orders_update_lifecycle" on public.orders;
create policy "orders_update_lifecycle"
  on public.orders for update
  to anon, authenticated
  using (true)
  with check (true);

-- ============================================================================
-- 9. СКРЫТЫЙ АДМИНИСТРАТОР (вход через форму логина водителя)
-- ВАЖНО: После первого запуска ОБЯЗАТЕЛЬНО смените пароль администратора:
--   update public.settings
--   set value = crypt('ВАШ_НОВЫЙ_ПАРОЛЬ', gen_salt('bf')), updated_at = now()
--   where key = 'admin_password_hash';
-- Стартовые учётные данные: логин `admin` (или телефон `+77000000000`), пароль `AulTaxi2026!`
-- ============================================================================
insert into public.users (name, phone, role)
values ('admin', '+77000000000', 'admin')
on conflict (phone) do update set role = 'admin';

insert into public.settings (key, value) values
  ('admin_login', 'admin'),
  ('admin_password_hash', crypt('AulTaxi2026!', gen_salt('bf')))
on conflict (key) do nothing;

create table if not exists public.admin_sessions (
  token uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

-- Проверка активного токена администратора
create or replace function public.assert_admin_token(p_token uuid)
returns void
language plpgsql
security definer
stable
set search_path = public, extensions
as $$
begin
  if p_token is null or not exists (
    select 1 from public.admin_sessions
    where token = p_token and expires_at > now()
  ) then
    raise exception 'UNAUTHORIZED_ADMIN';
  end if;
end;
$$;

-- Единый скрытый вход (вызывается формой входа водителя):
--   • если совпали логин/телефон и пароль админа -> возвращает role = 'admin' + token
--   • иначе проверяет таблицу drivers -> возвращает role = 'driver' + профиль водителя
--   • иначе возвращает null
create or replace function public.portal_login(
  p_login text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_raw_login text := trim(coalesce(p_login, ''));
  v_clean_phone text := regexp_replace(v_raw_login, '\D', '', 'g');
  v_admin_login text;
  v_admin_hash text;
  v_admin_user public.users%rowtype;
  v_token uuid;
  v_driver jsonb;
begin
  -- 1. Проверка учётной записи администратора
  select value into v_admin_login from public.settings where key = 'admin_login' limit 1;
  select value into v_admin_hash from public.settings where key = 'admin_password_hash' limit 1;

  select * into v_admin_user
  from public.users
  where role = 'admin'
    and (
      lower(trim(name)) = lower(v_raw_login)
      or (length(v_clean_phone) >= 10 and regexp_replace(phone, '\D', '', 'g') = v_clean_phone)
      or (v_admin_login is not null and lower(trim(v_admin_login)) = lower(v_raw_login))
    )
  limit 1;

  if found and v_admin_hash is not null and v_admin_hash = crypt(coalesce(p_password, ''), v_admin_hash) then
    insert into public.admin_sessions (user_id) values (v_admin_user.id) returning token into v_token;
    return jsonb_build_object(
      'role', 'admin',
      'token', v_token,
      'name', v_admin_user.name,
      'phone', v_admin_user.phone
    );
  end if;

  -- 2. Иначе стандартный вход водителя
  v_driver := public.driver_login(p_login, p_password);
  if v_driver is not null then
    return v_driver || jsonb_build_object('role', 'driver');
  end if;

  return null;
end;
$$;

-- Выход админа (удаляет токен сессии)
create or replace function public.admin_logout(p_token uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  delete from public.admin_sessions where token = p_token;
$$;

-- Список всех водителей и заявок
create or replace function public.admin_list_drivers(p_token uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'user_id', d.user_id,
        'name', u.name,
        'phone', u.phone,
        'car_model', d.car_model,
        'car_color', d.car_color,
        'car_number', d.car_number,
        'is_approved', d.is_approved,
        'approval_status', d.approval_status,
        'rejection_reason', d.rejection_reason,
        'is_online', d.is_online,
        'created_at', d.created_at
      ) order by
        case d.approval_status when 'pending' then 0 when 'approved' then 1 else 2 end,
        d.created_at desc
    )
    from public.drivers d
    join public.users u on u.id = d.user_id
  ), '[]'::jsonb);
end;
$$;

-- Модерация заявки водителя (approve / reject с причиной / pending)
create or replace function public.admin_moderate_driver(
  p_token uuid,
  p_driver_id uuid,
  p_status text,
  p_rejection_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'INVALID_STATUS';
  end if;

  update public.drivers
  set approval_status = p_status,
      is_approved = (p_status = 'approved'),
      rejection_reason = case
        when p_status = 'rejected' then nullif(trim(coalesce(p_rejection_reason, '')), '')
        else null
      end,
      is_online = case when p_status = 'approved' then is_online else false end
  where id = p_driver_id;

  return found;
end;
$$;

-- Совместимость со старой RPC одобрения/блокировки
create or replace function public.admin_set_driver_approval(
  p_token uuid,
  p_driver_id uuid,
  p_is_approved boolean
)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select public.admin_moderate_driver(
    p_token,
    p_driver_id,
    case when p_is_approved then 'approved' else 'rejected' end,
    null
  );
$$;

-- Обновить тарифы в settings
create or replace function public.admin_update_settings(
  p_token uuid,
  p_price_per_seat integer,
  p_price_full_car integer,
  p_price_local integer
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  if p_price_per_seat < 100 or p_price_full_car < 100 or p_price_local < 100 then
    raise exception 'INVALID_PRICE';
  end if;

  insert into public.settings (key, value, updated_at) values
    ('price_per_seat', p_price_per_seat::text, now()),
    ('price_full_car', p_price_full_car::text, now()),
    ('price_local', p_price_local::text, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();

  return true;
end;
$$;

-- Редактировать адрес / закрепить в топе
create or replace function public.admin_update_place(
  p_token uuid,
  p_place_id uuid,
  p_title text,
  p_city_or_area text,
  p_is_pinned boolean
)
returns public.places
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_place public.places%rowtype;
begin
  perform public.assert_admin_token(p_token);
  update public.places
  set title = trim(p_title),
      city_or_area = case
        when p_city_or_area in ('Шорнак', 'Түркістан', 'Басқа') then p_city_or_area
        else city_or_area
      end,
      is_pinned = p_is_pinned
  where id = p_place_id
  returning * into v_place;

  return v_place;
end;
$$;

-- Удалить мусорное место
create or replace function public.admin_delete_place(
  p_token uuid,
  p_place_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  delete from public.places where id = p_place_id;
  return found;
end;
$$;

-- Список заказов с данными назначенных водителей
create or replace function public.admin_list_orders(p_token uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'passenger_name', o.passenger_name,
        'passenger_phone', o.passenger_phone,
        'pickup_lat', o.pickup_lat,
        'pickup_lng', o.pickup_lng,
        'pickup_text', o.pickup_text,
        'dropoff_lat', o.dropoff_lat,
        'dropoff_lng', o.dropoff_lng,
        'dropoff_text', o.dropoff_text,
        'seats_type', o.seats_type,
        'price', o.price,
        'status', o.status,
        'driver_id', o.driver_id,
        'created_at', o.created_at,
        'driver', case when d.id is not null then jsonb_build_object(
          'id', d.id,
          'name', u.name,
          'phone', u.phone,
          'car_model', d.car_model,
          'car_color', d.car_color,
          'car_number', d.car_number
        ) else null end
      ) order by o.created_at desc
    )
    from (select * from public.orders order by created_at desc limit 150) o
    left join public.drivers d on d.id = o.driver_id
    left join public.users u on u.id = d.user_id
  ), '[]'::jsonb);
end;
$$;

-- ============================================================================
-- 10. РЕКЛАМНЫЕ БАННЕРЫ (ads) + SUPABASE STORAGE BUCKET (ad-banners)
-- ============================================================================
create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  whatsapp_phone text,
  call_phone text,
  instagram_url text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  clicks_count integer not null default 0 check (clicks_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_ads_active_order
  on public.ads (is_active, sort_order asc, created_at desc);

alter table public.ads enable row level security;

drop policy if exists "ads_select_active" on public.ads;
create policy "ads_select_active"
  on public.ads for select
  to anon, authenticated
  using (is_active = true);

-- Атомарный счётчик кликов по рекламным кнопкам
create or replace function public.increment_ad_click(p_ad_id uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update public.ads
  set clicks_count = clicks_count + 1
  where id = p_ad_id;
$$;

-- Admin Ads RPCs
create or replace function public.admin_list_ads(p_token uuid)
returns setof public.ads
language plpgsql
security definer
stable
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  return query
    select * from public.ads
    order by sort_order asc, created_at desc;
end;
$$;

create or replace function public.admin_create_ad(
  p_token uuid,
  p_title text,
  p_image_url text,
  p_whatsapp_phone text default null,
  p_call_phone text default null,
  p_instagram_url text default null,
  p_is_active boolean default true,
  p_sort_order integer default 0
)
returns public.ads
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ad public.ads%rowtype;
begin
  perform public.assert_admin_token(p_token);
  insert into public.ads (
    title, image_url, whatsapp_phone, call_phone, instagram_url, is_active, sort_order
  ) values (
    trim(p_title),
    trim(p_image_url),
    nullif(trim(coalesce(p_whatsapp_phone, '')), ''),
    nullif(trim(coalesce(p_call_phone, '')), ''),
    nullif(trim(coalesce(p_instagram_url, '')), ''),
    coalesce(p_is_active, true),
    coalesce(p_sort_order, 0)
  )
  returning * into v_ad;
  return v_ad;
end;
$$;

create or replace function public.admin_update_ad(
  p_token uuid,
  p_ad_id uuid,
  p_title text,
  p_image_url text,
  p_whatsapp_phone text default null,
  p_call_phone text default null,
  p_instagram_url text default null,
  p_is_active boolean default true,
  p_sort_order integer default 0
)
returns public.ads
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ad public.ads%rowtype;
begin
  perform public.assert_admin_token(p_token);
  update public.ads
  set title = trim(p_title),
      image_url = trim(p_image_url),
      whatsapp_phone = nullif(trim(coalesce(p_whatsapp_phone, '')), ''),
      call_phone = nullif(trim(coalesce(p_call_phone, '')), ''),
      instagram_url = nullif(trim(coalesce(p_instagram_url, '')), ''),
      is_active = coalesce(p_is_active, true),
      sort_order = coalesce(p_sort_order, 0)
  where id = p_ad_id
  returning * into v_ad;
  return v_ad;
end;
$$;

create or replace function public.admin_delete_ad(
  p_token uuid,
  p_ad_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.assert_admin_token(p_token);
  delete from public.ads where id = p_ad_id;
  return found;
end;
$$;

-- Supabase Storage bucket для изображений рекламных баннеров
insert into storage.buckets (id, name, public)
values ('ad-banners', 'ad-banners', true)
on conflict (id) do update set public = true;

drop policy if exists "ad_banners_public_read" on storage.objects;
create policy "ad_banners_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'ad-banners');

drop policy if exists "ad_banners_upload" on storage.objects;
create policy "ad_banners_upload"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'ad-banners');

drop policy if exists "ad_banners_update" on storage.objects;
create policy "ad_banners_update"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'ad-banners')
  with check (bucket_id = 'ad-banners');

drop policy if exists "ad_banners_delete" on storage.objects;
create policy "ad_banners_delete"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'ad-banners');

-- ============================================================================
-- 11. ЧАТ МЕЖДУ ВОДИТЕЛЕМ И ПАССАЖИРОМ (order_messages)
-- ============================================================================
create table if not exists public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  sender_role text not null check (sender_role in ('passenger', 'driver')),
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_messages_order_created
  on public.order_messages (order_id, created_at asc);

alter table public.order_messages enable row level security;

drop policy if exists "order_messages_select" on public.order_messages;
create policy "order_messages_select"
  on public.order_messages for select
  to anon, authenticated
  using (true);

drop policy if exists "order_messages_insert" on public.order_messages;
create policy "order_messages_insert"
  on public.order_messages for insert
  to anon, authenticated
  with check (length(trim(message)) > 0);

drop policy if exists "order_messages_update_read" on public.order_messages;
create policy "order_messages_update_read"
  on public.order_messages for update
  to anon, authenticated
  using (true)
  with check (true);

-- Выдача прав на RPC
grant execute on function public.portal_login(text, text) to anon, authenticated;
grant execute on function public.admin_logout(uuid) to anon, authenticated;
grant execute on function public.admin_list_drivers(uuid) to anon, authenticated;
grant execute on function public.admin_moderate_driver(uuid, uuid, text, text) to anon, authenticated;
grant execute on function public.admin_set_driver_approval(uuid, uuid, boolean) to anon, authenticated;
grant execute on function public.admin_update_settings(uuid, integer, integer, integer) to anon, authenticated;
grant execute on function public.admin_update_place(uuid, uuid, text, text, boolean) to anon, authenticated;
grant execute on function public.admin_delete_place(uuid, uuid) to anon, authenticated;
grant execute on function public.admin_list_orders(uuid) to anon, authenticated;
grant execute on function public.increment_ad_click(uuid) to anon, authenticated;
grant execute on function public.admin_list_ads(uuid) to anon, authenticated;
grant execute on function public.admin_create_ad(uuid, text, text, text, text, text, boolean, integer) to anon, authenticated;
grant execute on function public.admin_update_ad(uuid, uuid, text, text, text, text, text, boolean, integer) to anon, authenticated;
grant execute on function public.admin_delete_ad(uuid, uuid) to anon, authenticated;

-- ============================================================================
-- 12. SUPABASE REALTIME (живые заказы, статусы, места, тарифы, реклама и чат)
-- GPS-координаты передаются через Realtime Broadcast (канал order-gps-{order_id})
-- и НЕ записываются в PostgreSQL.
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.drivers;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.places;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.settings;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ads;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.order_messages;
exception when duplicate_object then null;
end $$;

-- ============================================================================
-- ПОЛЕЗНЫЕ SQL-КОМАНДЫ:
--   Сменить пароль администратора:
--     update public.settings set value = crypt('НОВЫЙ_ПАРОЛЬ', gen_salt('bf'))
--     where key = 'admin_password_hash';
--   Одобрить водителя вручную:
--     update public.drivers set approval_status = 'approved', is_approved = true, rejection_reason = null
--     where car_number = '123 ABC 13';
-- ============================================================================

-- ==================== WEB PUSH SUBSCRIPTIONS ====================
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  role text not null check (role in ('passenger', 'driver')),
  passenger_phone text,
  driver_id uuid references public.drivers(id) on delete cascade,
  lang text not null default 'kk' check (lang in ('kk', 'ru')),
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subs_passenger_phone
  on public.push_subscriptions (passenger_phone)
  where role = 'passenger' and passenger_phone is not null;

create index if not exists idx_push_subs_driver_id
  on public.push_subscriptions (driver_id)
  where role = 'driver' and driver_id is not null;

alter table public.push_subscriptions enable row level security;

create or replace function public.upsert_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_role text,
  p_passenger_phone text default null,
  p_driver_id uuid default null,
  p_lang text default 'kk',
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_phone text := nullif(regexp_replace(coalesce(p_passenger_phone, ''), '\D', '', 'g'), '');
  v_lang text := case when p_lang = 'ru' then 'ru' else 'kk' end;
  v_role text := case when p_role = 'driver' then 'driver' else 'passenger' end;
begin
  if coalesce(trim(p_endpoint), '') = '' or coalesce(trim(p_p256dh), '') = '' or coalesce(trim(p_auth), '') = '' then
    raise exception 'Invalid push subscription payload';
  end if;

  insert into public.push_subscriptions (
    endpoint, p256dh, auth, role, passenger_phone, driver_id, lang, user_agent, updated_at
  )
  values (
    trim(p_endpoint), trim(p_p256dh), trim(p_auth), v_role,
    case when v_role = 'passenger' then v_clean_phone else null end,
    case when v_role = 'driver' then p_driver_id else null end,
    v_lang, left(coalesce(p_user_agent, ''), 240), now()
  )
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    role = excluded.role,
    passenger_phone = excluded.passenger_phone,
    driver_id = excluded.driver_id,
    lang = excluded.lang,
    user_agent = excluded.user_agent,
    updated_at = now();
end;
$$;

grant execute on function public.upsert_push_subscription(text, text, text, text, text, uuid, text, text) to anon, authenticated;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.push_subscriptions where endpoint = trim(p_endpoint);
end;
$$;

grant execute on function public.delete_push_subscription(text) to anon, authenticated;
