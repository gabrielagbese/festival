import { cache } from "react";
import { listAssets, readVercelSnapshot, storageMode } from "./storage";
import { queryVercelOverview, vercelOverviewSchema } from "./vercel-overview";

const liveOverview = cache(async (token: string, projectId: string, teamId: string, teamSlug: string) => {
    return queryVercelOverview(async (path, query) => {
        const url = new URL(path, "https://api.vercel.com");
        url.search = new URLSearchParams({ ...query, teamId }).toString();
        const response = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(8000),
            redirect: "error",
            next: { revalidate: 120 },
        });
        if (!response.ok) throw new Error(`Vercel API returned ${response.status}.`);
        return response.json();
    }, { projectId, teamId, teamSlug });
});

export async function getVercelDashboard() {
    const token = process.env.CMS_VERCEL_API_TOKEN;
    const projectId = process.env.CMS_VERCEL_PROJECT_ID;
    const teamId = process.env.CMS_VERCEL_TEAM_ID;
    const teamSlug = process.env.CMS_VERCEL_TEAM_SLUG;
    const [live, storage] = await Promise.all([
        token && projectId && teamId && teamSlug
            ? liveOverview(token, projectId, teamId, teamSlug).catch(() => null)
            : null,
        storageMode() === "disabled" ? null : listAssets().then(items => items.length).catch(() => null),
    ]);
    const saved = !live ? vercelOverviewSchema.safeParse(await readVercelSnapshot().catch(() => null)) : null;
    return { overview: live ?? saved?.data ?? null, live: !!live, storage: storageMode(), assets: storage };
}
