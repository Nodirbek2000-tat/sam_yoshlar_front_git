"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Icon } from "@/components/icon";
import { Img } from "@/components/img";
import {
    EmptyState,
    Field,
    Flash,
    IconAction,
    INPUT,
    PanelHeader,
    refreshPublic,
    Toggle,
} from "@/components/panel/ui";
import { cn } from "@/lib/cn";
import { LEADERS_PRESET, nominationEmoji, nominationTone } from "@/components/polls/contest-ui";
import { isSimplePoll, optionsNoun, qualifies } from "@/components/polls/poll-ui";
import { foldText, formatNumber, formatShortDate, formatTime, toTashkentInput } from "@/lib/format";
import { shrinkImage } from "@/lib/shrink-image";
import type { Choice, PanelPoll, Poll, PollKind } from "@/lib/types";

/**
 * Panel: so'rovnomalar (E'lonlar → So'rovnomalar).
 *
 * Ikki turi bor: **oddiy so'rovnoma** — istalgan savol, variantlarni admin
 * o'zi yozadi (matn, ixtiyoriy izoh va rasm); **tanlov** — quyidagicha.
 *
 * Bitta formada so'rovnoma va uning nomzodlari kiritiladi — mahalla
 * yetakchilari ro'yxatini bittalab yoki to'g'ridan-to'g'ri ro'yxatdan
 * (har qatorda bitta nomzod) qo'shish mumkin. Natijalar har bir
 * so'rovnomaning alohida sahifasida.
 *
 * Yetakchilar tanlovi: so'rovnomaga yo'nalishlar (nominatsiyalar) qo'shiladi,
 * nomzodlar maxfiy havola orqali o'zi ariza beradi, admin «Arizalar»
 * bo'limida tasdiqlaydi.
 */

type CategoryRow = {
    key: string;
    id: number | null;
    title: string;
    emoji: string;
    /** Saytdagi (tasdiqlangan) nomzodlar soni */
    count: number;
};

/** Nomzod qatoridagi yo'nalish ishorasi: saqlangani — id, yangisi — key */
const refOf = (category: CategoryRow) => (category.id ? String(category.id) : category.key);

type Row = {
    key: string;
    id: number | null;
    /** Yo'nalish ishorasi (`refOf`); yo'nalishsiz so'rovnomada bo'sh */
    category: string;
    name: string;
    mahalla: string;
    district: string;
    note: string;
    /** Saqlangan rasm */
    photo: string | null;
    /** Yangi tanlangan rasm */
    file: File | null;
    preview: string | null;
    remove_photo: boolean;
    votes: number;
};

let sequence = 0;
const nextKey = () => `n${(sequence += 1)}${Date.now().toString(36)}`;

const emptyRow = (category = ""): Row => ({
    key: nextKey(),
    id: null,
    category,
    name: "",
    mahalla: "",
    district: "",
    note: "",
    photo: null,
    file: null,
    preview: null,
    remove_photo: false,
    votes: 0,
});

/**
 * Tuman nomini solishtirish kaliti: kichik harf, tutuq belgilarisiz,
 * qo'shimchasi bir xil — «Bulungur», «Bulung'ur t.», «Samarqand shahar» ham mos keladi.
 */
function districtKey(text: string) {
    return foldText(text.replace(/_/g, " "))
        .replace(/\.$/, "")
        .replace(/\s+(tumani|tuman|t)$/, " tumani")
        .replace(/\s+(shahri|shahar|sh)$/, " shahri");
}

/** «Urgut», «urgut tumani», «Samarqand sh.» -> tuman kodi. Topilmasa yoki ikkilansa — bo'sh. */
function matchDistrict(text: string, districts: Choice[]) {
    const value = districtKey(text);
    if (!value) return "";
    const keyed = districts.map((item) => ({
        value: item.value,
        label: districtKey(item.label),
        code: districtKey(item.value),
    }));
    // «Samarqand», «Kattaqo'rg'on» — shahar ham, tuman ham bor: ikkilanadi, bo'sh qoladi
    const stem = (key: string) => key.replace(/ (tumani|shahri)$/, "");
    if (keyed.filter((item) => stem(item.label) === value).length > 1) return "";
    const exact = keyed.find((item) => item.label === value || item.code === value);
    if (exact) return exact.value;
    if (value.length < 3) return "";
    const found = keyed.filter((item) => item.label.startsWith(value));
    return found.length === 1 ? found[0].value : "";
}

/**
 * Har qatorda bitta nomzod: `F.I.O. | Mahalla | Tuman` (ajratuvchi: | ; yoki Tab).
 * Oddiy so'rovnomada — `Variant | Izoh`.
 */
function parseBulk(text: string, districts: Choice[], category = "", simple = false): Row[] {
    return text
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .map((line) => {
            // Tab — har biri alohida ustun (bo'sh katak ham); | va ; — oddiy ajratuvchi
            const parts = line.split(/\t|\s*[|;]\s*/).map((part) => part.trim());
            if (simple) {
                const [name = "", note = ""] = parts;
                return { ...emptyRow(), name: name.slice(0, 150), note: note.slice(0, 300) };
            }
            const [name = "", mahalla = "", district = "", note = ""] = parts;
            return {
                ...emptyRow(category),
                name: name.slice(0, 150),
                mahalla: mahalla.slice(0, 150),
                district: matchDistrict(district, districts),
                note: note.slice(0, 300),
            };
        })
        .filter((row) => row.name);
}

function rowsOf(poll: PanelPoll | null): Row[] {
    // Nomzodlar havola orqali o'zi keladi — qo'lda kiritish shart emas
    if (!poll) return [];
    return poll.editable.map((option) => ({
        key: `id${option.id}`,
        id: option.id,
        category: option.category ? String(option.category) : "",
        name: option.name,
        mahalla: option.mahalla,
        district: option.district,
        note: option.note,
        photo: option.photo,
        file: null,
        preview: null,
        remove_photo: false,
        votes: option.votes,
    }));
}

function categoriesOf(poll: PanelPoll | null): CategoryRow[] {
    // Yangi so'rovnomada yetakchilar tanlovining 6 yo'nalishi tayyor turadi
    if (!poll) {
        return LEADERS_PRESET.map((item) => ({ key: nextKey(), id: null, count: 0, ...item }));
    }
    return poll.categories.map((category) => ({
        key: `c${category.id}`,
        id: category.id,
        title: category.title,
        emoji: category.emoji,
        count: category.options_count,
    }));
}

const initials = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("");

export function PollsPanel({ polls, districts }: { polls: PanelPoll[]; districts: Choice[] }) {
    const router = useRouter();
    const [editing, setEditing] = useState<PanelPoll | "new" | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [flash, setFlash] = useState<string | null>(null);

    async function toggleVisible(poll: PanelPoll) {
        setBusyId(poll.id);
        try {
            const response = await fetch(`/api/proxy/panel/polls/${poll.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ is_active: !poll.is_active }),
            });
            if (response.ok) {
                await refreshPublic("polls");
                setFlash(poll.is_active ? "Saytdan yashirildi." : "Saytda ko'rinadi.");
                router.refresh();
            }
        } finally {
            setBusyId(null);
        }
    }

    async function remove(poll: PanelPoll) {
        const votes = poll.total_votes
            ? ` Unga berilgan ${formatNumber(poll.total_votes)} ta ovoz ham o'chadi.`
            : "";
        if (!confirm(`«${poll.title}» o'chirilsinmi?${votes}`)) return;

        setBusyId(poll.id);
        try {
            const response = await fetch(`/api/proxy/panel/polls/${poll.id}`, {
                method: "DELETE",
            });
            if (response.ok) {
                await refreshPublic("polls");
                setFlash("O'chirildi.");
                router.refresh();
            }
        } finally {
            setBusyId(null);
        }
    }

    return (
        <>
            <PanelHeader
                title="So'rovnomalar"
                description="Istalgan mavzuda so'rovnoma oching: oddiy so'rovnomada variantlarni o'zingiz yozasiz, tanlovda esa nomzodlar havola orqali o'zi ariza beradi va «Arizalar»da tasdiqlaganingizdan keyin saytda chiqadi."
                action={
                    <button
                        type="button"
                        onClick={() => setEditing(editing === "new" ? null : "new")}
                        className="inline-flex items-center gap-2 rounded-full bg-invert px-4 py-2 text-[13.5px] font-medium text-on-invert transition-opacity hover:opacity-90"
                    >
                        <Icon name={editing === "new" ? "close" : "plus"} size={15} />
                        {editing === "new" ? "Bekor qilish" : "So'rovnoma qo'shish"}
                    </button>
                }
            />

            <Flash text={flash} onDone={() => setFlash(null)} />

            <AnimatePresence mode="wait">
                {editing && (
                    <motion.div
                        key={editing === "new" ? "new" : editing.id}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                    >
                        <PollForm
                            poll={editing === "new" ? null : editing}
                            districts={districts}
                            onCancel={() => setEditing(null)}
                            onDone={(message) => {
                                setEditing(null);
                                setFlash(message);
                                router.refresh();
                            }}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="mt-8">
                <h2 className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">
                    {polls.length} ta so&apos;rovnoma
                </h2>

                {polls.length ? (
                    <ul className="mt-3 space-y-3">
                        {polls.map((poll) => (
                            <PollRow
                                key={poll.id}
                                poll={poll}
                                busy={busyId === poll.id}
                                locked={
                                    editing !== null && editing !== "new" && editing.id === poll.id
                                }
                                onToggle={() => toggleVisible(poll)}
                                onEdit={() => {
                                    setEditing(poll);
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                onRemove={() => remove(poll)}
                            />
                        ))}
                    </ul>
                ) : (
                    <EmptyState text="Hali so'rovnoma yo'q. «So'rovnoma qo'shish» tugmasini bosing." />
                )}
            </div>
        </>
    );
}

export function PollStatus({
    poll,
}: {
    poll: Pick<Poll, "kind" | "is_active" | "is_closed" | "ends_at" | "show_results" | "podium_min_votes">;
}) {
    return (
        <>
            {!poll.is_active ? (
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-faint">
                    Yashirilgan
                </span>
            ) : poll.is_closed ? (
                <span className="tone-slate rounded-full bg-tone-soft px-2.5 py-0.5 text-[11px] font-medium text-tone-text">
                    Yakunlangan
                </span>
            ) : (
                <span className="tone-emerald inline-flex items-center gap-1.5 rounded-full bg-tone-soft px-2.5 py-0.5 text-[11px] font-medium text-tone-text">
                    <span className="size-1.5 rounded-full bg-tone" />
                    Ovoz berish davom etmoqda
                </span>
            )}
            {poll.ends_at && !poll.is_closed && (
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted">
                    {formatShortDate(poll.ends_at)}, {formatTime(poll.ends_at)} gacha
                </span>
            )}
            {!poll.show_results && (
                <span className="tone-amber rounded-full bg-tone-soft px-2.5 py-0.5 text-[11px] font-medium text-tone-text">
                    Natijalar yopiq
                </span>
            )}
            {/* O'rinlar zinapoyasi faqat tanlovda bor */}
            {!isSimplePoll(poll) && poll.podium_min_votes > 0 && (
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted">
                    1-2-3 o&apos;rin: {formatNumber(poll.podium_min_votes)}+ ovoz
                </span>
            )}
        </>
    );
}

function PollRow({
    poll,
    busy,
    locked,
    onToggle,
    onEdit,
    onRemove,
}: {
    poll: PanelPoll;
    busy: boolean;
    /** Forma ochiq — ko'rinish va o'chirish shu formadan (aks holda forma eski holatni qaytaradi) */
    locked: boolean;
    onToggle: () => void;
    onEdit: () => void;
    onRemove: () => void;
}) {
    const nominations = poll.categories ?? [];
    const top = poll.options.slice(0, 3);
    const leader = poll.total_votes && !nominations.length ? top[0] : null;
    // Kubok — faqat saytdagi zinapoya chegarasidan o'tgan bo'lsa
    const crowned = qualifies(leader ?? undefined, poll.podium_min_votes ?? 1000);
    const max = top[0]?.votes || 1;
    const resultsHref = `/nazorat/elonlar/sorovnomalar/${poll.id}`;

    return (
        <li
            className={cn(
                "tone-amber rounded-2xl border border-line bg-raised p-4 sm:p-5",
                busy && "opacity-60",
                !poll.is_active && "border-dashed",
            )}
        >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Link
                    href={resultsHref}
                    className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-tone-line bg-tone-soft text-tone-text"
                >
                    {poll.image ? (
                        <Img
                            src={poll.image}
                            sizes="64px"
                            maxWidth={256}
                            className="size-full object-cover"
                        />
                    ) : (
                        <Icon name="vote" size={22} />
                    )}
                </Link>

                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <PollStatus poll={poll} />
                        <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted">
                            {isSimplePoll(poll) ? "Oddiy so'rovnoma" : "Tanlov"}
                        </span>
                    </div>
                    <Link
                        href={resultsHref}
                        className="mt-1.5 block truncate text-[15px] font-medium hover:underline"
                    >
                        {poll.title}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-faint">
                        <span>
                            {poll.options_count} {optionsNoun(poll)}
                        </span>
                        {nominations.length > 0 && <span>{nominations.length} yo&apos;nalish</span>}
                        <span className="font-medium text-muted">
                            {formatNumber(poll.total_votes)} ovoz
                        </span>
                        {leader && (
                            <span className="inline-flex items-center gap-1">
                                {crowned ? (
                                    <Icon name="trophy" size={12} className="text-tone-text" />
                                ) : (
                                    "1."
                                )}{" "}
                                {leader.name}
                            </span>
                        )}
                    </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {poll.apply_url && (
                        <Link
                            href={`${resultsHref}/arizalar`}
                            className={cn(
                                "relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors",
                                poll.pending_count
                                    ? "tone-emerald border-tone-line bg-tone-soft text-tone-text"
                                    : "border-line text-muted hover:bg-surface hover:text-text",
                            )}
                        >
                            <Icon name="clipboard" size={15} />
                            Arizalar
                            {poll.pending_count > 0 && (
                                <span className="tone-emerald rounded-full bg-tone px-1.5 text-[11px] font-semibold tabular-nums text-page">
                                    {poll.pending_count}
                                </span>
                            )}
                        </Link>
                    )}
                    <Link
                        href={resultsHref}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-invert px-3.5 text-[13px] font-medium text-on-invert transition-opacity hover:opacity-90"
                    >
                        <Icon name="chart" size={15} />
                        Natijalar
                    </Link>
                    <IconAction
                        icon={poll.is_active ? "eyeOff" : "eye"}
                        title={
                            locked
                                ? "Forma ochiq — «Saytda ko'rinsin» kalitidan foydalaning"
                                : poll.is_active
                                  ? "Saytdan yashirish"
                                  : "Saytda ko'rsatish"
                        }
                        disabled={busy || locked}
                        onClick={onToggle}
                    />
                    <IconAction icon="settings" title="Tahrirlash" onClick={onEdit} />
                    <Link
                        href={poll.url}
                        target="_blank"
                        title="Saytda ochish"
                        className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-surface hover:text-text"
                    >
                        <Icon name="arrowRight" size={15} />
                    </Link>
                    <IconAction
                        icon="trash"
                        title={locked ? "Avval tahrirlashni yoping" : "O'chirish"}
                        danger
                        disabled={busy || locked}
                        onClick={onRemove}
                    />
                </div>
            </div>

            {poll.apply_url && <ApplyLink url={poll.apply_url} open={poll.apply_open} />}

            {nominations.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
                    {nominations.map((item, index) => (
                        <li
                            key={item.id}
                            className={cn(
                                nominationTone(index),
                                "inline-flex max-w-full items-center gap-1.5 rounded-full bg-tone-soft py-1 pl-1.5 pr-2.5 text-[12px] text-tone-text",
                            )}
                        >
                            <span>{nominationEmoji(item)}</span>
                            <span className="truncate">{item.title}</span>
                            <span className="font-semibold tabular-nums">{item.options_count}</span>
                        </li>
                    ))}
                </ul>
            )}

            {poll.total_votes > 0 && !nominations.length && (
                <ol className="mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-3">
                    {top.map((option) => (
                        <li key={option.id} className="min-w-0">
                            <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                                <span className="truncate">
                                    <span className="mr-1.5 font-semibold text-tone-text">
                                        {option.rank}.
                                    </span>
                                    {option.name}
                                </span>
                                <span className="shrink-0 tabular-nums text-faint">
                                    {formatNumber(option.votes ?? 0)}
                                </span>
                            </div>
                            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface">
                                <span
                                    className="block h-full rounded-full bg-tone"
                                    style={{ width: `${((option.votes ?? 0) / max) * 100}%` }}
                                />
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </li>
    );
}

/** Maxfiy ariza havolasi: nusxalash va ochib ko'rish. */
export function ApplyLink({ url, open }: { url: string; open: boolean }) {
    const [copied, setCopied] = useState(false);
    const [full, setFull] = useState(url);
    useEffect(() => {
        // Serverda domen noma'lum — brauzerda to'liq manzil
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFull(`${window.location.origin}${url}`);
    }, [url]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(full);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt("Havolani nusxalang:", full);
        }
    }

    return (
        <div
            className={cn(
                "mt-4 flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center",
                open ? "tone-emerald border-tone-line bg-tone-soft" : "border-dashed border-line bg-surface",
            )}
        >
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-tone-text">
                <Icon name={open ? "send" : "lock"} size={13} />
                {open ? "Ariza havolasi" : "Ariza qabul qilish yopiq"}
            </span>
            <code className="min-w-0 flex-1 truncate rounded-lg bg-page px-2.5 py-1.5 font-mono text-[12px] text-muted">
                {full}
            </code>
            <div className="flex shrink-0 gap-1.5">
                <button
                    type="button"
                    onClick={copy}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-invert px-3 text-[12.5px] font-medium text-on-invert"
                >
                    <Icon name={copied ? "check" : "clipboard"} size={13} />
                    {copied ? "Nusxalandi" : "Nusxalash"}
                </button>
                <Link
                    href={url}
                    target="_blank"
                    title="Ariza sahifasini ochish"
                    className="grid size-8 place-items-center rounded-lg border border-line bg-page text-muted hover:text-text"
                >
                    <Icon name="arrowRight" size={13} />
                </Link>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------------ */
/* Forma                                                                     */
/* ------------------------------------------------------------------------ */

function PollForm({
    poll,
    districts,
    onCancel,
    onDone,
}: {
    poll: PanelPoll | null;
    districts: Choice[];
    onCancel: () => void;
    onDone: (message: string) => void;
}) {
    // Yangi so'rovnoma — oddiy (eng ko'p kerak bo'ladigani); saqlangani turini o'zgartirmaydi
    const [kind, setKind] = useState<PollKind>(poll ? (poll.kind ?? "contest") : "simple");
    const simple = kind === "simple";
    const noun = simple ? "variant" : "nomzod";
    // Oddiy so'rovnoma ikki bo'sh variant bilan boshlanadi
    const [rows, setRows] = useState<Row[]>(() => (poll ? rowsOf(poll) : [emptyRow(), emptyRow()]));
    const [categories, setCategories] = useState<CategoryRow[]>(() => categoriesOf(poll));
    const [bulkCategory, setBulkCategory] = useState("");
    const [bulkOpen, setBulkOpen] = useState(false);
    const [bulk, setBulk] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const listRef = useRef<HTMLOListElement>(null);

    // Tanlangan rasmlarning vaqtinchalik havolalari xotirada qolib ketmasin
    const previews = useRef(new Set<string>());
    useEffect(() => {
        const urls = previews.current;
        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const filled = rows.filter((row) => row.name.trim()).length;
    const categorized = !simple && categories.length > 0;
    const refs = new Set(categories.map(refOf));

    /** Tur almashganda bo'sh qatorlar mos holatga keladi (to'ldirilganlariga tegilmaydi). */
    function chooseKind(next: PollKind) {
        if (next === kind) return;
        setKind(next);
        setError(null);
        setRows((list) => {
            const kept = list.filter((row) => row.name.trim() || row.id);
            // Oddiyda — kamida ikkita joy; tanlovda nomzodlar havoladan keladi
            if (next === "simple") return [...kept, ...Array.from({ length: Math.max(0, 2 - kept.length) }, () => emptyRow())];
            return kept;
        });
    }

    function updateCategory(key: string, changes: Partial<CategoryRow>) {
        setCategories((list) =>
            list.map((item) => (item.key === key ? { ...item, ...changes } : item)),
        );
    }

    function addCategory(title = "", emoji = "") {
        setCategories((list) => [...list, { key: nextKey(), id: null, title, emoji, count: 0 }]);
    }

    function addPreset() {
        setCategories((list) => {
            const have = new Set(list.map((item) => item.title.trim().toLowerCase()));
            const extra = LEADERS_PRESET.filter((item) => !have.has(item.title.toLowerCase())).map(
                (item) => ({ key: nextKey(), id: null, count: 0, ...item }),
            );
            return [...list, ...extra];
        });
        // Bo'sh boshlang'ich qatorlar — arizalar havoladan keladi
        setRows((list) => list.filter((row) => row.name.trim() || row.id));
    }

    function moveCategory(index: number, step: -1 | 1) {
        setCategories((list) => {
            const target = index + step;
            if (target < 0 || target >= list.length) return list;
            const next = [...list];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    }

    function removeCategory(item: CategoryRow) {
        const ref = refOf(item);
        if (item.count || rows.some((row) => row.category === ref && row.name.trim())) {
            setError(
                `«${item.title || "Yo'nalish"}»da nomzodlar bor — avval ularni o'chiring yoki boshqa yo'nalishga o'tkazing.`,
            );
            return;
        }
        setCategories((list) => list.filter((entry) => entry.key !== item.key));
    }

    function update(key: string, changes: Partial<Row>) {
        setRows((list) => list.map((row) => (row.key === key ? { ...row, ...changes } : row)));
    }

    function move(index: number, step: -1 | 1) {
        setRows((list) => {
            const target = index + step;
            if (target < 0 || target >= list.length) return list;
            const next = [...list];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    }

    // Ovozi bor nomzod olib tashlansa, saqlashda server joriy ovoz soni bilan
    // alohida so'raydi — sahifadagi son eskirgan bo'lishi mumkin
    function removeRow(row: Row) {
        setRows((list) => list.filter((item) => item.key !== row.key));
    }

    function addRow() {
        // Yangi qator oxirgi qatorning yo'nalishida — ketma-ket kiritish qulay
        setRows((list) => [...list, emptyRow(list.at(-1)?.category ?? "")]);
        // Yangi qatorga o'tib, ism maydoniga kursor qo'yamiz
        requestAnimationFrame(() => {
            const inputs = listRef.current?.querySelectorAll<HTMLInputElement>("[data-name-input]");
            inputs?.[inputs.length - 1]?.focus();
        });
    }

    function addBulk() {
        const parsed = parseBulk(
            bulk,
            districts,
            categorized ? bulkCategory || refOf(categories[0]) : "",
            simple,
        );
        if (!parsed.length) return;
        // Bo'sh qatorlar o'rniga ro'yxat tushadi
        setRows((list) => [...list.filter((row) => row.name.trim() || row.id), ...parsed]);
        setBulk("");
        setBulkOpen(false);
    }

    function pickPhoto(row: Row, file: File | undefined) {
        if (!file) return;
        const url = URL.createObjectURL(file);
        previews.current.add(url);
        update(row.key, { file, preview: url, remove_photo: false });
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;

        // Ismi yo'q, lekin boshqa narsasi to'ldirilgan qator — xatoni aynan o'sha raqam bilan
        const nameless = rows.findIndex(
            (row) =>
                !row.name.trim() &&
                (row.id || row.mahalla.trim() || row.note.trim() || row.district || row.file),
        );
        if (nameless >= 0) {
            setError(`${nameless + 1}-${noun}: ${simple ? "matnini yozing" : "ismini kiriting"}.`);
            return;
        }

        const untitled = categorized ? categories.findIndex((item) => !item.title.trim()) : -1;
        if (untitled >= 0) {
            setError(`${untitled + 1}-yo'nalish: nomini yozing.`);
            return;
        }

        // Butunlay bo'sh yangi qatorlar hisobga olinmaydi; `pos` — formadagi qator raqami
        const options = rows
            .map((row, index) => ({ ...row, pos: index + 1 }))
            .filter((row) => row.name.trim());
        if (simple && options.length < 2) {
            setError("Kamida 2 ta variant kiriting.");
            return;
        }
        const homeless = options.find((row) => categorized && !refs.has(row.category));
        if (homeless) {
            setError(`${homeless.pos}-nomzod: yo'nalishni tanlang.`);
            return;
        }

        setBusy(true);
        setError(null);

        try {
            const data = new FormData(event.currentTarget);

            const cover = data.get("image");
            if (cover instanceof File) {
                if (cover.size === 0) data.delete("image");
                else data.set("image", await shrinkImage(cover, 1600));
            }

            // Oddiy so'rovnomada yo'nalish yo'q — yuborilmaydi
            if (!simple) {
                data.set(
                    "categories",
                    JSON.stringify(
                        categories.map((item) => ({
                            id: item.id,
                            key: item.key,
                            title: item.title.trim(),
                            emoji: item.emoji.trim(),
                        })),
                    ),
                );
            }
            data.set(
                "options",
                JSON.stringify(
                    options.map((row) => ({
                        id: row.id,
                        key: row.key,
                        pos: row.pos,
                        category: categorized ? row.category : "",
                        name: row.name.trim(),
                        mahalla: row.mahalla.trim(),
                        district: row.district,
                        note: row.note.trim(),
                        remove_photo: row.remove_photo,
                    })),
                ),
            );
            for (const row of options) {
                if (row.file) data.set(`photo_${row.key}`, await shrinkImage(row.file, 800));
            }

            const send = () =>
                fetch(poll ? `/api/proxy/panel/polls/${poll.id}` : "/api/proxy/panel/polls", {
                    method: poll ? "PATCH" : "POST",
                    body: data,
                });

            let response = await send();

            // Ovozi bor nomzodlar olib tashlanmoqda — server joriy sonlarni aytadi
            if (response.status === 409) {
                const conflict = (await response
                    .clone()
                    .json()
                    .catch(() => null)) as {
                    detail?: string;
                    remove_voted?: { id: number; name: string; votes: number }[];
                } | null;
                if (conflict?.remove_voted?.length) {
                    const list = conflict.remove_voted
                        .map((item) => `• ${item.name} — ${formatNumber(item.votes)} ta ovoz`)
                        .join("\n");
                    if (
                        !confirm(
                            `Quyidagi ${noun}lar ovozlari bilan birga o'chadi:\n${list}\n\nDavom etasizmi?`,
                        )
                    ) {
                        // Olib tashlangan ovozli nomzodlar formaga o'z joyiga qaytadi
                        const ids = new Set(conflict.remove_voted.map((item) => item.id));
                        const original = rowsOf(poll);
                        setRows((current) => {
                            const next = [...current];
                            original.forEach((row, index) => {
                                const missing = !next.some((item) => item.id === row.id);
                                if (row.id && ids.has(row.id) && missing) {
                                    next.splice(Math.min(index, next.length), 0, row);
                                }
                            });
                            return next;
                        });
                        setError(`Saqlanmadi — ovozi bor ${noun}lar ro'yxatga qaytarildi.`);
                        return;
                    }
                    // Rozilik faqat ko'rsatilgan nomzodlar uchun: shu orada boshqasi ovoz
                    // olgan bo'lsa, server yana so'raydi
                    data.set(
                        "confirm_remove_voted",
                        JSON.stringify(conflict.remove_voted.map((item) => item.id)),
                    );
                    response = await send();
                }
            }

            if (!response.ok) {
                const payload = (await response.json().catch(() => null)) as Record<
                    string,
                    string[] | string
                > | null;
                const first = payload ? Object.values(payload)[0] : null;
                setError(
                    response.status === 413
                        ? "Rasmlar juda katta — kamroq rasm bilan saqlab, qolganini keyin qo'shing."
                        : Array.isArray(first)
                          ? first[0]
                          : ((first as string) ?? "Saqlab bo'lmadi."),
                );
                return;
            }

            await refreshPublic("polls");
            onDone(
                poll
                    ? "Saqlandi."
                    : simple
                      ? "So'rovnoma qo'shildi — saytda ovoz berish boshlandi."
                      : "So'rovnoma qo'shildi. Ariza havolasi ro'yxatda — nusxalab yetakchilarga yuboring.",
            );
        } catch {
            setError("Tarmoqda xatolik.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <form
            onSubmit={submit}
            className="mt-6 rounded-2xl border border-line bg-surface p-5 md:p-6"
        >
            {/* Tur: yangi so'rovnomada tanlanadi, keyin o'zgarmaydi */}
            {poll ? (
                <p className="mb-5 text-[12.5px] text-muted">
                    Turi:{" "}
                    <b className="font-medium text-text">{simple ? "Oddiy so'rovnoma" : "Tanlov (nomzodlar)"}</b>
                </p>
            ) : (
                <fieldset className="mb-6">
                    <legend className="text-[13px] font-medium">So&apos;rovnoma turi</legend>
                    <input type="hidden" name="kind" value={kind} />
                    <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                        <KindCard
                            active={simple}
                            icon="vote"
                            title="Oddiy so'rovnoma"
                            text="Istalgan savol: variantlarni o'zingiz yozasiz, odamlar bittasini tanlaydi."
                            onClick={() => chooseKind("simple")}
                        />
                        <KindCard
                            active={!simple}
                            icon="trophy"
                            title="Tanlov (nomzodlar)"
                            text="Nomzodlar havola orqali o'zi ariza beradi; yo'nalishlar va 1-2-3 o'rin."
                            onClick={() => chooseKind("contest")}
                        />
                    </div>
                </fieldset>
            )}

            <div className="grid gap-4 md:grid-cols-2">
                <Field label={simple ? "Savol" : "Sarlavha"} className="md:col-span-2">
                    <input
                        name="title"
                        required
                        minLength={5}
                        maxLength={250}
                        defaultValue={poll?.title ?? ""}
                        placeholder={
                            simple
                                ? "Masalan: Yangi to'garak qaysi yo'nalishda ochilsin?"
                                : "Samarqand viloyatining eng yaxshi mahalla yetakchisi"
                        }
                        className={INPUT}
                    />
                </Field>

                <Field label="Tavsif (ixtiyoriy)" className="md:col-span-2">
                    <textarea
                        name="description"
                        rows={3}
                        defaultValue={poll?.description ?? ""}
                        placeholder={
                            simple
                                ? "Savol haqida qisqacha: nima uchun so'rayapsiz, natija qanday ishlatiladi…"
                                : "So'rovnoma nima haqida, g'olib qanday taqdirlanadi…"
                        }
                        className={INPUT}
                    />
                </Field>

                <Field label="Muqova rasmi (ixtiyoriy)">
                    <CoverInput current={poll?.image ?? null} />
                </Field>

                <Field label="Ovoz berish tugashi (ixtiyoriy)">
                    <input
                        type="datetime-local"
                        name="ends_at"
                        defaultValue={toTashkentInput(poll?.ends_at ?? null)}
                        className={INPUT}
                    />
                    <span className="mt-1.5 block text-[11.5px] text-faint">
                        Bo&apos;sh qolsa — o&apos;zingiz yashirguncha davom etadi.
                    </span>
                </Field>

                {!simple && (
                    <Field label="1-2-3 o'rin uchun eng kam ovoz">
                        <input
                            type="number"
                            name="podium_min_votes"
                            required
                            min={0}
                            max={1000000}
                            step={1}
                            defaultValue={poll?.podium_min_votes ?? 1000}
                            className={INPUT}
                        />
                        <span className="mt-1.5 block text-[11.5px] text-faint">
                            Shuncha ovozga yetmagan nomzod ro&apos;yxatda ko&apos;rinadi, lekin saytdagi
                            peshqadamlar zinapoyasiga (1-2-3 o&apos;rin) chiqmaydi.
                        </span>
                    </Field>
                )}
            </div>

            <div className="mt-5 flex flex-wrap gap-x-7 gap-y-3">
                <Toggle
                    name="is_active"
                    label="Saytda ko'rinsin"
                    defaultChecked={poll?.is_active ?? true}
                />
                <Toggle
                    name="show_results"
                    label="Natijalar hammaga ko'rinsin"
                    defaultChecked={poll?.show_results ?? true}
                />
            </div>
            <p className="mt-3 text-[12px] text-faint">
                {simple
                    ? "Saqlagach so'rovnoma darhol saytda chiqadi — har kim bitta variantga bir marta ovoz beradi."
                    : "Saqlagach ro'yxatda ariza havolasi chiqadi — yetakchilar u orqali o'zi nomzod bo'lib kiradi. Nomzod kiritish shart emas."}
            </p>
            {!simple && poll?.apply_url && (
                <label className="mt-3 inline-flex items-center gap-2 text-[12.5px] text-muted">
                    <input type="checkbox" name="new_apply_link" value="true" />
                    Yangi havola yaratish (eskisi ishlamay qoladi)
                </label>
            )}

            {/* Yo'nalishlar (nominatsiyalar) — faqat tanlovda */}
            {!simple && (
                <section className="mt-8 border-t border-line pt-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-[15px] font-semibold">
                                Yo&apos;nalishlar{" "}
                                <span className="ml-1 rounded-full bg-page px-2 py-0.5 text-[12px] font-medium text-muted">
                                    {categories.length}
                                </span>
                            </h3>
                            <p className="mt-1 text-[12.5px] text-muted">
                                Yetakchi ariza berganda shulardan birini tanlaydi. Reyting har yo&apos;nalishda
                                alohida, har kim har yo&apos;nalishda bittadan ovoz beradi.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {categories.length > 0 && !categories.some((item) => item.count) && (
                                <button
                                    type="button"
                                    onClick={() => setCategories([])}
                                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] text-muted transition-colors hover:text-text"
                                >
                                    Yo&apos;nalishsiz
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={addPreset}
                                className="tone-amber inline-flex items-center gap-1.5 rounded-full border border-tone-line bg-tone-soft px-3.5 py-1.5 text-[12.5px] font-medium text-tone-text transition-colors hover:bg-raised"
                            >
                                <Icon name="trophy" size={14} />
                                Yetakchilar tanlovi: 6 yo&apos;nalish
                            </button>
                            <button
                                type="button"
                                onClick={() => addCategory()}
                                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page px-3.5 py-1.5 text-[12.5px] font-medium transition-colors hover:bg-raised"
                            >
                                <Icon name="plus" size={14} />
                                Yo&apos;nalish qo&apos;shish
                            </button>
                        </div>
                    </div>

                    {categories.length > 0 && (
                        <ol className="mt-4 space-y-2">
                            {categories.map((item, index) => (
                                <li
                                    key={item.key}
                                    className={cn(
                                        nominationTone(index),
                                        "flex items-center gap-2 rounded-xl border border-line bg-page p-2",
                                    )}
                                >
                                    <input
                                        value={item.emoji}
                                        onChange={(event) =>
                                            updateCategory(item.key, { emoji: event.target.value.slice(0, 8) })
                                        }
                                        placeholder="🏆"
                                        aria-label={`${index + 1}-yo'nalish belgisi`}
                                        className="size-10 shrink-0 rounded-lg border border-line bg-tone-soft text-center text-[18px] outline-none focus:border-accent"
                                    />
                                    <input
                                        value={item.title}
                                        onChange={(event) => updateCategory(item.key, { title: event.target.value })}
                                        maxLength={150}
                                        placeholder="Yo'nalish nomi"
                                        aria-label={`${index + 1}-yo'nalish nomi`}
                                        className={cn(INPUT, "py-2 font-medium")}
                                    />
                                    {item.count > 0 && (
                                        <span className="hidden shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11.5px] text-muted sm:inline">
                                            {item.count} nomzod
                                        </span>
                                    )}
                                    <RowActions
                                        className="flex flex-row"
                                        first={index === 0}
                                        last={index === categories.length - 1}
                                        onUp={() => moveCategory(index, -1)}
                                        onDown={() => moveCategory(index, 1)}
                                        onRemove={() => removeCategory(item)}
                                    />
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
            )}

            {/* Variantlar (oddiy) yoki nomzodlar (tanlov) */}
            <section className="mt-8 border-t border-line pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-[15px] font-semibold">
                            {simple ? (
                                "Variantlar"
                            ) : (
                                <>
                                    Nomzodlar <span className="font-normal text-faint">(ixtiyoriy)</span>
                                </>
                            )}{" "}
                            <span className="ml-1 rounded-full bg-page px-2 py-0.5 text-[12px] font-medium text-muted">
                                {filled}
                            </span>
                        </h3>
                        <p className="mt-1 text-[12.5px] text-muted">
                            {simple
                                ? "Kamida 2 ta. Har biriga xohlasangiz qisqa izoh va rasm qo'shing."
                                : "Odatda bo'sh qoladi — yetakchilar havola orqali o'zi kiradi va «Arizalar»da tasdiqlanganlari shu yerda ko'rinadi. Xohlasangiz qo'lda ham qo'shasiz."}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => setBulkOpen((value) => !value)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page px-3.5 py-1.5 text-[12.5px] font-medium transition-colors hover:bg-raised"
                        >
                            <Icon name="clipboard" size={14} />
                            Ro&apos;yxatdan qo&apos;shish
                        </button>
                        <button
                            type="button"
                            onClick={addRow}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-page px-3.5 py-1.5 text-[12.5px] font-medium transition-colors hover:bg-raised"
                        >
                            <Icon name="plus" size={14} />
                            {simple ? "Variant qo'shish" : "Nomzod qo'shish"}
                        </button>
                    </div>
                </div>

                <AnimatePresence>
                    {bulkOpen && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="mt-4 rounded-xl border border-line bg-page p-4">
                                {categorized && (
                                    <select
                                        value={bulkCategory || refOf(categories[0])}
                                        onChange={(event) => setBulkCategory(event.target.value)}
                                        aria-label="Ro'yxatdagi nomzodlar yo'nalishi"
                                        className={cn(INPUT, "mb-3 py-2")}
                                    >
                                        {categories.map((item) => (
                                            <option key={item.key} value={refOf(item)}>
                                                {nominationEmoji(item)} {item.title || "Nomsiz yo'nalish"}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <p className="text-[12.5px] text-muted">
                                    Har qatorga bitta {noun}:{" "}
                                    <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11.5px] text-text">
                                        {simple ? "Variant | Izoh" : "F.I.O. | Mahalla | Tuman"}
                                    </code>{" "}
                                    — Excel&apos;dan ustunlarni nusxalab qo&apos;ysangiz ham
                                    bo&apos;ladi.
                                </p>
                                <textarea
                                    value={bulk}
                                    onChange={(event) => setBulk(event.target.value)}
                                    rows={6}
                                    placeholder={
                                        simple
                                            ? "IT va dasturlash\nIngliz tili | Boshlang'ich daraja\nRobototexnika"
                                            : "Aliyev Vali | Navbahor | Urgut\nKarimova Zuhra | Bog'ishamol | Samarqand shahri"
                                    }
                                    className={cn(INPUT, "mt-3 font-mono text-[13px]")}
                                />
                                <div className="mt-3 flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={addBulk}
                                        disabled={!bulk.trim()}
                                        className="rounded-full bg-invert px-4 py-2 text-[13px] font-medium text-on-invert disabled:opacity-50"
                                    >
                                        {parseBulk(bulk, districts, "", simple).length || ""} {noun}ni
                                        qo&apos;shish
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulkOpen(false)}
                                        className="rounded-full px-4 py-2 text-[13px] text-muted hover:text-text"
                                    >
                                        Yopish
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                <ol ref={listRef} className="mt-4 space-y-2.5">
                    {rows.map((row, index) => (
                        <li key={row.key} className="rounded-xl border border-line bg-page p-3">
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <div className="flex items-center gap-3 sm:flex-col sm:gap-2">
                                    <span className="text-[11px] font-semibold tabular-nums text-faint">
                                        {index + 1}
                                    </span>
                                    <PhotoPicker
                                        row={row}
                                        onPick={(file) => pickPhoto(row, file)}
                                        onRemove={() =>
                                            // Yangi tanlangani bekor qilinsa — eski rasm qaytadi
                                            update(
                                                row.key,
                                                row.file
                                                    ? { file: null, preview: null }
                                                    : { remove_photo: true },
                                            )
                                        }
                                    />
                                    {/* Telefonda tugmalar tepada, yonma-yon */}
                                    <RowActions
                                        className="ml-auto flex-row sm:hidden"
                                        first={index === 0}
                                        last={index === rows.length - 1}
                                        onUp={() => move(index, -1)}
                                        onDown={() => move(index, 1)}
                                        onRemove={() => removeRow(row)}
                                    />
                                </div>

                                <div
                                    className={cn(
                                        "grid min-w-0 flex-1 gap-2",
                                        !simple && "sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]",
                                    )}
                                >
                                    <input
                                        data-name-input
                                        value={row.name}
                                        onChange={(event) =>
                                            update(row.key, { name: event.target.value })
                                        }
                                        maxLength={150}
                                        placeholder={simple ? `${index + 1}-variant` : "F.I.O."}
                                        aria-label={simple ? `${index + 1}-variant` : `${index + 1}-nomzod ismi`}
                                        className={cn(INPUT, "py-2 font-medium")}
                                    />
                                    {!simple && (
                                        <>
                                            <input
                                                value={row.mahalla}
                                                onChange={(event) =>
                                                    update(row.key, { mahalla: event.target.value })
                                                }
                                                maxLength={150}
                                                placeholder="Mahalla"
                                                aria-label={`${index + 1}-nomzod mahallasi`}
                                                className={cn(INPUT, "py-2")}
                                            />
                                            <select
                                                value={row.district}
                                                onChange={(event) =>
                                                    update(row.key, { district: event.target.value })
                                                }
                                                aria-label={`${index + 1}-nomzod tumani`}
                                                className={cn(INPUT, "py-2", !row.district && "text-faint")}
                                            >
                                                <option value="">Tuman / shahar</option>
                                                {districts.map((item) => (
                                                    <option key={item.value} value={item.value}>
                                                        {item.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </>
                                    )}
                                    {categorized && (
                                        <select
                                            value={refs.has(row.category) ? row.category : ""}
                                            onChange={(event) =>
                                                update(row.key, { category: event.target.value })
                                            }
                                            // Ovozi bor nomzod boshqa yo'nalishga o'tmaydi (ovozlar yo'nalishga bog'langan)
                                            disabled={row.votes > 0 && refs.has(row.category)}
                                            aria-label={`${index + 1}-nomzod yo'nalishi`}
                                            className={cn(
                                                INPUT,
                                                "py-2 sm:col-span-2 lg:col-span-3",
                                                !refs.has(row.category) && "text-faint",
                                            )}
                                        >
                                            <option value="">Yo&apos;nalishni tanlang</option>
                                            {categories.map((item) => (
                                                <option key={item.key} value={refOf(item)}>
                                                    {nominationEmoji(item)} {item.title || "Nomsiz yo'nalish"}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <input
                                        value={row.note}
                                        onChange={(event) =>
                                            update(row.key, { note: event.target.value })
                                        }
                                        maxLength={300}
                                        placeholder={
                                            simple
                                                ? "Izoh (ixtiyoriy)"
                                                : "Qisqa ma'lumot (ixtiyoriy): yutuqlari, ish tajribasi…"
                                        }
                                        aria-label={`${index + 1}-${noun} haqida`}
                                        className={cn(
                                            INPUT,
                                            "py-2 text-[13px]",
                                            !simple && "sm:col-span-2 lg:col-span-3",
                                        )}
                                    />
                                    {row.votes > 0 && (
                                        <p className={cn("text-[11.5px] text-faint", !simple && "sm:col-span-2 lg:col-span-3")}>
                                            {formatNumber(row.votes)} ta ovoz olgan
                                        </p>
                                    )}
                                </div>

                                <RowActions
                                    className="hidden flex-col sm:flex"
                                    first={index === 0}
                                    last={index === rows.length - 1}
                                    onUp={() => move(index, -1)}
                                    onDown={() => move(index, 1)}
                                    onRemove={() => removeRow(row)}
                                />
                            </div>
                        </li>
                    ))}
                </ol>

                <button
                    type="button"
                    onClick={addRow}
                    className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-3 text-[13px] text-muted transition-colors hover:border-accent hover:text-text"
                >
                    <Icon name="plus" size={14} />
                    Yana {noun} qo&apos;shish
                </button>
            </section>

            {error && (
                <p className="mt-5 inline-flex items-start gap-2 rounded-xl bg-warn-soft px-4 py-2.5 text-[13px] text-warn-text">
                    <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
                    {error}
                </p>
            )}

            <div className="mt-6 flex items-center gap-2">
                <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-full bg-invert px-5 py-2.5 text-[13.5px] font-medium text-on-invert transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                    {busy ? "Saqlanmoqda…" : poll ? "Saqlash" : "So'rovnomani qo'shish"}
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    className="rounded-full border border-line px-5 py-2.5 text-[13.5px] text-muted transition-colors hover:text-text"
                >
                    Bekor qilish
                </button>
            </div>
        </form>
    );
}

/** So'rovnoma turini tanlash kartasi (faqat yangi so'rovnomada). */
function KindCard({
    active,
    icon,
    title,
    text,
    onClick,
}: {
    active: boolean;
    icon: "vote" | "trophy";
    title: string;
    text: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            className={cn(
                "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors",
                active
                    ? "tone-violet border-tone bg-tone-soft"
                    : "border-line bg-page hover:border-tone-line hover:bg-raised",
            )}
        >
            <span
                className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg",
                    active ? "tone-violet bg-tone text-page" : "bg-surface text-muted",
                )}
            >
                <Icon name={icon} size={17} />
            </span>
            <span className="min-w-0">
                <span className={cn("block text-[14px] font-semibold", active && "text-tone-text")}>{title}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{text}</span>
            </span>
        </button>
    );
}

function RowActions({
    className,
    first,
    last,
    onUp,
    onDown,
    onRemove,
}: {
    className: string;
    first: boolean;
    last: boolean;
    onUp: () => void;
    onDown: () => void;
    onRemove: () => void;
}) {
    const button =
        "grid size-8 place-items-center rounded-lg border border-line text-muted hover:text-text disabled:opacity-30";
    return (
        <div className={cn("shrink-0 gap-1", className)}>
            <button
                type="button"
                onClick={onUp}
                disabled={first}
                title="Yuqoriga"
                className={button}
            >
                <Icon name="arrowRight" size={13} className="-rotate-90" />
            </button>
            <button
                type="button"
                onClick={onDown}
                disabled={last}
                title="Pastga"
                className={button}
            >
                <Icon name="arrowRight" size={13} className="rotate-90" />
            </button>
            <button
                type="button"
                onClick={onRemove}
                title="Olib tashlash"
                className={cn(button, "hover:bg-warn-soft hover:text-warn-text")}
            >
                <Icon name="trash" size={13} />
            </button>
        </div>
    );
}

/** Nomzod rasmi: bosilsa fayl tanlanadi, ustidagi × — olib tashlash. */
function PhotoPicker({
    row,
    onPick,
    onRemove,
}: {
    row: Row;
    onPick: (file: File | undefined) => void;
    onRemove: () => void;
}) {
    const src = row.preview ?? (row.remove_photo ? null : row.photo);

    return (
        <div className="relative">
            <label
                title="Rasm tanlash"
                className="grid size-12 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-surface text-[12px] font-semibold text-faint transition-colors hover:border-accent"
            >
                {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" className="size-full object-cover" />
                ) : row.name.trim() ? (
                    initials(row.name)
                ) : (
                    <Icon name="image" size={16} />
                )}
                <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                        onPick(event.target.files?.[0]);
                        event.target.value = "";
                    }}
                />
            </label>
            {src && (
                <button
                    type="button"
                    onClick={onRemove}
                    title="Rasmni olib tashlash"
                    className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-invert text-on-invert shadow"
                >
                    <Icon name="close" size={10} />
                </button>
            )}
        </div>
    );
}

/** Muqova rasmi: joriy rasm ko'rinib turadi, xohlasa olib tashlanadi. */
function CoverInput({ current }: { current: string | null }) {
    const [preview, setPreview] = useState<string | null>(current);
    const [removed, setRemoved] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        return () => {
            if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
        };
    }, [preview]);

    return (
        <div className="flex items-center gap-3">
            <span className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-page text-faint">
                {preview && !removed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="" className="size-full object-cover" />
                ) : (
                    <Icon name="image" size={20} />
                )}
            </span>
            <div className="min-w-0 flex-1">
                <input
                    ref={fileRef}
                    type="file"
                    name="image"
                    accept="image/*"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        setPreview(URL.createObjectURL(file));
                        setRemoved(false);
                    }}
                    className="w-full text-[12.5px] text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-page file:px-3.5 file:py-1.5 file:text-[12.5px] file:text-text hover:file:bg-surface"
                />
                {current && (
                    <label className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-muted">
                        <input
                            type="checkbox"
                            name="remove_image"
                            checked={removed}
                            onChange={(event) => {
                                // Tanlangan yangi fayl ham bekor — aks holda u baribir yuklanardi
                                if (event.target.checked && fileRef.current) {
                                    fileRef.current.value = "";
                                    setPreview(current);
                                }
                                setRemoved(event.target.checked);
                            }}
                        />
                        Rasmni olib tashlash
                    </label>
                )}
            </div>
        </div>
    );
}
