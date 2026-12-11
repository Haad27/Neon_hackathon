import fs from 'fs';
import path from 'path';

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

export interface StoredFile {
  key: string;
  url: string;
  storageProvider: 'local' | 's3';
}

export function ensureUploadDir(subdir = ''): string {
  const dir = subdir ? path.join(UPLOAD_ROOT, subdir) : UPLOAD_ROOT;
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export async function saveUploadedFile(
  buffer: Buffer,
  filename: string,
  subdir = 'misc'
): Promise<StoredFile> {
  const dir = ensureUploadDir(subdir);
  const safeName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const fullPath = path.join(dir, safeName);
  await fs.promises.writeFile(fullPath, buffer);
  return {
    key: `${subdir}/${safeName}`,
    url: `/uploads/${subdir}/${safeName}`,
    storageProvider: 'local',
  };
}

export function getUploadRoot(): string {
  return ensureUploadDir();
}
