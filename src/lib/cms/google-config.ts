export type GoogleCmsConfig = {
    clientId: string;
    clientSecret: string;
    origin: string;
    redirectUri: string;
    emails: Set<string>;
};

export function googleCmsConfig(): GoogleCmsConfig | undefined {
    const clientId = process.env.CMS_GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.CMS_GOOGLE_CLIENT_SECRET?.trim();
    const emails = new Set((process.env.CMS_GOOGLE_EMAILS ?? "").toLowerCase()
        .split(/[\s,]+/).filter(email => /^[^@]+@[^@]+\.[^@]+$/.test(email)));
    const address = process.env.CMS_GOOGLE_ORIGIN || process.env.APP_URL;
    if (!clientId || !clientSecret || !address || !emails.size) return;

    let url: URL;
    try {
        url = new URL(address);
    } catch {
        return;
    }
    const localhost = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    const acceptsHttp = !process.env.VERCEL && localhost && url.protocol === "http:";
    if ((!acceptsHttp && url.protocol !== "https:") ||
        url.username || url.password || url.pathname !== "/" || url.search || url.hash) return;

    if (url.hostname === "cavicfestival.africa") url.hostname = "www.cavicfestival.africa";

    return {
        clientId,
        clientSecret,
        origin: url.origin,
        redirectUri: new URL("/api/cms/google/callback", url).href,
        emails,
    };
}
