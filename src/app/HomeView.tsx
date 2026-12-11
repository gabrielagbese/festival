import HomeContent from "./HomeContent";
import { customPages } from "@/lib/cms/content";
import { festivalArchives, homePageData, type PublishedDocuments } from "@/lib/cms/defaults";
import { pagePath } from "@/lib/cms/model";

export default function HomeView({ published }: { published: PublishedDocuments }) {
    const archived = Object.entries(festivalArchives(published)).map(([year, festival]) => ({
        href: `/festival/${year}`,
        thumbnail: festival.thumbnail,
        title: festival.title,
        brief: festival.brief, date: festival.date,
    }));
    const newFestivals = customPages(published)
        .filter(page => page.kind === "festival")
        .map(({ kind, slug, content }) => ({
            href: pagePath(kind, slug),
            thumbnail: content.image,
            title: content.title,
            brief: content.summary, date: content.date,
        }));
    return <HomeContent homeData={homePageData(published)} editions={[...archived, ...newFestivals]} />;
}
