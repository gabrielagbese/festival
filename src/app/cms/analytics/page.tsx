import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, ChartNoAxesColumnIncreasing, LayoutTemplate } from "lucide-react";
import StudioBrand from "@/components/cms/StudioBrand";
import { cmsAuthenticated } from "@/lib/cms/auth";
import { getVercelDashboard } from "@/lib/cms/vercel-dashboard";
import type { VercelOverview } from "@/lib/cms/vercel-overview";
import "../cms.css";

export const metadata: Metadata = { title: "Analytics · CAVIC Content Studio", robots: { index: false, follow: false } };

const number = new Intl.NumberFormat("en-NG");
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const localDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
const count = (value?: number | null) => value == null ? "—" : number.format(value);

function DashboardLink({ href, children }: { href: string; children: React.ReactNode }) {
    return <a href={href} target="_blank" rel="noreferrer" className="cms-button cms-button--outline">
        {children} <ArrowUpRight size={15} aria-hidden />
    </a>;
}

function Traffic({ data, dashboard }: { data: VercelOverview; dashboard: string }) {
    const days = data.trafficDays;
    const peak = days ? Math.max(1, ...days.map(row => row.pageviews)) : 1;
    return (
        <div className="cms-analytics-grid">
            <section className="cms-panel cms-analytics-panel" aria-labelledby="traffic-heading">
                <header>
                    <div><h2 id="traffic-heading">Page views</h2><p>Last 7 days · Production · UTC</p></div>
                    <DashboardLink href={`${dashboard}/analytics`}>Web Analytics</DashboardLink>
                </header>
                {days ? <ol className="cms-traffic-chart">
                    {days.map(row => (
                        <li key={row.timestamp}>
                            <div className="cms-traffic-bar" aria-hidden="true">
                                <span style={{ height: `${100 * row.pageviews / peak}%` }} />
                            </div>
                            <time dateTime={row.timestamp}>{day.format(new Date(row.timestamp))}</time>
                            <strong>{count(row.pageviews)}<span className="sr-only"> page views</span></strong>
                            <span className="sr-only">{count(row.visitors)} visitors</span>
                        </li>
                    ))}
                </ol> : <p>Vercel could not return the traffic series.</p>}
            </section>
            <section className="cms-panel cms-analytics-panel" aria-labelledby="top-pages-heading">
                <header><div><h2 id="top-pages-heading">Top pages</h2><p>Page views and visitors over the same period</p></div></header>
                {data.trafficPages?.length ? (
                    <table className="cms-analytics-table">
                        <thead><tr><th scope="col">Page</th><th scope="col">Views</th><th scope="col">Visitors</th></tr></thead>
                        <tbody>{data.trafficPages.map(row => <tr key={row.requestPath}>
                            <th scope="row"><code>{row.requestPath}</code></th>
                            <td>{count(row.pageviews)}</td><td>{count(row.visitors)}</td>
                        </tr>)}</tbody>
                    </table>
                ) : <p>{data.trafficPages ? "No page views were recorded." : "Vercel could not return page rankings."}</p>}
            </section>
        </div>
    );
}

function Project({ data, dashboard }: { data: VercelOverview; dashboard: string }) {
    return (
        <div className="cms-analytics-grid">
            <section className="cms-panel cms-analytics-panel" aria-labelledby="deployments-heading">
                <header><h2 id="deployments-heading">Recent deployments</h2><DashboardLink href={`${dashboard}/deployments`}>Deployments</DashboardLink></header>
                {data.deployments?.length ? (
                    <ul className="cms-analytics-list">{data.deployments.map(deployment => (
                        <li key={deployment.url}>
                            <div className="cms-deployment-detail">
                                <a href={`https://${deployment.url}`} target="_blank" rel="noreferrer">
                                    {deployment.commit || deployment.url}
                                </a>
                                <small>{deployment.target === "production" ? "Production" : deployment.target || "Preview"} · <time dateTime={new Date(deployment.created).toISOString()}>{localDate.format(deployment.created)}</time></small>
                            </div>
                            <span className="cms-analytics-status">{deployment.state.toLowerCase()}</span>
                        </li>
                    ))}</ul>
                ) : <p>{data.deployments ? "No deployments were found." : "Vercel could not return deployment history."}</p>}
            </section>
            <div className="cms-analytics-stack">
                <section className="cms-panel cms-analytics-panel" aria-labelledby="domains-heading">
                    <header><h2 id="domains-heading">Domains</h2><DashboardLink href={`${dashboard}/settings/domains`}>Domains</DashboardLink></header>
                    {data.domains?.length ? <ul className="cms-analytics-list">{data.domains.map(domain => (
                        <li key={domain.name}>
                            <div className="cms-deployment-detail"><code>{domain.name}</code>
                                {domain.redirect && <small>Redirects to {domain.redirect}</small>}
                            </div>
                            <span className="cms-analytics-status">{domain.verified ? "Verified" : "Pending"}</span>
                        </li>
                    ))}</ul> : <p>{data.domains ? "No domains were found." : "Vercel could not return the project domains."}</p>}
                </section>
                <section className="cms-panel cms-analytics-panel" aria-labelledby="performance-heading">
                    <header><h2 id="performance-heading">Speed Insights</h2><DashboardLink href={`${dashboard}/speed-insights`}>Speed Insights</DashboardLink></header>
                    <p>{data.project.speedInsights?.hasData ? "Vercel has recorded performance data." : "Waiting for Vercel to report performance data."}</p>
                    <p>Core Web Vitals through the API require Speed Insights Plus on this project.</p>
                </section>
            </div>
        </div>
    );
}

export default async function AnalyticsPage() {
    if (!await cmsAuthenticated()) redirect("/cms");
    const data = await getVercelDashboard();
    const { overview } = data;
    const dashboard = overview && `https://vercel.com/${overview.team}/${encodeURIComponent(overview.project.name)}`;
    return (
        <div className="cms-screen cms-workspace">
            <aside className="cms-sidebar" aria-label="Content navigation">
                <StudioBrand />
                <nav className="cms-analytics-sidebar" aria-label="Studio sections">
                    <Link className="cms-nav-item" href="/cms" prefetch={false}><LayoutTemplate size={17} aria-hidden />Pages</Link>
                    <Link className="cms-nav-item cms-analytics-nav" href="/cms/analytics" aria-current="page">
                        <ChartNoAxesColumnIncreasing size={17} aria-hidden />Analytics
                    </Link>
                </nav>
                <div className="cms-sidebar-footer">
                    <Link href="/" target="_blank">View festival site <ArrowUpRight size={15} aria-hidden /></Link>
                </div>
            </aside>
            <div className="cms-main">
                <header className="cms-editor-head">
                    <div><p className="cms-breadcrumb">Content Studio</p><h1>Analytics</h1>
                        {overview && <p className="cms-page-path">{data.live ? "Vercel API · " : "Vercel snapshot · "}
                            <time dateTime={overview.collectedAt}>{localDate.format(new Date(overview.collectedAt))} WAT</time>
                        </p>}
                    </div>
                    {dashboard && <DashboardLink href={dashboard}>Vercel project</DashboardLink>}
                </header>
                <dl className="cms-analytics-stats">
                    <div><dt>Page views · 7 days</dt><dd>{count(overview?.trafficDays?.reduce((sum, row) => sum + row.pageviews, 0))}</dd></div>
                    <div><dt>Peak daily visitors · 7 days</dt><dd>{count(overview?.trafficDays && Math.max(0, ...overview.trafficDays.map(row => row.visitors)))}</dd></div>
                    <div><dt>{data.storage === "blob" ? "Images in Vercel Blob" : "CMS uploads"}</dt><dd>{count(data.assets)}</dd></div>
                </dl>
                {overview && dashboard ? (
                    <>
                        <Traffic data={overview} dashboard={dashboard} />
                        <Project data={overview} dashboard={dashboard} />
                        <div className="cms-toolbar cms-analytics-footer">
                            <DashboardLink href={`${dashboard}/logs`}>Runtime logs</DashboardLink>
                            <DashboardLink href={`${dashboard}/observability`}>Observability</DashboardLink>
                        </div>
                    </>
                ) : <div className="cms-notice">Vercel reports will appear after the project is connected or its first snapshot is imported.</div>}
            </div>
        </div>
    );
}
