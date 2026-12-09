import GalleryContent from "./GalleryContent";
import { getPublished } from "@/lib/cms/content";
import { builtinContent, festivalArchives, homePageData, workshopArchives } from "@/lib/cms/defaults";

export default async function GalleryPage() {
    const published = await getPublished();
    const poster = builtinContent(published, "edition:2026").poster;
    return <GalleryContent festivalsData={festivalArchives(published)}
        homeData={homePageData(published)} workshopsData={workshopArchives(published)}
        currentPoster={poster === "/2026-festival-poster.jpg" ? "/2026-festival-flyer.png" : poster} />;
}
