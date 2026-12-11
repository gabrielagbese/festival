import { createHash, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { cookies, headers } from "next/headers";
import { HttpError } from "@/lib/ticketing/http";
import { safeEqual } from "@/lib/ticketing/security";
import { cmsQuery, cmsWrite } from "./database";
import { googleCmsConfig } from "./google-config";

const cookieName = "cavic_cms";
const sessionLength = 8 * 60 * 60;
const attemptWindow = 15 * 60 * 1000;
const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

function localPassword(host: string | null) {
    return process.env.NODE_ENV === "development" && !process.env.VERCEL && loopback.test(host ?? "")
        ? process.env.CMS_DEV_PASSWORD : undefined;
}

function password(host: string | null) {
    const dev = localPassword(host);
    if (dev) return dev;
    if (process.env.CMS_AUTH_MODE === "google" || googleCmsConfig()) return;
    const value = process.env.CMS_PASSWORD;
    return value && value.length >= 24 ? value : undefined;
}

export async function passwordConfigured() {
    return Boolean(password((await headers()).get("host")));
}

function digest(input: string) {
    return createHash("sha256").update(input).digest("base64url");
}

function credentialDigest(secret: string) {
    return createHmac("sha256", secret).update("cavic-cms-password-v2").digest("base64url");
}

export async function cmsIdentity() {
    const token = (await cookies()).get(cookieName)?.value;
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;
    const requestHeaders = await headers();
    const row = (await cmsQuery({
        sql: "SELECT method, email FROM cms_sessions WHERE token=? AND expires>?",
        args: [digest(token), Date.now()],
    })).rows[0];
    if (row?.method === "google" && typeof row.email === "string" && googleCmsConfig()?.emails.has(row.email)) return row.email;
    if (row?.method === "password" && password(requestHeaders.get("host"))) return "Studio password";
}

export async function cmsAuthenticated() {
    return Boolean(await cmsIdentity());
}

async function issueSession(method: "google" | "password", email: string | null, secure: boolean) {
    const jar = await cookies();
    const previous = jar.get(cookieName)?.value;
    const token = randomBytes(32).toString("base64url");
    const now = Date.now();
    await cmsWrite(async transaction => {
        await transaction.execute({ sql: "DELETE FROM cms_sessions WHERE expires<=? OR token=?", args: [now, previous ? digest(previous) : ""] });
        await transaction.execute({
            sql: "INSERT INTO cms_sessions VALUES (?,?,?,?)",
            args: [digest(token), method, email, now + sessionLength * 1000],
        });
    });
    jar.set(cookieName, token, { httpOnly: true, secure, sameSite: method === "google" ? "lax" : "strict", path: "/", maxAge: sessionLength });
}

export async function startCmsSession(input: string, secure: boolean, request: Request) {
    const secret = password(request.headers.get("host"));
    if (!secret) throw new HttpError("Password sign-in is unavailable.", 403);
    const forwarded = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.trim() : undefined;
    const source = forwarded && isIP(forwarded) ? digest(`cms-source:${forwarded}`) : "unidentified";
    const window = Math.floor(Date.now() / attemptWindow);
    const limited = await cmsWrite(async transaction => {
        await transaction.execute({ sql: "DELETE FROM cms_rate WHERE window<?", args: [window] });
        for (const [key, maximum] of [[source, 8], ["all", 80]] as const) {
            const row = (await transaction.execute({
                sql: "SELECT attempts FROM cms_rate WHERE source=? AND window=?",
                args: [key, window],
            })).rows[0];
            if (Number(row?.attempts ?? 0) >= maximum) return true;
        }
        for (const key of [source, "all"]) {
            await transaction.execute({
                sql: "INSERT INTO cms_rate VALUES (?,?,1) ON CONFLICT(source, window) DO UPDATE SET attempts=attempts+1",
                args: [key, window],
            });
        }
        return false;
    });
    if (limited) throw new HttpError("Too many sign-in attempts. Try again in 15 minutes.", 429);
    if (!safeEqual(credentialDigest(secret), credentialDigest(input))) throw new HttpError("Incorrect password.", 401);
    await issueSession("password", null, secure);
}

export async function startGoogleCmsSession(email: string, secure: boolean) {
    if (!googleCmsConfig()?.emails.has(email)) throw new HttpError("This account does not have studio access.", 403);
    await issueSession("google", email, secure);
}

export async function endCmsSession() {
    const jar = await cookies();
    const token = jar.get(cookieName)?.value;
    if (token) await cmsQuery({ sql: "DELETE FROM cms_sessions WHERE token=?", args: [digest(token)] });
    jar.delete(cookieName);
}

export async function requireCmsSession() {
    const identity = await cmsIdentity();
    if (!identity) throw new HttpError("Sign in to the CMS.", 401);
    return identity;
}

export function cmsOrigin(request: Request) {
    const header = request.headers.get("origin");
    let origin: URL;
    try {
        origin = new URL(header ?? "");
    } catch {
        throw new HttpError("Request origin not allowed.", 403);
    }
    const host = request.headers.get("host");
    const secure = !!process.env.VERCEL || new URL(request.url).protocol === "https:" ||
        (!loopback.test(host ?? "") && process.env.NODE_ENV === "production");
    if (origin.origin !== header || origin.host !== host || origin.protocol !== (secure ? "https:" : "http:")) {
        throw new HttpError("Request origin not allowed.", 403);
    }
    return secure;
}
