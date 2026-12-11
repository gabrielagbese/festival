import { z } from "zod";
import { cmsOrigin, endCmsSession, startCmsSession } from "@/lib/cms/auth";
import { cmsFailure, cmsJson } from "@/lib/cms/http";

export async function POST(request: Request) {
    try {
        const secure = cmsOrigin(request);
        const { password } = z.object({ password: z.string().min(1).max(256) }).parse(await cmsJson(request, 2048));
        await startCmsSession(password, secure, request);
        return Response.json({ ok: true });
    } catch (error) {
        return cmsFailure(error);
    }
}

export async function DELETE(request: Request) {
    try {
        cmsOrigin(request);
        await endCmsSession();
        return Response.json({ ok: true });
    } catch (error) {
        return cmsFailure(error);
    }
}
