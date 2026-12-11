import Image from "@/components/cms/CmsImage";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { SponsorCarousel } from "@/components/SponsorCarousel";
import { pageLabels, type PublicPage } from "@/lib/cms/model";

export default function PublicContentPage({ page }: { page: PublicPage }) {
    const { kind, content } = page;
    const gallery = content.gallery.filter(item => item.image);
    const sponsors = content.sponsors.filter(item => item.name && item.logo);
    return (
        <article className="container mx-auto max-w-6xl px-4 py-12 lg:py-20">
            <header className={`grid items-center gap-10 rounded-2xl border border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-800 dark:bg-zinc-900/50 sm:p-10 ${content.image ? "lg:grid-cols-2" : ""}`}>
                <div>
                    <p className="mb-3 text-sm font-bold uppercase tracking-widest text-orange-700 dark:text-orange-400">
                        {pageLabels[kind]}
                    </p>
                    <h1 className="text-4xl font-black tracking-tight lg:text-6xl">{content.title}</h1>
                    {content.summary && <p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">{content.summary}</p>}
                    {(content.date || content.location) && (
                        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
                            {content.date && <li className="flex items-center gap-2"><CalendarDays size={18} aria-hidden />{content.date}</li>}
                            {content.location && <li className="flex items-center gap-2"><MapPin size={18} aria-hidden />{content.location}</li>}
                        </ul>
                    )}
                    {content.ctaLabel && content.ctaHref && (
                        <Link href={content.ctaHref} className="mt-7 inline-flex items-center gap-2 rounded-md bg-orange-700 px-5 py-3 font-semibold text-white hover:bg-orange-800">
                            {content.ctaLabel}<ArrowUpRight size={18} aria-hidden />
                        </Link>
                    )}
                </div>
                {content.image && (
                    <Image priority src={content.image} alt={content.imageAlt || content.title} width={1200} height={1000}
                        sizes="(min-width: 1024px) 520px, 100vw" className="h-auto max-h-[640px] w-full rounded-xl object-contain" />
                )}
            </header>
            {content.sections.filter(section => section.title || section.body).map((section, index) => (
                <section key={index} className="mx-auto mt-12 max-w-3xl">
                    {section.title && <h2 className="mb-3 text-2xl font-bold sm:text-3xl">{section.title}</h2>}
                    {section.body && <p className="whitespace-pre-line text-lg leading-relaxed text-zinc-600 dark:text-zinc-300">{section.body}</p>}
                </section>
            ))}
            {gallery.length > 0 && (
                <section className="mt-14">
                    <h2 className="mb-6 text-2xl font-bold">Gallery</h2>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {gallery.map((photo, index) => (
                            <figure key={index}>
                                <Image src={photo.image} alt={photo.alt} width={580} height={420}
                                    sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
                                    className="aspect-[4/3] w-full rounded-lg object-cover" />
                                {photo.alt && <figcaption className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{photo.alt}</figcaption>}
                            </figure>
                        ))}
                    </div>
                </section>
            )}
            {sponsors.length > 0 && (
                <section className="mt-14 px-10">
                    <h2 className="mb-6 text-center text-2xl font-bold">Sponsors & partners</h2>
                    <SponsorCarousel sponsors={sponsors} />
                </section>
            )}
        </article>
    );
}
