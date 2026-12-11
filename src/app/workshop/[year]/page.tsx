import ArchiveContent from "./ArchiveContent";
import { notFound, redirect } from "next/navigation";
import { workshopArchives } from "@/lib/cms/defaults";
import { customPages, getPublished, movedPage } from "@/lib/cms/content";
import PublicContentPage from "@/components/cms/PublicContentPage";
import type { Metadata } from "next";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { year } = await params;
    const page = customPages(await getPublished()).find(page => page.kind === "workshop" && page.slug === year);
    return page ? { title: page.content.title, description: page.content.summary } : {};
}


export default async function WorkshopYear({
    params,
}: {
    params: Promise<{ year: string }>;
}) {
    const { year } = await params;
    const moved = await movedPage("workshop", year);
    if (moved) redirect(moved);
    const published = await getPublished();
    const page = customPages(published).find(page => page.kind === "workshop" && page.slug === year);
    if (page) return <PublicContentPage page={page} />;
    const archive = workshopArchives(published);
    const workshops = Object.hasOwn(archive, year) ? archive[year as keyof typeof archive] : undefined;

    if (!workshops || workshops.length === 0) {
        notFound();
    }

    return <ArchiveContent workshops={workshops} year={year} />;
}
