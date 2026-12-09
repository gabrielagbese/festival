import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicContentPage from "@/components/cms/PublicContentPage";
import { customPages, getPublished } from "@/lib/cms/content";

type Props = { params: Promise<{ promoYear: string }> };

async function findPromo({ params }: Props) {
    const { promoYear } = await params;
    if (!/^20\d{2}$/.test(promoYear)) notFound();
    const page = customPages(await getPublished()).find(page => page.kind === "promo" && page.slug === promoYear);
    if (!page) notFound();
    return page;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const { content } = await findPromo(props);
    return { title: content.title, description: content.summary };
}

export default async function PromoPage(props: Props) {
    return <PublicContentPage page={await findPromo(props)} />;
}
