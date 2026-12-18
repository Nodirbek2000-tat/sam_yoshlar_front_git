import { LessonTabs } from "@/components/panel/lesson-tabs";
import { LessonsPanel } from "@/components/panel/lessons-panel";
import { panelFetch } from "@/lib/panel";
import type { PanelLessonData } from "@/lib/types";

export const metadata = { title: "Startap darsliklari" };

export default async function PanelLessonsPage() {
    const data = await panelFetch<PanelLessonData>("/darsliklar/");

    return (
        <>
            <LessonTabs active="darslar" />
            <LessonsPanel data={data} />
        </>
    );
}
