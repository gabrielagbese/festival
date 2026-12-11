"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowUpRight, ChartNoAxesColumnIncreasing, ChevronRight, Globe2, Image as ImageIcon, LayoutTemplate, LockKeyhole, LogOut, Plus, UsersRound } from "lucide-react";
import StudioBrand from "./StudioBrand";
import { CmsRequestError, cmsRequest, ContentFields } from "./Fields";
import { newPageContent, pageId, pageIdentity, pageKinds, pageLabels, pagePath,
    type CmsDocument, type ContentValue, type EditorEntry, type PageKind } from "@/lib/cms/model";

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const jsonHeaders = { "Content-Type": "application/json" };

export function CmsLogin({ googleEnabled, passwordEnabled, notice }: {
    googleEnabled: boolean;
    passwordEnabled: boolean;
    notice?: string;
}) {
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const ready = useSyncExternalStore(subscribe, clientReady, serverReady);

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
                {notice && <p role="alert" className="cms-error">{notice}</p>}
                {googleEnabled && (
                    // OAuth needs a top-level request with no Next.js prefetch.
                    // eslint-disable-next-line @next/next/no-html-link-for-pages
                    <a className="cms-google-signin" href="/api/cms/google">
                        <Image src="/google-sign-in.png" alt="Sign in with Google" width={180} height={40} unoptimized />
                    </a>
                )}
                {passwordEnabled && (
                    <form className={googleEnabled ? "cms-local-signin" : undefined} onSubmit={signIn}>
                        <div className="cms-field">
                            <label htmlFor="cms-password">{googleEnabled ? "Local test password" : "Studio password"}</label>
                            <input id="cms-password" type="password" autoComplete="current-password" maxLength={256}
                                required disabled={!ready || busy} value={password} onChange={event => setPassword(event.target.value)} />
                        </div>
                        {error && <p role="alert" className="cms-error">{error}</p>}
                        <button className="cms-button cms-button--primary" disabled={!ready || busy}>
                            <LockKeyhole size={16} aria-hidden />{busy ? "Signing in…" : "Sign in"}
                        </button>
                    </form>
                )}
                {!googleEnabled && !passwordEnabled && (
                    <p className="cms-notice">Studio sign-in needs to be configured. Contact the site administrator.</p>
                )}
                <Link href="/" className="cms-site-link">Back to the festival <ArrowUpRight size={14} aria-hidden /></Link>
            </div>
            <div className="cms-login-art" aria-hidden="true"><span>C</span></div>
        </div>
    );
}

type SaveAction = "draft" | "publish" | "unpublish" | "restore" | "rename" | "delete";
type SaveResult = { revision: string; live: boolean; hasDraft: boolean; value: ContentValue; warning?: string };
type Version = { version: string; saved: string };
type Asset = { path: string; uploaded: string };
type Conflict = { document: CmsDocument; revision: string } | null;
type EditorProps = {
    entries: EditorEntry[];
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

export function CmsEditor({ entries: initialEntries, storage, unavailable }: EditorProps) {
    const [entries, setEntries] = useState(initialEntries);
    const [selected, setSelected] = useState<EditorEntry | undefined>(initialEntries[0]);
    const [value, setValue] = useState<ContentValue>(initialEntries[0]?.value ?? null);
    const [conflict, setConflict] = useState<Conflict>();
    const [versions, setVersions] = useState<Version[]>();
    const [assets, setAssets] = useState<Asset[]>();
    const [loadPanel, setLoadPanel] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [target, setTarget] = useState("");
    const [newPageForm, setNewPageForm] = useState(false);
    const [saving, setSaving] = useState<SaveAction | "signout" | null>(null);
    const [uploads, setUploads] = useState(0);
    const [dirty, setDirty] = useState(false);
    const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const busy = Boolean(saving || uploads || loadPanel);
    const disabled = storage === "disabled" || busy || !ready;
    const entrySaved = selected && entries.some(entry => entry.id === selected.id);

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
        setConflict(undefined);
        setVersions(undefined);
        setAssets(undefined);
        setRenaming(false);
    }

    function newPage(kind: PageKind, slug: string) {
        const id = pageId(kind, slug);
        const href = pagePath(kind, slug);
        if (entries.some(entry => entry.href === href) || href === "/festival/2026" || href === "/workshop/2022") {
            return "That URL is already in use.";
        }
        const entry: EditorEntry = {
            id, label: `New ${pageLabels[kind].toLowerCase()}`, href, kind, slug,
            group: "Custom pages", revision: "", template: newPageContent, value: newPageContent, live: false, hasDraft: true,
        };
        open(entry);
    }

    function updateEntry(saved: EditorEntry, priorId: string, keepEdits = false) {
        setSelected(saved);
        setEntries(current => current.some(entry => entry.id === priorId)
            ? current.map(entry => entry.id === priorId ? saved : entry)
            : [...current, saved]);
        if (!keepEdits) {
            setValue(saved.value);
            setDirty(false);
        }
    }

    function resolveConflict(keepEdits: boolean) {
        if (!selected || conflict === undefined) return;
        setConflict(undefined);
        setError("");
        if (conflict) {
            const { revision, document } = conflict;
            updateEntry({ ...selected, revision, value: document.draft,
                live: !selected.kind || document.published !== undefined,
                hasDraft: JSON.stringify(document.draft) !== JSON.stringify(document.published),
            }, selected.id, keepEdits);
        } else if (selected.kind) {
            setEntries(current => current.filter(entry => entry.id !== selected.id));
            if (keepEdits) setSelected({ ...selected, revision: "", live: false, hasDraft: true });
            else {
                const first = entries.find(entry => entry.id !== selected.id);
                setSelected(first);
                setValue(first?.value ?? null);
                setDirty(false);
            }
        }
        if (keepEdits) {
            setDirty(true);
            setNotice("Your edits are ready to save against the latest version.");
        }
    }

    function handleError(error: unknown) {
        if (error instanceof CmsRequestError && error.latest !== undefined) setConflict(error.latest);
        setError(error instanceof Error ? error.message : "Could not complete the request.");
    }

    async function save(action: SaveAction, extra: { version?: string; target?: string } = {}) {
        if (!selected || disabled || conflict !== undefined) return;
        if (action === "unpublish" && !window.confirm("Remove this page from the public site? Your draft will be kept.")) return;
        if (action === "delete" && !window.confirm("Delete this page and its saved versions?")) return;
        if ((action === "restore" || action === "delete") && !mayLeave()) return;
        setSaving(action);
        setError("");
        setNotice("");
        try {
            const result = await cmsRequest<SaveResult>("/api/cms", {
                method: "PUT", headers: jsonHeaders,
                body: JSON.stringify({ action, id: selected.id, kind: selected.kind, slug: selected.slug,
                    revision: selected.revision, value, ...extra }),
            });
            if (action === "delete") {
                const remaining = entries.filter(entry => entry.id !== selected.id);
                setSelected(remaining[0]);
                setValue(remaining[0]?.value ?? null);
                setEntries(remaining);
                setDirty(false);
                setVersions(undefined);
                setRenaming(false);
            } else if (action === "rename" && selected.kind && extra.target) {
                const slug = extra.target;
                updateEntry({ ...selected, id: pageId(selected.kind, slug), slug, href: pagePath(selected.kind, slug),
                    revision: result.revision }, selected.id, true);
                setRenaming(false);
            } else {
                const label = selected.kind ? (result.value as typeof newPageContent).title.trim() || selected.label : selected.label;
                updateEntry({ ...selected, value: result.value, label, revision: result.revision,
                    live: result.live, hasDraft: result.hasDraft }, selected.id);
                if (action === "publish") setVersions(undefined);
            }
            setNotice(result.warning || {
                draft: "Draft saved.", publish: "Published to the festival site.", unpublish: "Page unpublished. Your draft is saved.",
                restore: "Version restored to draft.", rename: "Page address updated.", delete: "Page deleted.",
            }[action]);
        } catch (error) {
            handleError(error);
        } finally {
            setSaving(null);
        }
    }

    async function openVersions(id: string) {
        if (versions) { setVersions(undefined); return; }
        setLoadPanel(true);
        setError("");
        try {
            const result = await cmsRequest<{ versions: Version[] }>(`/api/cms?id=${encodeURIComponent(id)}`, {});
            setVersions(result.versions);
        } catch (error) {
            handleError(error);
        } finally {
            setLoadPanel(false);
        }
    }

    async function openAssets() {
        if (assets) { setAssets(undefined); return; }
        setLoadPanel(true);
        setError("");
        try {
            const result = await cmsRequest<{ assets: Asset[] }>("/api/cms/media", {});
            setAssets(result.assets);
        } catch (error) {
            handleError(error);
        } finally {
            setLoadPanel(false);
        }
    }

    async function removeAsset(path: string) {
        if (dirty || !window.confirm("Permanently delete this unused image?")) return;
        setLoadPanel(true);
        setError("");
        try {
            await cmsRequest("/api/cms/media", { method: "DELETE", headers: jsonHeaders, body: JSON.stringify({ path }) });
            setAssets(current => current?.filter(asset => asset.path !== path));
        } catch (error) {
            handleError(error);
        } finally {
            setLoadPanel(false);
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
                <Link className="cms-nav-item cms-analytics-nav" href="/cms/analytics" prefetch={false}
                    onClick={event => { if (busy || !mayLeave()) event.preventDefault(); }}>
                    <ChartNoAxesColumnIncreasing size={17} aria-hidden />Analytics
                </Link>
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
                    <button type="button" disabled={disabled} aria-expanded={!!assets} onClick={openAssets}><ImageIcon size={15} aria-hidden />Media library</button>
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
                            {entrySaved && selected.hasDraft && <a className="cms-button cms-button--outline" target="_blank" rel="noopener" href={`/cms/preview?id=${encodeURIComponent(selected.id)}`}>Preview saved draft <ArrowUpRight size={15} aria-hidden /></a>}
                            {selected.live && <Link className="cms-button cms-button--outline" href={selected.href} target="_blank">View live <ArrowUpRight size={15} aria-hidden /></Link>}
                        </div>
                    )}
                </header>
                {storage !== "blob" && <div className="cms-notice">
                    {storage === "local" ? "Local storage. Changes are saved on this computer." :
                        unavailable ? "The CMS could not read its storage. Check the database and Blob connections." :
                        "Connect a private Vercel Blob store to enable saving and uploads."}
                </div>}
                {assets && (
                    <section className="cms-panel cms-management" aria-label="Media library">
                        <h2>Media library</h2>
                        {!assets.length && <p>Images uploaded from your page fields appear here.</p>}
                        {dirty && <p>Save your edits before removing images.</p>}
                        <div className="cms-assets">
                            {assets.map(asset => (
                                <div key={asset.path}>
                                    <div className="cms-image-preview"><Image src={asset.path} width={88} height={72} alt="" unoptimized /></div>
                                    <button type="button" className="cms-button cms-button--outline" disabled={busy} onClick={async () => {
                                        try { await navigator.clipboard.writeText(asset.path); setNotice("Image path copied."); }
                                        catch (error) { handleError(error); }
                                    }}>Copy path</button>
                                    <button type="button" className="cms-button cms-button--quiet" disabled={busy || dirty}
                                        onClick={() => removeAsset(asset.path)}>Delete image</button>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
                {newPageForm ? <NewPageForm onCreate={newPage} onCancel={() => { setNewPageForm(false); if (selected) setValue(selected.value); }} /> :
                    selected && (
                        <>
                            {conflict !== undefined && (
                                <div className="cms-notice" role="alert">
                                    <p>{error}</p>
                                    {conflict && <details><summary>Review latest saved content</summary><pre className="cms-conflict-content">{JSON.stringify(conflict.document.draft, null, 2)}</pre></details>}
                                    <div className="cms-toolbar">
                                        <button type="button" className="cms-button cms-button--outline" onClick={() => resolveConflict(false)}>Load latest</button>
                                        <button type="button" className="cms-button cms-button--outline" onClick={() => resolveConflict(true)}>Keep my edits</button>
                                    </div>
                                </div>
                            )}
                            {entrySaved && (
                                <section className="cms-panel cms-management" aria-label="Page management">
                                    <div className="cms-toolbar">
                                        <button type="button" className="cms-button cms-button--outline" disabled={disabled}
                                            aria-expanded={!!versions} onClick={() => openVersions(selected.id)}>Published versions</button>
                                        {selected.kind && <button type="button" className="cms-button cms-button--outline" disabled={disabled}
                                            aria-expanded={renaming} onClick={() => { setTarget(selected.slug || ""); setRenaming(!renaming); }}>Change URL</button>}
                                        {selected.kind && !selected.live && <button type="button" className="cms-button cms-button--quiet" disabled={disabled}
                                            onClick={() => save("delete")}>Delete page</button>}
                                    </div>
                                    {renaming && (
                                        <form className="cms-toolbar cms-address" onSubmit={event => { event.preventDefault(); void save("rename", { target: target.trim() }); }}>
                                            <div className="cms-field">
                                                <label htmlFor="cms-rename">{selected.kind === "promo" ? "New year" : "New URL slug"}</label>
                                                <input id="cms-rename" required maxLength={80} value={target} onChange={event => setTarget(event.target.value)} />
                                            </div>
                                            <button className="cms-button cms-button--primary" disabled={disabled || target.trim() === selected.slug}>Update URL</button>
                                        </form>
                                    )}
                                    {versions && (versions.length ? (
                                        <ul className="cms-versions">
                                            {versions.map(version => <li key={version.version}>
                                                <time dateTime={version.saved}>{new Date(version.saved).toLocaleString()}</time>
                                                <button type="button" className="cms-button cms-button--outline" disabled={disabled}
                                                    onClick={() => save("restore", { version: version.version })}>Restore to draft</button>
                                            </li>)}
                                        </ul>
                                    ) : <p>No versions have been published from the studio.</p>)}
                                </section>
                            )}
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
                                    <button type="button" className="cms-button cms-button--outline" disabled={disabled || conflict !== undefined || (!dirty && !!entrySaved)} onClick={() => save("draft")}>
                                        {saving === "draft" ? "Saving…" : "Save draft"}
                                    </button>
                                    <button type="button" className="cms-button cms-button--primary" disabled={disabled || conflict !== undefined || (!dirty && !selected.hasDraft)} onClick={() => save("publish")}>
                                        {saving === "publish" ? "Publishing…" : "Publish"}
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                {error && conflict === undefined && <p role="alert" className="cms-error cms-request-error">{error}</p>}
            </div>
        </div>
    );
}
