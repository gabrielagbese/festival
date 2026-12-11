import GalleryPageView from "./GalleryPageView";
import { getPublished } from "@/lib/cms/content";

export default async function GalleryPage() {
    return <GalleryPageView published={await getPublished()} />;
}
