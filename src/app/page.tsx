import HomeView from "./HomeView";
import { getPublished } from "@/lib/cms/content";

export default async function Home() {
    return <HomeView published={await getPublished()} />;
}
