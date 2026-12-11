import sharp from "sharp";
import { z } from "zod";
import { cmsOrigin, requireCmsSession } from "@/lib/cms/auth";
import { deleteAsset, listAssets, saveImage } from "@/lib/cms/storage";
import { maxImageBytes } from "@/lib/cms/media-path";
import { cmsFailure, cmsJson } from "@/lib/cms/http";
import { HttpError } from "@/lib/ticketing/http";

export async function POST(request: Request) {
    try {
        cmsOrigin(request);
        await requireCmsSession();
        if (Number(request.headers.get("content-length")) > maxImageBytes + 16384) {
            throw new HttpError("Choose an image up to 4 MB.", 413);
        }
        const file = (await request.formData()).get("image");
        if (!(file instanceof File) || !file.size) throw new HttpError("Choose an image to upload.");
        if (file.size > maxImageBytes) throw new HttpError("Choose an image up to 4 MB.", 413);
        const image = sharp(await file.arrayBuffer(), { limitInputPixels: 24_000_000, animated: true });
        let buffer: Buffer;
        try {
            const { format, pages } = await image.metadata();
            if (!format || !["jpeg", "png", "webp", "gif", "avif", "heif"].includes(format)) {
                throw new Error("Unsupported image format.");
            }
            const source = (pages ?? 1) === 1 ? image.rotate() : image;
            buffer = await source.resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
                .webp({ quality: 86 }).toBuffer();
        } catch {
            throw new HttpError("Choose a valid JPEG, PNG, WebP, GIF, or AVIF image under 24 megapixels.");
        }
        if (buffer.byteLength > maxImageBytes) throw new HttpError("The converted image is larger than 4 MB.", 413);
        return Response.json({ url: await saveImage(buffer) }, { status: 201 });
    } catch (error) {
        return cmsFailure(error);
    }
}

export async function GET() {
    try {
        await requireCmsSession();
        return Response.json({ assets: await listAssets() });
    } catch (error) {
        return cmsFailure(error);
    }
}

export async function DELETE(request: Request) {
    try {
        cmsOrigin(request);
        await requireCmsSession();
        const { path } = z.object({ path: z.string().max(120) }).parse(await cmsJson(request, 2048));
        await deleteAsset(path);
        return Response.json({ ok: true });
    } catch (error) {
        return cmsFailure(error);
    }
}
