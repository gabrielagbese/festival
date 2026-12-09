import { readImage } from "@/lib/cms/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
    const { file } = await params;
    const image = await readImage(file);
    if (!image) return new Response(null, { status: 404 });
    return new Response(image, { headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
    } });
}
