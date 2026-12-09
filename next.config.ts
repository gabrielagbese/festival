const nextConfig = {
    async headers() {
        return ["/orders/:path*", "/dashboard/:path*", "/login", "/cms/:path*", "/api/:path*"].map(source => ({ source, headers: [
            { key: "Referrer-Policy", value: "no-referrer" },
            { key: "Cache-Control", value: "private, no-store" }
        ] }));
    },
    typescript: {
        ignoreBuildErrors: true,
    },
};

module.exports = nextConfig;
