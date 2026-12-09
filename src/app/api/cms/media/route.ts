import sharp from "sharp";
import { cmsOrigin, requireCmsSession } from "@/lib/cms/auth";
import { maxImageBytes, saveImage } from "@/lib/cms/storage";
import { cmsFailure } from "@/lib/cms/http";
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
        const image = sharp(await file.arrayBuffer(), { limitInputPixels: 24_000_000 });
        let buffer: Buffer;
        try {
            const { format } = await image.metadata();
            if (!format || !["jpeg", "png", "webp", "gif", "avif", "heif"].includes(format)) {
                throw new Error("Unsupported image format.");
            }
            buffer = await image.rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
                .webp({ quality: 86 }).toBuffer();
        } catch {
            throw new HttpError("Choose a valid JPEG, PNG, WebP, GIF, or AVIF image under 24 megapixels.");
        }
        return Response.json({ url: await saveImage(buffer) }, { status: 201 });
    } catch (error) {
        return cmsFailure(error);
    }
}
