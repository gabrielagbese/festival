import { z } from "zod";

export const vercelSnapshotName = "vercel-overview.json";
export const vercelSnapshotPath = `festival-cms/v1/${vercelSnapshotName}`;

const host = z.string().max(253).regex(/^(?:[a-z\d-]+\.)+[a-z\d-]+$/i);
const count = z.number().int().nonnegative();
const traffic = z.object({ pageviews: count, visitors: count });
const trafficDay = traffic.extend({ timestamp: z.iso.datetime() });
const trafficPage = traffic.extend({ requestPath: z.string().max(1000) });
const domains = z.object({ name: host, verified: z.boolean(), redirect: host.nullish() });
const deployments = z.object({
    url: host.refine(value => value.endsWith(".vercel.app")),
    state: z.string().max(30),
    target: z.string().max(40).nullish(),
    created: count,
    commit: z.string().max(160).optional(),
});
const project = z.object({
    name: z.string().max(100),
    framework: z.string().max(100).nullish(),
    webAnalytics: z.object({ enabledAt: count.optional(), hasData: z.boolean().optional() }).optional(),
    speedInsights: z.object({ hasData: z.boolean().optional() }).optional(),
});

export const vercelOverviewSchema = z.object({
    version: z.literal(1),
    collectedAt: z.iso.datetime(),
    team: z.string().regex(/^[\w-]+$/),
    project,
    trafficDays: z.array(trafficDay).max(7).nullable(),
    trafficPages: z.array(trafficPage).max(8).nullable(),
    deployments: z.array(deployments).max(8).nullable(),
    domains: z.array(domains).max(20).nullable(),
});
export type VercelOverview = z.infer<typeof vercelOverviewSchema>;
export type VercelProject = { projectId: string; teamId: string; teamSlug: string };
type VercelRead = (path: string, query?: Record<string, string>) => Promise<unknown>;

function section<T>(task: Promise<T>) {
    return task.catch(() => null);
}

function trafficDates(now: Date) {
    const day = new Date(now);
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - 6);
    return Array.from({ length: 7 }, () => {
        const timestamp = day.toISOString();
        day.setUTCDate(day.getUTCDate() + 1);
        return timestamp;
    });
}

export async function queryVercelOverview(read: VercelRead, config: VercelProject, now = new Date()): Promise<VercelOverview> {
    const id = encodeURIComponent(config.projectId);
    const dates = trafficDates(now);
    const analyticsQuery = { projectId: config.projectId, since: dates[0], until: now.toISOString() };
    const [projectInfo, daily, pages, recent, addresses] = await Promise.all([
        read(`/v9/projects/${id}`).then(response => project.parse(response)),
        section(read("/v1/query/web-analytics/visits/aggregate", { ...analyticsQuery, by: "day" })
            .then(response => z.object({ data: z.array(trafficDay) }).parse(response).data)),
        section(read("/v1/query/web-analytics/visits/aggregate", { ...analyticsQuery, by: "requestPath", limit: "8" })
            .then(response => z.object({ data: z.array(trafficPage) }).parse(response).data)
            .then(rows => rows.filter(({ requestPath }) => /^\/(?!\/)/.test(requestPath) &&
                !/^\/(?:api|cms|dashboard|login|media|orders)(?:\/|$)/i.test(requestPath) &&
                !/[?#]/.test(requestPath)).slice(0, 8))),
        section(read("/v6/deployments", { projectId: config.projectId, limit: "8" })
            .then(response => z.object({
                deployments: z.array(deployments.extend({ meta: z.object({ githubCommitMessage: z.string().optional() }).optional() })),
            }).parse(response).deployments)
            .then(rows => rows.slice(0, 8).map(({ meta, ...row }) => ({
                ...row, commit: meta?.githubCommitMessage?.split("\n")[0].slice(0, 160),
            })))),
        section(read(`/v9/projects/${id}/domains`, { limit: "20" })
            .then(response => z.object({ domains: z.array(domains) }).parse(response).domains.slice(0, 20))),
    ]);
    const byDay = new Map(daily?.map(row => [row.timestamp.slice(0, 10), row]));
    return vercelOverviewSchema.parse({
        version: 1, collectedAt: now.toISOString(), team: config.teamSlug, project: projectInfo,
        trafficDays: daily && dates.map(timestamp => byDay.get(timestamp.slice(0, 10)) ?? { timestamp, pageviews: 0, visitors: 0 }),
        trafficPages: pages, deployments: recent, domains: addresses,
    });
}
