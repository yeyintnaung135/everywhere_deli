import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

export function mediaRoot(): string {
  const configured = process.env.MEDIA_ROOT?.trim();
  if (configured) {
    return resolve(configured);
  }
  return resolve(import.meta.dirname, '../../media');
}

export function ensureMediaRoot(): string {
  const root = mediaRoot();
  mkdirSync(root, { recursive: true });
  mkdirSync(resolve(root, 'orders/parcels'), { recursive: true });
  return root;
}

export function publicMediaUrl(
  relativePath: string,
  request?: { protocol?: string; get?: (name: string) => string | undefined },
): string {
  const path = `/media/${relativePath.replace(/^\/+/, '')}`;
  if (!request?.get) {
    return path;
  }
  const host = request.get('host');
  if (!host) {
    return path;
  }
  const protocol = request.protocol || 'http';
  return `${protocol}://${host}${path}`;
}
