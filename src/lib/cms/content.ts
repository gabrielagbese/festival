import { cache } from "react";
import { unstable_cache } from "next/cache";
import { builtinEntries, builtinTemplate, mergeDefaults, type PublishedDocuments } from "./defaults";
import { newPageContent, pageKind, pageLabels, pagePath, type EditorEntry, type PublicPage } from "./model";
import { publicationBackup, readPublication, readSnapshot, storageMode } from "./storage";

export const publishedTag = "festival-cms-published";
const cachedPublished = unstable_cache(readPublication, [publishedTag, "sql-v2"], { tags: [publishedTag], revalidate: 60 });
const publication = cache(async () => {
    try {
        return storageMode() === "blob" ? await cachedPublished() : await readPublication();
    } catch (error) {
        console.error("CMS publication storage unavailable. Trying the last published backup.", error);
        const backup = await publicationBackup();
        if (backup) return backup;
        throw error;
    }
});

export const getPublished = cache(async () => (await publication()).documents);

export async function movedPage(kind: PublicPage["kind"], slug: string) {
    const { redirects, documents } = await publication();
    const target = redirects[`${kind}:${slug}`];
    if (target && Object.hasOwn(documents, target)) return pagePath(kind, target.split(":")[1]);
}

export function customPages(published: PublishedDocuments): PublicPage[] {
    return Object.entries(published).flatMap(([id, content]) => {
        const [type, slug] = id.split(":");
        const kind = pageKind.safeParse(type);
        return kind.success && slug
            ? [{ kind: kind.data, slug, content: mergeDefaults(newPageContent, content) as PublicPage["content"] }]
            : [];
    });
}

export async function getEditorWorkspace() {
    const { documents, revisions } = await readSnapshot();
    const entries: EditorEntry[] = builtinEntries.map(entry => {
        const document = documents[entry.id];
        return {
            ...entry,
            value: mergeDefaults(builtinTemplate(entry.id), document?.draft),
            template: builtinTemplate(entry.id),
            revision: revisions[entry.id] ?? "",
            live: true,
            hasDraft: !!document && JSON.stringify(document.draft) !== JSON.stringify(document.published),
        };
    });
    for (const [id, document] of Object.entries(documents)) {
        const [type, slug] = id.split(":");
        const kind = pageKind.safeParse(type);
        if (!kind.success || !slug) continue;
        const draft = mergeDefaults(newPageContent, document.draft) as PublicPage["content"];
        entries.push({
            id, kind: kind.data, slug, group: "Custom pages",
            label: draft.title.trim() || `${pageLabels[kind.data]} · ${slug}`,
            href: pagePath(kind.data, slug),
            value: draft, revision: revisions[id],
            template: newPageContent,
            live: document.published !== undefined,
            hasDraft: JSON.stringify(document.draft) !== JSON.stringify(document.published),
        });
    }
    return { entries };
}
