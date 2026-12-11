import { execFile } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { promisify } from "node:util";
import { put } from "@vercel/blob";
import { z } from "zod";
import { queryVercelOverview, vercelSnapshotName, vercelSnapshotPath } from "../src/lib/cms/vercel-overview";

const execute = promisify(execFile);

async function sync() {
    const project = z.object({ projectId: z.string(), orgId: z.string() })
        .parse(JSON.parse(await readFile(".vercel/project.json", "utf8")));
    const cli = process.env.CMS_VERCEL_CLI || "vercel";
    const team = await execute(cli, ["api", `/v2/teams/${project.orgId}`]);
    const teamSlug = z.object({ slug: z.string() }).parse(JSON.parse(team.stdout)).slug;
    const overview = await queryVercelOverview(async (path, query) => {
        const parameters = Object.entries({ ...query, teamId: project.orgId }).flatMap(([name, value]) => ["-q", `${name}=${value}`]);
        const { stdout } = await execute(cli, ["api", path, ...parameters], { timeout: 12000 });
        return JSON.parse(stdout);
    }, { projectId: project.projectId, teamId: project.orgId, teamSlug });
    if ([overview.trafficDays, overview.trafficPages, overview.deployments, overview.domains].some(value => value === null)) {
        throw new Error("A Vercel API section could not be imported. The existing snapshot was kept.");
    }
    const token = process.env.CMS_BLOB_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
    const body = JSON.stringify(overview);
    if (process.argv.includes("--production")) {
        if (!token) throw new Error("A private CMS Blob token is required for a production snapshot.");
        await put(vercelSnapshotPath, body, {
            access: "private", contentType: "application/json", token, allowOverwrite: true,
        });
    } else {
        await mkdir("data/cms", { recursive: true });
        await writeFile(`data/cms/${vercelSnapshotName}`, body, { mode: 0o600 });
    }
    console.log(`Synced Vercel data for ${overview.project.name} at ${overview.collectedAt}.`);
}

sync().catch(error => {
    console.error("Could not sync Vercel Analytics.", error instanceof Error ? error.name : "");
    process.exitCode = 1;
});
