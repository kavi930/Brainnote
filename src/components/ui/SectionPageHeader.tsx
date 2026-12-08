'use client';

import React from 'react';

interface SectionPageHeaderProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  badge?: string;
  actions?: React.ReactNode;
}

export const SectionPageHeader: React.FC<SectionPageHeaderProps> = ({
  icon,
  title,
  description,
  badge,
  actions,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {icon && <span className="text-[var(--accent-primary)] shrink-0">{icon}</span>}
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)] truncate">
            {title}
          </h2>
          {badge && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-primary-light)] text-[var(--accent-primary)] shrink-0">
              {badge}
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed max-w-2xl">
          {description}
        </p>
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
};
