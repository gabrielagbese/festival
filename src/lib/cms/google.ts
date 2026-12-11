import { createHash, createHmac, randomBytes } from "node:crypto";
import { OAuth2Client, type TokenPayload } from "google-auth-library";
import { cookies } from "next/headers";
import { safeEqual } from "@/lib/ticketing/security";
import type { GoogleCmsConfig } from "./google-config";

const flowCookie = "cavic_cms_google";
const flowPath = "/api/cms/google";
const flowSeconds = 10 * 60;

function flowOptions(config: GoogleCmsConfig) {
    return {
        httpOnly: true,
        secure: config.origin.startsWith("https:"),
        sameSite: "lax" as const,
        path: flowPath,
    };
}

function flowSignature(config: GoogleCmsConfig, payload: string) {
    return createHmac("sha256", config.clientSecret)
        .update(`cms-google-flow:${config.clientId}:${config.origin}:${payload}`).digest("base64url");
}

export async function startGoogleFlow(config: GoogleCmsConfig) {
    const state = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const expires = Date.now() + flowSeconds * 1000;
    const payload = `${state}.${nonce}.${verifier}.${expires}`;
    (await cookies()).set(flowCookie, `${payload}.${flowSignature(config, payload)}`, {
        ...flowOptions(config),
        maxAge: flowSeconds,
    });

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        response_type: "code",
        scope: "openid email",
        state,
        nonce,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "S256",
        prompt: "select_account",
    }).toString();
    return url;
}

export async function consumeGoogleFlow(config: GoogleCmsConfig, returnedState: string | null) {
    const jar = await cookies();
    const raw = jar.get(flowCookie)?.value;
    if (!raw || !returnedState) return;

    const parts = raw.split(".");
    const [state, nonce, verifier, expires, signature] = parts;
    if (parts.length !== 5 || !state || !nonce || !verifier || !signature ||
        !(Number(expires) > Date.now()) || !safeEqual(state, returnedState) ||
        !safeEqual(signature, flowSignature(config, parts.slice(0, 4).join(".")))) return;

    jar.set(flowCookie, "", { ...flowOptions(config), maxAge: 0 });
    return { nonce, verifier };
}

export async function googleEditorEmail(
    config: GoogleCmsConfig,
    code: string,
    flow: { nonce: string; verifier: string },
) {
    const client = new OAuth2Client(config.clientId, config.clientSecret, config.redirectUri);
    const { tokens } = await client.getToken({ code, codeVerifier: flow.verifier });
    if (!tokens.id_token) throw new Error("Google did not return an identity token.");

    const verified = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.clientId });
    const claims = verified.getPayload() as (TokenPayload & { nonce?: string }) | undefined;
    if (!claims || claims.nonce !== flow.nonce) throw new Error("Google sign-in response does not match the request.");

    const email = claims.email?.toLowerCase();
    if (!email || claims.email_verified !== true || !config.emails.has(email)) return;
    // Google is authoritative for Gmail addresses and accounts hosted by Google Workspace.
    if (email.endsWith("@gmail.com") || claims.hd) return email;
}
