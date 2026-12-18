import { createElement } from "react";
import {
    BookOpen,
    Brain,
    Briefcase,
    Building,
    Calendar,
    ChartColumn,
    Check,
    CircleHelp,
    Clock,
    Coins,
    Crown,
    Ear,
    Eye,
    FileText,
    Filter,
    Flag,
    Flame,
    Gift,
    Globe,
    GraduationCap,
    Hammer,
    Handshake,
    Heart,
    Layers,
    Lightbulb,
    ListChecks,
    type LucideIcon,
    Mail,
    Map,
    Megaphone,
    MessageCircle,
    Package,
    PenTool,
    Phone,
    Presentation,
    Puzzle,
    Repeat,
    Rocket,
    Scale,
    Search,
    ShieldCheck,
    ShoppingCart,
    Smartphone,
    Sparkles,
    Star,
    Store,
    Swords,
    Target,
    ThumbsUp,
    Trophy,
    TrendingUp,
    Truck,
    User,
    Users,
    Wallet,
    X,
    Zap,
} from "lucide-react";

/**
 * Doska ikonkalari — backenddagi `apps/lessons/ai.py: BOARD_ICONS` bilan bir xil.
 *
 * Butun lucide to'plamini dinamik yuklamaymiz (sahifa og'irlashadi): faqat
 * shu ro'yxat. Noma'lum nom kelsa — «sparkles».
 */
const ICONS = {
    lightbulb: Lightbulb,
    target: Target,
    users: Users,
    user: User,
    search: Search,
    "message-circle": MessageCircle,
    handshake: Handshake,
    rocket: Rocket,
    "trending-up": TrendingUp,
    "chart-column": ChartColumn,
    coins: Coins,
    wallet: Wallet,
    "shopping-cart": ShoppingCart,
    store: Store,
    megaphone: Megaphone,
    phone: Phone,
    mail: Mail,
    calendar: Calendar,
    clock: Clock,
    check: Check,
    x: X,
    "circle-help": CircleHelp,
    puzzle: Puzzle,
    layers: Layers,
    smartphone: Smartphone,
    globe: Globe,
    brain: Brain,
    "shield-check": ShieldCheck,
    scale: Scale,
    trophy: Trophy,
    flag: Flag,
    map: Map,
    briefcase: Briefcase,
    gift: Gift,
    heart: Heart,
    star: Star,
    "thumbs-up": ThumbsUp,
    repeat: Repeat,
    filter: Filter,
    "list-checks": ListChecks,
    presentation: Presentation,
    "file-text": FileText,
    "pen-tool": PenTool,
    hammer: Hammer,
    package: Package,
    truck: Truck,
    building: Building,
    "graduation-cap": GraduationCap,
    sparkles: Sparkles,
    flame: Flame,
    zap: Zap,
    eye: Eye,
    ear: Ear,
    crown: Crown,
    swords: Swords,
} satisfies Record<string, LucideIcon>;

export type BoardIconName = keyof typeof ICONS;

/** Panel tanlovi uchun: hamma ruxsat etilgan nomlar (backend tartibida). */
export const BOARD_ICONS = Object.keys(ICONS) as BoardIconName[];

/** Bo'lim ikonkasi standart holda `book-open` — u doska ro'yxatida yo'q, lekin chiroyli chiqsin. */
const EXTRA: Record<string, LucideIcon> = { "book-open": BookOpen };

export function boardIcon(name: string | null | undefined): LucideIcon {
    if (!name) return Sparkles;
    return (ICONS as Record<string, LucideIcon>)[name] ?? EXTRA[name] ?? Sparkles;
}

export function BoardIcon({
    name,
    size = 18,
    strokeWidth = 1.8,
    className,
}: {
    name: string | null | undefined;
    size?: number;
    strokeWidth?: number;
    className?: string;
}) {
    // `createElement` — ikonka statik ro'yxatdan olinadi, render paytida yaratilmaydi
    return createElement(boardIcon(name), { size, strokeWidth, className, "aria-hidden": true });
}
