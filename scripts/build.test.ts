import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { build } from './build.ts';

test('build сжимает фото, копирует остальное и очищает dist/', async () => {
    const root = await mkdtemp(join(tmpdir(), 'static-build-'));
    await mkdir(join(root, 'static/img'), { recursive: true });
    const png = await sharp({
        create: { width: 64, height: 64, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 0.5 } },
    })
        .png({ compressionLevel: 0 })
        .toBuffer();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    await writeFile(join(root, 'static/img/a.png'), png);
    await writeFile(join(root, 'static/b.svg'), svg);

    await build(root);
    await writeFile(join(root, 'dist/old.txt'), 'x');
    await build(root);

    expect((await readFile(join(root, 'dist/img/a.png'))).length).toBeLessThan(png.length);
    expect(await readFile(join(root, 'dist/b.svg'), 'utf8')).toBe(svg);
    expect(existsSync(join(root, 'dist/old.txt'))).toBe(false);
});
