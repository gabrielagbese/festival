import EditionContent from "./EditionContent";
import { getPublished } from "@/lib/cms/content";
import { builtinContent } from "@/lib/cms/defaults";

export default async function Festival2026() {
    return <EditionContent content={builtinContent(await getPublished(), "edition:2026")} />;
}
