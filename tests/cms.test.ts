import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import sharp from "sharp";
import { builtinEntries, builtinTemplate, mergeDefaults, defaults, validBuiltinContent } from "../src/lib/cms/defaults";
import imageIndex from "../src/app/data/cms-image-paths.json";
import { imagePaths } from "../src/lib/cms/media-path";
import { googleCmsConfig } from "../src/lib/cms/google-config";
import { isImage, newPageContent, validEventDate } from "../src/lib/cms/model";

test("older drafts receive missing fields and retain edited text", () => {
    const merged = mergeDefaults(defaults.home, { heroTitle: "Edited home", callToAction: { title: "Edited CTA" } });
    assert.equal((merged as typeof defaults.home).heroTitle, "Edited home");
    assert.equal((merged as typeof defaults.home).callToAction.buttonLink, "/contact");
    assert.equal((merged as typeof defaults.home).eventDate, defaults.home.eventDate);
    assert.equal(validEventDate("2027-12-11"), true);
    assert.equal(validEventDate("2027-02-29"), false);
    assert.equal(isImage("https://external.example/image.webp"), false);
});

test("every built-in entry can be saved and its bundled images exist", () => {
    const files = new Set(imageIndex);
    for (const { id } of builtinEntries) {
        const template = builtinTemplate(id);
        const restored = mergeDefaults(template, structuredClone(template));
        assert.equal(validBuiltinContent(restored, [template], id), true, id);
        assert.deepEqual(imagePaths(restored).filter(path => !files.has(path)), [], id);
    }
});

test("Google configuration canonicalizes the production callback and normalizes the allowlist", () => {
    const names = ["CMS_GOOGLE_CLIENT_ID", "CMS_GOOGLE_CLIENT_SECRET", "CMS_GOOGLE_EMAILS", "CMS_GOOGLE_ORIGIN"];
    const prior = names.map(name => process.env[name]);
    try {
        const values = ["test-client", "test-secret", "EDITOR@gmail.com, guest@example.org", "https://cavicfestival.africa"];
        names.forEach((name, index) => { process.env[name] = values[index]; });
        const config = googleCmsConfig();
        assert.equal(config?.origin, "https://www.cavicfestival.africa");
        assert.equal(config?.redirectUri, "https://www.cavicfestival.africa/api/cms/google/callback");
        assert.deepEqual([...config!.emails], ["editor@gmail.com", "guest@example.org"]);
        process.env.CMS_GOOGLE_ORIGIN = "https://www.cavicfestival.africa/cms";
        assert.equal(googleCmsConfig(), undefined);
    } finally {
        names.forEach((name, index) => {
            if (prior[index] === undefined) delete process.env[name];
            else process.env[name] = prior[index];
        });
    }
});

const directory = mkdtempSync(join(tmpdir(), "cavic-cms-test-"));
after(() => rm(directory, { recursive: true, force: true }));

test("storage migrates older content, isolates revisions, and protects media for saved versions", async () => {
    const cwd = process.cwd();
    process.chdir(directory);
    delete process.env.VERCEL;
    delete process.env.CMS_DATABASE_URL;
    delete process.env.CMS_BLOB_READ_WRITE_TOKEN;
    process.env.CMS_LOCAL_STORAGE = "1";
    const { CmsConflict, changeAddress, deleteAsset, imageIsPublished, listAssets, publicationBackup, readHistory,
        readPublication, readSnapshot, refreshPublicationBackup, saveImage, writeDocument } = await import("../src/lib/cms/storage");

    try {
        const at = "2026-12-10T00:00:00.000Z";
        const legacy = { ...newPageContent, title: "Existing promo" };
        mkdirSync(join(directory, "data/cms"), { recursive: true });
        writeFileSync(join(directory, "data/cms/content.json"), JSON.stringify({
            documents: { "promo:2029": { draft: legacy, published: legacy, draftAt: at, publishedAt: at } },
        }));
        const initial = await readSnapshot();
        assert.deepEqual((await readPublication()).documents["promo:2029"], legacy);
        assert.ok(initial.revisions["promo:2029"]);

        const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#336644" } }).webp().toBuffer();
        const url = await saveImage(image);
        const file = url.split("/").at(-1)!;
        const draft = { ...legacy, title: "Workshop", image: url };
        const [workshop, festival] = await Promise.all([
            writeDocument("workshop:example", "", () => ({ draft, draftAt: at })),
            writeDocument("festival:example", "", () => ({ draft: legacy, draftAt: at })),
        ]);
        assert.notEqual(workshop.revision, festival.revision);
        assert.equal(await imageIsPublished(file), false);
        assert.equal((await listAssets())[0].path, url);
        await assert.rejects(writeDocument("workshop:example", "", () => ({ draft, draftAt: at })), CmsConflict);
        await assert.rejects(writeDocument("festival:example", festival.revision, () => ({
            draft: { ...legacy, image: "/missing.jpg" }, published: { ...legacy, image: "/missing.jpg" }, draftAt: at,
        }), true), /Image not found/);

        const live = await writeDocument("workshop:example", workshop.revision, () => ({ draft, published: draft, draftAt: at, publishedAt: at }), true);
        assert.equal(await imageIsPublished(file), true);
        const renamed = await changeAddress("workshop:example", live.revision, "workshop:new-address");
        assert.equal((await readPublication()).redirects["workshop:example"], "workshop:new-address");
        const hidden = await writeDocument("workshop:new-address", renamed.revision, () => ({ draft: legacy, draftAt: at }), true);
        assert.equal(await imageIsPublished(file), false);
        const [priorPublication] = await readHistory("workshop:new-address");
        assert.deepEqual(priorPublication.value, draft);
        assert.equal(priorPublication.saved, at);
        await assert.rejects(deleteAsset(url), /used in a draft, live page, or saved version/);
        await refreshPublicationBackup();
        assert.equal(Object.hasOwn((await publicationBackup())!.documents, "workshop:new-address"), false);
        await changeAddress("workshop:new-address", hidden.revision);
        await deleteAsset(url);
        assert.deepEqual(await listAssets(), []);
    } finally {
        process.chdir(cwd);
    }
});
