import { expect, test } from 'bun:test';
import sharp from 'sharp';
import { sameBuild } from './check.ts';

const image = (r: number) =>
    sharp({ create: { width: 64, height: 64, channels: 4, background: { r, g: 20, b: 30, alpha: 0.5 } } });

test('исходник и его сжатая версия дают одну сборку', async () => {
    const source = await image(10).png({ compressionLevel: 0 }).toBuffer();
    const optimized = await image(10).png({ palette: true, compressionLevel: 9, effort: 10 }).toBuffer();
    expect(await sameBuild('img/a.png', optimized, source)).toBe(true);
});

test('разные картинки дают разные сборки', async () => {
    const a = await image(10).png({ compressionLevel: 0 }).toBuffer();
    const b = await image(200).png({ compressionLevel: 0 }).toBuffer();
    expect(await sameBuild('img/a.png', a, b)).toBe(false);
});
