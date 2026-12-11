import { googleCmsConfig } from "@/lib/cms/google-config";
import { startGoogleFlow } from "@/lib/cms/google";

export async function GET(request: Request) {
    const config = googleCmsConfig();
    if (!config) return new Response(null, { status: 303, headers: { Location: "/cms" } });
    if (request.headers.get("host") !== new URL(config.origin).host) {
        return Response.redirect(new URL("/api/cms/google", config.origin), 303);
    }
    return Response.redirect(await startGoogleFlow(config), 303);
}
