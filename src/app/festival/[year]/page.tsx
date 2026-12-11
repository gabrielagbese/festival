import ArchiveContent from "./ArchiveContent";
import { notFound, redirect } from "next/navigation";
import { festivalArchives } from "@/lib/cms/defaults";
import { customPages, getPublished, movedPage } from "@/lib/cms/content";
import PublicContentPage from "@/components/cms/PublicContentPage";
import type { Metadata } from "next";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { year } = await params;
    const page = customPages(await getPublished()).find(page => page.kind === "festival" && page.slug === year);
    return page ? { title: page.content.title, description: page.content.summary } : {};
}

export default async function Festival({
    params,
}: {
    params: Promise<{ year: string }>;
}) {
    const { year } = await params;
    if (year === "2026") redirect("/2026");
    const moved = await movedPage("festival", year);
    if (moved) redirect(moved);
    const published = await getPublished();
    const page = customPages(published).find(page => page.kind === "festival" && page.slug === year);
    if (page) return <PublicContentPage page={page} />;
    const archive = festivalArchives(published);
    const festival = Object.hasOwn(archive, year) ? archive[year as keyof typeof archive] : undefined;

    if (!festival) {
        notFound();
    }

    return <ArchiveContent festival={festival} year={year} />;
}
