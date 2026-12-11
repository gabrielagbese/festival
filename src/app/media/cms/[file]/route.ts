import { cmsAuthenticated } from "@/lib/cms/auth";
import { imageIsPublished, readImage } from "@/lib/cms/storage";
import { mediaFilename } from "@/lib/cms/media-path";

const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
};

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
    const { file } = await params;
    if (!mediaFilename.test(file)) return new Response(null, { status: 404, headers });
    try {
        if (!await imageIsPublished(file) && !await cmsAuthenticated()) return new Response(null, { status: 404, headers });
        const image = await readImage(file);
        if (!image) return new Response(null, { status: 404, headers });
        return new Response(image, { headers: { ...headers, "Content-Type": "image/webp" } });
    } catch (error) {
        console.error("CMS media could not be loaded.", error);
        return new Response(null, { status: 503, headers });
    }
}
