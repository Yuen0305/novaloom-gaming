import AdmZip from 'adm-zip';
import fs from 'node:fs';
import path from 'node:path';
const ALLOWED_EXTENSIONS = new Set([
    '.html',
    '.htm',
    '.js',
    '.mjs',
    '.css',
    '.json',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.svg',
    '.ico',
    '.mp3',
    '.wav',
    '.ogg',
    '.m4a',
    '.mp4',
    '.webm',
    '.glb',
    '.gltf',
    '.bin',
    '.hdr',
    '.woff',
    '.woff2',
    '.ttf',
    '.otf',
    '.wasm',
    '.txt',
    '.atlas',
    '.fnt',
    '.xml',
    '.csv',
]);
/**
 * Safely extracts a creator-uploaded HTML5 game ZIP into `targetDir`.
 * - Prevents zip-slip (`../`) path traversal attacks
 * - Auto-strips a single wrapping top-level folder if `folder/index.html` is used
 * - Validates presence of `index.html`
 */
export function extractGameZipSafely(zipBuffer, targetDir) {
    const zip = new AdmZip(zipBuffer);
    const entries = zip.getEntries().filter((e) => !e.isDirectory);
    if (entries.length === 0) {
        throw new Error('ZIP_EMPTY');
    }
    if (entries.length > 800) {
        throw new Error('ZIP_TOO_MANY_FILES');
    }
    // Normalize slashes and detect common single wrapper directory (e.g., "mygame/index.html")
    const normPaths = entries.map((e) => e.entryName.replace(/\\/g, '/').replace(/^\/+/, ''));
    const topSegments = new Set(normPaths
        .filter((p) => !p.startsWith('__MACOSX/'))
        .map((p) => (p.includes('/') ? p.split('/')[0] : '')));
    const stripPrefix = topSegments.size === 1 && !topSegments.has('')
        ? `${Array.from(topSegments)[0]}/`
        : '';
    const staged = [];
    let hasIndexHtml = false;
    let totalUncompressed = 0;
    for (let i = 0; i < entries.length; i++) {
        let rel = normPaths[i];
        if (rel.startsWith('__MACOSX/') || rel.endsWith('.DS_Store'))
            continue;
        if (stripPrefix && rel.startsWith(stripPrefix)) {
            rel = rel.slice(stripPrefix.length);
        }
        if (!rel || rel.includes('..') || path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) {
            throw new Error('ZIP_INVALID_PATH');
        }
        const ext = path.extname(rel).toLowerCase();
        if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
            // Skip disallowed executable/script types safely
            continue;
        }
        const data = entries[i].getData();
        totalUncompressed += data.length;
        if (totalUncompressed > 80 * 1024 * 1024) {
            throw new Error('ZIP_TOO_LARGE');
        }
        if (rel.toLowerCase() === 'index.html') {
            hasIndexHtml = true;
        }
        staged.push({ relPath: rel, data });
    }
    if (!hasIndexHtml) {
        throw new Error('ZIP_MISSING_INDEX_HTML');
    }
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.mkdirSync(targetDir, { recursive: true });
    const resolvedRoot = path.resolve(targetDir);
    for (const item of staged) {
        const dest = path.resolve(resolvedRoot, item.relPath);
        if (!dest.startsWith(resolvedRoot + path.sep) && dest !== resolvedRoot) {
            throw new Error('ZIP_INVALID_PATH');
        }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, item.data);
    }
    return { fileCount: staged.length };
}
