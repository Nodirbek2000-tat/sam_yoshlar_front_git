"use client";

import { ArrowRight, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { readIdeaNote, saveIdeaNote } from "@/lib/idea-note";

import { onQogoz, qogozBus, writeQogoz } from "./bus";
import { playPaper } from "./sound";

/** Bulutlar ostidagi hikoyaning qo'lga javob beradigan qismlari. */

const NOTE_LIMIT = 60;
const FORM = "/tashabbuslar/bildirish";

/** Yozuvning yagona manbai — `qogozBus`: maydon, varaq va yakuniy tugma bir xil turadi. */
const useNote = () => useSyncExternalStore(onQogoz, () => qogozBus.note, () => "");

/** Varaqqa g'oya yoziladi — sahnadagi qog'ozda qo'lyozma bo'lib chiqadi. */
export function IdeaSheet() {
    const note = useNote();

    // Boshqa sahifadan qaytganda yozilgan g'oya joyida tursin, yuborilgani esa o'chsin
    useEffect(() => writeQogoz(readIdeaNote()), []);

    return (
        <form
            className="sh-form"
            onSubmit={(event) => {
                event.preventDefault();
                document.querySelector("[data-qogoz-scene='qush']")?.scrollIntoView();
            }}
        >
            <label htmlFor="sh-note" className="sh-field-label">
                G&apos;oyangizni yozing, varaqda paydo bo&apos;ladi
            </label>
            <div className="sh-field">
                <input
                    id="sh-note"
                    value={note}
                    maxLength={NOTE_LIMIT}
                    autoComplete="off"
                    placeholder="Mening g'oyam…"
                    onChange={(event) => {
                        writeQogoz(event.target.value);
                        saveIdeaNote(event.target.value);
                    }}
                />
                <button type="submit" aria-label="Uchirish">
                    <ArrowRight className="size-4" strokeWidth={2.2} />
                </button>
            </div>
            <p className="sh-hint">Yozganingiz hech qayerga yuborilmaydi, faqat shu qurilmada turadi.</p>
        </form>
    );
}

export function SoundButton() {
    const [isOn, setIsOn] = useState(false);

    useEffect(() => (isOn ? playPaper() : undefined), [isOn]);

    const Glyph = isOn ? Volume2 : VolumeX;
    return (
        <button type="button" data-on={isOn || undefined} className="sh-chip mt-5" onClick={() => setIsOn((value) => !value)}>
            <Glyph className="size-4" strokeWidth={1.9} />
            {isOn ? "Tovushni o'chirish" : "Tovushni yoqish"}
        </button>
    );
}

/** Yakun: har qush — bitta g'oya. Odam g'oya yozgan bo'lsa, o'shanisi formaga tayyor turadi. */
export function LastWord() {
    const idea = useNote().trim();
    return (
        <div className="sh-last">
            <p>
                Har bir qush bitta g&apos;oya. {idea ? <b>{idea}</b> : "Navbat siznikiga."}
            </p>
            <Link href={FORM} className="sh-go">
                {idea ? "Shu g'oyani yuborish" : "Tashabbus bildirish"}
                <ArrowRight className="size-4" strokeWidth={2} />
            </Link>
        </div>
    );
}
