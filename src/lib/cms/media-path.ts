import { fieldKind, type ContentValue } from "./model";

export const mediaFilename = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
export const maxImageBytes = 4 * 1024 * 1024;

export function assetFile(value: string) {
    const file = value.slice("/media/cms/".length);
    return value.startsWith("/media/cms/") && mediaFilename.test(file) ? file : undefined;
}

export function imagePaths(value: ContentValue, key = ""): string[] {
    if (typeof value === "string") return (key === "images" || fieldKind(key) === "image") && value ? [value] : [];
    if (Array.isArray(value)) return value.flatMap(item => imagePaths(item, key));
    if (value && typeof value === "object") return Object.entries(value).flatMap(([field, item]) => imagePaths(item, field));
    return [];
}

export function assetFiles(value: ContentValue) {
    return [...new Set(imagePaths(value).flatMap(link => assetFile(link) || []))];
}
