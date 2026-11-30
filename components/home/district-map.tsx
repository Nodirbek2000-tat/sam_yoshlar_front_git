"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { formatNumber } from "@/lib/format";
import type { DistrictMapData, DistrictStat } from "@/lib/types";

import { DISTRICT_SHAPES, MAP_HEIGHT, MAP_WIDTH, type DistrictShape } from "./district-map-data";
import styles from "./district-map.module.css";

/**
 * Bosh sahifadagi Samarqand viloyati xaritasi — tumanlar kesimida.
 *
 * Viloyat qalin «plita» bo'lib havoda turadi; har tumandan nur ustuni ko'tariladi —
 * yoshlar va startaplar qancha ko'p bo'lsa, shuncha baland. Tuman ustiga
 * borilsa (telefonda — bosilsa) u ko'tarilib yonadi, oyna ustun uchiga suzib
 * boradi va sonlar sanab chiqadi.
 *
 * Yengil: kutubxonasiz, faqat SVG va CSS animatsiya (~21 KB shakllar).
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** Plita qalinligi (viewBox birligida) va qatlamlar soni — yon devor shulardan yig'iladi */
const DEPTH = 12;
const DEPTH_LAYERS = [4, 8, 12];
/** Eng faol tumandagi ustun balandligi */
const SPIKE_MAX = 78;
const SPIKE_MIN = 10;
const SPIKE_HALF_WIDTH = 5;
/** Viloyat markazi — doim yonib turadi */
const CAPITAL = "samarqand_shahri";

/** Ko'rinish oynasi: tepada ustunlarga, pastda plita qalinligiga joy */
const VIEW_TOP = -SPIKE_MAX;
const VIEW_HEIGHT = MAP_HEIGHT + SPIKE_MAX + DEPTH + 24;

/** Tumanning «faolligi» — rang va ustun balandligi shunga qarab */
const weight = (row: DistrictStat | undefined) => (row ? row.youth + row.startups : 0);

const describe = (stat: DistrictStat | undefined, fallback: string) =>
    stat ? `${stat.label}: ${stat.youth} yosh, ${stat.startups} startap` : fallback;

/** Ildiz bilan o'sadi: kichik tumanlar ham ko'rinsin, kattasi hammasini bosib ketmasin. */
function spikeHeight(value: number, peak: number) {
    return value > 0 ? SPIKE_MIN + (SPIKE_MAX - SPIKE_MIN) * Math.sqrt(value / peak) : 0;
}

/**
 * Oyna ustun uchida turadi va xarita chetidan chiqib ketmaydi: chap/o'ng chetda
 * yonga suriladi, juda tepada — pastga tushadi. Tanlanmaganda — yuqori chap burchakda.
 */
function cardPosition(shape: DistrictShape | undefined, tipY: number): Vars {
    if (!shape) return { left: "0%", top: "0%", transform: "translate(0, 0)" };
    const x = (shape.cx / MAP_WIDTH) * 100;
    const y = ((tipY - VIEW_TOP) / VIEW_HEIGHT) * 100;
    const shiftX = x < 24 ? "-12%" : x > 76 ? "-88%" : "-50%";
    const shiftY = y < 30 ? "18px" : "calc(-100% - 14px)";
    return { left: `${x}%`, top: `${Math.max(y, 0)}%`, transform: `translate(${shiftX}, ${shiftY})` };
}

/** Son o'zgarganda eski qiymatdan yangisiga sanab o'tadi. */
function Ticker({ value }: { value: number }) {
    const [shown, setShown] = useState(value);
    const from = useRef(value);

    useEffect(() => {
        const start = from.current;
        const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450;
        const began = performance.now();
        let frame = 0;

        const tick = (now: number) => {
            const progress = duration ? Math.min(1, (now - began) / duration) : 1;
            const next = Math.round(start + (value - start) * (1 - Math.pow(1 - progress, 3)));
            from.current = next;
            setShown(next);
            if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [value]);

    return <>{formatNumber(shown)}</>;
}

function Metric({ tone, value, label }: { tone: string; value: number; label: string }) {
    return (
        <div className={`tone-${tone} rounded-xl bg-tone-soft px-2.5 py-2`}>
            <p className="text-[1.25rem] font-semibold leading-none tabular-nums tracking-tight text-tone-text">
                <Ticker value={value} />
            </p>
            <p className="mt-1 text-[11px] leading-none text-muted">{label}</p>
        </div>
    );
}

export function DistrictMap({ data }: { data: DistrictMapData | null }) {
    const [active, setActive] = useState<string | null>(null);

    const stats = useMemo(() => new Map((data?.districts ?? []).map((row) => [row.value, row])), [data]);
    const peak = useMemo(() => Math.max(1, ...(data?.districts ?? []).map(weight)), [data]);

    const shape = DISTRICT_SHAPES.find((item) => item.key === active);
    const current = active ? stats.get(active) : undefined;
    const capital = DISTRICT_SHAPES.find((item) => item.key === CAPITAL);
    const tint = (item: DistrictShape) => (item.cx / MAP_WIDTH).toFixed(3);
    const heightOf = (item: DistrictShape) => spikeHeight(weight(stats.get(item.key)), peak);

    return (
        <figure
            className={`${styles.map} relative w-full`}
            onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
        >
            {/* Oyna faqat xaritaga nisbatan joylashadi (pastdagi yozuvsiz) */}
            <div className="relative">
            <svg
                viewBox={`0 ${VIEW_TOP} ${MAP_WIDTH} ${VIEW_HEIGHT}`}
                className="relative block h-auto w-full overflow-visible"
                role="group"
                aria-label="Samarqand viloyati xaritasi: tumanlarda yoshlar va startaplar soni"
                data-active={active ? "" : undefined}
            >
                <defs>
                    <radialGradient id="dm-glow">
                        <stop offset="0%" className={styles.glowStop} />
                        <stop offset="100%" className={styles.glowEdge} />
                    </radialGradient>
                </defs>

                {/* Ostidagi yog'du — plita havoda turgandek */}
                <ellipse
                    cx={MAP_WIDTH / 2}
                    cy={MAP_HEIGHT * 0.62 + DEPTH}
                    rx={MAP_WIDTH * 0.5}
                    ry={MAP_HEIGHT * 0.4}
                    fill="url(#dm-glow)"
                    className={styles.glow}
                    aria-hidden
                />

                {/* Plitaning yon devori: bir xil shakllar pastga surilib, qatlam-qatlam */}
                <g className={styles.depth} aria-hidden>
                    {DEPTH_LAYERS.map((offset) => (
                        <g key={offset} transform={`translate(0 ${offset})`}>
                            {DISTRICT_SHAPES.map((item) => (
                                <path key={item.key} d={item.d} style={{ "--x": tint(item) } as Vars} />
                            ))}
                        </g>
                    ))}
                </g>

                {DISTRICT_SHAPES.map((item, index) => {
                    const stat = stats.get(item.key);
                    return (
                        <path
                            key={item.key}
                            d={item.d}
                            className={styles.area}
                            data-on={active === item.key ? "" : undefined}
                            style={{ "--i": index, "--x": tint(item), "--k": (weight(stat) / peak).toFixed(3) } as Vars}
                            tabIndex={0}
                            role="button"
                            aria-label={describe(stat, item.key)}
                            onPointerEnter={(event) => event.pointerType === "mouse" && setActive(item.key)}
                            onClick={() => setActive(item.key)}
                            onFocus={() => setActive(item.key)}
                            onBlur={() => setActive(null)}
                        />
                    );
                })}

                {/* Tanlangan tuman — ustma-ust nusxasi ko'tarilib, soya tashlaydi */}
                {shape && (
                    <path
                        key={`lift-${shape.key}`}
                        d={shape.d}
                        className={styles.lift}
                        style={{ "--x": tint(shape) } as Vars}
                        aria-hidden
                    />
                )}

                {/* Viloyat markazi — doim yonib turadigan halqa */}
                {capital && (
                    <g aria-hidden style={{ "--x": tint(capital) } as Vars} className={styles.capital}>
                        <circle cx={capital.cx} cy={capital.cy} r={9} className={styles.ring} />
                        <circle cx={capital.cx} cy={capital.cy} r={9} className={styles.ring} style={{ animationDelay: "1.2s" }} />
                    </g>
                )}

                {/* Nur ustunlari: tumanda odam qancha ko'p — shuncha baland */}
                {DISTRICT_SHAPES.map((item, index) => {
                    const height = heightOf(item);
                    if (!height) return null;
                    const { cx, cy } = item;
                    return (
                        <g
                            key={item.key}
                            className={styles.spike}
                            data-on={active === item.key ? "" : undefined}
                            style={{ "--i": index, "--x": tint(item) } as Vars}
                            aria-hidden
                        >
                            <path
                                d={`M${cx - SPIKE_HALF_WIDTH} ${cy}L${cx} ${cy - height}L${cx + SPIKE_HALF_WIDTH} ${cy}Z`}
                            />
                            <circle cx={cx} cy={cy - height} r={2.2} className={styles.tip} />
                        </g>
                    );
                })}

                {DISTRICT_SHAPES.map((item) => (
                    <circle key={item.key} cx={item.cx} cy={item.cy} r={2.2} className={styles.dot} aria-hidden />
                ))}
            </svg>

            {/* Oyna: tanlanmaganda — butun viloyat, tanlanganda — ustun uchiga suzib boradi */}
            {data && (
                <div
                    aria-live="polite"
                    // Telefonda — xarita ostida (ustida tursa tor ekranda tumanlarni to'sadi)
                    className={`${styles.card} pointer-events-none absolute z-10 w-[12.5rem] rounded-2xl border border-line bg-raised/90 p-3 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.5)] backdrop-blur-md max-sm:static! max-sm:mt-3 max-sm:w-full max-sm:transform-none!`}
                    style={cardPosition(shape, shape ? shape.cy - heightOf(shape) : 0)}
                >
                    <p className="truncate text-[13.5px] font-semibold leading-tight">
                        {current?.label ?? "Samarqand viloyati"}
                    </p>
                    {!current && (
                        <p className="mt-0.5 text-[11px] text-faint">
                            <span className="[@media(hover:hover)]:hidden">Tumanni bosing</span>
                            <span className="hidden [@media(hover:hover)]:inline">Tuman ustiga olib boring</span>
                        </p>
                    )}
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <Metric tone="emerald" value={current?.youth ?? data.total.youth} label="yosh" />
                        <Metric tone="violet" value={current?.startups ?? data.total.startups} label="startap" />
                    </div>
                </div>
            )}
            </div>

            <figcaption className="mt-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[10px] font-medium uppercase tracking-[0.16em] text-faint">
                <span className="hidden h-px w-8 bg-line sm:block" />
                <span className="whitespace-nowrap">Samarqand viloyati · {DISTRICT_SHAPES.length} hudud</span>
                <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noreferrer"
                    className="normal-case tracking-normal transition-colors hover:text-muted"
                >
                    © OpenStreetMap
                </a>
            </figcaption>
        </figure>
    );
}
