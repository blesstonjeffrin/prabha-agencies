import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NotificationCategory } from '../types/chitfund';
import { formatDateTime } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    notificationPrefs,
    markNotificationRead,
    markAllNotificationsRead,
    updateNotificationPrefs,
    navigate,
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<'All' | NotificationCategory>('All');
  const [prefsDraft, setPrefsDraft] = useState(notificationPrefs);

  const filtered = useMemo(() => {
    return notifications.filter((n) => categoryFilter === 'All' || n.category === categoryFilter);
  }, [notifications, categoryFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    updateNotificationPrefs(prefsDraft);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Centre"
        subtitle="Categorized operational alerts, overdue escalations, auction schedules, and delivery rules."
        actions={
          unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <CheckCheck className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
              <span>Mark All Read ({unreadCount})</span>
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Notifications Feed */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap gap-1 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1 shadow-[var(--shadow-card)]">
            {(['All', 'Payments', 'Auctions', 'Approvals', 'System'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-[6px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {filtered.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Bell}
                  title="No Notifications"
                  description="You are caught up across this category."
                />
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-divider)]">
                {filtered.map((notif) => (
                  <div
                    key={notif.id}
                    className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start ${
                      !notif.read ? 'bg-[var(--color-soft-blue)]/55' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!notif.read && (
                          <span
                            className="inline-block h-2 w-2 rounded-full bg-[var(--color-primary)]"
                            aria-label="Unread notification"
                          />
                        )}
                        <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                          {notif.category} · {notif.priority} Priority ·{' '}
                          {formatDateTime(notif.createdAt)}
                        </span>
                      </div>
                      <h3 className="mt-1 text-[14px] font-semibold text-[var(--text-heading)]">
                        {notif.title}
                      </h3>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {notif.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {notif.targetRoute && (
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(notif.id);
                            navigate(notif.targetRoute!);
                          }}
                          className="h-8 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          Open
                        </button>
                      )}
                      {!notif.read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(notif.id)}
                          className="h-8 rounded-[7px] px-2.5 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Configurable Preferences */}
        <form
          onSubmit={handleSavePrefs}
          className="h-fit rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center gap-2 border-b border-[var(--border-divider)] pb-3">
            <SlidersHorizontal className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Notification Preferences
            </h2>
          </div>

          <div className="mt-4 space-y-3 text-[13px]">
            {(
              [
                ['inAppPayments', 'Payment & Overdue Alerts'],
                ['inAppAuctions', 'Auction Schedule & Results'],
                ['inAppApprovals', 'Approval & Clearing Queue'],
                ['inAppSystem', 'System & Audit Digests'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between py-1">
                <span className="text-[var(--text-primary)]">{label}</span>
                <input
                  type="checkbox"
                  checked={prefsDraft[key]}
                  onChange={(e) =>
                    setPrefsDraft((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-[var(--border-default)] accent-[var(--color-primary)]"
                />
              </label>
            ))}

            <div className="border-t border-[var(--border-divider)] pt-3">
              <FormField label="High-Value Verification Threshold (INR)">
                <input
                  type="number"
                  step={5000}
                  min={10000}
                  value={prefsDraft.highValueApprovalThreshold}
                  onChange={(e) =>
                    setPrefsDraft((prev) => ({
                      ...prev,
                      highValueApprovalThreshold: Number(e.target.value) || 75000,
                    }))
                  }
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </FormField>
            </div>

            <FormField label="Overdue Escalation Trigger (Days)">
              <input
                type="number"
                min={1}
                max={60}
                value={prefsDraft.overdueThresholdDays}
                onChange={(e) =>
                  setPrefsDraft((prev) => ({
                    ...prev,
                    overdueThresholdDays: Number(e.target.value) || 7,
                  }))
                }
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>

            <FormField label="Digest Cadence">
              <select
                value={prefsDraft.digestFrequency}
                onChange={(e) =>
                  setPrefsDraft((prev) => ({
                    ...prev,
                    digestFrequency: e.target.value as typeof prev.digestFrequency,
                  }))
                }
                className={SELECT_CLASS}
              >
                <option value="Realtime">Realtime In-App</option>
                <option value="Daily">Daily Summary</option>
                <option value="Weekly">Weekly Digest</option>
              </select>
            </FormField>

            <button
              type="submit"
              className="mt-2 h-[38px] w-full rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
            >
              Save Notification Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
