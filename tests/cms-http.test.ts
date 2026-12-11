import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { defaults } from "../src/lib/cms/defaults";
import { newPageContent } from "../src/lib/cms/model";

const origin = process.env.CMS_TEST_ORIGIN;
if (origin && !/^(http:\/\/)(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
    throw new Error("Use a disposable local CMS server to run this suite.");
}

function request(path: string, init: RequestInit = {}) {
    return fetch(origin + path, { ...init, redirect: "manual" });
}

function json(method: string, body: unknown, cookie?: string) {
    return {
        method, headers: { Origin: origin!, Cookie: cookie || "", "Content-Type": "application/json" },
        body: JSON.stringify(body),
    };
}

test("studio restricts drafts and exercises the publishing lifecycle", { skip: !origin || !process.env.CMS_TEST_PASSWORD }, async () => {
    assert.equal((await request("/api/cms?id=home")).status, 401);
    assert.equal((await request("/api/cms/session", {
        ...json("POST", { password: process.env.CMS_TEST_PASSWORD }), headers: { Origin: "https://example.invalid", "Content-Type": "application/json" },
    })).status, 403);
    const signIn = await request("/api/cms/session", json("POST", { password: process.env.CMS_TEST_PASSWORD }));
    assert.equal(signIn.status, 200, await signIn.clone().text());
    assert.match(signIn.headers.get("set-cookie") || "", /HttpOnly/i);
    const cookie = signIn.headers.get("set-cookie")!.split(";")[0];
    const editor = { headers: { Cookie: cookie } };
    assert.match(await (await request("/cms", editor)).text(), /New page/);

    const animated = await sharp(Buffer.from([255, 0, 0, 0, 255, 0]), {
        raw: { width: 1, height: 2, pageHeight: 1, channels: 3 },
    }).gif({ delay: [120, 180] }).toBuffer();
    const form = new FormData();
    form.set("image", new Blob([new Uint8Array(animated)], { type: "image/gif" }), "two-frames.gif");
    const upload = await request("/api/cms/media", { method: "POST", headers: { Origin: origin!, Cookie: cookie }, body: form });
    assert.equal(upload.status, 201, await upload.clone().text());
    const { url } = await upload.json();
    assert.equal((await request(url)).status, 404);
    const privatePhoto = await request(url, editor);
    assert.equal(privatePhoto.status, 200);
    assert.match(privatePhoto.headers.get("cache-control") || "", /no-store/);
    assert.equal((await sharp(await privatePhoto.arrayBuffer(), { animated: true }).metadata()).pages, 2);

    const kind = "festival";
    const slug = `studio-${randomUUID()}`;
    const id = `${kind}:${slug}`;
    const input = { id, kind, slug };
    const title = "CMS Regression Festival";
    const value = { ...newPageContent, title, date: "2028-12-11", gallery: [{ image: url, alt: "Regression gallery photo" }] };
    const save = (action: string, revision: string, extra = {}) => request("/api/cms", json("PUT", { ...input, action, revision, value, ...extra }, cookie));

    const missing = await save("publish", "", { value: { ...value, image: "/absent.jpg" } });
    assert.equal(missing.status, 400, await missing.clone().text());
    assert.equal((await save("publish", "", { id: "archive:workshop:2025", value: [] })).status, 400);
    const draft = await save("draft", "");
    assert.equal(draft.status, 200, await draft.clone().text());
    const saved = await draft.json();
    const stale = await save("draft", "");
    assert.equal(stale.status, 409);
    assert.equal((await stale.json()).latest.revision, saved.revision);

    const preview = `/cms/preview?id=${encodeURIComponent(id)}`;
    assert.equal((await request(preview)).status, 307);
    const renderedDraft = await request(preview, editor);
    assert.equal(renderedDraft.status, 200);
    assert.ok((await renderedDraft.text()).includes(title), "The saved draft title should render.");
    assert.equal((await request(`/festival/${slug}`)).status, 404);

    const live = await save("publish", saved.revision);
    assert.equal(live.status, 200, await live.clone().text());
    assert.equal((await request(url)).status, 200);
    assert.match(await (await request(`/festival/${slug}`)).text(), new RegExp(title));
    const gallery = await (await request("/gallery")).text();
    assert.match(gallery, /Regression gallery photo/);
    const home = await (await request("/")).text();
    assert.match(home, /Upcoming Editions[\s\S]*CMS Regression Festival[\s\S]*Previous Editions/);
    const editedTitle = "CMS Regression Festival v2";
    const second = await save("publish", (await live.json()).revision, { value: { ...value, title: editedTitle } });
    assert.equal(second.status, 200, await second.clone().text());
    const versions = await (await request(`/api/cms?id=${encodeURIComponent(id)}`, editor)).json();
    assert.equal(versions.versions[0].value.title, title);
    const restored = await save("restore", (await second.json()).revision, { version: versions.versions[0].version });
    assert.equal(restored.status, 200, await restored.clone().text());
    assert.equal((await restored.clone().json()).value.title, title);
    assert.match(await (await request(`/festival/${slug}`)).text(), new RegExp(editedTitle));

    const target = `${slug}-moved`;
    const renamed = await save("rename", (await restored.json()).revision, { target });
    assert.equal(renamed.status, 200, await renamed.clone().text());
    const redirect = await request(`/festival/${slug}`);
    assert.equal(redirect.status, 307);
    assert.equal(redirect.headers.get("location"), `/festival/${target}`);
    const moved = { id: `festival:${target}`, slug: target };
    const unpublished = await save("unpublish", (await renamed.json()).revision, moved);
    assert.equal(unpublished.status, 200, await unpublished.clone().text());
    assert.equal((await request(url)).status, 404);
    assert.equal((await request("/api/cms/media", json("DELETE", { path: url }, cookie))).status, 409);
    assert.equal((await save("delete", (await unpublished.json()).revision, moved)).status, 200);
    assert.equal((await request("/api/cms/media", json("DELETE", { path: url }, cookie))).status, 200);

    const legacy = structuredClone(defaults.home) as Partial<typeof defaults.home>;
    delete legacy.eventDate;
    assert.equal((await save("draft", "", { id: "home", value: legacy })).status, 200);
    assert.equal((await request("/api/cms/session", { method: "DELETE", headers: { Origin: origin!, Cookie: cookie } })).status, 200);
    assert.equal((await request("/api/cms?id=home", editor)).status, 401);
    for (let attempt = 0; attempt < 7; attempt++) {
        assert.equal((await request("/api/cms/session", json("POST", { password: "incorrect" }))).status, 401);
    }
    assert.equal((await request("/api/cms/session", json("POST", { password: "incorrect" }))).status, 429);
});

test("Google starts a PKCE flow on the configured host and rejects an unbound callback", { skip: !origin || !process.env.CMS_TEST_GOOGLE }, async () => {
    const result = await request("/api/cms/google");
    assert.equal(result.status, 303);
    const location = new URL(result.headers.get("location")!);
    assert.equal(location.hostname, "accounts.google.com");
    assert.equal(location.searchParams.get("redirect_uri"), origin + "/api/cms/google/callback");
    assert.equal(location.searchParams.get("code_challenge_method"), "S256");
    const cookie = result.headers.get("set-cookie")!.split(";")[0];
    const [state, nonce, verifier] = cookie.split("=")[1].split(".");
    assert.equal(location.searchParams.get("state"), state);
    assert.equal(location.searchParams.get("nonce"), nonce);
    assert.equal(location.searchParams.get("code_challenge"), createHash("sha256").update(verifier).digest("base64url"));
    const wrong = await request("/api/cms/google/callback?state=invalid", { headers: { Cookie: cookie } });
    assert.equal(new URL(wrong.headers.get("location")!).searchParams.get("signin"), "retry");
    const cancelled = await request(`/api/cms/google/callback?error=access_denied&state=${state}`, { headers: { Cookie: cookie } });
    assert.equal(new URL(cancelled.headers.get("location")!).searchParams.get("signin"), "cancelled");
    assert.match(cancelled.headers.get("set-cookie") || "", /Max-Age=0/i);
});
