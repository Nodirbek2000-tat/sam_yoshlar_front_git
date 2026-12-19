/** Django API qaytaradigan ma'lumot shakllari. */

import type { SocialStatus } from "./social";

export type Paginated<T> = {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
};

/** Filtr tugmasi: qiymat, nomi va butun bazadagi soni (sahifadagi emas). */
export type Facet = { value: string; label: string; count: number; icon?: string };

/** Startap va tadbirkorlar ro'yxati: sahifa + filtr sonlari. */
export type DirectoryPage<T> = Paginated<T> & {
    /** Filtrsiz jami (eski keshlangan javobda bo'lmasligi mumkin) */
    total?: number;
    facets?: Record<string, Facet[]>;
};

export type Choice = { value: string; label: string };

/** Tashkilot anketasining bitta savoli. */
export type ProblemQuestion = Choice & {
    /** Anketadagi tartib raqami (1-10) */
    number: number;
    icon: string;
    /** Qisqa nomi — «Inson omili» kabi */
    short: string;
};

export type Role = "yosh" | "entrepreneur" | "startupper" | "investor" | "organization" | "admin";

export type Country = { value: string; label: string; short: string; color: string };

export type User = {
    id: number;
    full_name: string;
    email: string;
    phone: string;
    role: Role;
    role_display: string;
    region: string;
    region_display: string;
    district: string;
    bio: string;
    avatar: string | null;
    initials: string;
    telegram_username: string;
    /** Telegram hisobi ulanganmi (username bo'lmasligi ham mumkin) */
    telegram_linked?: boolean;
    /** Tashkilot hisobi bo'lsa — tashkilotning nomi */
    organization_name?: string;
    is_verified: boolean;
    is_panel_admin: boolean;
    /** Ro'yxatdan o'tishning qolgan qadami; hammasi tayyor bo'lsa `null` */
    onboarding: OnboardingStep;
    /** Botda so'raladi */
    age: number | null;
    study_location: "" | "uz" | "abroad";
    /** Mahalla (MFY): botda ro'yxatdan o'tishda yoki birinchi tashabbusda so'raladi */
    mahalla?: string;
    /** Startap qo'shishda bir marta so'raladi */
    social_status?: "" | SocialStatus;
    social_status_display?: string;
    /** Talaba yoki maktab o'quvchisi bo'lsa — o'qish joyi */
    education_place?: string;
    /** Bir odam bir nechta rolda bo'la oladi: biznesi, startaplari, tengdosh profili */
    capabilities?: { business: boolean; startups: number; peer: boolean };
    /** O'qilmagan bildirishnomalar — sarlavhadagi qo'ng'iroqcha uchun */
    unread_notifications?: number;
    /** Investor bilan suhbat natijasi so'ralishi kerak bo'lgan taklif */
    pending_feedback?: PendingFeedback | null;
};

/* --- Investitsiya takliflari --- */

export type OfferStatus = "new" | "accepted" | "declined";
export type OfferOutcome = "deal" | "talking" | "no_deal";

/** Sayt startap egasidan so'raydi: suhbat qanday o'tdi */
export type PendingFeedback = {
    id: number;
    startup_name: string;
    investor_name: string;
    /** Oldin «muzokara davom etmoqda» degan — endi yakuni so'raladi */
    follow_up: boolean;
};

export type OfferState = {
    id: number;
    status: OfferStatus;
    status_display: string;
    created_at: string;
    responded_at: string | null;
};

/** Hisobga havola: `/insonlar/<id>` */
export type OfferPerson = { id: number; full_name: string; initials: string; avatar: string | null };

export type OfferStartup = { id: number; name: string; logo_url: string | null };

/** Investorning o'zi yuborgan taklif — aloqa ma'lumotisiz */
export type SentOffer = OfferState & { startup: OfferStartup };

/** Startap egasiga kelgan taklif — investorning aloqasi bilan */
export type ReceivedOffer = SentOffer & {
    investor: OfferPerson | null;
    full_name: string;
    phone: string;
    telegram: string;
    outcome: OfferOutcome | "";
    outcome_display: string;
    feedback: string;
    feedback_at: string | null;
};

export type MyOffers = { new: number; received: ReceivedOffer[]; sent: SentOffer[] };

export type MyStartups = { limit: number; results: StartupProfile[] };

/** Ommaviy profil — taklif yozgan yoshning ismiga bosilganda ochiladi. */
export type PublicProfile = {
    id: number;
    full_name: string;
    initials: string;
    avatar: string | null;
    role: Role;
    role_display: string;
    /** «Yosh», «Tadbirkor», «Startupper» — bir nechta bo'lishi mumkin */
    roles: string[];
    region_display: string;
    district: string;
    age: number | null;
    study_location: "" | "uz" | "abroad";
    study_location_display: string;
    bio: string;
    telegram_username: string;
    joined: string;
    business: PublicBusiness | null;
    startups: PublicStartup[];
    peer: Peer | null;
    stats: { initiatives: number; solutions: number; votes: number };
};

export type OnboardingStep = "role" | "business" | "startup" | "study" | "peer" | null;

/** Chet elda o'qiydigan yoshning o'z anketasi (kabinet). */
export type PeerProfile = {
    id: number;
    country: string;
    country_name: string;
    city: string;
    institution: string;
    course: number | null;
    field: string;
    achievements: string;
    phone: string;
    telegram: string;
    email: string;
    photo_url: string | null;
    status: string;
    created_at: string;
};

export type GalleryImage = { id: number; url: string; caption: string };

export type BusinessProfile = {
    id: number;
    name: string;
    sphere: string;
    sphere_display: string;
    stir: string;
    founded_year: number | null;
    employees: number;
    region: string;
    region_display: string;
    district: string;
    address: string;
    description: string;
    website: string;
    phone: string;
    email: string;
    telegram: string;
    instagram: string;
    logo_url: string | null;
    gallery: GalleryImage[];
    status: "pending" | "approved" | "rejected";
    status_display: string;
    created_at: string;
};

export type StartupProfile = {
    id: number;
    name: string;
    sphere: string;
    sphere_display: string;
    stage: string;
    stage_display: string;
    about: string;
    problem_solved: string;
    team_size: number;
    needed_investment: string | null;
    website: string;
    logo_url: string | null;
    pitch_url: string | null;
    status: "pending" | "approved" | "rejected";
    status_display: string;
    admin_note: string;
    created_at: string;
};

export type News = {
    id: number;
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    category_display: string;
    image: string | null;
    published_at: string;
    views: number;
    is_featured: boolean;
    body?: string;
    author_name?: string;
    /** Faqat yangilik sahifasida: qo'shimcha rasmlar va video */
    photos?: string[];
    video?: string | null;
};

export type Event = {
    id: number;
    slug: string;
    title: string;
    starts_at: string;
    ends_at: string | null;
    location: string;
    region: string;
    region_display: string;
    capacity: number;
    image: string | null;
    registered_count: number;
    seats_left: number;
    is_past: boolean;
    is_full: boolean;
    fill_percent: number;
    description?: string;
    is_registered?: boolean;
};

export type Announcement = {
    id: number;
    slug: string;
    title: string;
    type: string;
    type_display: string;
    icon: string;
    body: string;
    /** Kartada ikonka o'rniga chiqadigan rasm */
    image: string | null;
    /** «Murojaat qilish» tugmasi olib boradigan havola */
    apply_url: string;
    posted_at: string;
    deadline: string | null;
    is_active: boolean;
    is_expired: boolean;
    file: string | null;
};

/** 14 yo'nalishdan biri — tirik sahnani chizish uchun hamma narsa shu yerda. */
export type Direction = {
    id: string;
    scene: string;
    name: string;
    title: string;
    tagline: string;
    color: string;
    accent: string;
    /** Sahna to'lishi uchun kerakli ovozlar soni */
    max: number;
    /** Sahna birligi: "barg", "tanga", "neyron"... */
    unit: string;
    /** Xom SVG yo'l(lar)i — 40x40 viewBox */
    icon: string;
    votes: number;
    ideas: number;
};

export type InitiativeComment = {
    id: number;
    /** Muallif ro'yxatdan o'tgan bo'lsa — profiliga havola uchun */
    author_id: number | null;
    author_name: string;
    author_label: string;
    initials: string;
    text: string;
    created_at: string;
};

export type Initiative = {
    id: number;
    direction: string;
    direction_info: Direction;
    kind: string;
    kind_display: string;
    kind_icon: string;
    title: string;
    summary: string;
    description: string;
    expected_result: string;
    author_label: string;
    region: string;
    region_display: string;
    vote_count: number;
    comment_count: number;
    voted: boolean;
    created_at: string;
    rank?: number;
    comments?: InitiativeComment[];
    siblings?: Initiative[];
};

export type Organization = {
    id: number;
    name: string;
    sphere: string;
    sphere_display: string;
    region: string;
    region_display: string;
};

export type Solution = {
    id: number;
    /** Muallif ro'yxatdan o'tgan bo'lsa — profiliga havola uchun */
    author_id: number | null;
    author_name: string;
    title: string;
    description: string;
    technologies: string;
    expected_result: string;
    like_count: number;
    liked: boolean;
    created_at: string;
};

export type Problem = {
    id: number;
    organization: Organization;
    category: string;
    category_display: string;
    icon: string;
    question: string;
    description: string;
    age_label: string;
    solution_count: number;
    created_at: string;
    solutions?: Solution[];
};

export type Peer = {
    id: number;
    full_name: string;
    country: string;
    country_name: string;
    country_short: string;
    country_color: string;
    city: string;
    home_region: string;
    home_region_display: string;
    purpose: string;
    purpose_display: string;
    purpose_icon: string;
    institution: string;
    field: string;
    since_year: number | null;
    course: number | null;
    achievements: string;
    about: string;
    can_help: string;
    telegram: string;
    email: string;
    phone: string;
    age: number | null;
    photo: string | null;
    initials: string;
    created_at: string;
};

export type Startup = {
    id: number;
    name: string;
    sphere: string;
    sphere_display: string;
    sphere_icon: string;
    stage: string;
    stage_display: string;
    about: string;
    problem_solved: string;
    team_size: number;
    created_at: string;
};

/** Ochiq ro'yxatdagi tadbirkor kartasi. */
export type PublicBusiness = {
    id: number;
    name: string;
    sphere: string;
    sphere_display: string;
    sphere_icon: string;
    region: string;
    region_display: string;
    district: string;
    description: string;
    employees: number;
    founded_year: number | null;
    logo_url: string | null;
    /** Birinchi yuklangan rasm — kartaning muqovasi */
    cover_url: string | null;
    photo_count: number;
    created_at: string;
};

export type PublicBusinessDetail = PublicBusiness & {
    address: string;
    website: string;
    phone: string;
    email: string;
    telegram: string;
    instagram: string;
    gallery: GalleryImage[];
    owner_name: string;
};

/** Ochiq ro'yxatdagi startap kartasi. */
export type PublicStartup = {
    id: number;
    name: string;
    sphere: string;
    sphere_display: string;
    sphere_icon: string;
    stage: string;
    stage_display: string;
    about: string;
    team_size: number;
    needed_investment: string | null;
    region: string;
    region_display: string;
    logo_url: string | null;
    created_at: string;
};

export type PublicStartupDetail = PublicStartup & {
    problem_solved: string;
    website: string;
    pitch_url: string | null;
    full_name: string;
};

/** Bosh sahifadagi xarita: bitta tuman yoki shahar (`/hududlar/`). */
export type DistrictStat = {
    /** `SamarqandDistrict` kaliti — xaritadagi shakl shu bilan topiladi */
    value: string;
    label: string;
    youth: number;
    startups: number;
};

export type DistrictMapData = {
    districts: DistrictStat[];
    total: { youth: number; startups: number };
};

export type Overview = {
    stats: {
        initiatives: number;
        votes: number;
        problems: number;
        solutions: number;
        peers: number;
        /** Saytdagi yoshlar soni (eski keshda bo'lmasligi mumkin) */
        users?: number;
        events: number;
        businesses: number;
        startups: number;
    };
    businesses: PublicBusiness[];
    startups: PublicStartup[];
    top_initiatives: Initiative[];
    latest_news: News[];
    upcoming_events: Event[];
    announcements: Announcement[];
    peers: Peer[];
    open_problems: Problem[];
};

export type Reference = {
    regions: Choice[];
    roles: Choice[];
    all_roles: Choice[];
    initiative_kinds: Choice[];
    news_categories: Choice[];
    problem_questions: ProblemQuestion[];
    startup_spheres: Choice[];
    startup_stages: Choice[];
    business_spheres: Choice[];
    announcement_types: Choice[];
    organization_spheres: Choice[];
    appeal_categories: Choice[];
    peer_purposes: Choice[];
    countries: Country[];
    /** Samarqand viloyatining tuman va shaharlari */
    districts: Choice[];
};

export type VoteResult = {
    votes: number;
    rank: number;
    direction: string;
    direction_votes: number;
    milestone: boolean;
    message: string;
};

export type AuthResult = {
    access: string;
    refresh: string;
    user: User;
    needs_profile: boolean;
};

/** So'rovnomadagi bitta nomzod. `votes`/`percent`/`rank` — natijalar ochiq bo'lsagina. */
export type PollOption = {
    id: number;
    /** Yo'nalish (nominatsiya) id'si; oddiy so'rovnomada `null` */
    category?: number | null;
    name: string;
    mahalla: string;
    district: string;
    district_display: string;
    note: string;
    photo: string | null;
    votes?: number;
    percent?: number;
    rank?: number;
};

/** Yo'nalish (nominatsiya): reyting va ovoz shu ichida alohida. */
export type PollCategory = {
    id: number;
    title: string;
    emoji: string;
    options_count: number;
    /** Natijalar yopiq bo'lsa `null` */
    total_votes: number | null;
};

/** Oddiy — istalgan savol, variantlarni admin yozadi; tanlov — nomzodlar ariza beradi. */
export type PollKind = "simple" | "contest";

export type Poll = {
    id: number;
    slug: string;
    /** Eski keshlangan javobda bo'lmasligi mumkin — unda tanlov deb olinadi */
    kind?: PollKind;
    title: string;
    description: string;
    image: string | null;
    ends_at: string | null;
    is_active: boolean;
    is_closed: boolean;
    /** Hozir ovoz berish mumkinmi */
    is_open: boolean;
    show_results: boolean;
    /** Shuncha ovozga yetmagan nomzod 1-2-3 o'rin zinapoyasiga chiqmaydi */
    podium_min_votes: number;
    /** Natijalar yopiq bo'lsa `null` */
    total_votes: number | null;
    options_count: number;
    /** Yo'nalishlar; bo'sh bo'lsa — oddiy so'rovnoma (eski javobda bo'lmasligi mumkin) */
    categories?: PollCategory[];
    /** Ro'yxatda — peshqadamlar (yo'nalishlisida har yo'nalish birinchisi), sahifada — hammasi */
    options: PollOption[];
    created_at: string;
    /** Kirgan foydalanuvchi qaysi nomzodga ovoz bergan (faqat sahifada) */
    my_vote?: number | null;
    /** Yo'nalishli so'rovnomada — har yo'nalishdagi ovozlari */
    my_votes?: number[];
};

/** Ovoz berilgandan keyingi javob — yangilangan so'rovnoma. */
export type PollVoteResult = Poll & { my_vote: number; message: string };

/** Panel: so'rovnoma + tahrirlash uchun nomzodlar asl tartibida. */
export type PanelPoll = Poll & {
    url: string;
    total_votes: number;
    categories: PollCategory[];
    editable: (PollOption & { votes: number })[];
    /** Nomzodlar o'zi ariza beradimi */
    apply_open: boolean;
    /** Maxfiy ariza havolasi (`/sorovnomalar/ariza/...`); hali yaratilmagan bo'lsa `null` */
    apply_url: string | null;
    /** Ko'rib chiqilmagan arizalar */
    pending_count: number;
};

export type PollApplicationStatus = "pending" | "approved" | "rejected";

/** Panel: havola orqali kelgan ariza. */
export type PollApplication = {
    id: number;
    name: string;
    mahalla: string;
    district: string;
    district_display: string;
    note: string;
    phone: string;
    photo: string | null;
    category: number | null;
    category_title: string;
    status: PollApplicationStatus;
    votes: number;
    created_at: string;
};

export type PollApplicationCounts = Record<PollApplicationStatus, number>;

/** Panel: arizalar sahifasi javobi. */
export type PollApplicationList = {
    poll: {
        id: number;
        title: string;
        url: string;
        apply_open: boolean;
        apply_url: string | null;
        categories: { id: number; title: string; emoji: string }[];
    };
    counts: PollApplicationCounts;
    results: PollApplication[];
};

/** Ariza sahifasi uchun: so'rovnoma nomi, yo'nalishlar va tumanlar. */
export type PollApplyInfo = {
    title: string;
    description: string;
    image: string | null;
    /** Hozir ariza qabul qilinadimi */
    accepts: boolean;
    categories: { id: number; title: string; emoji: string }[];
    districts: Choice[];
};

/** Panel: natijalar sahifasi. */
export type PollResults = Poll & {
    url: string;
    total_votes: number;
    districts: { district: string; label: string; votes: number }[];
    daily: { date: string; votes: number }[];
    voters_count: number;
    voters: {
        id: number;
        user_id: number;
        full_name: string;
        phone: string;
        district: string;
        option_id: number;
        option: string;
        category?: number | null;
        created_at: string;
    }[];
};

/* --- Samarqand startuplar ofisi --- */

export type OfficeStartup = {
    id: number;
    name: string;
    about: string;
    sphere: string;
    sphere_display: string;
    stage: string;
    stage_display: string;
    full_name: string;
    age: number | null;
    district: string;
    district_display: string;
    photo: string | null;
    project_image: string | null;
    /** Telegram'da yozish havolasi (username yoki raqam orqali) */
    contact_url: string | null;
    created_at: string;
};

export type OfficeStartupDetail = OfficeStartup & { related: OfficeStartup[] };

export type OfficeFacet = { value: string; label: string; count: number };

export type OfficeStartupList = {
    count: number;
    total: number;
    facets: { spheres: OfficeFacet[]; stages: OfficeFacet[]; districts: OfficeFacet[] };
    results: OfficeStartup[];
};

/** «Mirzo Ulug'bek vorislari» g'olibi (Innovatsion rivojlanish bo'linmasi). */
export type Laureate = {
    id: number;
    full_name: string;
    year: number;
    district: string;
    age: number | null;
    education_place: string;
    course: string;
    photo: string | null;
    project_name: string;
    about: string;
    is_national_winner: boolean;
};

export type LaureateDetail = Laureate & { related: Laureate[] };

export type LaureateList = {
    count: number;
    total: number;
    national: number;
    years: { value: number; count: number }[];
    results: Laureate[];
};

/** Mablag' (grant, investitsiya) olgan startap — bosh sahifa tepasida. */
export type FundedStartup = {
    id: number;
    name: string;
    image: string | null;
    /** Qo'shimcha rasmlar (oynadagi galereya); eski keshlangan javobda bo'lmasligi mumkin */
    photos?: { id: number; url: string }[];
    video?: string | null;
    founder: string;
    sphere: string;
    amount: number | null;
    currency: "UZS" | "USD";
    currency_display: string;
    funder: string;
    year: number | null;
    about: string;
};

export type FundedList = {
    count: number;
    /** Valyutalar alohida: so'm va dollar qo'shilmaydi */
    totals: { UZS: number; USD: number };
    results: FundedStartup[];
};

/* --------------------------------------------------------------------------
   Startap darsliklari («AI doska»)
   -------------------------------------------------------------------------- */

/** Doskadagi band: lucide ikonka nomi (`chart-column`) va qisqa yozuv */
export type LessonBoardItem = { icon: string; label: string };

export type LessonBoard = {
    heading?: string;
    note?: string;
    items?: LessonBoardItem[];
};

export type LessonStep = {
    id: number;
    order: number;
    /** Ovozli matn — pastda subtitr bo'lib chiqadi */
    narration: string;
    board: LessonBoard;
    /** Ovoz fayli (to'liq manzil) yoki `null` — unda taymer bilan ko'rsatiladi */
    audio: string | null;
    /** Qadam davomiyligi (ovozdan yoki matn uzunligidan) */
    seconds: number;
};

export type LessonCard = {
    id: number;
    slug: string;
    title: string;
    summary: string;
    icon: string;
    steps_count: number;
    minutes: number;
    /** Hamma qadamning ovozi bor */
    has_audio: boolean;
    /** O'zimiz montaj qilib yuklagan dars videosi bor */
    has_video: boolean;
    /** Video manzili (to'liq) yoki `null` */
    video: string | null;
    /** Admin yozgan video davomiyligi; `minutes` video darsda shundan olinadi */
    video_minutes: number | null;
};

export type LessonModule = {
    id: number;
    slug: string;
    title: string;
    description: string;
    icon: string;
    lessons: LessonCard[];
};

export type LessonList = { modules: LessonModule[]; total: number };

export type LessonLink = { slug: string; title: string };

export type LessonQuizQuestion = { id: number; text: string; options: string[] };

export type LessonDetail = LessonCard & {
    module: { slug: string; title: string };
    /** Video darsda bo'sh bo'lishi mumkin */
    steps: LessonStep[];
    quiz: LessonQuizQuestion[];
    prev: LessonLink | null;
    next: LessonLink | null;
    ai_enabled: boolean;
};

export type LessonQuizResult = {
    score: number;
    total: number;
    results: {
        id: number;
        chosen: number;
        correct: number;
        is_correct: boolean;
        explanation: string;
    }[];
};

export type LessonAnswer = { answer: string; remaining: number };

/** Panel: test savoli to'g'ri javobi bilan */
export type PanelLessonQuiz = {
    text: string;
    options: string[];
    correct: number;
    explanation: string;
};

export type PanelLesson = LessonCard & {
    /** Bo'lim id */
    module: number;
    order: number;
    is_published: boolean;
    steps: LessonStep[];
    quiz: PanelLessonQuiz[];
    attempts: number;
    ai_questions: number;
};

export type PanelLessonData = {
    modules: { id: number; title: string; icon: string }[];
    lessons: PanelLesson[];
    ai_enabled: boolean;
    voice_enabled: boolean;
};

export type PanelLessonQuestion = {
    id: number;
    lesson: string;
    lesson_slug: string;
    user: string;
    question: string;
    answer: string;
    status: "answered" | "failed";
    created_at: string;
};

export type PanelLessonQuizStat = {
    lesson: string;
    attempts: number;
    people: number;
    avg_percent: number;
};

export type PanelLessonQuestions = {
    questions: PanelLessonQuestion[];
    quiz_stats: PanelLessonQuizStat[];
};
