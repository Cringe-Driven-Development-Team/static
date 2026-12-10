import { extname } from 'node:path';
import sharp, { type Metadata, type Sharp } from 'sharp';
import { StaticError } from './env.ts';

// Настройки по формату; версия sharp закреплена точно — от неё зависят байты результата
const ENCODE: Record<string, (image: Sharp) => Sharp> = {
    // PNG — палитра (с потерями): без потерь sharp сжимает PNG лишь на единицы процентов
    '.png': (image) => image.png({ palette: true, compressionLevel: 9, effort: 10 }),
    '.jpg': (image) => image.jpeg({ quality: 82, mozjpeg: true }),
    '.jpeg': (image) => image.jpeg({ quality: 82, mozjpeg: true }),
    '.webp': (image) => image.webp({ quality: 82, alphaQuality: 100, effort: 6 }),
    '.avif': (image) => image.avif({ quality: 82 }),
};

/** То, что сжатие обязано сохранить; расхождение — берём исходник */
const KEEP = ['format', 'width', 'height', 'hasAlpha', 'pages', 'depth', 'space', 'orientation'] as const;

/** Сжатая версия файла static/<key> либо сам source, если сжатие не помогло или что-то меняет */
export async function optimize(key: string, source: Uint8Array): Promise<Uint8Array> {
    const encode = ENCODE[extname(key)];
    if (!encode) return source;
    let before: Metadata;
    let result: Buffer;
    try {
        before = await sharp(source, { animated: true }).metadata();
        result = await encode(sharp(source, { animated: true })).toBuffer();
    } catch (err) {
        throw new StaticError(`${key}: не удалось прочитать картинку — ${(err as Error).message}`);
    }
    if (result.length >= source.length) return source;
    const after = await sharp(result, { animated: true }).metadata();
    if (KEEP.some((field) => before[field] !== after[field])) return source;
    // sharp отбрасывает цветовой профиль, не переводя цвета: P3-фото потускнеет
    if (before.icc && !after.icc) return source;
    return result;
}
