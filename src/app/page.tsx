import HomeContent from "./HomeContent";
import { customPages, getPublished } from "@/lib/cms/content";
import { festivalArchives, homePageData } from "@/lib/cms/defaults";
import { pagePath } from "@/lib/cms/model";

export default async function Home() {
    const published = await getPublished();
    const archived = Object.entries(festivalArchives(published)).map(([year, festival]) => ({
        href: `/festival/${year}`,
        thumbnail: festival.thumbnail,
        title: festival.title,
        brief: festival.brief,
    }));
    const newFestivals = customPages(published)
        .filter(page => page.kind === "festival")
        .map(({ kind, slug, content }) => ({
            href: pagePath(kind, slug),
            thumbnail: content.image,
            title: content.title,
            brief: content.summary,
        }));
    return <HomeContent homeData={homePageData(published)} editions={[...archived, ...newFestivals]} />;
}
