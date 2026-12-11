import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local'), override: true });
dotenv.config();

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');
const PRESIGN_EXPIRY_SECONDS = 86400; // 24 hours

export interface StoredFile {
  key: string;
  url: string;
  storageProvider: 'local' | 's3';
}

export interface StorageInfo {
  provider: 'local' | 's3';
  bucket: string | null;
  region: string | null;
}

const MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.json': 'application/json',
  '.txt': 'text/plain',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

let s3ClientInstance: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    });
  }
  return s3ClientInstance;
}

export function normalizeS3Folder(subdir: string): string {
  const cleaned = subdir.replace(/^\/+|\/+$/g, '');
  if (!cleaned) return 'misc';
  const lower = cleaned.toLowerCase();
  if (lower === 'products' || lower === 'product') return 'Products';
  if (lower === 'vm' || lower === 'voice' || lower === 'whatsapp' || lower === 'chats') return 'VM';
  if (lower === 'cvs' || lower === 'cv') return 'CVs';
  return cleaned;
}

export function inferContentType(filename: string, explicit?: string): string {
  if (explicit && explicit.trim()) {
    return explicit.split(';')[0].trim();
  }
  const ext = path.extname(filename).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

export function isS3Enabled(): boolean {
  const mode = (process.env.STORAGE_MODE || '').trim().toLowerCase();
  if (mode === 'local') return false;
  if (mode && mode !== 's3') return false;
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_REGION &&
      process.env.S3_BUCKET_NAME
  );
}

export function getStorageInfo(): StorageInfo {
  const enabled = isS3Enabled();
  return {
    provider: enabled ? 's3' : 'local',
    bucket: enabled ? process.env.S3_BUCKET_NAME || null : null,
    region: enabled ? process.env.AWS_REGION || null : null,
  };
}

export async function getPresignedUrl(s3Key: string, expiresIn = PRESIGN_EXPIRY_SECONDS): Promise<string> {
  const bucket = process.env.S3_BUCKET_NAME;
  if (!bucket) {
    throw new Error('S3_BUCKET_NAME is not configured');
  }
  return getSignedUrl(
    getS3Client(),
    new GetObjectCommand({ Bucket: bucket, Key: s3Key }),
    { expiresIn }
  );
}

export async function uploadToS3(
  fileBuffer: Buffer,
  s3Key: string,
  contentType: string
): Promise<string> {
  const bucket = process.env.S3_BUCKET_NAME;
  if (!bucket) {
    throw new Error('S3_BUCKET_NAME is not configured');
  }
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: s3Key,
      Body: fileBuffer,
      ContentType: contentType,
    })
  );
  return getPresignedUrl(s3Key, PRESIGN_EXPIRY_SECONDS);
}

export function extractS3KeyFromUrl(url: string): string | null {
  const configuredBucket = process.env.S3_BUCKET_NAME;
  if (!configuredBucket || !url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const rawPath = parsed.pathname.replace(/^\/+/, '');
    if (!rawPath) return null;

    // Virtual-hosted-style: <bucket>.s3.<region>.amazonaws.com/<key> or <bucket>.s3.amazonaws.com/<key>
    if (host.startsWith(`${configuredBucket.toLowerCase()}.s3`) && host.endsWith('.amazonaws.com')) {
      return decodeURIComponent(rawPath);
    }

    // Path-style: s3.<region>.amazonaws.com/<bucket>/<key> or s3.amazonaws.com/<bucket>/<key>
    if (host.startsWith('s3') && host.endsWith('.amazonaws.com')) {
      const slashIdx = rawPath.indexOf('/');
      if (slashIdx <= 0) return null;
      const bucketPart = rawPath.slice(0, slashIdx);
      const keyPart = rawPath.slice(slashIdx + 1);
      if (bucketPart === configuredBucket && keyPart) {
        return decodeURIComponent(keyPart);
      }
    }

    return null;
  } catch {
    return null;
  }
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
  subdir = 'misc',
  contentType?: string
): Promise<StoredFile> {
  const folder = normalizeS3Folder(subdir);
  const safeName = `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const key = `${folder}/${safeName}`;

  if (isS3Enabled()) {
    const mime = inferContentType(filename, contentType);
    const url = await uploadToS3(buffer, key, mime);
    return {
      key,
      url,
      storageProvider: 's3',
    };
  }

  const dir = ensureUploadDir(folder);
  const fullPath = path.join(dir, safeName);
  await fs.promises.writeFile(fullPath, buffer);
  return {
    key,
    url: `/uploads/${folder}/${safeName}`,
    storageProvider: 'local',
  };
}

export function getUploadRoot(): string {
  return ensureUploadDir();
}
