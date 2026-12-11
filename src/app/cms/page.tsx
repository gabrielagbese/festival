import type { Metadata } from "next";
import { cmsAuthenticated, passwordConfigured } from "@/lib/cms/auth";
import { googleCmsConfig } from "@/lib/cms/google-config";
import { getEditorWorkspace } from "@/lib/cms/content";
import { storageMode } from "@/lib/cms/storage";
import { CmsEditor, CmsLogin } from "@/components/cms/Editor";
import "./cms.css";

export const metadata: Metadata = {
    title: "CAVIC Content Studio",
    robots: { index: false, follow: false },
};

const signInMessages = {
    cancelled: "Google sign-in was cancelled. You can try again.",
    denied: "This Google account does not have studio access. Choose an approved account.",
    retry: "Google sign-in could not be completed. Please try again.",
};

export default async function CmsPage({ searchParams }: {
    searchParams: Promise<{ signin?: string | string[] }>;
}) {
    if (!await cmsAuthenticated()) {
        const { signin } = await searchParams;
        const notice = typeof signin === "string" && Object.hasOwn(signInMessages, signin)
            ? signInMessages[signin as keyof typeof signInMessages]
            : undefined;
        return <CmsLogin googleEnabled={Boolean(googleCmsConfig())}
            passwordEnabled={await passwordConfigured()} notice={notice} />;
    }
    const workspace = await getEditorWorkspace().catch(error => {
        console.error("Could not open CMS workspace.", error instanceof Error ? error.name : "");
        return null;
    });
    return workspace ? <CmsEditor {...workspace} storage={storageMode()} /> :
        <CmsEditor entries={[]} storage="disabled" unavailable />;
}
