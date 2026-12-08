import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CreditCard,
  FileText,
  Gavel,
  Layers,
  Plus,
  Search,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatINRCompact } from '../../utils/formatters';

interface SearchResultItem {
  id: string;
  category: 'Quick Action' | 'Subscriber' | 'Chit Group' | 'Payment' | 'Auction' | 'Agent' | 'Branch' | 'Document';
  title: string;
  subtitle: string;
  onSelect: () => void;
}

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onQuickAction: (action: 'payment' | 'customer' | 'group') => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  onQuickAction,
}) => {
  const { customers, groups, transactions, auctions, branches, agents, navigate, can } = useApp();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const items = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const results: SearchResultItem[] = [];

    const quickActions: SearchResultItem[] = [
      ...(can('payment:record')
        ? [
            {
              id: 'qa_pay',
              category: 'Quick Action' as const,
              title: 'Record Collection / Payment',
              subtitle: 'Enter subscriber installment & generate official receipt',
              onSelect: () => {
                onClose();
                onQuickAction('payment');
              },
            },
          ]
        : []),
      ...(can('customer:create')
        ? [
            {
              id: 'qa_cust',
              category: 'Quick Action' as const,
              title: 'Add New Subscriber',
              subtitle: 'Register KYC & open Customer 360° profile',
              onSelect: () => {
                onClose();
                onQuickAction('customer');
              },
            },
          ]
        : []),
      ...(can('group:create')
        ? [
            {
              id: 'qa_grp',
              category: 'Quick Action' as const,
              title: 'Create Chit Group',
              subtitle: 'Configure pool value, duration & foreman rules',
              onSelect: () => {
                onClose();
                onQuickAction('group');
              },
            },
          ]
        : []),
    ];

    quickActions
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q))
      .forEach((a) => results.push(a));

    customers
      .filter(
        (c) =>
          !q ||
          c.fullName.toLowerCase().includes(q) ||
          c.customerCode.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.panNumber.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((c) => {
        results.push({
          id: `cust_${c.id}`,
          category: 'Subscriber',
          title: c.fullName,
          subtitle: `${c.customerCode} · ${c.city} · KYC ${c.kycStatus}`,
          onSelect: () => {
            onClose();
            navigate('customer-360', { customerId: c.id });
          },
        });
      });

    groups
      .filter(
        (g) =>
          !q ||
          g.name.toLowerCase().includes(q) ||
          g.groupCode.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((g) => {
        results.push({
          id: `grp_${g.id}`,
          category: 'Chit Group',
          title: `${g.groupCode} — ${g.name}`,
          subtitle: `Pool ${formatINRCompact(g.chitValue)} · Inst ${g.currentInstallment}/${g.durationMonths}`,
          onSelect: () => {
            onClose();
            navigate('chit-groups', { groupId: g.id });
          },
        });
      });

    if (q) {
      transactions
        .filter(
          (t) =>
            t.receiptNumber.toLowerCase().includes(q) ||
            t.referenceNo.toLowerCase().includes(q)
        )
        .slice(0, 4)
        .forEach((t) => {
          results.push({
            id: `tx_${t.id}`,
            category: 'Payment',
            title: `${t.receiptNumber} · ${formatINRCompact(t.netAmount)}`,
            subtitle: `${t.type} · ${t.paymentMode} · ${t.status}`,
            onSelect: () => {
              onClose();
              navigate(t.type === 'Collection' ? 'collections' : 'payments');
            },
          });
        });

      auctions
        .filter((a) => a.auctionCode.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((a) => {
          results.push({
            id: `auc_${a.id}`,
            category: 'Auction',
            title: a.auctionCode,
            subtitle: `Installment #${a.installmentNumber} · ${a.status}`,
            onSelect: () => {
              onClose();
              navigate('auctions');
            },
          });
        });

      agents
        .filter((a) => a.name.toLowerCase().includes(q) || a.agentCode.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((a) => {
          results.push({
            id: `agt_${a.id}`,
            category: 'Agent',
            title: `${a.name} (${a.agentCode})`,
            subtitle: `Commission ${a.commissionRatePct}% · Target ${formatINRCompact(a.monthlyTarget)}`,
            onSelect: () => {
              onClose();
              navigate('agents', { agentId: a.id });
            },
          });
        });

      branches
        .filter((b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q))
        .forEach((b) => {
          results.push({
            id: `br_${b.id}`,
            category: 'Branch',
            title: `${b.name} (${b.code})`,
            subtitle: `${b.city}, ${b.state} · Manager: ${b.managerName}`,
            onSelect: () => {
              onClose();
              navigate('branches', { branchId: b.id });
            },
          });
        });

      customers
        .flatMap((c) => c.documents.map((d) => ({ doc: d, cust: c })))
        .filter(
          ({ doc, cust }) =>
            doc.title.toLowerCase().includes(q) ||
            doc.referenceNumber.toLowerCase().includes(q) ||
            cust.fullName.toLowerCase().includes(q)
        )
        .slice(0, 3)
        .forEach(({ doc, cust }) => {
          results.push({
            id: `doc_${doc.id}`,
            category: 'Document',
            title: `${doc.title} (${doc.referenceNumber})`,
            subtitle: `${cust.fullName} · ${doc.status}`,
            onSelect: () => {
              onClose();
              navigate('documents');
            },
          });
        });
    }

    return results;
  }, [query, customers, groups, transactions, auctions, agents, branches, navigate, onClose, onQuickAction, can]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onClose]);

  if (!open) return null;

  const CategoryIcon = (cat: SearchResultItem['category']) => {
    switch (cat) {
      case 'Quick Action':
        return Plus;
      case 'Subscriber':
        return User;
      case 'Chit Group':
        return Layers;
      case 'Payment':
        return CreditCard;
      case 'Auction':
        return Gavel;
      case 'Agent':
        return UserCheck;
      case 'Branch':
        return Building2;
      case 'Document':
        return FileText;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#172B4D]/40 px-4 pt-[12vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[var(--border-default)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subscribers, chit groups, receipts, agents, documents..."
            className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-[var(--text-secondary)]">
              No matching records found for “{query}”.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item, idx) => {
                const Icon = CategoryIcon(item.category);
                const isSelected = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={`flex w-full items-center justify-between gap-3 rounded-[8px] px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--color-soft-blue)] text-[var(--color-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isSelected ? 'text-[var(--color-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                          strokeWidth={1.75}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium">{item.title}</p>
                          <p className="truncate text-[12px] text-[var(--text-secondary)]">
                            {item.category} · {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected ? 'text-[var(--color-primary)]' : 'text-[var(--text-muted)]'
                        }`}
                        strokeWidth={1.75}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-divider)] bg-[var(--bg-subtle)] px-4 py-2 text-[12px] text-[var(--text-secondary)]">
          <span>Use ↑ ↓ to navigate · Enter to open</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
