import fs from 'node:fs';
import path from 'node:path';

export const PRODUCT_ASSETS_ROOT = path.resolve(
  __dirname,
  '../../../external/asaan-karobar/e-commerce/s3-assets'
);

let assetMapCache: Map<string, string> | null = null;

function buildAssetMap(): Map<string, string> {
  const map = new Map<string, string>();
  if (!fs.existsSync(PRODUCT_ASSETS_ROOT)) {
    return map;
  }

  function walk(dir: string, relPrefix: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, relPath);
      } else if (entry.isFile()) {
        const publicUrl = `/api/product-assets/${relPath}`;
        const lowerFile = entry.name.toLowerCase();
        const ext = path.extname(lowerFile);
        const baseName = ext ? lowerFile.slice(0, -ext.length) : lowerFile;
        if (!map.has(lowerFile)) {
          map.set(lowerFile, publicUrl);
        }
        if (baseName && !map.has(baseName)) {
          map.set(baseName, publicUrl);
        }
      }
    }
  }

  walk(PRODUCT_ASSETS_ROOT, '');
  return map;
}

function getAssetMap(): Map<string, string> {
  if (!assetMapCache) {
    assetMapCache = buildAssetMap();
  }
  return assetMapCache;
}

function extractFilename(rawUrl: string): string {
  const withoutQuery = rawUrl.split('?')[0].split('#')[0];
  const segments = withoutQuery.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || '';
  try {
    return decodeURIComponent(last).toLowerCase();
  } catch {
    return last.toLowerCase();
  }
}

export function resolveLocalProductImageUrl(
  imageUrl?: string | null,
  slug?: string | null,
  name?: string | null
): string {
  const raw = (imageUrl || '').trim();
  if (raw.startsWith('/api/product-assets/') || raw.startsWith('/uploads/')) {
    return raw;
  }

  const map = getAssetMap();

  if (raw) {
    const filename = extractFilename(raw);
    if (filename) {
      const byFile = map.get(filename);
      if (byFile) return byFile;
      const ext = path.extname(filename);
      const base = ext ? filename.slice(0, -ext.length) : filename;
      const byBase = map.get(base);
      if (byBase) return byBase;
    }
  }

  if (slug && slug.trim()) {
    const bySlug = map.get(slug.trim().toLowerCase());
    if (bySlug) return bySlug;
  }

  if (name && name.trim()) {
    const normalized = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (normalized) {
      const byName = map.get(normalized);
      if (byName) return byName;
    }
  }

  return raw;
}
