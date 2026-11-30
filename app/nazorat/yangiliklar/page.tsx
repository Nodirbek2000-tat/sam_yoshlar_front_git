import { Pager, pageParam } from "@/components/pager";
import { NewsManager, type PanelNews } from "@/components/panel/news-manager";
import { getReference } from "@/lib/api";
import { panelFetch } from "@/lib/panel";

export default async function PanelNewsPage({ searchParams }: PageProps<"/nazorat/yangiliklar">) {
    const params = await searchParams;
    const current = pageParam(params.sahifa);

    const [data, reference] = await Promise.all([
        panelFetch<{ count: number; page?: number; pages?: number; results: PanelNews[] }>(
            current > 1 ? `/news/?page=${current}` : "/news/",
        ),
        getReference(),
    ]);

    return (
        <>
            <NewsManager news={data.results} total={data.count} categories={reference.news_categories} />
            <Pager
                page={data.page ?? current}
                pages={data.pages ?? 1}
                href={(next) => (next > 1 ? `/nazorat/yangiliklar?sahifa=${next}` : "/nazorat/yangiliklar")}
            />
        </>
    );
}
