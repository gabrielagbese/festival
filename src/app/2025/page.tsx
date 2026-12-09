import EditionContent from "./EditionContent";
import { getPublished } from "@/lib/cms/content";
import { builtinContent } from "@/lib/cms/defaults";

export default async function CavicFestival2025() {
    return <EditionContent festivalData={builtinContent(await getPublished(), "edition:2025")} />;
}
