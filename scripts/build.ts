import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { DIR, OUT, listEntries } from './files.ts';
import { optimize } from './optimize.ts';

const PARALLEL = 8;

const kb = (bytes: number) => `${Math.round(bytes / 1024)} КБ`;

/** static/** → dist/**: фотографии сжаты, остальное скопировано как есть */
export async function build(root = '.'): Promise<void> {
    const src = join(root, DIR);
    const out = join(root, OUT);
    await rm(out, { recursive: true, force: true });
    const keys = (await listEntries(src)).map((entry) => entry.key);

    let before = 0;
    let after = 0;
    for (let i = 0; i < keys.length; i += PARALLEL) {
        await Promise.all(
            keys.slice(i, i + PARALLEL).map(async (key) => {
                const source = await readFile(join(src, key));
                const result = await optimize(key, source);
                await mkdir(dirname(join(out, key)), { recursive: true });
                await writeFile(join(out, key), result);
                before += source.length;
                after += result.length;
                if (result === source) {
                    console.log(`${key}  исходник`);
                } else {
                    const saved = Math.round((1 - result.length / source.length) * 100);
                    console.log(`${key}  ${kb(source.length)} → ${kb(result.length)} (−${saved}%)`);
                }
            }),
        );
    }
    console.log(`${OUT}/: файлов — ${keys.length}, было — ${kb(before)}, стало — ${kb(after)}`);
}
