import React, { useMemo, useState } from 'react';
import { Gavel, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface ConductAuctionModalProps {
  auctionId: string | null;
  onClose: () => void;
}

export const ConductAuctionModal: React.FC<ConductAuctionModalProps> = ({
  auctionId,
  onClose,
}) => {
  const { auctions, groups, memberships, customers, logAuctionBid, conductAuction } = useApp();

  const auction = auctions.find((a) => a.id === auctionId);
  const group = auction ? groups.find((g) => g.id === auction.groupId) : undefined;

  const eligibleMemberships = useMemo(() => {
    if (!group) return [];
    return memberships
      .filter((m) => m.groupId === group.id && !m.isPrized && m.status === 'Active')
      .map((m) => ({
        membership: m,
        customer: customers.find((c) => c.id === m.customerId),
      }));
  }, [group, memberships, customers]);

  const minDiscount = group ? Math.round((group.chitValue * group.foremanCommissionPct) / 100) : 0;
  const maxDiscount = group ? Math.round((group.chitValue * group.maxDiscountPct) / 100) : 0;

  const [winnerMembershipId, setWinnerMembershipId] = useState<string>('');
  const [bidDiscount, setBidDiscount] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  React.useEffect(() => {
    if (auction && group) {
      const existingHighest = (auction.bids ?? [])
        .slice()
        .sort((a, b) => b.bidDiscountAmount - a.bidDiscountAmount)[0];
      setWinnerMembershipId(existingHighest?.membershipId ?? eligibleMemberships[0]?.membership.id ?? '');
      setBidDiscount(
        String(existingHighest?.bidDiscountAmount ?? Math.round((group.chitValue * 12) / 100))
      );
      setConfirmOpen(false);
    }
  }, [auctionId]);

  const discountNum = Number(bidDiscount) || 0;
  const foremanComm = minDiscount;
  const distributable = Math.max(0, discountNum - foremanComm);
  const dividendPerMember = group ? Math.round(distributable / group.memberCapacity) : 0;
  const prizePayable = group ? Math.max(0, group.chitValue - discountNum) : 0;
  const isValidBid =
    discountNum >= minDiscount && discountNum <= maxDiscount && Boolean(winnerMembershipId);

  const selectedWinner = eligibleMemberships.find(
    (e) => e.membership.id === winnerMembershipId
  );

  const bidHistory = auction?.bids ?? [];

  return (
    <>
      <Modal
        open={Boolean(auctionId && auction && group)}
        onClose={onClose}
        maxWidthClass="max-w-xl"
        title={auction ? `Auction Floor · ${auction.auctionCode}` : 'Conduct Chit Auction'}
        subtitle={
          group && auction
            ? `${group.name} (${group.groupCode}) · Installment #${auction.installmentNumber}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-[38px] items-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!isValidBid}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex h-[38px] items-center rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Authorize Winner & Queue Payout
            </button>
          </>
        }
      >
        {group && auction && (
          <div className="space-y-5">
            {eligibleMemberships.length === 0 ? (
              <div className="rounded-[8px] bg-[var(--color-warning-bg)] p-4 text-[12.5px] text-[var(--color-warning)]">
                No eligible non-prized subscribers are enrolled in {group.groupCode} yet. Enroll a
                subscriber first before conducting this auction.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="Bidding / Winning Non-Prized Subscriber" required>
                    <select
                      value={winnerMembershipId}
                      onChange={(e) => setWinnerMembershipId(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      {eligibleMemberships.map(({ membership, customer }) => (
                        <option key={membership.id} value={membership.id}>
                          Ticket #{membership.ticketNumber} — {customer?.fullName ?? membership.customerId}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField label="Bid Discount Amount (INR)" required>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={minDiscount}
                        max={maxDiscount}
                        step={5000}
                        value={bidDiscount}
                        onChange={(e) => setBidDiscount(e.target.value)}
                        className={`${INPUT_CLASS} font-mono tabular-nums`}
                      />
                      <button
                        type="button"
                        disabled={!isValidBid}
                        onClick={() =>
                          logAuctionBid({
                            auctionId: auction.id,
                            membershipId: winnerMembershipId,
                            bidDiscountAmount: discountNum,
                          })
                        }
                        title="Log bid into floor history without finalizing winner"
                        className="inline-flex h-[38px] shrink-0 items-center gap-1 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--color-soft-blue)] hover:text-[var(--color-primary)] disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                        <span>Log Bid</span>
                      </button>
                    </div>
                  </FormField>
                </div>

                <p className="text-[12px] text-[var(--text-secondary)]">
                  Statutory bid bounds: {formatINR(minDiscount)} ({group.foremanCommissionPct}% min)
                  to {formatINR(maxDiscount)} ({group.maxDiscountPct}% max). Winners require explicit
                  operator confirmation.
                </p>

                {/* Live Floor Bid History */}
                <div className="overflow-hidden rounded-[8px] border border-[var(--border-default)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-divider)] bg-[var(--bg-table-head)] px-4 py-2 text-[12px] font-medium text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1.5">
                      <Gavel className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Recorded Floor Bids ({bidHistory.length})
                    </span>
                    <span>Click bid to select</span>
                  </div>
                  {bidHistory.length === 0 ? (
                    <p className="px-4 py-3 text-[12px] text-[var(--text-muted)]">
                      No floor bids logged yet for this session.
                    </p>
                  ) : (
                    <div className="max-h-32 divide-y divide-[var(--border-divider)] overflow-y-auto">
                      {bidHistory
                        .slice()
                        .reverse()
                        .map((b) => {
                          const c = customers.find((cust) => cust.id === b.customerId);
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setWinnerMembershipId(b.membershipId);
                                setBidDiscount(String(b.bidDiscountAmount));
                              }}
                              className="flex w-full items-center justify-between px-4 py-2 text-left text-[12px] hover:bg-[var(--bg-subtle)]"
                            >
                              <span className="font-medium text-[var(--text-primary)]">
                                {c?.fullName ?? b.customerId}
                              </span>
                              <span className="flex items-center gap-3 tabular-nums">
                                <span className="text-[var(--text-muted)]">
                                  {formatDateTime(b.timestamp)}
                                </span>
                                <span className="font-mono font-semibold text-[var(--color-primary)]">
                                  {formatINR(b.bidDiscountAmount)}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Live Chit Calculation Summary */}
                <div className="space-y-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-[12.5px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Gross Chit Pool Value</span>
                    <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {formatINR(group.chitValue)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Foreman Commission ({group.foremanCommissionPct}%)
                    </span>
                    <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                      {formatINR(foremanComm)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Distributable Dividend Pool
                    </span>
                    <span className="font-mono font-medium tabular-nums text-[var(--color-success)]">
                      {formatINR(distributable)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">
                      Dividend Per Ticket ({group.memberCapacity} tickets)
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--color-success)]">
                      {formatINR(dividendPerMember)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border-default)] pt-2">
                    <span className="font-semibold text-[var(--text-heading)]">
                      Net Prize Payable to Winner
                    </span>
                    <span className="font-mono text-[14px] font-semibold tabular-nums text-[var(--color-primary)]">
                      {formatINR(prizePayable)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {auction && (
        <ConfirmDialog
          open={confirmOpen}
          title="Confirm Auction Finalization"
          description={`Authorize ${selectedWinner?.customer?.fullName ?? 'selected subscriber'} as prized winner for ${auction.auctionCode} with prize payable ${formatINR(prizePayable)}? Payout will be queued in Approvals.`}
          confirmLabel="Confirm & Queue Payout"
          tone="navy"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            const ok = conductAuction({
              auctionId: auction.id,
              winnerMembershipId,
              bidDiscountAmount: discountNum,
            });
            setConfirmOpen(false);
            if (ok) onClose();
          }}
        />
      )}
    </>
  );
};
