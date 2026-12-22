"use client";

import { useEffect, useRef, useSyncExternalStore, type MouseEvent } from "react";

import { formatNumber } from "@/lib/format";
import type { DistrictMapData } from "@/lib/types";

import { Label, Title } from "../parts";
import { DISTRICT_NONE, getDistrict, onSelect, osmonBus, setDistrict } from "./bus";

/**
 * Samarqand viloyati tumanlar kesimida: yulduz zarralaridan yig'ilgan 3D
 * xarita ustiga borilsa (yoki ro'yxatdan tanlansa) tuman ko'tarilib yonadi va
 * undagi yoshlar hamda startaplar soni chiqadi.
 *
 * Xaritaning o'zini orqadagi sahna chizadi. Ro'yxat oddiy HTML — 3D
 * ishlamasa ham hamma son joyida turadi.
 */
export function OsmonMap({ data }: { data: DistrictMapData | null }) {
    const active = useSyncExternalStore(onSelect, getDistrict, () => DISTRICT_NONE);
    const label = useRef<HTMLDivElement>(null);
    const districts = data?.districts ?? [];
    const current = districts.find((item) => item.value === active);

    useEffect(() => {
        osmonBus.label = label.current;
        return () => {
            osmonBus.label = null;
            setDistrict(DISTRICT_NONE);
        };
    }, []);

    const point = ({ clientX, clientY }: MouseEvent) => setDistrict(osmonBus.pick?.(clientX, clientY) ?? DISTRICT_NONE);

    return (
        <section id="xarita" data-osmon-scene="xarita" className="relative">
            {/* Xarita turgan joy: qaysi tuman ustidaligi sahnadan so'raladi. Telefonda faqat
                bosilganda — sahifani surayotgan barmoq tuman tanlab yubormasin */}
            <div
                className="os-map-pad"
                aria-hidden
                onPointerMove={(event) => event.pointerType === "mouse" && point(event)}
                onClick={point}
                onPointerLeave={(event) => event.pointerType === "mouse" && setDistrict(DISTRICT_NONE)}
            />
            <div ref={label} aria-hidden className="os-map-label" data-on={current ? "" : undefined}>
                <div>
                    <p className="text-[13.5px] font-semibold leading-tight">{current?.label}</p>
                    <p className="mt-1 flex gap-3 text-[12px]">
                        <span className="text-[#5eead4]">{formatNumber(current?.youth ?? 0)} yosh</span>
                        <span className="text-[#fbbf6b]">{formatNumber(current?.startups ?? 0)} startap</span>
                    </p>
                </div>
            </div>

            <div className="container-page os-map">
                <div className="os-sheet">
                    <Label>Viloyat xaritasi</Label>
                    <Title text="Samarqand viloyati" />
                    {data && (
                        <>
                            <dl className="os-map-total">
                                <div>
                                    <dd className="text-[#5eead4]">{formatNumber(data.total.youth)}</dd>
                                    <dt>yosh</dt>
                                </div>
                                <div>
                                    <dd className="text-[#fbbf6b]">{formatNumber(data.total.startups)}</dd>
                                    <dt>startap</dt>
                                </div>
                                <div>
                                    <dd>{districts.length}</dd>
                                    <dt>hudud</dt>
                                </div>
                            </dl>
                            <p className="os-lead mt-5 text-[13.5px]!">
                                <span className="[@media(hover:hover)]:hidden">Tumanni bosing</span>
                                <span className="hidden [@media(hover:hover)]:inline">Tuman ustiga olib boring</span>
                            </p>
                            <ul className="os-map-list">
                                {districts.map((item) => (
                                    <li key={item.value}>
                                        <button
                                            type="button"
                                            aria-pressed={active === item.value}
                                            onPointerEnter={(event) => event.pointerType === "mouse" && setDistrict(item.value)}
                                            onPointerLeave={(event) => event.pointerType === "mouse" && setDistrict(DISTRICT_NONE)}
                                            onFocus={() => setDistrict(item.value)}
                                            onClick={() => setDistrict(item.value)}
                                        >
                                            <span>{item.label}</span>
                                            <span className="os-map-count">
                                                <span title="yosh">
                                                    {formatNumber(item.youth)}
                                                    <span className="sr-only"> yosh</span>
                                                </span>
                                                <span title="startap">
                                                    {formatNumber(item.startups)}
                                                    <span className="sr-only"> startap</span>
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    <p className="mt-6 text-[11px] text-muted">
                        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:text-text">
                            © OpenStreetMap
                        </a>
                        {" · "}Yer surati: NASA
                    </p>
                </div>
            </div>
        </section>
    );
}
