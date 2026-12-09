import EditionContent from "./EditionContent";
import { getPublished } from "@/lib/cms/content";
import { builtinContent } from "@/lib/cms/defaults";

export default async function Workshop2026() {
    return <EditionContent workshopData={builtinContent(await getPublished(), "edition:workshop:2026")} />;
}
