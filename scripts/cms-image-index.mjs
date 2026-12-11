import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

async function images(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    return (await Promise.all(entries.map(entry => {
        const name = join(directory, entry.name);
        if (entry.isDirectory()) return images(name);
        return /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(name) ? [name.slice(6)] : [];
    }))).flat();
}
const index = "src/app/data/cms-image-paths.json";
const json = JSON.stringify((await images("public")).sort(), null, 2) + "\n";
if (await readFile(index, "utf8").catch(() => "") !== json) await writeFile(index, json);
