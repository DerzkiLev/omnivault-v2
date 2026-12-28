import type { MediaItem } from '@/types/media';

export type AuditIssue = 'missing_poster' | 'missing_year' | 'missing_authority_rating';

export interface AuditSummary {
  totalWithIssues: number;
  missingPoster: number;
  missingYear: number;
  missingAuthorityRating: number;
}

export function getItemAuditIssues(item: MediaItem): AuditIssue[] {
  const issues: AuditIssue[] = [];
  if (!item.poster || !item.poster.trim()) {
    issues.push('missing_poster');
  }
  if (!item.year || item.year <= 0) {
    issues.push('missing_year');
  }
  if (!item.authorityRating || item.authorityRating <= 0) {
    issues.push('missing_authority_rating');
  }
  return issues;
}

export function hasAuditIssues(item: MediaItem): boolean {
  return getItemAuditIssues(item).length > 0;
}

export function summarizeAudit(items: MediaItem[]): AuditSummary {
  let totalWithIssues = 0;
  let missingPoster = 0;
  let missingYear = 0;
  let missingAuthorityRating = 0;

  for (const item of items) {
    const issues = getItemAuditIssues(item);
    if (issues.length > 0) totalWithIssues += 1;
    if (issues.includes('missing_poster')) missingPoster += 1;
    if (issues.includes('missing_year')) missingYear += 1;
    if (issues.includes('missing_authority_rating')) missingAuthorityRating += 1;
  }

  return {
    totalWithIssues,
    missingPoster,
    missingYear,
    missingAuthorityRating,
  };
}
