"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, ChevronRight, Globe2, Image as ImageIcon, LayoutTemplate, LockKeyhole, LogOut, Plus, UsersRound } from "lucide-react";
import { cmsRequest, ContentFields } from "./Fields";
import { newPageContent, pageId, pageIdentity, pageKinds, pageLabels, pagePath,
    type ContentValue, type EditorEntry, type PageKind } from "@/lib/cms/model";

function StudioBrand() {
    return (
        <div className="cms-brand">
            <span className="cms-brand-mark">C</span>
            <div><strong>CAVIC</strong><span>Content Studio</span></div>
        </div>
    );
}

const jsonHeaders = { "Content-Type": "application/json" };

export function CmsLogin({ configured }: { configured: boolean }) {
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [ready, setReady] = useState(false);

    useEffect(() => setReady(true), []);

    async function signIn(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            await cmsRequest("/api/cms/session", {
                method: "POST", headers: jsonHeaders, body: JSON.stringify({ password }),
            });
            window.location.reload();
        } catch (error) {
            setError(error instanceof Error ? error.message : "Sign-in failed.");
            setBusy(false);
        }
    }

    return (
        <div className="cms-screen cms-login">
            <div className="cms-login-panel">
                <StudioBrand />
                <h1>Sign in to the studio</h1>
                <p>Manage pages, photos and partners for Cavic Festival.</p>
                {configured ? (
                    <form onSubmit={signIn}>
                        <div className="cms-field">
                            <label htmlFor="cms-password">Studio password</label>
                            <input id="cms-password" type="password" autoComplete="current-password" maxLength={256}
                                required disabled={!ready || busy} value={password} onChange={event => setPassword(event.target.value)} />
                        </div>
                        {error && <p role="alert" className="cms-error">{error}</p>}
                        <button className="cms-button cms-button--primary" disabled={!ready || busy}>
                            <LockKeyhole size={16} aria-hidden />{busy ? "Signing in…" : "Sign in"}
                        </button>
                    </form>
                ) : <p className="cms-notice">CMS sign-in needs a CMS_PASSWORD of at least 24 characters.</p>}
                <Link href="/" className="cms-site-link">Back to the festival <ArrowUpRight size={14} aria-hidden /></Link>
            </div>
            <div className="cms-login-art" aria-hidden="true"><span>C</span></div>
        </div>
    );
}

type SaveAction = "draft" | "publish" | "unpublish";
type SaveResult = { revision: string; live: boolean; hasDraft: boolean };
type EditorProps = {
    entries: EditorEntry[];
    revision: string;
    storage: "local" | "blob" | "disabled";
    unavailable?: boolean;
};

const groups: EditorEntry["group"][] = ["Site", "Current and archived editions", "Custom pages"];
const entryIcons = { home: Globe2, sponsors: UsersRound, gallery: ImageIcon };

function NewPageForm({ onCreate, onCancel }: { onCreate: (kind: PageKind, slug: string) => string | void; onCancel: () => void }) {
    const [kind, setKind] = useState<PageKind>("promo");
    const [slug, setSlug] = useState("");
    const [error, setError] = useState("");
    return (
        <form className="cms-panel cms-new-page" onSubmit={event => {
            event.preventDefault();
            const result = pageIdentity.safeParse({ kind, slug: slug.trim() });
            if (!result.success) {
                setError(result.error.issues[0].message);
                return;
            }
            setError(onCreate(result.data.kind, result.data.slug) || "");
        }}>
            <h2>Page details</h2>
            <div className="cms-field">
                <label htmlFor="cms-page-type">Page type</label>
                <select id="cms-page-type" value={kind} onChange={event => { setKind(event.target.value as PageKind); setError(""); }}>
                    {pageKinds.map(kind => <option key={kind} value={kind}>{pageLabels[kind]}</option>)}
                </select>
            </div>
            <div className="cms-field">
                <label htmlFor="cms-page-slug">{kind === "promo" ? "Year" : "URL slug"}</label>
                <input id="cms-page-slug" value={slug} maxLength={80} required autoComplete="off"
                    placeholder={kind === "promo" ? "2027" : "2027 or creative-coding"} inputMode={kind === "promo" ? "numeric" : "text"}
                    onChange={event => { setSlug(event.target.value); setError(""); }} />
                <p className="cms-hint">Page address <code>{pagePath(kind, slug.trim() || (kind === "promo" ? "2027" : "your-page"))}</code></p>
            </div>
            {error && <p role="alert" className="cms-error">{error}</p>}
            <div className="cms-toolbar">
                <button className="cms-button cms-button--primary">Continue <ChevronRight size={16} aria-hidden /></button>
                <button type="button" className="cms-button cms-button--outline" onClick={onCancel}>Cancel</button>
            </div>
        </form>
    );
}

export function CmsEditor({ entries: initialEntries, revision: initialRevision, storage, unavailable }: EditorProps) {
    const [entries, setEntries] = useState(initialEntries);
    const [selected, setSelected] = useState<EditorEntry | undefined>(initialEntries[0]);
    const [value, setValue] = useState<ContentValue>(initialEntries[0]?.value ?? null);
    const [revision, setRevision] = useState(initialRevision);
    const [newPageForm, setNewPageForm] = useState(false);
    const [saving, setSaving] = useState<SaveAction | "signout" | null>(null);
    const [uploads, setUploads] = useState(0);
    const [dirty, setDirty] = useState(false);
    const [ready, setReady] = useState(false);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const busy = Boolean(saving || uploads);
    const disabled = storage === "disabled" || busy || !ready;
    const entrySaved = selected && entries.some(entry => entry.id === selected.id);

    useEffect(() => setReady(true), []);

    useEffect(() => {
        if (!dirty) return;
        const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", beforeUnload);
        return () => window.removeEventListener("beforeunload", beforeUnload);
    }, [dirty]);

    function mayLeave() {
        return !dirty || window.confirm("Discard your unsaved edits?");
    }

    function open(entry: EditorEntry) {
        if (!mayLeave()) return;
        setSelected(entry);
        setValue(entry.value);
        setDirty(false);
        setError("");
        setNotice("");
        setNewPageForm(false);
    }

    function newPage(kind: PageKind, slug: string) {
        const id = pageId(kind, slug);
        const href = pagePath(kind, slug);
        if (entries.some(entry => entry.href === href) || href === "/festival/2026" || href === "/workshop/2022") {
            return "That URL is already in use.";
        }
        const entry: EditorEntry = {
            id, label: `New ${pageLabels[kind].toLowerCase()}`, href, kind, slug,
            group: "Custom pages", template: newPageContent, value: newPageContent, live: false, hasDraft: true,
        };
        open(entry);
    }

    async function save(action: SaveAction) {
        if (!selected || disabled) return;
        if (action === "unpublish" && !window.confirm("Remove this page from the public site? You can publish it again later.")) return;
        setSaving(action);
        setError("");
        setNotice("");
        try {
            const result = await cmsRequest<SaveResult>("/api/cms", {
                method: "PUT", headers: jsonHeaders,
                body: JSON.stringify({ action, revision, id: selected.id, kind: selected.kind, slug: selected.slug, value }),
            });
            const label = selected.kind ? (value as typeof newPageContent).title.trim() || selected.label : selected.label;
            const saved = { ...selected, value, label, live: result.live, hasDraft: result.hasDraft };
            setSelected(saved);
            setEntries(current => entrySaved ? current.map(entry => entry.id === saved.id ? saved : entry) : [...current, saved]);
            setRevision(result.revision);
            setDirty(false);
            setNotice({ draft: "Draft saved.", publish: "Published to the festival site.", unpublish: "Page unpublished. Your draft is saved." }[action]);
        } catch (error) {
            setError(error instanceof Error ? error.message : "Could not save.");
        } finally {
            setSaving(null);
        }
    }

    async function signOut() {
        if (!mayLeave()) return;
        setSaving("signout");
        try {
            await cmsRequest("/api/cms/session", { method: "DELETE" });
            setDirty(false);
            window.location.reload();
        } catch (error) {
            setError(error instanceof Error ? error.message : "Sign-out failed.");
            setSaving(null);
        }
    }

    return (
        <div className="cms-screen cms-workspace">
            <aside className="cms-sidebar" aria-label="Content navigation">
                <StudioBrand />
                <button type="button" className="cms-button cms-button--primary cms-add-page" disabled={disabled} onClick={() => {
                    if (!mayLeave()) return;
                    setDirty(false);
                    setError("");
                    setNotice("");
                    setNewPageForm(true);
                }}><Plus size={17} aria-hidden />New page</button>
                <div className="cms-mobile-nav">
                    <label htmlFor="cms-mobile-page">Editable pages</label>
                    <select id="cms-mobile-page" disabled={busy || !ready} value={!newPageForm && entrySaved ? selected.id : ""} onChange={event => {
                        const entry = entries.find(entry => entry.id === event.target.value);
                        if (entry) open(entry);
                    }}>
                        <option value="" disabled>{newPageForm ? "New page" : selected?.label || "Select a page"}</option>
                        {groups.filter(group => entries.some(entry => entry.group === group)).map(group => (
                            <optgroup label={group} key={group}>
                                {entries.filter(entry => entry.group === group).map(entry => (
                                    <option value={entry.id} key={entry.id}>{entry.label}</option>
                                ))}
                            </optgroup>
                        ))}
                    </select>
                </div>
                <nav className="cms-desktop-nav" aria-label="Editable pages">
                    {groups.map(group => {
                        const options = entries.filter(entry => entry.group === group);
                        if (!options.length) return null;
                        return (
                            <div className="cms-nav-group" key={group}>
                                <h2>{group}</h2>
                                {options.map(entry => {
                                    const Icon = entryIcons[entry.id as keyof typeof entryIcons] || LayoutTemplate;
                                    return (
                                        <button type="button" key={entry.id} className="cms-nav-item" disabled={busy}
                                            aria-current={!newPageForm && selected?.id === entry.id ? "page" : undefined}
                                            onClick={() => open(entry)}><Icon size={16} aria-hidden /><span>{entry.label}</span>
                                            {entry.hasDraft && <span className="cms-draft-dot" title="Unpublished edits" aria-label="Unpublished edits" />}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </nav>
                <div className="cms-sidebar-footer">
                    <Link href="/" target="_blank">View festival site <ArrowUpRight size={15} aria-hidden /></Link>
                    <button type="button" disabled={busy} onClick={signOut}><LogOut size={15} aria-hidden />Sign out</button>
                </div>
            </aside>
            <div className="cms-main">
                <header className="cms-editor-head">
                    <div>
                        <p className="cms-breadcrumb">{newPageForm ? "Custom pages" : selected?.group || "Content Studio"}</p>
                        <h1>{newPageForm ? "Create a page" : selected?.label || "Workspace unavailable"}</h1>
                        {!newPageForm && selected && <code className="cms-page-path">{selected.href}</code>}
                    </div>
                    {!newPageForm && selected && (
                        <div className="cms-head-actions">
                            <span className={`cms-status ${selected.live ? "cms-status--live" : ""}`}>{selected.live ? "Live" : "Draft"}</span>
                            {selected.hasDraft && selected.live && <span className="cms-hint">Unpublished edits</span>}
                            {selected.live && <Link className="cms-button cms-button--outline" href={selected.href} target="_blank">View live <ArrowUpRight size={15} aria-hidden /></Link>}
                        </div>
                    )}
                </header>
                {storage !== "blob" && <div className="cms-notice">
                    {storage === "local" ? "Local storage. Changes are saved on this computer." :
                        unavailable ? "The CMS could not read its Vercel Blob store. Check the store connection and reload." :
                        "Connect a private Vercel Blob store to enable saving and uploads."}
                </div>}
                {newPageForm ? <NewPageForm onCreate={newPage} onCancel={() => { setNewPageForm(false); if (selected) setValue(selected.value); }} /> :
                    selected && (
                        <>
                            <fieldset className="cms-panel cms-content-panel" disabled={disabled} key={selected.id}>
                                <legend>Content</legend>
                                <ContentFields root name={selected.id.startsWith("archive:workshop") ? "workshops" : selected.id}
                                    value={value} samples={[selected.template]} onUploadActivity={delta => setUploads(count => count + delta)}
                                    onChange={update => { setValue(update); setDirty(true); setNotice(""); }} />
                            </fieldset>
                            <div className="cms-savebar">
                                <div className="cms-save-message">
                                    {notice && <p role="status">{notice}</p>}
                                    {dirty && !notice && !error && <span>Unsaved edits</span>}
                                </div>
                                <div className="cms-toolbar">
                                    {selected.kind && selected.live && <button type="button" className="cms-button cms-button--quiet" disabled={disabled} onClick={() => save("unpublish")}>Unpublish</button>}
                                    <button type="button" className="cms-button cms-button--outline" disabled={disabled || (!dirty && !!entrySaved)} onClick={() => save("draft")}>
                                        {saving === "draft" ? "Saving…" : "Save draft"}
                                    </button>
                                    <button type="button" className="cms-button cms-button--primary" disabled={disabled || (!dirty && !selected.hasDraft)} onClick={() => save("publish")}>
                                        {saving === "publish" ? "Publishing…" : "Publish"}
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                {error && <p role="alert" className="cms-error cms-request-error">{error}</p>}
            </div>
        </div>
    );
}
