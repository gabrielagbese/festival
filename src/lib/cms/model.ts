import { z } from "zod";

export type ContentValue =
    | string
    | number
    | boolean
    | null
    | ContentValue[]
    | { [key: string]: ContentValue };

export const pageKinds = ["promo", "festival", "workshop"] as const;
export const pageKind = z.enum(pageKinds);
export type PageKind = z.infer<typeof pageKind>;

export const pageLabels: Record<PageKind, string> = {
    promo: "Year promotion",
    festival: "Festival",
    workshop: "Workshop",
};

export function pagePath(kind: PageKind, slug: string) {
    return kind === "promo" ? `/${slug}` : `/${kind}/${slug}`;
}

export function pageId(kind: PageKind, slug: string) {
    return `${kind}:${slug}`;
}

export function isLink(value: string) {
    return /^\/(?![\/\\])[^\\\s]*$/.test(value) || /^#[\w-]+$/.test(value) || isHttps(value);
}

function isHttps(value: string) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password &&
            !url.port;
    } catch {
        return false;
    }
}

export function isImage(value: string) {
    return value.startsWith("/") && /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(value) && isLink(value);
}

const imagePath = z.string().max(2000).refine(value => !value || isImage(value), {
    message: "Upload an image or enter a site image path.",
});
const text = z.string().max(12000);

export function validEventDate(value: string) {
    return /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value) &&
        Number.isFinite(Date.parse(value)) && new Date(value.slice(0, 10)).toISOString().slice(0, 10) === value.slice(0, 10);
}
const line = z.string().max(240);
const link = z.string().max(2000).refine(value => !value || isLink(value), {
    message: "Enter a site path or an HTTPS link.",
});

export const pageContent = z.object({
    title: line,
    summary: text,
    image: imagePath,
    imageAlt: line,
    date: line,
    location: line,
    ctaLabel: line,
    ctaHref: link,
    sections: z.array(z.object({ title: line, body: text })).max(30),
    gallery: z.array(z.object({ image: imagePath, alt: line })).max(50),
    sponsors: z.array(z.object({ name: line, logo: imagePath })).max(50),
}).strict();
export type PageContent = z.infer<typeof pageContent>;

export const newPageContent: PageContent = {
    title: "", summary: "", image: "", imageAlt: "", date: "", location: "",
    ctaLabel: "", ctaHref: "", sections: [{ title: "", body: "" }], gallery: [], sponsors: [],
};

export const pageIdentity = z.object({
    kind: pageKind,
    slug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message: "Use lowercase letters, numbers, and hyphens in the URL.",
    }),
}).refine(({ kind, slug }) => kind !== "promo" || /^20\d{2}$/.test(slug), {
    message: "A year promotion needs a four-digit year from 2000 to 2099.",
});

export type CmsDocument = {
    draft: ContentValue;
    published?: ContentValue;
    draftAt: string;
    publishedAt?: string;
};

export type PublicPage = { kind: PageKind; slug: string; content: PageContent };
export type EditorEntry = {
    id: string;
    label: string;
    group: "Site" | "Current and archived editions" | "Custom pages";
    href: string;
    value: ContentValue;
    template: ContentValue;
    revision: string;
    kind?: PageKind;
    slug?: string;
    live: boolean;
    hasDraft: boolean;
};

export function fieldKind(key: string) {
    if (/^(image|src|heroImage|flyer|thumbnail|logo|poster|workshopImage)$/.test(key)) return "image";
    if (/^(url|link|href|ctaHref|heroLink|workshopLink|buttonLink|registrationLink|website|blog|linktree|linkedin|twitter|instagram)$/.test(key)) return "link";
    if (/^(description|content|brief|bio|body|aboutFestival|aboutWorkshop|summary|intro|audience|registrationNote|ticketsDescription|registrationDescription|excerpt)$/.test(key)) return "paragraph";
    return "text";
}

export function listItemSamples(key: string, value: ContentValue[]) {
    if (value.length) return value;
    if (key === "gallery") return [{ image: "", alt: "" }];
    if (key === "sponsors") return [{ name: "", logo: "" }];
    if (key === "sections") return [{ title: "", body: "" }];
    return [];
}
