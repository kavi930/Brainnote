'use client';

import React from 'react';
import {
  Home,
  UploadCloud,
  BookOpen,
  MessageSquare,
  FileText,
  Sparkles,
  GraduationCap,
  Mic,
  Network,
  Settings as SettingsIcon,
  Plus,
  ChevronLeft,
  ChevronRight,
  BookMarked,
  Crown,
  ChevronDown,
  LogOut,
} from 'lucide-react';
import { PrimaryNavSection, Notebook } from '@/types';
import { ThemeToggle } from '../workspace/ThemeToggle';

interface AppSidebarProps {
  currentSection: PrimaryNavSection;
  onSelectSection: (section: PrimaryNavSection) => void;
  notebooks: Notebook[];
  activeNotebook: Notebook | null;
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: () => void;
  onOpenCapture: () => void;
  onOpenSettings: () => void;
  onOpenBilling: () => void;
  onLogout?: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  totalSourcesCount: number;
  notesCount?: number;
  trialDaysRemaining: number;
  planTier: string;
  userName: string;
  tenantName: string;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  currentSection,
  onSelectSection,
  notebooks,
  activeNotebook,
  onSelectNotebook,
  onCreateNotebook,
  onOpenCapture,
  onOpenSettings,
  onOpenBilling,
  onLogout,
  isCollapsed,
  onToggleCollapse,
  totalSourcesCount,
  notesCount,
  trialDaysRemaining,
  planTier,
  userName,
  tenantName,
}) => {
  const [isNotebookMenuOpen, setIsNotebookMenuOpen] = React.useState(false);

  // Coherent 10-section primary navigation architecture (Stage 3.5)
  const primaryNavItems: {
    section: PrimaryNavSection;
    matchSections?: PrimaryNavSection[];
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }[] = [
    { section: 'home', label: 'Home Dashboard', icon: <Home size={16} /> },
    { section: 'capture_import', label: 'Capture & Import', icon: <UploadCloud size={16} /> },
    {
      section: 'library',
      matchSections: ['library', 'my_research', 'web_sources', 'documents', 'videos'],
      label: 'Knowledge Library',
      icon: <BookOpen size={16} />,
      badge: totalSourcesCount,
    },
    {
      section: 'ai_chat',
      matchSections: ['ai_chat', 'agent_studio'],
      label: 'AI Chat Studio',
      icon: <MessageSquare size={16} />,
    },
    {
      section: 'notepad',
      matchSections: ['notepad', 'my_notes'],
      label: 'Notepad',
      icon: <FileText size={16} />,
      badge: notesCount,
    },
    { section: 'creation_studio', label: 'AI Creation Studio', icon: <Sparkles size={16} /> },
    {
      section: 'learning_review',
      matchSections: ['learning_review', 'study_tools', 'interview_prep'],
      label: 'Learning & Review',
      icon: <GraduationCap size={16} />,
    },
    { section: 'meetings', label: 'Meeting Intelligence', icon: <Mic size={16} /> },
    {
      section: 'knowledge_connections',
      matchSections: ['knowledge_connections', 'research_visualization'],
      label: 'Knowledge Connections',
      icon: <Network size={16} />,
    },
    {
      section: 'settings',
      matchSections: ['settings', 'profile', 'retention'],
      label: 'Settings & Account',
      icon: <SettingsIcon size={16} />,
    },
  ];

  return (
    <aside
      className={`relative h-full flex flex-col bg-[var(--bg-panel)] border-r border-[var(--border-subtle)] transition-all duration-200 select-none z-30 shrink-0 ${
        isCollapsed ? 'w-[68px]' : 'w-64 lg:w-68'
      }`}
    >
      {/* 1. Brand Identity */}
      <div className="h-16 flex items-center justify-between px-3.5 border-b border-[var(--border-subtle)] shrink-0">
        {!isCollapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] text-white flex items-center justify-center shadow-sm shrink-0 font-bold text-base">
              B
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-[var(--text-primary)]">
                  Brainnote<span className="text-[var(--accent-primary)]">.ai</span>
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--accent-primary-light)] text-[var(--accent-primary)]">
                  {planTier}
                </span>
              </div>
              <p className="text-[10px] text-[var(--text-muted)] truncate font-medium">
                Capture. Understand. Remember.
              </p>
            </div>
          </div>
        ) : (
          <div className="w-full flex justify-center">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] text-white flex items-center justify-center shadow-sm font-bold text-base">
              B
            </div>
          </div>
        )}

        <button
          onClick={onToggleCollapse}
          className="hidden md:flex p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] transition-colors"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* 2. Quick Capture Button */}
      <div className="p-3 shrink-0">
        <button
          onClick={onOpenCapture}
          className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg font-semibold text-xs text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] transition-colors shadow-sm ${
            isCollapsed ? 'px-0' : ''
          }`}
          title="Quick Capture (URL, YouTube, PDF, Audio)"
        >
          <Plus size={15} className="shrink-0" />
          {!isCollapsed && <span>Quick Capture</span>}
        </button>
      </div>

      {/* 3. Active Notebook Switcher */}
      {!isCollapsed ? (
        <div className="px-3 pb-2.5 shrink-0 relative">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1 mb-1">
            Active Notebook
          </div>
          <button
            onClick={() => setIsNotebookMenuOpen(!isNotebookMenuOpen)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] hover:bg-[var(--bg-card-hover)] text-left transition-colors text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <BookMarked size={14} className="text-[var(--accent-primary)] shrink-0" />
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {activeNotebook?.title || 'All Workspace Sources'}
              </span>
            </div>
            <ChevronDown size={13} className="text-[var(--text-muted)] shrink-0" />
          </button>

          {isNotebookMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsNotebookMenuOpen(false)} />
              <div className="absolute left-3 right-3 top-full mt-1 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-xl shadow-lg z-50 p-1.5 max-h-60 overflow-y-auto">
                <div className="flex items-center justify-between px-2 py-1 border-b border-[var(--border-subtle)] mb-1">
                  <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                    Notebooks ({notebooks.length})
                  </span>
                  <button
                    onClick={() => {
                      setIsNotebookMenuOpen(false);
                      onCreateNotebook();
                    }}
                    className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline flex items-center gap-1"
                  >
                    <Plus size={12} /> New
                  </button>
                </div>
                {notebooks.map((nb) => (
                  <button
                    key={nb.id}
                    onClick={() => {
                      onSelectNotebook(nb.id);
                      setIsNotebookMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-left text-xs transition-colors ${
                      activeNotebook?.id === nb.id
                        ? 'bg-[var(--accent-primary-light)] text-[var(--accent-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)]'
                    }`}
                  >
                    <span className="truncate">{nb.title}</span>
                    <span className="text-[10px] text-[var(--text-muted)] ml-1 shrink-0">
                      {nb.sources?.length || 0}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex justify-center pb-2 shrink-0">
          <button
            onClick={onCreateNotebook}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]"
            title="Create New Notebook"
          >
            <BookMarked size={16} />
          </button>
        </div>
      )}

      {/* 4. Primary 10-Section Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-1 space-y-0.5" aria-label="Primary Navigation">
        {!isCollapsed && (
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-2 py-1">
            Platform
          </div>
        )}

        {primaryNavItems.map((item) => {
          const isActive = item.matchSections
            ? item.matchSections.includes(currentSection)
            : currentSection === item.section;

          return (
            <button
              key={item.section}
              onClick={() => onSelectSection(item.section)}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[var(--accent-primary-light)] text-[var(--accent-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]'
              } ${isCollapsed ? 'justify-center px-0' : 'justify-between'}`}
              title={isCollapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                  {item.icon}
                </span>
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </div>

              {!isCollapsed && typeof item.badge !== 'undefined' && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    isActive
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* 5. Trial Bar */}
      {!isCollapsed && planTier === 'trial' && (
        <div className="mx-3 my-2 p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] shrink-0">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
            <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Crown size={12} />
              Trial Mode
            </span>
            <span className="text-[10px] text-[var(--text-muted)] font-bold">
              {trialDaysRemaining}d left
            </span>
          </div>
          <div className="w-full bg-[var(--border-subtle)] h-1.5 rounded-full overflow-hidden mb-1.5">
            <div
              className="bg-amber-500 h-full rounded-full"
              style={{ width: `${Math.max(10, Math.min(100, (trialDaysRemaining / 7) * 100))}%` }}
            />
          </div>
          <button
            onClick={onOpenBilling}
            className="w-full py-1 text-center rounded text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-light)] transition-colors"
          >
            Manage Plan &rarr;
          </button>
        </div>
      )}

      {/* 6. Account Footer */}
      <div className="p-2.5 border-t border-[var(--border-subtle)] shrink-0 flex items-center justify-between gap-1">
        {!isCollapsed ? (
          <>
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-2 min-w-0 text-left hover:opacity-85 transition-opacity"
              title="Open Settings & Account"
            >
              <div className="w-7 h-7 rounded-full bg-[var(--accent-primary-light)] text-[var(--accent-primary)] font-bold text-xs flex items-center justify-center shrink-0">
                {userName.charAt(0)}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {userName}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {tenantName}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <ThemeToggle />
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  title="Log out"
                >
                  <LogOut size={15} />
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="w-full flex flex-col items-center gap-2 py-1">
            <ThemeToggle />
            <button
              onClick={onOpenSettings}
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] transition-colors"
              title="Settings & Account"
            >
              <SettingsIcon size={16} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
