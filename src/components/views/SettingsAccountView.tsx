'use client';

import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  User as UserIcon,
  CreditCard,
  HardDrive,
  Download,
  LogOut,
  ShieldCheck,
  Check,
  Building2,
  Users,
} from 'lucide-react';
import { Notebook, RetentionPeriodDays, Subscription, Tenant, UsageRecord, User } from '@/types';
import { SectionPageHeader } from '@/components/ui/SectionPageHeader';
import { StorageRetentionView } from './StorageRetentionView';

interface SettingsAccountViewProps {
  user: User;
  tenant: Tenant;
  subscription: Subscription;
  usage: UsageRecord;
  notebooks: Notebook[];
  retentionPolicy: RetentionPeriodDays;
  onChangeRetentionPolicy: (days: RetentionPeriodDays) => void;
  onUpdateUser: (updated: { name: string; email: string }) => void;
  onOpenBillingModal: () => void;
  onOpenShareModal: () => void;
  onTogglePermanent: (sessionId: string) => void;
  onExtendRetention: (sessionId: string) => void;
  onMoveToTrash: (sessionId: string) => void;
  onRestoreFromTrash: (sessionId: string) => void;
  onPurgeTrash: () => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

type SettingsTab = 'profile' | 'billing' | 'retention' | 'export';

export const SettingsAccountView: React.FC<SettingsAccountViewProps> = ({
  user,
  tenant,
  subscription,
  usage,
  notebooks,
  retentionPolicy,
  onChangeRetentionPolicy,
  onUpdateUser,
  onOpenBillingModal,
  onOpenShareModal,
  onTogglePermanent,
  onExtendRetention,
  onMoveToTrash,
  onRestoreFromTrash,
  onPurgeTrash,
  onLogout,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [nameInput, setNameInput] = useState(user.name);
  const [emailInput, setEmailInput] = useState(user.email);
  const [isExporting, setIsExporting] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({ name: nameInput.trim() || user.name, email: emailInput.trim() || user.email });
  };

  const handleExportAccountData = async () => {
    setIsExporting(true);
    try {
      const res = await fetch(`/api/account/export?tenantId=${encodeURIComponent(tenant.id)}`);
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `brainnote-export-${tenant.slug || tenant.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onShowToast('Exported complete workspace JSON archive.');
    } catch {
      onShowToast('Could not export account data.');
    } finally {
      setIsExporting(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profile & Account', icon: <UserIcon size={14} /> },
    { id: 'billing', label: 'Plan, Usage & Team', icon: <CreditCard size={14} /> },
    { id: 'retention', label: 'Storage & Retention', icon: <HardDrive size={14} /> },
    { id: 'export', label: 'Data Portability & Privacy', icon: <Download size={14} /> },
  ];

  const tokenPct = Math.min(100, Math.round((usage.aiTokensConsumed / Math.max(1, usage.aiTokensLimit)) * 100));
  const storageMb = (usage.storageBytesConsumed / (1024 * 1024)).toFixed(1);
  const storageLimitMb = (usage.storageBytesLimit / (1024 * 1024)).toFixed(0);
  const storagePct = Math.min(100, Math.round((usage.storageBytesConsumed / Math.max(1, usage.storageBytesLimit)) * 100));

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto w-full space-y-6">
      <SectionPageHeader
        icon={<SettingsIcon size={18} />}
        title="Settings & Account"
        description="Manage your Brainnote profile, authentication, subscription usage, data retention policies, and exports."
        actions={
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[var(--accent-primary-light)] text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Profile & Account */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <form
            onSubmit={handleSaveProfile}
            className="md:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4 shadow-xs"
          >
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Personal Profile</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Full Name</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Email Address</label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-primary)]"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-xs font-semibold"
              >
                <Check size={14} />
                <span>Save Changes</span>
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
              <Building2 size={15} className="text-[var(--accent-primary)]" />
              <span>Workspace Security</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] space-y-1.5">
              <div>
                <span className="text-[var(--text-muted)]">Workspace:</span>{' '}
                <strong className="text-[var(--text-primary)]">{tenant.name}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Role:</span>{' '}
                <strong className="capitalize text-[var(--text-primary)]">{user.role}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Tenant Isolation:</span>{' '}
                <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                  <ShieldCheck size={12} /> Supabase RLS Active
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Billing, Usage & Collaborators */}
      {activeTab === 'billing' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Current Plan: <span className="uppercase text-[var(--accent-primary)]">{subscription.planTier}</span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Status: <span className="capitalize font-semibold">{subscription.status}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenShareModal}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-xs font-semibold text-[var(--text-primary)]"
              >
                <Users size={13} />
                <span>Manage Collaborators</span>
              </button>
              <button
                onClick={onOpenBillingModal}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white text-xs font-semibold"
              >
                <CreditCard size={13} />
                <span>Upgrade / Billing</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>AI Token Usage</span>
                <span className="text-[var(--text-muted)]">
                  {usage.aiTokensConsumed.toLocaleString()} / {usage.aiTokensLimit.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--border-subtle)] overflow-hidden">
                <div className="h-full bg-[var(--accent-primary)] rounded-full" style={{ width: `${tokenPct}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] space-y-2">
              <div className="flex justify-between text-xs font-semibold">
                <span>Storage Used</span>
                <span className="text-[var(--text-muted)]">
                  {storageMb} MB / {storageLimitMb} MB
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--border-subtle)] overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${storagePct}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Storage & Retention */}
      {activeTab === 'retention' && (
        <div className="-mx-4 sm:-mx-6">
          <StorageRetentionView
            notebooks={notebooks}
            usage={usage}
            currentRetentionPolicy={retentionPolicy}
            onChangePolicy={onChangeRetentionPolicy}
            onTogglePermanent={onTogglePermanent}
            onExtendRetention={onExtendRetention}
            onMoveToTrash={onMoveToTrash}
            onRestoreFromTrash={onRestoreFromTrash}
            onPurgeTrash={onPurgeTrash}
            onShowToast={onShowToast}
            activeTenantId={tenant.id}
          />
        </div>
      )}

      {/* Tab 4: Export & Privacy */}
      {activeTab === 'export' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4 shadow-xs">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Workspace Data Portability</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Download a complete machine-readable JSON export of all your notebooks, personal notes, ingested sources, and generated artifacts.
            </p>
          </div>
          <button
            onClick={handleExportAccountData}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Download size={14} />
            <span>{isExporting ? 'Preparing Export...' : 'Download Full Workspace JSON'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
