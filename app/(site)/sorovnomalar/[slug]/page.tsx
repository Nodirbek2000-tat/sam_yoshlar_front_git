import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ContestBoard } from "@/components/polls/contest-board";
import { PollBoard } from "@/components/polls/poll-board";
import { isSimplePoll, optionsNoun } from "@/components/polls/poll-ui";
import { SimpleBoard } from "@/components/polls/simple-board";
import { ApiError, getPoll } from "@/lib/api";
import { shareMetadata } from "@/lib/seo";

/**
 * Sahifa keshdan beriladi (30 soniya); sonlar esa brauzerda jonli
 * yangilanadi — kim ovoz bergani ham shu yerda so'raladi.
 */
export const revalidate = 30;

export async function generateStaticParams() {
    return [];
}

export async function generateMetadata({
    params,
}: PageProps<"/sorovnomalar/[slug]">): Promise<Metadata> {
    try {
        const poll = await getPoll((await params).slug);
        return shareMetadata({
            title: poll.title,
            description:
                poll.description ||
                (poll.is_closed
                    ? `${poll.options_count} ${optionsNoun(poll)}. Ovoz berish yakunlangan — natijalarni ko'ring.`
                    : `${poll.options_count} ${optionsNoun(poll)}. Ovoz bering — natijalar har bir ovoz bilan yangilanadi.`),
            // Faqat muqova: nomzod surati «peshqadam» bo'lib ko'rinib qolmasin
            image: poll.image,
            path: `/sorovnomalar/${poll.slug}`,
        });
    } catch {
        return { title: "So'rovnoma" };
    }
}

export default async function PollPage({ params }: PageProps<"/sorovnomalar/[slug]">) {
    const { slug } = await params;

    let poll;
    try {
        poll = await getPoll(slug);
    } catch (error) {
        // Faqat haqiqatan yo'q bo'lsa 404 — server bir lahza xato bersa,
        // «topilmadi» sahifasi keshga tushib qolmasin
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }

    // Oddiy so'rovnoma — savol va variantlar
    if (isSimplePoll(poll)) return <SimpleBoard initial={poll} />;
    // Yo'nalishli (nominatsiyali) so'rovnoma — yetakchilar tanlovi ko'rinishi
    return poll.categories?.length ? <ContestBoard initial={poll} /> : <PollBoard initial={poll} />;
}
