import type { LibraryPayload } from '@/types/media';
import { parseLibraryPayload } from '@/utils/normalizeLibrary';

export function getLibraryDataUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}data/library.json`;
}

export async function fetchLibraryData(): Promise<LibraryPayload> {
  const url = getLibraryDataUrl();
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Failed to fetch library data (${response.status} ${response.statusText})`);
  }

  const rawJson: unknown = await response.json();
  const parsed = parseLibraryPayload(rawJson);

  if (!parsed) {
    throw new Error('Invalid library.json format: expected array or { items: [...] }');
  }

  return parsed;
}
