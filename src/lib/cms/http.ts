import { ZodError } from "zod";
import { HttpError } from "@/lib/ticketing/http";

export function cmsFailure(error: unknown) {
    if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof ZodError) {
        return Response.json({ error: error.issues[0]?.message || "Check the form fields." }, { status: 400 });
    }
    console.error("CMS request failed.", error instanceof Error ? error.name : "");
    return Response.json({ error: "The CMS request failed. Check storage and try again." }, { status: 500 });
}

export async function cmsJson(request: Request, maxBytes: number): Promise<unknown> {
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
        throw new HttpError("Expected a JSON request.", 415);
    }
    if (Number(request.headers.get("content-length")) > maxBytes) {
        throw new HttpError("The request is too large.", 413);
    }
    const text = await request.text();
    if (Buffer.byteLength(text) > maxBytes) throw new HttpError("The request is too large.", 413);
    try {
        return JSON.parse(text);
    } catch {
        throw new HttpError("Invalid request body.");
    }
}
