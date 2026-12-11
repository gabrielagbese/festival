import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { cmsOrigin, requireCmsSession } from "@/lib/cms/auth";
import { publishedTag } from "@/lib/cms/content";
import { builtinEntries, builtinTemplate, isBuiltin, mergeDefaults, validBuiltinContent } from "@/lib/cms/defaults";
import { newPageContent, pageContent, pageId, pageIdentity, pagePath, validEventDate, type ContentValue } from "@/lib/cms/model";
import { changeAddress, readHistory, refreshPublicationBackup, writeDocument } from "@/lib/cms/storage";
import { cmsFailure, cmsJson } from "@/lib/cms/http";
import { HttpError } from "@/lib/ticketing/http";

const saveRequest = z.object({
    revision: z.string().max(64),
    action: z.enum(["draft", "publish", "unpublish", "restore", "rename", "delete"]),
    id: z.string().max(120),
    kind: z.string().optional(),
    slug: z.string().optional(),
    target: z.string().optional(),
    version: z.string().optional(),
    value: z.unknown().optional(),
});

async function publicationChanged() {
    revalidateTag(publishedTag, { expire: 0 });
    revalidatePath("/", "layout");
    try {
        await refreshPublicationBackup();
    } catch (error) {
        console.error("CMS publication succeeded but its backup failed.", error);
        return "Published changes are live. The recovery backup could not be refreshed.";
    }
}

function builtinDraft(id: Parameters<typeof builtinTemplate>[0], value: unknown, live: boolean) {
    const template = builtinTemplate(id);
    const migrated = mergeDefaults(template, value as ContentValue);
    if (!validBuiltinContent(migrated, [template], id)) {
        throw new HttpError("Check the content fields and image or link addresses.");
    }
    if (live && id.startsWith("archive:workshop:")) {
        const items = migrated as { id: string; date: string; title: string }[];
        if (!items.length) throw new HttpError("Keep at least one workshop in this archive.");
        if (items.some(item => !item.id.trim() || !item.title.trim() || !validEventDate(item.date)) ||
            new Set(items.map(item => item.id)).size !== items.length) {
            throw new HttpError("Each workshop needs a unique ID, title, and valid event date.");
        }
    }
    if (live && migrated && typeof migrated === "object" && !Array.isArray(migrated)) {
        for (const key of ["title", "heroTitle"]) {
            const title = migrated[key];
            if (typeof title === "string" && !title.trim()) throw new HttpError("Enter a title before publishing.");
        }
        for (const key of ["date", "eventDate"]) {
            const date = migrated[key];
            if (typeof date === "string" && date && !validEventDate(date)) {
                throw new HttpError("Enter the event date as YYYY-MM-DD or a timestamp.");
            }
        }
    }
    return migrated;
}

export async function GET(request: Request) {
    try {
        await requireCmsSession();
        const id = z.string().min(1).max(120).parse(new URL(request.url).searchParams.get("id"));
        return Response.json({ versions: await readHistory(id) });
    } catch (error) {
        return cmsFailure(error);
    }
}

export async function PUT(request: Request) {
    try {
        cmsOrigin(request);
        await requireCmsSession();
        const input = saveRequest.parse(await cmsJson(request, 1024 * 1024));
        const builtin = isBuiltin(input.id);
        if (builtin && ["delete", "rename", "unpublish"].includes(input.action)) {
            throw new HttpError("This built-in page needs to keep its public address.");
        }
        if (!builtin) {
            const { kind, slug } = pageIdentity.parse(input);
            const href = pagePath(kind, slug);
            if (input.id !== pageId(kind, slug) || builtinEntries.some(entry => entry.href === href) ||
                href === "/festival/2026" || href === "/workshop/2022") {
                throw new HttpError("That URL is already in use.");
            }
        }
        if (input.action === "rename" || input.action === "delete") {
            let target: string | undefined;
            if (input.action === "rename") {
                const { kind, slug } = pageIdentity.parse({ kind: input.kind, slug: input.target });
                const href = pagePath(kind, slug);
                if (builtinEntries.some(entry => entry.href === href) || href === "/festival/2026" || href === "/workshop/2022") {
                    throw new HttpError("That URL is already in use.");
                }
                target = pageId(kind, slug);
            }
            const { revision, document } = await changeAddress(input.id, input.revision, target);
            return Response.json({ revision, live: document.published !== undefined, warning: await publicationChanged() });
        }

        let raw = input.value;
        if (input.action === "restore") {
            const entry = (await readHistory(input.id)).find(version => version.version === input.version);
            if (!entry) throw new HttpError("That version is unavailable.", 404);
            raw = entry.value;
        }
        if (raw === undefined) throw new HttpError("Page content is required.");
        const publishing = input.action === "publish";
        let draft: ContentValue;
        if (isBuiltin(input.id)) {
            draft = builtinDraft(input.id, raw, publishing);
        } else {
            const page = pageContent.parse(mergeDefaults(newPageContent, raw as ContentValue));
            if (publishing) {
                if (!page.title.trim()) throw new HttpError("Enter a page title before publishing.");
                if (Boolean(page.ctaLabel.trim()) !== Boolean(page.ctaHref.trim())) {
                    throw new HttpError("Enter both a button label and a button link, or leave both empty.");
                }
                if (page.date && !validEventDate(page.date)) throw new HttpError("Enter the event date as YYYY-MM-DD or a timestamp.");
                if (page.gallery.some(photo => !photo.image) || page.sponsors.some(sponsor => !sponsor.name.trim() || !sponsor.logo)) {
                    throw new HttpError("Complete the gallery and sponsor entries or remove empty rows.");
                }
            }
            draft = page;
        }

        const publicChange = publishing || input.action === "unpublish";
        const saved = await writeDocument(input.id, input.revision, current => {
            const now = new Date().toISOString();
            if (input.action === "unpublish") {
                if (current?.published === undefined) throw new HttpError("Publish the page before unpublishing it.");
                return { draft, draftAt: now };
            }
            return publishing
                ? { draft, published: draft, draftAt: now, publishedAt: now }
                : { ...current, draft, draftAt: now };
        }, publicChange);
        return Response.json({
            revision: saved.revision, value: saved.document.draft,
            live: builtin || saved.document.published !== undefined,
            hasDraft: JSON.stringify(saved.document.draft) !== JSON.stringify(saved.document.published),
            warning: publicChange ? await publicationChanged() : undefined,
        });
    } catch (error) {
        return cmsFailure(error);
    }
}
