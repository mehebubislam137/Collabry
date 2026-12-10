import crypto from 'crypto';
import type { ServerConfig } from '../config.ts';

export type AllowedMimeType = 'image/png' | 'image/jpeg' | 'image/webp' | 'application/pdf';

export const MAX_UPLOAD_BYTES_BY_MIME: Record<AllowedMimeType, number> = {
  'image/png': 10 * 1024 * 1024, // 10 MB
  'image/jpeg': 10 * 1024 * 1024, // 10 MB
  'image/webp': 10 * 1024 * 1024, // 10 MB
  'application/pdf': 25 * 1024 * 1024, // 25 MB
};

export interface FileSignatureValidationResult {
  valid: boolean;
  verifiedMime?: AllowedMimeType;
  reason?: string;
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

function startsWithBytes(buf: Buffer, prefix: number[]): boolean {
  if (buf.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (buf[i] !== prefix[i]) return false;
  }
  return true;
}

function isWebpHeader(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
}

export function detectFileSignature(headerBytes: Buffer): AllowedMimeType | null {
  if (startsWithBytes(headerBytes, PNG_MAGIC)) return 'image/png';
  if (startsWithBytes(headerBytes, JPEG_MAGIC)) return 'image/jpeg';
  if (isWebpHeader(headerBytes)) return 'image/webp';
  if (startsWithBytes(headerBytes, PDF_MAGIC)) return 'application/pdf';
  return null;
}

export function validateUploadSignature(params: {
  declaredMime: string;
  sizeBytes: number;
  headerBase64: string;
}): FileSignatureValidationResult {
  const { declaredMime, sizeBytes, headerBase64 } = params;

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, reason: 'Upload file size must be a positive integer.' };
  }

  let headerBytes: Buffer;
  try {
    headerBytes = Buffer.from(headerBase64, 'base64');
  } catch {
    return { valid: false, reason: 'File signature header must be valid base64.' };
  }

  if (headerBytes.length < 8) {
    return { valid: false, reason: 'Insufficient file header bytes for magic-byte verification.' };
  }

  const verifiedMime = detectFileSignature(headerBytes);
  if (!verifiedMime) {
    return {
      valid: false,
      reason: 'File magic bytes do not match an allowed format (PNG, JPEG, WebP, PDF). Potential spoofed upload rejected.',
    };
  }

  if (declaredMime !== verifiedMime) {
    return {
      valid: false,
      reason: `Declared MIME type (${declaredMime}) does not match verified file signature (${verifiedMime}).`,
    };
  }

  const maxBytes = MAX_UPLOAD_BYTES_BY_MIME[verifiedMime];
  if (sizeBytes > maxBytes) {
    return {
      valid: false,
      reason: `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB for ${verifiedMime}.`,
    };
  }

  return { valid: true, verifiedMime };
}

export interface PresignUploadRequest {
  ownerId: string;
  purpose: 'avatar' | 'project_cover' | 'attachment' | 'portfolio_asset';
  declaredMime: AllowedMimeType;
  sizeBytes: number;
  headerBase64: string;
}

export type PresignUploadResponse =
  | {
      configured: false;
      status: 'REQUIRES_CONFIGURATION';
      requiredEnv: string[];
      verifiedMime: AllowedMimeType;
      message: string;
    }
  | {
      configured: true;
      status: 'CONFIGURED';
      storageKey: string;
      verifiedMime: AllowedMimeType;
      scanStatus: 'PENDING_SCAN';
      expiresInSeconds: number;
    };

export interface ObjectStorageProvider {
  readonly configured: boolean;
  requestPrivatePresignedUpload(req: PresignUploadRequest): PresignUploadResponse | { error: string };
}

export function createR2StorageProvider(config: ServerConfig): ObjectStorageProvider {
  const configured = Boolean(
    config.R2_ACCOUNT_ID && config.R2_ACCESS_KEY_ID && config.R2_SECRET_ACCESS_KEY && config.R2_BUCKET_NAME,
  );

  return {
    configured,
    requestPrivatePresignedUpload(req) {
      const validation = validateUploadSignature({
        declaredMime: req.declaredMime,
        sizeBytes: req.sizeBytes,
        headerBase64: req.headerBase64,
      });

      if (!validation.valid || !validation.verifiedMime) {
        return { error: validation.reason ?? 'Invalid upload signature.' };
      }

      if (!configured) {
        return {
          configured: false,
          status: 'REQUIRES_CONFIGURATION',
          requiredEnv: ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME'],
          verifiedMime: validation.verifiedMime,
          message:
            'Cloudflare R2 private object storage is intentionally inactive until R2 credentials are configured (ADR-005). File signature validation succeeded.',
        };
      }

      const ext = validation.verifiedMime === 'application/pdf' ? 'pdf' : validation.verifiedMime.split('/')[1];
      const storageKey = `quarantine/${req.purpose}/${req.ownerId}/${crypto.randomUUID()}.${ext}`;

      return {
        configured: true,
        status: 'CONFIGURED',
        storageKey,
        verifiedMime: validation.verifiedMime,
        scanStatus: 'PENDING_SCAN',
        expiresInSeconds: 300,
      };
    },
  };
}
