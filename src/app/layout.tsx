import { Inter } from "next/font/google";

import Header from "../components/Header";
import "./globals.css";
import "./ticketing.css";
import "@/vendor/react-photo-album/dist/styles/rows.css";
import "@/vendor/photoswipe/dist/photoswipe.css";
import Footer from "../components/Footer";
import { ThemeProvider } from "../components/ThemeProvider";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import MouseTrailWrapper from "../components/MouseTrailWrapper";
import SiteChrome from "@/components/cms/SiteChrome";
import { customPages, getPublished } from "@/lib/cms/content";
import { pagePath, type PageKind } from "@/lib/cms/model";

const inter = Inter({ subsets: ["latin"] });

export const metadata = {
    title: "Annual Tech-Art Festival",
    description:
        "Experience the future at our annual tech festival and workshops",
};

export default async function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pages = customPages(await getPublished().catch(() => ({})));
    const links = (kind: PageKind) => pages.filter(page => page.kind === kind).map(page => ({
        name: /^\d{4}$/.test(page.slug) ? page.slug : page.content.title,
        href: pagePath(kind, page.slug),
    }));
    return (
        <html lang="en" suppressHydrationWarning>
            <body className={inter.className}>
                <ThemeProvider>
                    <SiteChrome>
                        <MouseTrailWrapper />
                        <Header editions={{ promos: links("promo"), festivals: links("festival"), workshops: links("workshop") }} />
                        <SiteAnalytics />
                    </SiteChrome>
                    <main className="min-h-screen bg-background text-foreground">
                        {children}
                    </main>
                    <SiteChrome><Footer /></SiteChrome>
                </ThemeProvider>
            </body>
        </html>
    );
}
