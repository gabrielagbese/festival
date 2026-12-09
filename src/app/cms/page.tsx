import type { Metadata } from "next";
import { authConfigured, cmsAuthenticated } from "@/lib/cms/auth";
import { getEditorWorkspace } from "@/lib/cms/content";
import { storageMode } from "@/lib/cms/storage";
import { CmsEditor, CmsLogin } from "@/components/cms/Editor";
import "./cms.css";

export const metadata: Metadata = {
    title: "CAVIC Content Studio",
    robots: { index: false, follow: false },
};

export default async function CmsPage() {
    if (!await cmsAuthenticated()) return <CmsLogin configured={authConfigured()} />;
    try {
        const workspace = await getEditorWorkspace();
        return <CmsEditor {...workspace} storage={storageMode()} />;
    } catch (error) {
        console.error("Could not open CMS workspace.", error instanceof Error ? error.name : "");
        return <CmsEditor entries={[]} revision="" storage="disabled" unavailable />;
    }
}
