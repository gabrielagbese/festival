import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    async headers() {
        const privateHeaders = [
            { key: "Referrer-Policy", value: "no-referrer" },
            { key: "Cache-Control", value: "private, no-store" },
        ];
        return [
            ...["/orders/:path*", "/dashboard/:path*", "/login", "/api/:path*"]
                .map(source => ({ source, headers: privateHeaders })),
            { source: "/cms/:path*", headers: [
                ...privateHeaders,
                { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
                { key: "X-Frame-Options", value: "DENY" },
            ] },
        ];
    },
    images: {
        localPatterns: [{ pathname: "/*" }, { pathname: "/images/**" }, { pathname: "/fest-speaker/**" }],
    },
};

export default nextConfig;
