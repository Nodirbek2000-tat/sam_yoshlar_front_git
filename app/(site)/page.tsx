import type { Metadata } from "next";

import { DirectionList } from "@/components/home/direction-list";
import { FundedStartups } from "@/components/home/funded-startups";
import { HomeFx } from "@/components/home/home-fx";
import { Businesses, Feed, Offers, Peers, Rating, Startups } from "@/components/home/lists";
import { OsmonMap } from "@/components/home/osmon/osmon-map";
import { OsmonStage } from "@/components/home/osmon/osmon-stage";
import { Qogoz } from "@/components/home/qogoz/qogoz";
import { ScrollScenes } from "@/components/home/scroll-scenes";
import { Call, Hero, Journey, Numbers, Purpose, Sections, type NumberStep } from "@/components/home/story";
import { JsonLd } from "@/components/seo/json-ld";
import { getDirections, getDistrictMap, getFundedStartups, getOverview } from "@/lib/api";
import { organizationSchema, websiteSchema } from "@/lib/seo";
import type { Overview } from "@/lib/types";

import "@/components/home/home.css";

/**
 * Bosh sahifa — «Samarqand koinotdan».
 *
 * Sahifa ortida bitta 3D sahna turadi, bo'limlar esa sayohat bekatlari:
 *
 *   Ochilish      tungi Yer, kamera Samarqand chiroqlariga tushadi
 *   Mablag'       kometa ostida mablag' olgan startaplar
 *   Xarita        tumanlar — yulduz zarralaridan
 *   Maqsad        Yerdan koinotga sakrash, halqali sayyora
 *   Raqamlarda    raqamlar yulduzlardan yig'ilgan shakllar bilan
 *   Yo'nalishlar  har yo'nalish — alohida sayyora
 *   Yo'l          to'rt qadamda yulduz tug'iladi
 *   Bo'limlar     sakkiz qo'lli galaktika
 *   …jonli ma'lumotlar yulduz yomg'iri ostida
 *   Samarqand     bulutlar ostiga tushish: qog'oz varaq, qush, ipak, daraxt, nom
 *   Chaqiriq      yana tepaga — Samarqandda tong otadi.
 *
 * Matn va havolalar serverda chiziladi (qidiruv tizimlari hammasini ko'radi),
 * 3D kod esa sahifa ochilib bo'lgach yuklanadi (`components/home/osmon`).
 */

/** Bosh sahifaning asosiy manzili — `?utm=...` bilan ochilsa ham bitta sahifa. */
export const metadata: Metadata = {
    alternates: { canonical: "/" },
};

/** «Raqamlarda» — har qadamda raqam va shakl almashadi. Nol bo'lgan ko'rsatkich ko'rsatilmaydi. */
function numberSteps(stats: Overview["stats"] | undefined, directions: number): NumberStep[] {
    if (!stats) return [];
    const steps: NumberStep[] = [
        {
            label: "Hamjamiyat",
            value: stats.users ?? 0,
            unit: "yosh ro'yxatdan o'tgan",
            text: "Samarqand viloyatining shahar va tumanlaridan. Ro'yxatdan o'tish Telegram bot orqali bir daqiqa oladi.",
            shape: "kurra",
        },
        {
            label: "Tashabbuslar",
            value: stats.initiatives,
            unit: "tashabbus bildirilgan",
            text: `${directions || 14} yo'nalish bo'yicha — ekologiyadan sun'iy intellektgacha. Har biri ochiq muhokamada.`,
            shape: "gul",
        },
        {
            label: "Ovozlar",
            value: stats.votes,
            unit: "ovoz berilgan",
            text: "Ovoz — tashabbusning kuchi. Reytingni yoshlarning o'zi belgilaydi.",
            shape: "belgi",
        },
        {
            label: "Yechimlar",
            value: stats.solutions,
            unit: "yechim taklif etilgan",
            text: `${stats.problems} ta tashkilot muammosiga yoshlar yozgan javoblar. Ma'qul kelgan muallif bilan tashkilot o'zi bog'lanadi.`,
            shape: "chiroq",
        },
    ];
    return steps.filter((step) => step.value > 0);
}

export default async function HomePage() {
    const [data, directions, funded, districts] = await Promise.all([
        getOverview().catch((): Overview | null => null),
        getDirections().catch(() => []),
        getFundedStartups().catch(() => null),
        getDistrictMap().catch(() => null),
    ]);

    const ideas = data?.top_initiatives ?? [];
    const steps = numberSteps(data?.stats, directions.length);
    const hasFunded = Boolean(funded?.results.length);
    const hasNumbers = steps.length > 1;
    const hasDirections = directions.length > 0;

    // Tartib raqami: ma'lumoti yo'q bo'lim tushib qolsa, raqamlar uzilmaydi
    const order = [
        "maqsad",
        hasNumbers && "raqamlar",
        hasDirections && "yonalishlar",
        "yol",
        "bolimlar",
        ideas.length > 0 && "reyting",
        "yangiliklar",
        "elonlar",
        "tengdoshlar",
        "tadbirkorlar",
        "startaplar",
    ].filter(Boolean);
    const no = (key: string) => order.indexOf(key) + 1;

    return (
        <HomeFx>
            {/* Google uchun: kim ekanimiz va sayt nomi */}
            <JsonLd data={organizationSchema()} />
            <JsonLd data={websiteSchema()} />

            <OsmonStage districts={districts?.districts ?? []} />
            <ScrollScenes />

            <Hero stats={data?.stats} />
            {funded && hasFunded && (
                <div data-osmon-scene="mablag" className="os-funded">
                    <FundedStartups data={funded} />
                </div>
            )}
            <OsmonMap data={districts} />
            <Purpose n={no("maqsad")} />
            {hasNumbers && <Numbers n={no("raqamlar")} steps={steps} />}
            {hasDirections && <DirectionList n={no("yonalishlar")} directions={directions} />}
            <Journey n={no("yol")} />
            <Sections n={no("bolimlar")} />

            <div data-osmon-scene="royxat" className="os-lists">
                {ideas.length > 0 && <Rating n={no("reyting")} ideas={ideas} />}
                <Feed n={no("yangiliklar")} data={data} />
                <Offers n={no("elonlar")} items={data?.announcements} />
                <Peers n={no("tengdoshlar")} peers={data?.peers} />
                <Businesses n={no("tadbirkorlar")} items={data?.businesses} />
                <Startups n={no("startaplar")} items={data?.startups} />
            </div>

            <Qogoz />
            <Call />
        </HomeFx>
    );
}
