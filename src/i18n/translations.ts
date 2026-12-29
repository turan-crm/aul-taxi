import type { Language, OrderStatus } from '../types/taxi';

export interface Translations {
  appName: string;
  tagline: string;
  menuOpen: string;
  menuClose: string;
  locateMe: string;
  locating: string;
  locationError: string;
  locationDenied: string;
  locationSuccess: string;
  fromLabel: string;
  fromPlaceholder: string;
  landmarkPlaceholder: string;
  landmarkLabel: string;
  quickNearby: string;
  areaShornak: string;
  areaTurkestan: string;
  areaOther: string;
  toLabel: string;
  toPlaceholder: string;
  dragHintA: string;
  dragHintB: string;
  confirmPin: string;
  pickOnMap: string;
  cancelPinMode: string;
  searchPopularTitle: string;
  searchOsmTitle: string;
  searchLoading: string;
  searchEmpty: string;
  searchAddCustom: string;
  searchSavedBadge: string;
  searchCustomHint: string;
  savedPlaceToast: string;
  routeCalculating: string;
  routeFallbackHint: string;
  kmUnit: string;
  minUnit: string;
  hrUnit: string;
  formatLabel: string;
  seatOne: string;
  seatShort: string;
  fullCabin: string;
  priceLabel: string;
  recommendedPriceLabel: string;
  resetPrice: string;
  customPriceNote: string;
  orderButton: string;
  orderNeedDestination: string;
  orderStatusSearching: string;
  orderStatusSearchingSub: string;
  orderStatusAccepted: string;
  orderStatusArrived: string;
  orderStatusInProgress: string;
  orderStatusCompleted: string;
  orderStatusCancelled: string;
  orderNumber: string;
  orderCancel: string;
  orderNew: string;
  orderSummaryFrom: string;
  orderSummaryTo: string;
  orderSummaryFormat: string;
  orderSummaryPrice: string;
  orderSummaryLandmark: string;
  // Live GPS & contact buttons
  driverEtaTitle: string;
  driverOnWay: string;
  driverArrivedHint: string;
  driverInProgressHint: string;
  driverLiveGps: string;
  callBtn: string;
  whatsappBtn: string;
  // Auth modal
  authTitle: string;
  authSubtitle: string;
  authNameLabel: string;
  authNamePlaceholder: string;
  authPhoneLabel: string;
  authPhonePlaceholder: string;
  authSaveAndOrder: string;
  authSaveOnly: string;
  authNameError: string;
  authPhoneError: string;
  // Drawer
  profileGuest: string;
  profileEdit: string;
  languageLabel: string;
  historyTitle: string;
  historyEmpty: string;
  historyRepeat: string;
  becomeDriver: string;
  driverCabinet: string;
  driverSubtitle: string;
  savedPlacesCount: string;
  close: string;
  back: string;
  // Driver screen
  driverLoginTab: string;
  driverRegisterTab: string;
  driverLoginTitle: string;
  driverRegisterTitle: string;
  driverLoginOrPhoneLabel: string;
  driverLoginOrPhonePlaceholder: string;
  driverPasswordLabel: string;
  driverPasswordPlaceholder: string;
  driverPasswordError: string;
  driverLoginBtn: string;
  driverRegisterBtn: string;
  driverInvalidCredentials: string;
  driverPhoneExists: string;
  driverCarModelLabel: string;
  driverCarModelPlaceholder: string;
  driverCarColorLabel: string;
  driverCarColorPlaceholder: string;
  driverPlateLabel: string;
  driverPlatePlaceholder: string;
  driverFieldRequired: string;
  driverPendingTitle: string;
  driverPendingDesc: string;
  driverCheckStatus: string;
  driverLogout: string;
  driverOnline: string;
  driverOffline: string;
  driverFeedTitle: string;
  driverFeedEmpty: string;
  driverFeedOfflineHint: string;
  driverAcceptBtn: string;
  driverOrderTaken: string;
  driverStatusBtnArrived: string;
  driverStatusBtnStart: string;
  driverStatusBtnFinish: string;
  driverGpsSending: string;
  driverGpsError: string;
  driverBackToPassenger: string;
  driverSupabaseNotice: string;
  // Admin Panel (hidden, shown only after authenticated admin login)
  adminTitle: string;
  adminTabDrivers: string;
  adminTabTariffs: string;
  adminTabPlaces: string;
  adminTabOrders: string;
  adminSearchPhone: string;
  adminSearchPlaces: string;
  adminApprove: string;
  adminBlock: string;
  adminApprovedBadge: string;
  adminPendingBadge: string;
  adminOnlineBadge: string;
  adminNoDrivers: string;
  adminPricePerSeatLabel: string;
  adminPriceFullCarLabel: string;
  adminPriceLocalLabel: string;
  adminSaveTariffs: string;
  adminTariffsSaved: string;
  adminTariffHint: string;
  adminPinTop: string;
  adminUnpin: string;
  adminEdit: string;
  adminSave: string;
  adminDelete: string;
  adminConfirmDelete: string;
  adminUsageCount: string;
  adminNoPlaces: string;
  adminTodayTrips: string;
  adminTodaySum: string;
  adminFilterAll: string;
  adminFilterSearching: string;
  adminFilterActive: string;
  adminFilterCompleted: string;
  adminFilterCancelled: string;
  adminNoOrders: string;
  adminRefresh: string;
  adminSessionExpired: string;
  // Ads & Admin Ads
  adBadge: string;
  adInstagram: string;
  adminTabAds: string;
  adminAdAddTitle: string;
  adminAdEditTitle: string;
  adminAdTitleLabel: string;
  adminAdTitlePlaceholder: string;
  adminAdPhotoLabel: string;
  adminAdPhotoUpload: string;
  adminAdPhotoUploading: string;
  adminAdPhotoRequired: string;
  adminAdWhatsappLabel: string;
  adminAdCallLabel: string;
  adminAdInstagramLabel: string;
  adminAdInstagramPlaceholder: string;
  adminAdSortLabel: string;
  adminAdActiveLabel: string;
  adminAdPausedLabel: string;
  adminAdClicksLabel: string;
  adminAdSaveBtn: string;
  adminAdSavedToast: string;
  adminAdEmpty: string;
  adminAdConfirmDelete: string;
  // Driver moderation sub-tabs & resubmit
  driverFullNamePlaceholder: string;
  driverPendingReviewTitle: string;
  driverPendingReviewDesc: string;
  driverRejectedTitle: string;
  driverRejectedReasonLabel: string;
  driverResubmitBtn: string;
  driverResubmitTitle: string;
  adminDriversSubNew: string;
  adminDriversSubActive: string;
  adminDriversSubRejected: string;
  adminRejectBtn: string;
  adminRejectReasonTitle: string;
  adminRejectReasonPlaceholder: string;
  adminRejectConfirmBtn: string;
  adminRejectedBadge: string;
  // Order Chat
  chatBtn: string;
  chatTitle: string;
  chatPlaceholder: string;
  chatSend: string;
  chatEmpty: string;
  chatClosedBanner: string;
  chatQuickPassenger: string[];
  chatQuickDriver: string[];
  // Install PWA gate
  pwaGateBanner: string;
  pwaGateButton: string;
  pwaModalTitle: string;
  pwaModalDesc: string;
  pwaInstallNowBtn: string;
  pwaInstalledHint: string;
  pwaAndroidTitle: string;
  pwaAndroidStep1: string;
  pwaAndroidStep2: string;
  pwaAndroidStep3: string;
  pwaIosTitle: string;
  pwaIosStep1: string;
  pwaIosStep2: string;
  pwaIosStep3: string;
  pwaJustViewMap: string;
  // Two ride scopes & A/B swap
  scopeDistrict: string;
  scopeVillage: string;
  swapPoints: string;
  villageToPlaceholder: string;
  villagePriceHint: string;
  selectSettlementLabel: string;
  toLandmarkPlaceholder: string;
  enterOwnPriceLabel: string;
  enterOwnPriceHint: string;
  orderNeedPrice: string;
  villageOnlyFullCabin: string;
  // Misc
  sheetExpand: string;
  sheetCollapse: string;
  clear: string;
  supabaseOrderError: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  kk: {
    appName: 'Сауран аудандық такси қызметі',
    tagline: 'Сауран ауданы · Шорнақ · Түркістан',
    menuOpen: 'Мәзірді ашу',
    menuClose: 'Мәзірді жабу',
    locateMe: 'Менің орным',
    locating: 'Іздеуде...',
    locationError: 'Орынды анықтау мүмкін болмады. Картадан нүктені таңдаңыз.',
    locationDenied: 'Геолокацияға рұқсат берілмеді. Картадан таңдаңыз.',
    locationSuccess: 'Орныңыз анықталды',
    fromLabel: 'Қайдан (А нүктесі)',
    fromPlaceholder: 'Шорнақ, картадан жылжытыңыз',
    landmarkPlaceholder: 'Қысқаша бағдар (мыс: дүкен, көпір жаны)',
    landmarkLabel: 'Бағдар',
    quickNearby: 'Жақын танымал орындар',
    areaShornak: 'Шорнақ',
    areaTurkestan: 'Түркістан',
    areaOther: 'Басқа',
    toLabel: 'Қайда барамыз? (Б нүктесі)',
    toPlaceholder: 'Қайда барамыз?',
    dragHintA: 'А нүктесі — картаны жылжытыңыз',
    dragHintB: 'Б нүктесі — картаны жылжытыңыз',
    confirmPin: 'Осы жерді таңдау',
    pickOnMap: 'Картадан таңдау',
    cancelPinMode: 'Болдырмау',
    searchPopularTitle: 'Танымал орындар',
    searchOsmTitle: 'Карта бойынша (Түркістан облысы)',
    searchLoading: 'Іздеу...',
    searchEmpty: 'Ештеңе табылмады. Өз мекенжайыңызды қосыңыз.',
    searchAddCustom: 'Жаңа орын қосу',
    searchSavedBadge: 'Жергілікті',
    searchCustomHint: 'Басқаларға да көрінеді',
    savedPlaceToast: 'Жаңа орын базаға сақталды',
    routeCalculating: 'Бағыт есептелуде...',
    routeFallbackHint: 'Шамамен есептелген бағыт',
    kmUnit: 'км',
    minUnit: 'мин',
    hrUnit: 'сағ',
    formatLabel: 'Сапар форматы',
    seatOne: '1 орын',
    seatShort: 'орын',
    fullCabin: 'Толық салон',
    priceLabel: 'Баға',
    recommendedPriceLabel: 'Ұсынылған баға',
    resetPrice: 'Қайтару',
    customPriceNote: 'Сіздің бағаңыз',
    orderButton: 'Такси шақыру',
    orderNeedDestination: 'Қайда баратыныңызды таңдаңыз',
    orderStatusSearching: 'Жүргізуші ізделуде...',
    orderStatusSearchingSub: 'Тапсырыс ауыл жүргізушілеріне жіберілді',
    orderStatusAccepted: 'Жүргізуші табылды',
    orderStatusArrived: 'Көлік келді',
    orderStatusInProgress: 'Жолдамыз',
    orderStatusCompleted: 'Сапар аяқталды',
    orderStatusCancelled: 'Болдырылмады',
    orderNumber: 'Тапсырыс',
    orderCancel: 'Болдырмау',
    orderNew: 'Жаңа тапсырыс',
    orderSummaryFrom: 'Қайдан',
    orderSummaryTo: 'Қайда',
    orderSummaryFormat: 'Формат',
    orderSummaryPrice: 'Бағасы',
    orderSummaryLandmark: 'Бағдар',
    driverEtaTitle: 'Көлікке дейін',
    driverOnWay: 'Жүргізуші сізге қарай келе жатыр',
    driverArrivedHint: 'Жүргізуші сізді күтіп тұр',
    driverInProgressHint: 'Сапарыңыз сәтті болсын!',
    driverLiveGps: 'Тікелей GPS',
    callBtn: 'Қоңырау',
    whatsappBtn: 'WhatsApp',
    authTitle: 'Байланыс деректері',
    authSubtitle: 'Жүргізуші сізбен хабарласуы үшін бір рет енгізіңіз',
    authNameLabel: 'Атыңыз',
    authNamePlaceholder: 'Мысалы: Ержан',
    authPhoneLabel: 'Телефон нөмірі',
    authPhonePlaceholder: '+7 (701) 000-00-00',
    authSaveAndOrder: 'Сақтап, шақыру',
    authSaveOnly: 'Сақтау',
    authNameError: 'Атыңызды енгізіңіз (кемі 2 әріп)',
    authPhoneError: 'Нөмірді толық енгізіңіз (+7...)',
    profileGuest: 'Жолаушы',
    profileEdit: 'Өзгерту',
    languageLabel: 'Тіл / Язык',
    historyTitle: 'Сапарлар тарихы',
    historyEmpty: 'Әзірге сапарлар жоқ',
    historyRepeat: 'Қайталау',
    becomeDriver: 'Жүргізуші болу',
    driverCabinet: 'Жүргізуші кабинеті',
    driverSubtitle: 'Сауран ауданы бойынша тапсырыстар',
    savedPlacesCount: 'Базадағы орындар',
    close: 'Жабу',
    back: 'Артқа',
    driverLoginTab: 'Кіру',
    driverRegisterTab: 'Тіркелу',
    driverLoginTitle: 'Жүргізуші кіруі',
    driverRegisterTitle: 'Жүргізуші болып тіркелу',
    driverLoginOrPhoneLabel: 'Телефон нөмірі немесе логин',
    driverLoginOrPhonePlaceholder: '+7 (701) 000-00-00',
    driverPasswordLabel: 'Құпия сөз',
    driverPasswordPlaceholder: 'Кемі 4 таңба',
    driverPasswordError: 'Құпия сөз кемі 4 таңба болуы керек',
    driverLoginBtn: 'Кіру',
    driverRegisterBtn: 'Тіркелу',
    driverInvalidCredentials: 'Телефон нөмірі немесе құпия сөз қате',
    driverPhoneExists: 'Бұл телефон нөмірі бұрын тіркелген',
    driverCarModelLabel: 'Көлік маркасы мен моделі',
    driverCarModelPlaceholder: 'Мысалы: Chevrolet Cobalt',
    driverCarColorLabel: 'Түсі',
    driverCarColorPlaceholder: 'Мысалы: Ақ',
    driverPlateLabel: 'Мемлекеттік нөмірі',
    driverPlatePlaceholder: '123 ABC 13',
    driverFieldRequired: 'Бұл өрісті толтырыңыз',
    driverPendingTitle: 'Күтуде',
    driverPendingDesc:
      'Әкімші мақұлдауын күтуде. Расталғаннан кейін тапсырыстар автоматты түрде ашылады.',
    driverCheckStatus: 'Статусты жаңарту',
    driverLogout: 'Шығу',
    driverOnline: 'Желідемін',
    driverOffline: 'Желіде емеспін',
    driverFeedTitle: 'Жаңа тапсырыстар',
    driverFeedEmpty: 'Әзірге жаңа тапсырыс жоқ',
    driverFeedOfflineHint: 'Тапсырыс алу үшін «Желідемін» түймесін қосыңыз',
    driverAcceptBtn: 'Қабылдау',
    driverOrderTaken: 'Бұл тапсырысты басқа жүргізуші қабылдап қойды',
    driverStatusBtnArrived: 'Келдім',
    driverStatusBtnStart: 'Жолдамыз',
    driverStatusBtnFinish: 'Аяқтау',
    driverGpsSending: 'GPS жіберілуде',
    driverGpsError: 'GPS қосылмаған. Рұқсатты тексеріңіз.',
    driverBackToPassenger: 'Жолаушы режимі',
    driverSupabaseNotice:
      'Жүргізуші режимін толық іске қосу үшін .env файлына VITE_SUPABASE_URL және VITE_SUPABASE_ANON_KEY енгізіп, supabase_schema.sql орындаңыз.',
    adminTitle: 'Басқару панелі',
    adminTabDrivers: 'Жүргізушілер',
    adminTabTariffs: 'Тарифтер',
    adminTabPlaces: 'Мекенжайлар',
    adminTabOrders: 'Тапсырыстар',
    adminSearchPhone: 'Нөмір, аты немесе госнөмір...',
    adminSearchPlaces: 'Мекенжай іздеу...',
    adminApprove: 'Мақұлдау',
    adminBlock: 'Бұғаттау',
    adminApprovedBadge: 'Мақұлданды',
    adminPendingBadge: 'Күтуде',
    adminOnlineBadge: 'Желіде',
    adminNoDrivers: 'Жүргізушілер табылмады',
    adminPricePerSeatLabel: 'Шорнақ ↔ Түркістан (1 орын)',
    adminPriceFullCarLabel: 'Шорнақ ↔ Түркістан (Толық салон)',
    adminPriceLocalLabel: 'Ауыл / қала ішінде',
    adminSaveTariffs: 'Тарифтерді сақтау',
    adminTariffsSaved: 'Тарифтер сақталды',
    adminTariffHint: 'Өзгерістер барлық жолаушыларға бірден қолданылады.',
    adminPinTop: 'Жоғары бекіту',
    adminUnpin: 'Бекітуді алу',
    adminEdit: 'Өзгерту',
    adminSave: 'Сақтау',
    adminDelete: 'Жою',
    adminConfirmDelete: 'Бұл орынды өшіру керек пе?',
    adminUsageCount: 'Қолданылуы',
    adminNoPlaces: 'Мекенжайлар табылмады',
    adminTodayTrips: 'Бүгінгі сапарлар',
    adminTodaySum: 'Бүгінгі сома',
    adminFilterAll: 'Барлығы',
    adminFilterSearching: 'Іздеуде',
    adminFilterActive: 'Белсенді',
    adminFilterCompleted: 'Аяқталды',
    adminFilterCancelled: 'Болдырылмады',
    adminNoOrders: 'Тапсырыстар жоқ',
    adminRefresh: 'Жаңарту',
    adminSessionExpired: 'Сессия аяқталды, қайта кіріңіз',
    adBadge: 'Жарнама',
    adInstagram: 'Instagram',
    adminTabAds: 'Жарнама',
    adminAdAddTitle: 'Жаңа баннер қосу',
    adminAdEditTitle: 'Баннерді өңдеу',
    adminAdTitleLabel: 'Жарнама берушінің атауы',
    adminAdTitlePlaceholder: 'Мысалы: Асхана «Достық»',
    adminAdPhotoLabel: 'Баннер суреті',
    adminAdPhotoUpload: 'Фото таңдау (авто-сығылу)',
    adminAdPhotoUploading: 'Жүктелуде...',
    adminAdPhotoRequired: 'Баннер фотосын жүктеңіз',
    adminAdWhatsappLabel: 'WhatsApp нөмірі',
    adminAdCallLabel: 'Қоңырау нөмірі',
    adminAdInstagramLabel: 'Instagram сілтемесі',
    adminAdInstagramPlaceholder: 'https://instagram.com/... немесе @name',
    adminAdSortLabel: 'Көрсету реті',
    adminAdActiveLabel: 'Қосулы',
    adminAdPausedLabel: 'Өшірулі',
    adminAdClicksLabel: 'Басулар',
    adminAdSaveBtn: 'Баннерді сақтау',
    adminAdSavedToast: 'Жарнама баннері сақталды',
    adminAdEmpty: 'Әзірге жарнама баннерлері жоқ',
    adminAdConfirmDelete: 'Бұл жарнама баннерін өшіру керек пе?',
    driverFullNamePlaceholder: 'Аты-жөніңіз (толық)',
    driverPendingReviewTitle: 'Өтінішіңіз тексерілуде',
    driverPendingReviewDesc:
      'Әкімші тексеруінен кейін тапсырыстар лентасы автоматты түрде ашылады.',
    driverRejectedTitle: 'Өтініш қабылданбады',
    driverRejectedReasonLabel: 'Бас тарту себебі',
    driverResubmitBtn: 'Қайта жіберу',
    driverResubmitTitle: 'Деректерді түзетіп қайта жіберу',
    adminDriversSubNew: 'Жаңа өтініштер',
    adminDriversSubActive: 'Белсенді',
    adminDriversSubRejected: 'Қабылданбаған',
    adminRejectBtn: 'Бас тарту',
    adminRejectReasonTitle: 'Бас тарту себебін жазыңыз',
    adminRejectReasonPlaceholder: 'Мысалы: Госнөмір қате көрсетілген',
    adminRejectConfirmBtn: 'Бас тартуды растау',
    adminRejectedBadge: 'Қабылданбады',
    chatBtn: 'Чат',
    chatTitle: 'Сапар чаты',
    chatPlaceholder: 'Хабарлама жазыңыз...',
    chatSend: 'Жіберу',
    chatEmpty: 'Алғашқы хабарламаны жазыңыз немесе жылдам жауапты таңдаңыз',
    chatClosedBanner: 'Сапар аяқталды, чат жабық',
    chatQuickPassenger: ['Шығып жатырмын', 'Қай жердесіз?', 'Рақмет'],
    chatQuickDriver: ['Келдім, сырттамын', '2 минутта келемін', 'Қоңырау шалыңыз'],
    pwaGateBanner: 'Такси шақыру үшін қосымшаны басты экранға орнатыңыз',
    pwaGateButton: 'Орнату',
    pwaModalTitle: 'Басты экранға орнатыңыз',
    pwaModalDesc:
      'Такси шақыру функциясы тек басты экраннан ашылған қосымшада жұмыс істейді.',
    pwaInstallNowBtn: 'Қосымшаны орнату',
    pwaInstalledHint:
      'Орнатылды! Енді телефонның басты экранындағы Aul Taxi белгішесінен ашыңыз.',
    pwaAndroidTitle: 'Android (Chrome)',
    pwaAndroidStep1: 'Оң жақ жоғарыдағы ⋮ мәзірін басыңыз',
    pwaAndroidStep2: '«Басты экранға қосу» немесе «Қосымшаны орнату» таңдаңыз',
    pwaAndroidStep3: 'Aul Taxi белгішесін басты экраннан ашыңыз',
    pwaIosTitle: 'iPhone (Safari)',
    pwaIosStep1: 'Төмендегі «Бөлісу» (Share) түймесін басыңыз',
    pwaIosStep2: '«Басты экранға» (На экран «Домой») таңдаңыз',
    pwaIosStep3: 'Aul Taxi-ді басты экрандағы белгішеден ашыңыз',
    pwaJustViewMap: 'Картаны көру',
    scopeDistrict: 'Сауран ауданы бойынша',
    scopeVillage: 'Ауыл арасында',
    swapPoints: 'А мен Б орнын ауыстыру',
    villageToPlaceholder: 'Қайда барасыз? (жазып қалдырыңыз)',
    villagePriceHint: 'Ауыл ішіндегі ұсынылған баға',
    selectSettlementLabel: 'Елді мекен',
    toLandmarkPlaceholder: 'Қай жерге / бағдар (мыс: Базар, Вокзал)',
    enterOwnPriceLabel: 'Бағаны өзіңіз жазыңыз',
    enterOwnPriceHint: 'Жүргізушіге ұсынатын бағаңыз',
    orderNeedPrice: 'Жол ақысын жазыңыз (кемі 100 ₸)',
    villageOnlyFullCabin: 'Ауыл ішінде — тек толық салон',
    sheetExpand: 'Картаны жаю',
    sheetCollapse: 'Төмен түсіру',
    clear: 'Тазалау',
    supabaseOrderError: 'Тапсырыс жіберілмеді, байланысты тексеріңіз',
  },
  ru: {
    appName: 'Сауран аудандык такси кызмети',
    tagline: 'Сауранский район · Шорнак · Туркестан',
    menuOpen: 'Открыть меню',
    menuClose: 'Закрыть меню',
    locateMe: 'Моё местоположение',
    locating: 'Поиск...',
    locationError: 'Не удалось определить местоположение. Выберите точку на карте.',
    locationDenied: 'Доступ к геолокации запрещён. Укажите точку на карте.',
    locationSuccess: 'Местоположение определено',
    fromLabel: 'Откуда (Точка А)',
    fromPlaceholder: 'Шорнак, двигайте карту',
    landmarkPlaceholder: 'Короткий ориентир (напр.: у магазина, моста)',
    landmarkLabel: 'Ориентир',
    quickNearby: 'Популярные точки рядом',
    areaShornak: 'Шорнак',
    areaTurkestan: 'Туркестан',
    areaOther: 'Другое',
    toLabel: 'Куда едем? (Точка Б)',
    toPlaceholder: 'Куда едем?',
    dragHintA: 'Точка А — двигайте карту',
    dragHintB: 'Точка Б — двигайте карту',
    confirmPin: 'Выбрать здесь',
    pickOnMap: 'Указать на карте',
    cancelPinMode: 'Отмена',
    searchPopularTitle: 'Популярные места',
    searchOsmTitle: 'На карте (Туркестанская обл.)',
    searchLoading: 'Поиск...',
    searchEmpty: 'Ничего не найдено. Добавьте свой адрес.',
    searchAddCustom: 'Добавить место',
    searchSavedBadge: 'Народное',
    searchCustomHint: 'Появится в подсказках другим',
    savedPlaceToast: 'Новое место сохранено в базу',
    routeCalculating: 'Строим маршрут...',
    routeFallbackHint: 'Примерный расчёт маршрута',
    kmUnit: 'км',
    minUnit: 'мин',
    hrUnit: 'ч',
    formatLabel: 'Формат поездки',
    seatOne: '1 место',
    seatShort: 'места',
    fullCabin: 'Весь салон',
    priceLabel: 'Цена',
    recommendedPriceLabel: 'Рекомендованная цена',
    resetPrice: 'Вернуть',
    customPriceNote: 'Ваша цена',
    orderButton: 'Вызвать такси',
    orderNeedDestination: 'Выберите, куда едем',
    orderStatusSearching: 'Поиск водителя...',
    orderStatusSearchingSub: 'Заказ отправлен местным водителям',
    orderStatusAccepted: 'Водитель найден',
    orderStatusArrived: 'Водитель на месте',
    orderStatusInProgress: 'Поехали',
    orderStatusCompleted: 'Поездка завершена',
    orderStatusCancelled: 'Отменён',
    orderNumber: 'Заказ',
    orderCancel: 'Отменить',
    orderNew: 'Новый заказ',
    orderSummaryFrom: 'Откуда',
    orderSummaryTo: 'Куда',
    orderSummaryFormat: 'Формат',
    orderSummaryPrice: 'Цена',
    orderSummaryLandmark: 'Ориентир',
    driverEtaTitle: 'До машины',
    driverOnWay: 'Водитель едет к вам',
    driverArrivedHint: 'Водитель ждёт вас на месте',
    driverInProgressHint: 'Счастливого пути!',
    driverLiveGps: 'Живой GPS',
    callBtn: 'Позвонить',
    whatsappBtn: 'WhatsApp',
    authTitle: 'Ваши контакты',
    authSubtitle: 'Введите один раз, чтобы водитель мог с вами связаться',
    authNameLabel: 'Имя',
    authNamePlaceholder: 'Например: Ержан',
    authPhoneLabel: 'Номер телефона',
    authPhonePlaceholder: '+7 (701) 000-00-00',
    authSaveAndOrder: 'Сохранить и вызвать',
    authSaveOnly: 'Сохранить',
    authNameError: 'Введите имя (минимум 2 буквы)',
    authPhoneError: 'Введите полный номер (+7...)',
    profileGuest: 'Пассажир',
    profileEdit: 'Изменить',
    languageLabel: 'Тіл / Язык',
    historyTitle: 'История поездок',
    historyEmpty: 'Поездок пока нет',
    historyRepeat: 'Повторить',
    becomeDriver: 'Стать водителем',
    driverCabinet: 'Кабинет водителя',
    driverSubtitle: 'Заказы по Сауранскому району',
    savedPlacesCount: 'Мест в базе',
    close: 'Закрыть',
    back: 'Назад',
    driverLoginTab: 'Вход',
    driverRegisterTab: 'Регистрация',
    driverLoginTitle: 'Вход для водителей',
    driverRegisterTitle: 'Регистрация водителя',
    driverLoginOrPhoneLabel: 'Номер телефона или логин',
    driverLoginOrPhonePlaceholder: '+7 (701) 000-00-00',
    driverPasswordLabel: 'Пароль',
    driverPasswordPlaceholder: 'Минимум 4 символа',
    driverPasswordError: 'Пароль должен быть не короче 4 символов',
    driverLoginBtn: 'Войти',
    driverRegisterBtn: 'Зарегистрироваться',
    driverInvalidCredentials: 'Неверный телефон или пароль',
    driverPhoneExists: 'Этот номер уже зарегистрирован',
    driverCarModelLabel: 'Марка и модель авто',
    driverCarModelPlaceholder: 'Например: Chevrolet Cobalt',
    driverCarColorLabel: 'Цвет',
    driverCarColorPlaceholder: 'Например: Белый',
    driverPlateLabel: 'Госномер',
    driverPlatePlaceholder: '123 ABC 13',
    driverFieldRequired: 'Заполните это поле',
    driverPendingTitle: 'Ожидает одобрения',
    driverPendingDesc:
      'Ожидает одобрения администратора. После подтверждения лента заказов откроется автоматически.',
    driverCheckStatus: 'Проверить статус',
    driverLogout: 'Выйти',
    driverOnline: 'На линии',
    driverOffline: 'Не на линии',
    driverFeedTitle: 'Живые заказы',
    driverFeedEmpty: 'Пока нет новых заказов',
    driverFeedOfflineHint: 'Включите «На линии», чтобы принимать заказы',
    driverAcceptBtn: 'Принять',
    driverOrderTaken: 'Этот заказ уже принял другой водитель',
    driverStatusBtnArrived: 'На месте',
    driverStatusBtnStart: 'Поехали',
    driverStatusBtnFinish: 'Завершить',
    driverGpsSending: 'GPS передаётся',
    driverGpsError: 'GPS недоступен. Проверьте разрешение.',
    driverBackToPassenger: 'Режим пассажира',
    driverSupabaseNotice:
      'Для работы кабинета водителя и живых заказов укажите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env и выполните supabase_schema.sql.',
    adminTitle: 'Панель управления',
    adminTabDrivers: 'Водители',
    adminTabTariffs: 'Тарифы',
    adminTabPlaces: 'Адреса',
    adminTabOrders: 'Заказы',
    adminSearchPhone: 'Телефон, имя или госномер...',
    adminSearchPlaces: 'Поиск адреса...',
    adminApprove: 'Одобрить',
    adminBlock: 'Заблокировать',
    adminApprovedBadge: 'Одобрен',
    adminPendingBadge: 'Ожидает',
    adminOnlineBadge: 'На линии',
    adminNoDrivers: 'Водители не найдены',
    adminPricePerSeatLabel: 'Шорнак ↔ Туркестан (1 место)',
    adminPriceFullCarLabel: 'Шорнак ↔ Туркестан (Весь салон)',
    adminPriceLocalLabel: 'Поездка по аулу / внутри города',
    adminSaveTariffs: 'Сохранить тарифы',
    adminTariffsSaved: 'Тарифы сохранены',
    adminTariffHint: 'Изменения сразу применяются у всех пассажиров.',
    adminPinTop: 'Закрепить в топе',
    adminUnpin: 'Открепить',
    adminEdit: 'Изменить',
    adminSave: 'Сохранить',
    adminDelete: 'Удалить',
    adminConfirmDelete: 'Удалить это место из базы?',
    adminUsageCount: 'Использований',
    adminNoPlaces: 'Адреса не найдены',
    adminTodayTrips: 'Поездок сегодня',
    adminTodaySum: 'Сумма сегодня',
    adminFilterAll: 'Все',
    adminFilterSearching: 'Поиск',
    adminFilterActive: 'Активные',
    adminFilterCompleted: 'Завершённые',
    adminFilterCancelled: 'Отменённые',
    adminNoOrders: 'Заказов пока нет',
    adminRefresh: 'Обновить',
    adminSessionExpired: 'Сессия истекла, войдите снова',
    adBadge: 'Реклама',
    adInstagram: 'Instagram',
    adminTabAds: 'Реклама',
    adminAdAddTitle: 'Добавить баннер',
    adminAdEditTitle: 'Редактировать баннер',
    adminAdTitleLabel: 'Название рекламодателя',
    adminAdTitlePlaceholder: 'Например: Кафе «Достык»',
    adminAdPhotoLabel: 'Фотография баннера',
    adminAdPhotoUpload: 'Выбрать фото (автосжатие)',
    adminAdPhotoUploading: 'Загрузка...',
    adminAdPhotoRequired: 'Загрузите фото баннера',
    adminAdWhatsappLabel: 'Номер WhatsApp',
    adminAdCallLabel: 'Номер для звонка',
    adminAdInstagramLabel: 'Ссылка на Instagram',
    adminAdInstagramPlaceholder: 'https://instagram.com/... или @name',
    adminAdSortLabel: 'Порядок показа',
    adminAdActiveLabel: 'Вкл',
    adminAdPausedLabel: 'Выкл',
    adminAdClicksLabel: 'Кликов',
    adminAdSaveBtn: 'Сохранить баннер',
    adminAdSavedToast: 'Рекламный баннер сохранён',
    adminAdEmpty: 'Рекламных баннеров пока нет',
    adminAdConfirmDelete: 'Удалить этот рекламный баннер?',
    driverFullNamePlaceholder: 'Имя и фамилия',
    driverPendingReviewTitle: 'Ваша заявка на проверке',
    driverPendingReviewDesc:
      'После одобрения администратором лента заказов откроется автоматически.',
    driverRejectedTitle: 'Заявка отклонена',
    driverRejectedReasonLabel: 'Причина отказа',
    driverResubmitBtn: 'Отправить заново',
    driverResubmitTitle: 'Исправить и отправить заново',
    adminDriversSubNew: 'Новые заявки',
    adminDriversSubActive: 'Активные',
    adminDriversSubRejected: 'Отклонённые',
    adminRejectBtn: 'Отклонить',
    adminRejectReasonTitle: 'Укажите причину отказа',
    adminRejectReasonPlaceholder: 'Например: неверный госномер',
    adminRejectConfirmBtn: 'Подтвердить отказ',
    adminRejectedBadge: 'Отклонён',
    chatBtn: 'Чат',
    chatTitle: 'Чат поездки',
    chatPlaceholder: 'Напишите сообщение...',
    chatSend: 'Отправить',
    chatEmpty: 'Напишите сообщение или выберите быстрый ответ',
    chatClosedBanner: 'Поездка завершена, чат закрыт',
    chatQuickPassenger: ['Выхожу', 'Где вы?', 'Спасибо'],
    chatQuickDriver: ['Приехал, жду снаружи', 'Буду через 2 мин', 'Позвоните'],
    pwaGateBanner: 'Для заказа такси установите приложение на главный экран',
    pwaGateButton: 'Установить',
    pwaModalTitle: 'Установите на главный экран',
    pwaModalDesc:
      'Чтобы заказать такси, добавьте Aul Taxi на главный экран смартфона и откройте его с иконки.',
    pwaInstallNowBtn: 'Установить приложение',
    pwaInstalledHint:
      'Готово! Теперь откройте Aul Taxi с иконки на главном экране телефона.',
    pwaAndroidTitle: 'Android (Chrome)',
    pwaAndroidStep1: 'Нажмите меню ⋮ в правом верхнем углу браузера',
    pwaAndroidStep2: 'Выберите «Добавить на главный экран» или «Установить приложение»',
    pwaAndroidStep3: 'Откройте Aul Taxi с иконки на рабочем столе',
    pwaIosTitle: 'iPhone (Safari)',
    pwaIosStep1: 'Нажмите кнопку «Поделиться» (квадрат со стрелкой) внизу экрана',
    pwaIosStep2: 'Выберите пункт «На экран «Домой»»',
    pwaIosStep3: 'Откройте Aul Taxi с иконки на главном экране',
    pwaJustViewMap: 'Пока посмотреть карту',
    scopeDistrict: 'По Сауранскому району',
    scopeVillage: 'По аулу',
    swapPoints: 'Поменять А и Б местами',
    villageToPlaceholder: 'Куда едете? (напишите адрес или ориентир)',
    villagePriceHint: 'Рекомендованная цена по аулу',
    selectSettlementLabel: 'Населённый пункт',
    toLandmarkPlaceholder: 'Куда / ориентир (напр: Базар, Вокзал)',
    enterOwnPriceLabel: 'Укажите свою цену',
    enterOwnPriceHint: 'Напишите сумму, которую предлагаете водителю',
    orderNeedPrice: 'Укажите цену поездки (от 100 ₸)',
    villageOnlyFullCabin: 'По аулу — только весь салон',
    sheetExpand: 'Развернуть карту',
    sheetCollapse: 'Свернуть',
    clear: 'Очистить',
    supabaseOrderError: 'Не удалось отправить заказ, проверьте связь',
  },
};

export function formatRideFormat(format: 1 | 2 | 3 | 4 | 'full', lang: Language): string {
  const t = TRANSLATIONS[lang];
  if (format === 'full') return t.fullCabin;
  if (format === 1) return t.seatOne;
  return `${format} ${t.seatShort}`;
}

export function formatOrderStatus(status: OrderStatus, lang: Language): string {
  const t = TRANSLATIONS[lang];
  switch (status) {
    case 'searching':
      return t.orderStatusSearching;
    case 'accepted':
      return t.orderStatusAccepted;
    case 'arrived':
      return t.orderStatusArrived;
    case 'in_progress':
      return t.orderStatusInProgress;
    case 'completed':
      return t.orderStatusCompleted;
    case 'cancelled':
      return t.orderStatusCancelled;
  }
}

export function formatDuration(minutes: number, lang: Language): string {
  const t = TRANSLATIONS[lang];
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded} ${t.minUnit}`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hrs} ${t.hrUnit} ${mins} ${t.minUnit}` : `${hrs} ${t.hrUnit}`;
}

export function formatPrice(amount: number): string {
  return `${amount.toLocaleString('ru-KZ').replace(/,/g, ' ')} ₸`;
}
