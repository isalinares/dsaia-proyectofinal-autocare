import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AppConfig } from '../config/env.ts';
import { DomainError } from '../domain/errors.ts';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB

function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.length > 0 ? base.slice(0, 120) : 'receipt.bin';
}

export async function saveReceiptFile(
  config: Pick<AppConfig, 'STORAGE_DRIVER' | 'LOCAL_UPLOAD_DIR'>,
  userId: string,
  filename: string,
  base64Data: string,
): Promise<{ receipt_url: string; receipt_filename: string }> {
  const cleanBase64 = base64Data.includes(',')
    ? (base64Data.split(',')[1] ?? '')
    : base64Data;

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_RECEIPT_BYTES) {
    throw new DomainError(
      'VALIDATION_ERROR',
      'El archivo adjunto es inválido o supera el límite de 5 MB.',
      400,
    );
  }

  const safeName = sanitizeFilename(filename);
  const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeName}`;

  if (config.STORAGE_DRIVER === 'local') {
    const userDir = path.resolve(config.LOCAL_UPLOAD_DIR, userId);
    await fs.mkdir(userDir, { recursive: true });
    await fs.writeFile(path.join(userDir, storedName), buffer);
    return {
      receipt_url: `/api/v1/uploads/${userId}/${storedName}`,
      receipt_filename: safeName,
    };
  }

  // Fallback reference for s3 mode when external bucket SDK is not configured
  return {
    receipt_url: `s3://autocare-receipts/${userId}/${storedName}`,
    receipt_filename: safeName,
  };
}

export async function readLocalReceiptFile(
  config: Pick<AppConfig, 'LOCAL_UPLOAD_DIR'>,
  userId: string,
  storedFilename: string,
): Promise<{ buffer: Buffer; filename: string } | null> {
  const safeStored = path.basename(storedFilename);
  if (safeStored !== storedFilename || safeStored.includes('..')) {
    return null;
  }
  const filePath = path.resolve(config.LOCAL_UPLOAD_DIR, userId, safeStored);
  try {
    const buffer = await fs.readFile(filePath);
    return { buffer, filename: safeStored };
  } catch {
    return null;
  }
}
