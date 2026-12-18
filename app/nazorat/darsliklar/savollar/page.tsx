import { LessonQuestionsView } from "@/components/panel/lesson-questions";
import { LessonTabs } from "@/components/panel/lesson-tabs";
import { panelFetch } from "@/lib/panel";
import type { PanelLessonQuestions } from "@/lib/types";

export const metadata = { title: "Darsliklar: savollar va natijalar" };

export default async function PanelLessonQuestionsPage() {
    const data = await panelFetch<PanelLessonQuestions>("/darsliklar/savollar/");

    return (
        <>
            <LessonTabs active="savollar" />
            <LessonQuestionsView data={data} />
        </>
    );
}
