"use client";
import Image from "@/components/cms/CmsImage";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { GalleryModal } from "../components/GalleryModal";
import { PressCoverage } from "../components/PressCoverage";
import { SponsorCarousel } from "../components/SponsorCarousel";
import { SlideIn } from "../components/SlideIn";
import type { homePageData } from "@/lib/cms/defaults";

type EditionCard = { href: string; thumbnail: string; title: string; brief: string; date: string };

export default function HomeContent({ homeData, editions }: {
    homeData: ReturnType<typeof homePageData>;
    editions: EditionCard[];
}) {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const upcoming = editions.filter(edition => edition.date.slice(0, 10) >= today);
    const archives = editions.filter(edition => !edition.date || edition.date.slice(0, 10) < today);
    const eventDate = new Date(homeData.eventDate);
    return (
        <div
            className="container mx-auto px-4 lg:px-12 py-8"
            style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1' cy='1' r='1' fill='%23d4d4d4' fill-opacity='0.4'/%3E%3C/svg%3E")`,
                backgroundRepeat: 'repeat',
            }}
        >
            {/* Hero with countdown */}
            <SlideIn>
                <section className="relative overflow-hidden mb-16 max-w-7xl mx-auto">
                    <div className="relative z-10 flex flex-col lg:flex-row items-center bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-sm">
                        <div className="w-full lg:w-1/2 relative h-[420px] sm:h-[520px] lg:h-[600px] bg-zinc-950">
                            <Image
                                src={homeData.heroImage || "/logo.png"}
                                alt={homeData.heroImageAlt}
                                layout="fill"
                                objectFit="contain"
                                className="object-center"
                            />
                        </div>
                        <div className="w-full lg:w-1/2 p-8 lg:p-16 flex flex-col justify-center">
                            <h1 className="text-3xl lg:text-5xl font-bold mb-4 text-zinc-900 dark:text-white  tracking-tight">
                                {homeData.heroTitle}
                            </h1>
                            <p className="text-lg lg:text-xl mb-8 text-zinc-600 dark:text-zinc-400 leading-relaxed">
                                {homeData.heroSubtitle}
                            </p>
                            {Number.isFinite(eventDate.getTime()) && (
                                <time dateTime={homeData.eventDate} className="mb-4 text-sm font-semibold text-zinc-600 dark:text-zinc-400">
                                    {new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Lagos" }).format(eventDate)}
                                </time>
                            )}
                            {homeData.heroNotice && <div className="mb-8 p-4 bg-orange-50 dark:bg-orange-950/30 border-l-4 border-orange-500 rounded-r-md">
                                <div className="text-2xl font-bold text-orange-600 dark:text-orange-500">
                                    {homeData.heroNotice}
                                </div>

                            </div>}
                            {homeData.heroLink && homeData.heroButton && <div>
                                <Button
                                    asChild
                                    size="lg"
                                    className="bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 rounded-md px-8 h-12 text-base font-medium transition-all"
                                >
                                    <Link href={homeData.heroLink}>{homeData.heroButton}</Link>
                                </Button>
                            </div>}
                        </div>
                    </div>
                </section>
            </SlideIn>

            {/* Sponsors Carousel */}
            {homeData.sponsors.length > 0 && <SlideIn direction="right" delay={0.2}>
                <section id="partners" className="mb-24 scroll-mt-24">
                    <h2 className="text-2xl font-bold mb-8 text-center uppercase tracking-widest text-zinc-500 ">
                        Our Partners
                    </h2>
                    <SponsorCarousel sponsors={homeData.sponsors} />
                </section>
            </SlideIn>}
            {/* About Festival */}
            <SlideIn direction="left" delay={0.3}>
                <section className="mb-24 max-w-5xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl lg:text-4xl font-bold mb-6  text-zinc-900 dark:text-white">
                            About the Festival
                        </h2>
                        <div className="w-20 h-1 bg-orange-500 mx-auto rounded-full"></div>
                    </div>
                    <div className="bg-zinc-50 dark:bg-zinc-900/50 p-8 lg:p-12 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                        <p className="text-lg lg:text-xl text-zinc-700 dark:text-zinc-300 leading-relaxed text-center max-w-4xl mx-auto">
                            {homeData.aboutFestival}
                        </p>
                    </div>
                </section>
            </SlideIn>
            {([{ title: "Upcoming Editions", editions: upcoming }, { title: "Previous Editions", editions: archives }])
                .filter(group => group.editions.length).map(group => (
            <SlideIn key={group.title} direction="right" delay={0.4}>
                <section className="mb-24">
                    <div className="flex justify-between items-end mb-10 px-4">
                        <h2 className="text-3xl font-bold  text-zinc-900 dark:text-white">
                            {group.title}
                        </h2>

                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {group.editions.map((festival, index) => (
                                <SlideIn
                                    key={festival.href}
                                    direction="up"
                                    delay={0.1 * index}
                                >
                                    <div className="group cursor-pointer">
                                        <div className="relative overflow-hidden rounded-xl mb-4 shadow-sm group-hover:shadow-md transition-all duration-300 border border-zinc-200 dark:border-zinc-800">
                                            <Image
                                                src={
                                                    festival.thumbnail ||
                                                    "/logo.png"
                                                }
                                                alt={festival.title}
                                                width={400}
                                                height={300}
                                                className="w-full aspect-[4/3] object-cover transform group-hover:scale-105 transition-transform duration-500"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-6">
                                                <span className="text-white font-medium">View edition</span>
                                            </div>
                                        </div>
                                        <h3 className="text-xl font-bold mb-2 text-zinc-900 dark:text-white ">
                                            {festival.title}
                                        </h3>
                                        <p className="text-zinc-600 dark:text-zinc-400 text-sm line-clamp-2 leading-relaxed">
                                            {festival.brief}
                                        </p>
                                        <Link
                                            href={festival.href}
                                            className="text-orange-600 dark:text-orange-500 text-sm font-medium mt-3 inline-flex items-center gap-1 hover:gap-2 transition-all"
                                        >
                                            Explore <span aria-hidden="true">&rarr;</span>
                                        </Link>
                                    </div>
                                </SlideIn>
                            ))}
                    </div>
                </section>
            </SlideIn>))}
            {/* About Workshop */}
            <SlideIn direction="left" delay={0.5}>
                <section className="mb-24">
                    <div className="bg-zinc-900 text-white rounded-2xl overflow-hidden shadow-xl">
                        <div className="flex flex-col lg:flex-row">
                            <div className="lg:w-1/2 p-8 lg:p-16 flex flex-col justify-center">
                                <h2 className="text-3xl lg:text-4xl font-bold mb-6 ">
                                    About the Workshop
                                </h2>
                                <p className="text-lg text-zinc-300 mb-8 leading-relaxed">
                                    {homeData.aboutWorkshop}
                                </p>
                                <div>
                                    <Link href={homeData.workshopLink || "/workshop/2024"} passHref>
                                        <Button
                                            variant="outline"
                                            className="bg-transparent border-white text-white hover:bg-white hover:text-black transition-colors rounded-md px-8 h-12"
                                        >
                                            Learn More
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                            <div className="lg:w-1/2 relative h-64 lg:h-auto min-h-[400px]">
                                <Image
                                    src={homeData.workshopImage || "/logo.png"}
                                    alt={homeData.workshopImageAlt}
                                    layout="fill"
                                    objectFit="cover"
                                    className="object-center"
                                />
                            </div>
                        </div>
                    </div>
                </section>
            </SlideIn>
            <Separator className="my-12" />
            {/* Press Coverage */}
            <SlideIn direction="left" delay={0.7}>
                <PressCoverage articles={homeData.pressAppearances} />
            </SlideIn>
            {/* Call to Collaborators */}
            <SlideIn direction="right" delay={0.8}>
                <section className="mb-24 bg-orange-50 dark:bg-orange-950/20 p-12 lg:p-20 rounded-2xl text-center border border-orange-100 dark:border-orange-900/50">
                    <h2 className="text-3xl lg:text-4xl font-bold mb-6  text-zinc-900 dark:text-white">
                        {homeData.callToAction.title}
                    </h2>
                    <p className="mb-10 text-lg lg:text-xl text-zinc-600 dark:text-zinc-300 max-w-2xl mx-auto">
                        {homeData.callToAction.description}
                    </p>
                    <Button className="bg-orange-600 text-white hover:bg-orange-700 h-12 px-8 rounded-md text-base" asChild>
                        <a href={homeData.callToAction.buttonLink || "/contact"}>
                            {homeData.callToAction.buttonText}
                        </a>
                    </Button>
                </section>
            </SlideIn>
            {/* Gallery */}
            <SlideIn direction="up" delay={0.9}>
                <section className="mb-24">
                    <h2 className="text-3xl font-bold mb-10  text-zinc-900 dark:text-white">Gallery</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {homeData.gallery.map((item, index) => (
                            <GalleryModal
                                key={index}
                                images={homeData.gallery}
                                initialSlide={index}
                            >
                                <div className="cursor-pointer">
                                    <Image
                                        src={item.image || "/logo.png"}
                                        alt={item.alt}
                                        width={300}
                                        height={300}
                                        className="rounded-lg object-cover w-full h-full aspect-square"
                                    />
                                </div>
                            </GalleryModal>
                        ))}
                    </div>
                </section>
            </SlideIn>
        </div>
    );
}
