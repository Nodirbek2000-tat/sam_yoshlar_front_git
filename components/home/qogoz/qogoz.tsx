import { Caveat } from "next/font/google";
import type { ReactNode } from "react";

import { IdeaSheet, LastWord, SoundButton } from "./qogoz-client";

import "./qogoz.css";

/**
 * Koinotdan Samarqandga tushish: bulutlar ostidagi bitta g'oyaning yo'li.
 *
 * Olti sahnada: varaqqa yoziladi, qushga aylanadi, ipak ustidan uchadi, oltin
 * sharcha dumalaydi, tut daraxti o'sadi va qushlar osmonga nomni yozadi.
 * Sahnalarni `engine/world.ts` chizadi, bu yerda faqat matn: sahna ochilmasa
 * ham bo'lim oddiy o'qiladi.
 */

/** Varaqdagi yozuv qo'lda yozilgandek chiqishi uchun. Faqat shu bo'limda, oldindan yuklanmaydi */
const hand = Caveat({ variable: "--font-hand", subsets: ["latin", "latin-ext"], display: "swap", preload: false });

function Scene({ name, children }: { name: string; children: ReactNode }) {
    return (
        <section data-qogoz-scene={name} className="sh-scene">
            <div className="container-page sh-view">{children}</div>
        </section>
    );
}

function Card({ step, title, text, children }: { step: string; title: string; text: string; children?: ReactNode }) {
    return (
        <div data-fx="rise" className="sh-card">
            <p className="sh-step">{step}</p>
            <h3 className="sh-title">{title}</h3>
            <p className="sh-text">{text}</p>
            {children}
        </div>
    );
}

export function Qogoz() {
    return (
        <>
            <section data-osmon-scene="tushish" className="sh-lead">
                <div className="container-page sh-lead-view">
                    <h2 data-fx="heading" className="os-hero-title">
                        Endi bulutlar ostiga tushamiz
                    </h2>
                    <p data-fx="rise" className="os-lead mx-auto mt-6 max-w-xl text-text!">
                        U yerda Zarafshon bo&apos;yi, tog&apos;lar va bitta oppoq varaq bor. Hammasi shu varaqdan boshlanadi.
                    </p>
                </div>
            </section>

            <div data-qogoz id="samarqand" className={`${hand.variable} sh`}>
                <Scene name="qogoz">
                    <Card
                        step="Qog'oz"
                        title="Hammasi bir varaqdan boshlanadi"
                        text="Samarqand qog'ozi VIII asrdan mashhur. Konigilda uni bugun ham tut po'stlog'idan qo'lda tayyorlashadi."
                    >
                        <IdeaSheet />
                    </Card>
                </Scene>
                <Scene name="qush">
                    <Card
                        step="Qush"
                        title="G'oya qanot chiqaradi"
                        text="Yozilgan varaq buklanib qushga aylanadi. Aytilgan g'oya ham shunday: endi u joyida turmaydi."
                    >
                        <SoundButton />
                    </Card>
                </Scene>
                <Scene name="ipak">
                    <Card
                        step="Ipak"
                        title="Ipak yo'li ustidan"
                        text="Bir vaqtlar karvonlar Samarqanddan o'tib, mol bilan birga fikr ham tashigan. Matoga tegib ko'ring, u to'lqinlanadi."
                    />
                </Scene>
                <Scene name="sharcha">
                    <Card
                        step="Sharcha"
                        title="Bitta turtki yetadi"
                        text="Sharcha dumalagan sari fonuslar yonadi, charxpalak aylanadi. Bitta ovoz ham ishni shunday joyidan qo'zg'atadi."
                    />
                </Scene>
                <Scene name="daraxt">
                    <Card
                        step="Daraxt"
                        title="Ovozlar uni o'stiradi"
                        text="Urug'dan tut daraxti ko'tariladi. Bahor, yoz, kuz va qish o'tadi, daraxt esa yana ko'karadi."
                    />
                </Scene>
                <section data-qogoz-scene="nom" className="sh-scene sh-name">
                    <div className="container-page sh-view">
                        <LastWord />
                    </div>
                </section>
            </div>
        </>
    );
}
