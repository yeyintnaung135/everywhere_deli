import { extname } from 'node:path';
import { fieldError } from '../common/plain-text.js';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_BYTES = 5 * 1024 * 1024;

export function validateParcelPhotoFile(
  file: Express.Multer.File | undefined,
): Express.Multer.File {
  if (!file) {
    fieldError('parcel_photo', 'Parcel photo is required.');
  }

  const contentType = (file.mimetype || '').toLowerCase();
  const extension = extname(file.originalname || '').toLowerCase();

  if (!ALLOWED_TYPES.has(contentType) || !ALLOWED_EXTENSIONS.has(extension)) {
    fieldError(
      'parcel_photo',
      'Only photo files are allowed (JPEG, PNG, or WebP).',
    );
  }

  if (file.size > MAX_BYTES) {
    fieldError('parcel_photo', 'Parcel photo must be 5MB or smaller.');
  }

  if (!hasImageSignature(file.buffer, contentType)) {
    fieldError(
      'parcel_photo',
      'Only photo files are allowed (JPEG, PNG, or WebP).',
    );
  }

  return file;
}

export function parcelPhotoRelativePath(originalName: string): string {
  const extension = extname(originalName || '').toLowerCase() || '.jpg';
  const stamp = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `orders/parcels/${stamp}${extension}`;
}

function hasImageSignature(
  buffer: Buffer | undefined,
  contentType: string,
): boolean {
  if (!buffer || buffer.length < 12) {
    return false;
  }
  if (contentType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (contentType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}
