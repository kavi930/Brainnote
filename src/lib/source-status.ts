// ==============================================================================
// Brainnote AI — Canonical Source Validation & Status Helpers (Stage 3.5)
// Normalizes legacy statuses into the 6 canonical source states:
// Pending, Extracting, Ready, Partially Extracted, Blocked, Failed
// ==============================================================================

import { SourceProcessingStatus, SourceExtractionLevel } from '@/types';

export type CanonicalSourceStatus =
  | 'pending'
  | 'extracting'
  | 'ready'
  | 'partially_extracted'
  | 'blocked'
  | 'failed';

export interface SourceStatusMeta {
  canonical: CanonicalSourceStatus;
  label: string;
  description: string;
  searchable: boolean;
  badgeClass: string;
  dotClass: string;
}

export function normalizeSourceStatus(status?: SourceProcessingStatus | string): CanonicalSourceStatus {
  switch (status) {
    case 'pending':
      return 'pending';
    case 'extracting':
    case 'processing':
      return 'extracting';
    case 'ready':
    case 'completed':
      return 'ready';
    case 'partially_extracted':
      return 'partially_extracted';
    case 'blocked':
      return 'blocked';
    case 'failed':
      return 'failed';
    default:
      return 'pending';
  }
}

export function isSourceSearchable(status?: SourceProcessingStatus | string): boolean {
  const canonical = normalizeSourceStatus(status);
  return canonical === 'ready' || canonical === 'partially_extracted';
}

export function getSourceStatusMeta(status?: SourceProcessingStatus | string): SourceStatusMeta {
  const canonical = normalizeSourceStatus(status);
  switch (canonical) {
    case 'ready':
      return {
        canonical,
        label: 'Ready',
        description: 'Full accessible content extracted and indexed for grounded answers.',
        searchable: true,
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
        dotClass: 'bg-emerald-500',
      };
    case 'partially_extracted':
      return {
        canonical,
        label: 'Partially Extracted',
        description: 'Only abstract or partial text could be accessed. Upload PDF or paste full text for complete coverage.',
        searchable: true,
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
        dotClass: 'bg-amber-500',
      };
    case 'extracting':
      return {
        canonical,
        label: 'Extracting',
        description: 'Content extraction and chunk indexing in progress.',
        searchable: false,
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60',
        dotClass: 'bg-blue-500 animate-pulse',
      };
    case 'pending':
      return {
        canonical,
        label: 'Pending',
        description: 'Queued for source ingestion and extraction.',
        searchable: false,
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        dotClass: 'bg-slate-400',
      };
    case 'blocked':
      return {
        canonical,
        label: 'Blocked',
        description: 'Source site blocked automated access or requires a subscription/login. Upload the document or paste text instead.',
        searchable: false,
        badgeClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60',
        dotClass: 'bg-orange-500',
      };
    case 'failed':
      return {
        canonical,
        label: 'Failed',
        description: 'Meaningful content could not be extracted from this source.',
        searchable: false,
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
        dotClass: 'bg-rose-500',
      };
  }
}

export function getExtractionLevelLabel(level?: SourceExtractionLevel | string): string {
  switch (level) {
    case 'full':
      return 'Full Article Text';
    case 'abstract_only':
      return 'Abstract Only';
    case 'manual':
      return 'Manual Text / Upload';
    case 'none':
      return 'No Content Extracted';
    default:
      return 'Indexed Content';
  }
}
