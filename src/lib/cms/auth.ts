import { createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { HttpError } from "@/lib/ticketing/http";
import { safeEqual } from "@/lib/ticketing/security";

const cookieName = "cavic_cms";
const sessionLength = 8 * 60 * 60;

function password() {
    const developmentPassword = process.env.CMS_DEV_PASSWORD;
    if (process.env.NODE_ENV === "development" && !process.env.VERCEL && developmentPassword) {
        return developmentPassword;
    }
    const value = process.env.CMS_PASSWORD;
    return value && value.length >= 24 ? value : undefined;
}

export function authConfigured() {
    return Boolean(password());
}

function digest(secret: string, input: string) {
    return createHmac("sha256", secret).update(input).digest("base64url");
}

export async function cmsAuthenticated() {
    const secret = password();
    const session = (await cookies()).get(cookieName)?.value;
    if (!secret || !session) return false;
    const [expires, nonce, signature, extra] = session.split(".");
    return Boolean(expires && nonce && signature && !extra &&
        Number(expires) > Date.now() &&
        safeEqual(signature, digest(secret, `cms-session:${expires}.${nonce}`)));
}

export async function startCmsSession(input: string, secure: boolean) {
    const secret = password();
    if (!secret) throw new HttpError("Set CMS_PASSWORD to enable editor sign-in.", 503);
    if (!safeEqual(digest(secret, `cms-password:${input}`), digest(secret, `cms-password:${secret}`))) {
        throw new HttpError("Incorrect password.", 401);
    }
    const payload = `${Date.now() + sessionLength * 1000}.${randomBytes(16).toString("base64url")}`;
    (await cookies()).set(cookieName, `${payload}.${digest(secret, `cms-session:${payload}`)}`, {
        httpOnly: true,
        secure,
        sameSite: "strict",
        path: "/",
        maxAge: sessionLength,
    });
}

export async function endCmsSession() {
    (await cookies()).delete(cookieName);
}

export async function requireCmsSession() {
    if (!await cmsAuthenticated()) throw new HttpError("Sign in to the CMS.", 401);
}

export function cmsOrigin(request: Request) {
    const header = request.headers.get("origin");
    let origin: URL;
    try {
        origin = new URL(header ?? "");
    } catch {
        throw new HttpError("Request origin not allowed.", 403);
    }
    // Next's request URL can use an internal hostname behind a proxy.
    const secure = !!process.env.VERCEL || request.headers.get("x-forwarded-proto") === "https" ||
        new URL(request.url).protocol === "https:";
    if (origin.origin !== header || origin.host !== request.headers.get("host") ||
        origin.protocol !== (secure ? "https:" : "http:")) {
        throw new HttpError("Request origin not allowed.", 403);
    }
    return secure;
}
