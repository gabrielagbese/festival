import { startGoogleCmsSession } from "@/lib/cms/auth";
import { consumeGoogleFlow, googleEditorEmail } from "@/lib/cms/google";
import { googleCmsConfig } from "@/lib/cms/google-config";

export async function GET(request: Request) {
    const config = googleCmsConfig();
    if (!config) return new Response(null, { status: 303, headers: { Location: "/cms" } });

    const studio = new URL("/cms", config.origin);
    function returnToStudio(reason?: "cancelled" | "denied" | "retry") {
        if (reason) studio.searchParams.set("signin", reason);
        return Response.redirect(studio, 303);
    }

    if (request.headers.get("host") !== studio.host) return returnToStudio("retry");

    const params = new URL(request.url).searchParams;
    const flow = await consumeGoogleFlow(config, params.get("state"));
    if (!flow) return returnToStudio("retry");

    if (params.has("error")) return returnToStudio(params.get("error") === "access_denied" ? "cancelled" : "retry");
    const code = params.get("code");
    if (!code) return returnToStudio("retry");

    try {
        const email = await googleEditorEmail(config, code, flow);
        if (!email) return returnToStudio("denied");
        await startGoogleCmsSession(email, studio.protocol === "https:");
        return returnToStudio();
    } catch (error) {
        console.error("CMS Google sign-in failed.", error instanceof Error ? error.name : "");
        return returnToStudio("retry");
    }
}
