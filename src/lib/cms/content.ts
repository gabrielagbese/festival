import { cache } from "react";
import { unstable_cache } from "next/cache";
import { builtinEntries, builtinTemplate, type PublishedDocuments } from "./defaults";
import { newPageContent, pageKind, pageLabels, pagePath, type EditorEntry, type PublicPage } from "./model";
import { readSnapshot, storageMode } from "./storage";

export const publishedTag = "festival-cms-published";

async function readPublished(): Promise<PublishedDocuments> {
    const { documents } = await readSnapshot();
    return Object.fromEntries(
        Object.entries(documents).flatMap(([id, document]) =>
            document.published === undefined ? [] : [[id, document.published]],
        ),
    );
}

const cachedPublished = unstable_cache(readPublished, [publishedTag], { tags: [publishedTag], revalidate: 60 });

export const getPublished = cache(async () => {
    try {
        return storageMode() === "blob" ? await cachedPublished() : await readPublished();
    } catch (error) {
        console.error("Could not read published CMS content.", error instanceof Error ? error.name : "");
        return {};
    }
});

export function customPages(published: PublishedDocuments): PublicPage[] {
    return Object.entries(published).flatMap(([id, content]) => {
        const [type, slug] = id.split(":");
        const kind = pageKind.safeParse(type);
        return kind.success && slug
            ? [{ kind: kind.data, slug, content: content as PublicPage["content"] }]
            : [];
    });
}

export async function getEditorWorkspace() {
    const { documents, revision } = await readSnapshot();
    const entries: EditorEntry[] = builtinEntries.map(entry => {
        const document = documents[entry.id];
        return {
            ...entry,
            value: document?.draft ?? builtinTemplate(entry.id),
            template: builtinTemplate(entry.id),
            live: true,
            hasDraft: !!document && document.draftAt !== document.publishedAt,
        };
    });
    for (const [id, document] of Object.entries(documents)) {
        const [type, slug] = id.split(":");
        const kind = pageKind.safeParse(type);
        if (!kind.success || !slug) continue;
        const draft = document.draft as PublicPage["content"];
        entries.push({
            id, kind: kind.data, slug, group: "Custom pages",
            label: draft.title.trim() || `${pageLabels[kind.data]} · ${slug}`,
            href: pagePath(kind.data, slug),
            value: draft,
            template: newPageContent,
            live: document.published !== undefined,
            hasDraft: document.draftAt !== document.publishedAt || document.published === undefined,
        });
    }
    return { entries, revision };
}
