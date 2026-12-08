'use client';

import React from 'react';
import { getSourceStatusMeta, getExtractionLevelLabel } from '@/lib/source-status';
import { SourceProcessingStatus, SourceExtractionLevel } from '@/types';

interface SourceStatusBadgeProps {
  status?: SourceProcessingStatus | string;
  extractionLevel?: SourceExtractionLevel | string;
  showCoverage?: boolean;
  compact?: boolean;
}

export const SourceStatusBadge: React.FC<SourceStatusBadgeProps> = ({
  status,
  extractionLevel,
  showCoverage = false,
  compact = false,
}) => {
  const meta = getSourceStatusMeta(status);

  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
        } ${meta.badgeClass}`}
        title={meta.description}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`} />
        <span>{meta.label}</span>
      </span>

      {showCoverage && extractionLevel && extractionLevel !== 'none' && (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)]">
          {getExtractionLevelLabel(extractionLevel)}
        </span>
      )}
    </span>
  );
};
