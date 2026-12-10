import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** Каталог репозитория, который один в один ложится в корень бакета статики */
export const DIR = 'static';

/** Каталог результата сборки: то же дерево, фотографии сжаты */
export const OUT = 'dist';

export function equal(a: Uint8Array, b: Uint8Array): boolean {
    return a.length === b.length && Buffer.compare(a, b) === 0;
}

// Content-Type задаём сами; список расширений — он же список разрешённых в static/
export const TYPES: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.svg': 'image/svg+xml',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
};

export interface Entry {
    /** путь от static/ через «/» — он же ключ в бакете */
    key: string;
    isFile: boolean;
}

/** Всё, что лежит в static/, кроме каталогов: файлы и то, что файлом не является (ссылки) */
export async function listEntries(dir = DIR): Promise<Entry[]> {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
    return entries
        .filter((entry) => !entry.isDirectory())
        .map((entry) => ({
            key: join(entry.parentPath, entry.name)
                .slice(dir.length + 1)
                .replaceAll('\\', '/'),
            isFile: entry.isFile(),
        }))
        .sort((a, b) => a.key.localeCompare(b.key));
}
