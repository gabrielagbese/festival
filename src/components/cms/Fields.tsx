"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Plus, Trash2 } from "lucide-react";
import { fieldKind, isImage, listItemSamples, type CmsDocument, type ContentValue } from "@/lib/cms/model";

export class CmsRequestError extends Error {
    constructor(message: string, public status: number, public latest?: { document: CmsDocument; revision: string } | null) {
        super(message);
    }
}

export async function cmsRequest<T>(url: string, options: RequestInit): Promise<T> {
    const response = await fetch(url, options);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new CmsRequestError(body.error || (response.status === 413 ? "Choose a smaller file." : "The request failed. Try again."), response.status, body.latest);
    }
    return body;
}

export const fieldLabel = (key: string) => ({
    ctaLabel: "Button label", ctaHref: "Button link", heroButton: "Hero button label",
    heroLink: "Hero button link", alt: "Image description (alt text)", imageAlt: "Image description (alt text)",
    posterAlt: "Poster description (alt text)", workshopImageAlt: "Workshop image description (alt text)",
    heroImageAlt: "Hero image description (alt text)", eventDate: "Event date", id: "Internal ID",
    callToAction: "Collaborator call to action", pressAppearances: "Press coverage",
    eyebrow: "Badge text", sections: "Page sections", summary: "Introduction",
} as Record<string, string>)[key] || (key.replace(/([a-z])([A-Z])/g, (_match, left: string, right: string) => `${left} ${right.toLowerCase()}`).replace(/^[a-z]/, first => first.toUpperCase()));

type RecordValue = { [key: string]: ContentValue };

function record(value: ContentValue): value is RecordValue {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function blank(value: ContentValue): ContentValue {
    if (Array.isArray(value)) return [];
    if (record(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blank(item)]));
    if (typeof value === "string") return "";
    if (typeof value === "number") return 0;
    if (typeof value === "boolean") return false;
    return null;
}

type Activity = (delta: number) => void;
type FieldUpdate = (previous: ContentValue) => ContentValue;
type FieldProps = {
    name: string;
    value: ContentValue;
    samples: ContentValue[];
    onChange: (update: FieldUpdate) => void;
    onUploadActivity: Activity;
    root?: boolean;
};

function ImageField({ label, value, onChange, onUploadActivity }: {
    label: string; value: string; onChange: (value: string) => void; onUploadActivity: Activity;
}) {
    const id = useId();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    return (
        <div className="cms-field cms-image-field">
            <label htmlFor={id}>{label}</label>
            <div className="cms-image-row">
                <div className="cms-image-preview">
                    {value && isImage(value) ? (
                        // Native rendering avoids an optimizer request for every editor thumbnail.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={value} alt="" loading="lazy" decoding="async" />
                    ) : <ImagePlus size={22} aria-hidden />}
                </div>
                <div className="cms-image-controls">
                    <input id={id} value={value} onChange={event => onChange(event.target.value)} placeholder="/images/your-image.jpg" disabled={busy} />
                    <label className="cms-button cms-button--outline cms-upload">
                        <ImagePlus size={16} aria-hidden />{busy ? "Uploading…" : "Upload image"}
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy} onChange={async event => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (!file) return;
                            setError("");
                            if (file.size > 4 * 1024 * 1024) {
                                setError("Choose an image up to 4 MB.");
                                return;
                            }
                            const data = new FormData();
                            data.set("image", file);
                            setBusy(true);
                            onUploadActivity(1);
                            try {
                                const { url } = await cmsRequest<{ url: string }>("/api/cms/media", { method: "POST", body: data });
                                onChange(url);
                            } catch (error) {
                                setError(error instanceof Error ? error.message : "Upload failed.");
                            } finally {
                                onUploadActivity(-1);
                                setBusy(false);
                            }
                        }} />
                    </label>
                    <span className="cms-hint">Up to 4 MB</span>
                </div>
            </div>
            {error && <p className="cms-error" role="alert">{error}</p>}
        </div>
    );
}

function FieldList({ name, value, samples, onChange, onUploadActivity }: FieldProps & { value: ContentValue[] }) {
    const available = samples.flatMap(sample => Array.isArray(sample) ? sample : []);
    const items = listItemSamples(name, available);
    const sample = items.find(item => typeof item === typeof value[0]) ?? items[0];
    const label = fieldLabel(name);
    const [openItem, setOpenItem] = useState<number>();
    function move(from: number, to: number) {
        const reordered = [...value];
        [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
        onChange(() => reordered);
    }
    return (
        <div className="cms-list">
            <div className="cms-list-heading">
                <strong>{label}</strong>
                <span className="cms-count">{value.length}</span>
            </div>
            {value.map((item, index) => {
                const title = record(item) && (item.title || item.name || item.alt || item.day);
                return (
                    <details className="cms-list-item" key={index} open={openItem === index}>
                        <summary>
                            <ChevronDown size={16} aria-hidden />
                            <span>{typeof title === "string" && title.trim() ? title : `Item ${index + 1}`}</span>
                        </summary>
                        <div className="cms-list-body">
                            <ContentFields root={record(item)} name={name === "images" && typeof item === "string" ? "image" : "value"} value={item}
                                samples={items} onUploadActivity={onUploadActivity} onChange={update => onChange(previous => (previous as ContentValue[]).map((entry, pos) => pos === index ? update(entry) : entry))} />
                            <div className="cms-list-actions">
                                <button type="button" title="Move up" aria-label="Move up" className="cms-icon-button" disabled={!index} onClick={() => move(index, index - 1)}><ArrowUp size={16} /></button>
                                <button type="button" title="Move down" aria-label="Move down" className="cms-icon-button" disabled={index === value.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={16} /></button>
                                <button type="button" className="cms-button cms-button--quiet cms-remove" onClick={() => onChange(() => value.filter((_, pos) => index !== pos))}><Trash2 size={15} />Remove item</button>
                            </div>
                        </div>
                    </details>
                );
            })}
            {items.length > 0 && (
                <button type="button" className="cms-button cms-button--outline" onClick={() => { setOpenItem(value.length); onChange(() => [...value, blank(sample)]); }}>
                    <Plus size={16} aria-hidden />{name === "gallery" || name === "images" ? "Add photo" : "Add item"}
                </button>
            )}
            {!value.length && !items.length && <div className="cms-hint">No items in this archive section.</div>}
        </div>
    );
}

export function ContentFields({ name, value, samples, onChange, onUploadActivity, root }: FieldProps) {
    const id = useId();
    const label = fieldLabel(name);
    if (Array.isArray(value)) {
        return <FieldList name={name} value={value} samples={samples} onChange={onChange} onUploadActivity={onUploadActivity} />;
    }
    if (record(value)) {
        const fields = Object.entries(value).map(([key, item]) => (
            <ContentFields key={key} name={key} value={item} onUploadActivity={onUploadActivity}
                samples={samples.filter(record).filter(sample => Object.hasOwn(sample, key)).map(sample => sample[key])}
                onChange={update => onChange(previous => {
                    const fields = previous as RecordValue;
                    return { ...fields, [key]: update(fields[key]) };
                })} />
        ));
        return root ? <div className="cms-fields">{fields}</div> : (
            <details className="cms-group-field">
                <summary><ChevronDown size={16} aria-hidden />{label}</summary>
                <div className="cms-fields">{fields}</div>
            </details>
        );
    }
    if (typeof value === "string") {
        const kind = fieldKind(name);
        if (kind === "image") return <ImageField label={label} value={value} onChange={next => onChange(() => next)} onUploadActivity={onUploadActivity} />;
        return (
            <div className="cms-field">
                <label htmlFor={id}>{label}</label>
                {kind === "paragraph" ? (
                    <textarea id={id} rows={4} value={value} onChange={event => { const next = event.target.value; onChange(() => next); }} />
                ) : (
                    <input id={id} value={value} onChange={event => { const next = event.target.value; onChange(() => next); }}
                        placeholder={kind === "link" ? "https:// or /page" : undefined} />
                )}
            </div>
        );
    }
    if (typeof value === "number") return <div className="cms-field"><label htmlFor={id}>{label}</label><input id={id} type="number" value={value} onChange={event => { const next = event.target.valueAsNumber || 0; onChange(() => next); }} /></div>;
    if (typeof value === "boolean") return <label className="cms-check"><input type="checkbox" checked={value} onChange={event => { const next = event.target.checked; onChange(() => next); }} />{label}</label>;
    return null;
}
