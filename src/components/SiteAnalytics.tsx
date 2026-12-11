"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { usePathname } from "next/navigation";

const privatePath = /^\/(?:api|cms|dashboard|login|media|orders)(?:\/|$)/i;

function publicEvent<T extends { url: string }>(event: T): T | null {
    const url = new URL(event.url);
    if (privatePath.test(url.pathname)) return null;
    url.search = "";
    url.hash = "";
    return { ...event, url: url.href };
}

export function SiteAnalytics() {
    const pathname = usePathname();
    if (!pathname || privatePath.test(pathname)) return null;

    return (
        <>
            <Analytics beforeSend={publicEvent} />
            <SpeedInsights beforeSend={publicEvent} />
        </>
    );
}
