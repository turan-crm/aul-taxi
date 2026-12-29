# Деплой Aul Taxi (Supabase + Cloudflare Pages)

## 1. Настройка базы данных в Supabase
1. Создайте проект на [supabase.com](https://supabase.com).
2. Откройте **SQL Editor → New query**, вставьте целиком содержимое файла `supabase_schema.sql` и нажмите **Run**.
   - Создадутся таблицы: `users`, `drivers`, `places`, `settings`, `orders`, `admin_sessions`.
   - Загрузятся стартовые адреса Шорнака и Туркестана и тарифы (`500`, `2000`, `300`).
   - Создастся стартовый скрытый администратор:
     - **Логин:** `admin` (или телефон `+77000000000`)
     - **Пароль:** `AulTaxi2026!`
3. **Сразу смените пароль администратора** в SQL Editor:
   ```sql
   update public.settings
   set value = crypt('ВАШ_СИЛЬНЫЙ_ПАРОЛЬ', gen_salt('bf')), updated_at = now()
   where key = 'admin_password_hash';
   ```
4. Скопируйте ключи из **Project Settings → API**:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public key` → `VITE_SUPABASE_ANON_KEY`

## 2. Деплой на Cloudflare Pages
1. Залейте репозиторий `aul-taxi` на GitHub / GitLab.
2. В **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git** выберите репозиторий.
3. Укажите настройки сборки:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. В разделе **Environment variables** (Production и Preview) добавьте:
   - `VITE_SUPABASE_URL` = ваш Project URL из Supabase
   - `VITE_SUPABASE_ANON_KEY` = ваш `anon` ключ из Supabase
5. Нажмите **Save and Deploy**. Файл `public/_redirects` (`/* /index.html 200`) и `public/_headers` автоматически попадут в `dist/` для корректной работы PWA и SPA-роутинга.

## 3. Скрытый вход в Админ-панель
- В интерфейсе нет ни одной кнопки или ссылки «Админ».
- Чтобы открыть панель управления: нажмите **Меню (☰) → Жүргізуші болу / Стать водителем**, выберите вкладку **Кіру / Вход** и введите логин и пароль администратора.

## 4. Установка как приложение (PWA)
- **Android (Chrome):** откройте сайт → меню `⋮` → «Установить приложение» / «Добавить на главный экран».
- **iPhone (Safari):** откройте сайт → кнопка «Поделиться» → «На экран «Домой»».
