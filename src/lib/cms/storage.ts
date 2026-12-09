import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "@/lib/ticketing/http";
import type { CmsDocument } from "./model";

type Documents = Record<string, CmsDocument>;
type Snapshot = { documents: Documents; revision: string; etag?: string };

const contentPath = "festival-cms/v1/content.json";
const localDir = path.join(process.cwd(), "data", "cms");
const localContent = path.join(localDir, "content.json");

export const mediaFilename = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
export const maxImageBytes = 4 * 1024 * 1024;

function blobToken() {
    return process.env.CMS_BLOB_READ_WRITE_TOKEN || (process.env.VERCEL ? process.env.BLOB_READ_WRITE_TOKEN : undefined);
}

export function storageMode() {
    if (process.env.NODE_ENV !== "development" && blobToken()) return "blob";
    if (!process.env.VERCEL && (process.env.NODE_ENV === "development" || process.env.CMS_LOCAL_STORAGE === "1")) {
        return "local";
    }
    return "disabled";
}

function conflict() {
    return new HttpError("Another editor saved changes. Reload the workspace before saving again.", 409);
}

function emptySnapshot(): Snapshot {
    return { documents: {}, revision: "" };
}

function missing(error: unknown) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
}

export async function readSnapshot(): Promise<Snapshot> {
    switch (storageMode()) {
        case "blob": {
            const result = await get(contentPath, {
                access: "private",
                token: blobToken(),
                useCache: false,
            });
            if (!result) return emptySnapshot();
            if (result.statusCode !== 200) throw new Error("Unexpected CMS storage response.");
            const content = await new Response(result.stream).json();
            return { documents: content.documents, revision: content.revision, etag: result.blob.etag };
        }
        case "local":
            try {
                // Keep the private snapshot out of Next dev's async I/O debug payload.
                return JSON.parse(readFileSync(localContent, "utf8"));
            } catch (error) {
                if (missing(error)) return emptySnapshot();
                throw error;
            }
        default:
            return emptySnapshot();
    }
}

export async function writeDocument(id: string, revision: string, update: (current?: CmsDocument) => CmsDocument) {
    const mode = storageMode();
    if (mode === "disabled") throw new HttpError("Connect a private Vercel Blob store to save content.", 503);

    async function save() {
        const current = await readSnapshot();
        if (current.revision !== revision) throw conflict();
        const document = update(current.documents[id]);
        const snapshot = { documents: { ...current.documents, [id]: document }, revision: randomUUID() };
        const body = JSON.stringify(snapshot);
        if (Buffer.byteLength(body) > 3 * 1024 * 1024) {
            throw new HttpError("The workspace has reached its content size limit.", 413);
        }
        if (mode === "blob") {
            try {
                await put(contentPath, body, {
                    access: "private",
                    token: blobToken(),
                    contentType: "application/json",
                    allowOverwrite: Boolean(current.etag),
                    ifMatch: current.etag,
                });
            } catch (error) {
                if (error instanceof BlobPreconditionFailedError) throw conflict();
                if (!current.etag && (await readSnapshot()).etag) throw conflict();
                throw error;
            }
        } else {
            const temporary = path.join(localDir, `${snapshot.revision}.tmp`);
            try {
                await writeFile(temporary, body, { mode: 0o600 });
                await rename(temporary, localContent);
            } finally {
                await rm(temporary, { force: true });
            }
        }
        return { document, revision: snapshot.revision };
    }

    if (mode === "blob") return save();

    await mkdir(localDir, { recursive: true });
    const lock = path.join(localDir, "write.lock");
    try {
        await mkdir(lock);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") throw conflict();
        throw error;
    }
    try {
        return await save();
    } finally {
        await rm(lock, { recursive: true, force: true });
    }
}

export async function saveImage(buffer: Buffer) {
    const file = `${randomUUID()}.webp`;
    const directory = path.join(localDir, "images");
    switch (storageMode()) {
        case "blob":
            await put(`festival-cms/v1/images/${file}`, buffer, {
                access: "private",
                token: blobToken(),
                contentType: "image/webp",
            });
            break;
        case "local":
            await mkdir(directory, { recursive: true });
            await writeFile(path.join(directory, file), buffer, { flag: "wx" });
            break;
        default:
            throw new HttpError("Connect a private Vercel Blob store to upload images.", 503);
    }
    return `/media/cms/${file}`;
}

export async function readImage(file: string): Promise<BodyInit | null> {
    if (!mediaFilename.test(file)) return null;
    switch (storageMode()) {
        case "blob": {
            const result = await get(`festival-cms/v1/images/${file}`, {
                access: "private",
                token: blobToken(),
            });
            return result?.statusCode === 200 ? result.stream : null;
        }
        case "local":
            try {
                return new Uint8Array(await readFile(path.join(localDir, "images", file)));
            } catch (error) {
                if (missing(error)) return null;
                throw error;
            }
        default:
            return null;
    }
}
