import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { cmsOrigin, requireCmsSession } from "@/lib/cms/auth";
import { publishedTag } from "@/lib/cms/content";
import { builtinEntries, builtinTemplate, isBuiltin, validBuiltinContent } from "@/lib/cms/defaults";
import { pageContent, pageId, pageIdentity, pagePath, type ContentValue } from "@/lib/cms/model";
import { writeDocument } from "@/lib/cms/storage";
import { cmsFailure, cmsJson } from "@/lib/cms/http";
import { HttpError } from "@/lib/ticketing/http";

const saveRequest = z.object({
    revision: z.string().max(64),
    action: z.enum(["draft", "publish", "unpublish"]),
    id: z.string().max(120),
    kind: z.string().optional(),
    slug: z.string().optional(),
    value: z.unknown(),
});

export async function PUT(request: Request) {
    try {
        cmsOrigin(request);
        await requireCmsSession();
        const input = saveRequest.parse(await cmsJson(request, 1024 * 1024));
        let draft: ContentValue;
        if (isBuiltin(input.id)) {
            if (input.action === "unpublish") throw new HttpError("Built-in pages stay published.");
            if (!validBuiltinContent(input.value, [builtinTemplate(input.id)], input.id)) {
                throw new HttpError("Check the content fields and image or link addresses.");
            }
            draft = input.value;
        } else {
            const { kind, slug } = pageIdentity.parse(input);
            const href = pagePath(kind, slug);
            if (input.id !== pageId(kind, slug) || builtinEntries.some(entry => entry.href === href) ||
                href === "/festival/2026" || href === "/workshop/2022") {
                throw new HttpError("That URL is already in use.");
            }
            const page = pageContent.parse(input.value);
            if (input.action === "publish") {
                if (!page.title.trim()) throw new HttpError("Enter a page title before publishing.");
                if (Boolean(page.ctaLabel.trim()) !== Boolean(page.ctaHref.trim())) {
                    throw new HttpError("Enter both a button label and a button link, or leave both empty.");
                }
            }
            draft = page;
        }

        const saved = await writeDocument(input.id, input.revision, current => {
            if (input.action === "unpublish") {
                if (!current?.published) throw new HttpError("Publish the page before unpublishing it.");
                return { draft, draftAt: new Date().toISOString() };
            }
            const now = new Date().toISOString();
            return input.action === "publish"
                ? { draft, published: draft, draftAt: now, publishedAt: now }
                : { ...current, draft, draftAt: now };
        });
        if (input.action !== "draft") {
            revalidateTag(publishedTag, { expire: 0 });
            revalidatePath("/", "layout");
        }
        return Response.json({
            revision: saved.revision,
            live: isBuiltin(input.id) || saved.document.published !== undefined,
            hasDraft: saved.document.draftAt !== saved.document.publishedAt,
        });
    } catch (error) {
        return cmsFailure(error);
    }
}
