import { expect, test } from 'bun:test';
import sharp, { type Sharp } from 'sharp';
import { StaticError } from './env.ts';
import { optimize } from './optimize.ts';

/** RGBA-градиент: есть что сжимать и без потерь, и с потерями */
function gradient(width: number, height: number): Sharp {
    const data = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            data[i] = x % 256;
            data[i + 1] = y % 256;
            data[i + 2] = (x + y) % 256;
            data[i + 3] = 128 + (x % 128);
        }
    }
    return sharp(data, { raw: { width, height, channels: 4 } });
}

test('png сжимается палитрой, прозрачность и размеры те же', async () => {
    const source = await gradient(256, 256).png({ compressionLevel: 0 }).toBuffer();
    const result = await optimize('img/a.png', source);
    expect(result.length).toBeLessThan(source.length);
    const meta = await sharp(result).metadata();
    expect([meta.format, meta.width, meta.height, meta.hasAlpha, meta.isPalette]).toEqual([
        'png',
        256,
        256,
        true,
        true,
    ]);
});

test('jpeg сжимается, размеры те же', async () => {
    const source = await gradient(640, 360).flatten().jpeg({ quality: 100 }).toBuffer();
    const result = await optimize('img/a.jpg', source);
    expect(result.length).toBeLessThan(source.length);
    const meta = await sharp(result).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 640, 360]);
});

test('webp сохраняет прозрачность', async () => {
    const source = await gradient(256, 256).webp({ lossless: true }).toBuffer();
    const result = await optimize('img/a.webp', source);
    const meta = await sharp(result).metadata();
    expect([meta.format, meta.width, meta.height, meta.hasAlpha]).toEqual(['webp', 256, 256, true]);
});

test('больший результат → исходник', async () => {
    const source = await gradient(1, 1).png({ compressionLevel: 9 }).toBuffer();
    expect(await optimize('img/a.png', source)).toBe(source);
});

test('16-битный png → исходник', async () => {
    const source = await gradient(64, 64).toColourspace('rgb16').png({ compressionLevel: 0 }).toBuffer();
    expect((await sharp(source).metadata()).depth).toBe('ushort');
    expect(await optimize('img/a.png', source)).toBe(source);
});

test('анимированный webp сохраняет кадры', async () => {
    const frame = (r: number) =>
        sharp({ create: { width: 32, height: 32, channels: 4, background: { r, g: 0, b: 0, alpha: 1 } } })
            .png()
            .toBuffer();
    const frames = await Promise.all([frame(0), frame(120), frame(240)]);
    const source = await sharp(frames, { join: { animated: true } }).webp({ lossless: true }).toBuffer();
    const result = await optimize('img/a.webp', source);
    expect((await sharp(result, { animated: true }).metadata()).pages).toBe(3);
});

test('не фото не трогается', async () => {
    const source = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect(await optimize('img/a.svg', source)).toBe(source);
});

test('битая картинка → StaticError с путём', async () => {
    const promise = optimize('img/x.png', new TextEncoder().encode('junk'));
    expect(promise).rejects.toBeInstanceOf(StaticError);
    expect(promise).rejects.toThrow('img/x.png');
});

test('jpeg с поворотом из EXIF → исходник', async () => {
    const source = await gradient(64, 32).flatten().jpeg({ quality: 100 }).withMetadata({ orientation: 6 }).toBuffer();
    expect((await sharp(source).metadata()).orientation).toBe(6);
    expect(await optimize('img/a.jpg', source)).toBe(source);
});

test('jpeg с цветовым профилем → исходник', async () => {
    const source = await gradient(64, 32).flatten().jpeg({ quality: 100 }).withIccProfile('p3').toBuffer();
    expect((await sharp(source).metadata()).icc).toBeDefined();
    expect(await optimize('img/a.jpg', source)).toBe(source);
});
