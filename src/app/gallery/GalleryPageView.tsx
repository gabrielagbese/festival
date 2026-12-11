import GalleryContent from "./GalleryContent";
import { customPages } from "@/lib/cms/content";
import { builtinContent, festivalArchives, homePageData, workshopArchives, type PublishedDocuments } from "@/lib/cms/defaults";

export default function GalleryPageView({ published }: { published: PublishedDocuments }) {
    const poster = builtinContent(published, "edition:2026").poster;
    return <GalleryContent festivalsData={festivalArchives(published)}
        homeData={homePageData(published)} workshopsData={workshopArchives(published)}
        customPages={customPages(published)} currentWorkshop={builtinContent(published, "edition:workshop:2026")}
        currentPoster={poster === "/2026-festival-poster.jpg" ? "/2026-festival-flyer.png" : poster} />;
}
