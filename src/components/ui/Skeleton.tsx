import React from 'react';

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading dashboard data">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            className="h-[118px] rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
          >
            <div className="h-3 w-24 rounded bg-[var(--bg-subtle)]" />
            <div className="mt-4 h-7 w-32 rounded bg-[var(--bg-subtle)]" />
            <div className="mt-3 h-3 w-20 rounded bg-[var(--bg-subtle)]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="h-[340px] rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-2">
          <div className="h-4 w-48 rounded bg-[var(--bg-subtle)]" />
          <div className="mt-5 h-60 rounded-[8px] bg-[var(--bg-subtle)]" />
        </div>
        <div className="h-[340px] rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="h-4 w-40 rounded bg-[var(--bg-subtle)]" />
          <div className="mt-6 space-y-4">
            {[1, 2, 3, 4].map((j) => (
              <div key={j} className="h-11 rounded-[8px] bg-[var(--bg-subtle)]" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => {
  return (
    <div className="animate-pulse divide-y divide-[var(--border-divider)]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex h-12 items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-3">
            <div className="h-3.5 w-20 rounded bg-[var(--bg-subtle)]" />
            <div className="h-3.5 w-40 rounded bg-[var(--bg-subtle)]" />
          </div>
          <div className="h-3.5 w-24 rounded bg-[var(--bg-subtle)]" />
          <div className="h-3.5 w-20 rounded bg-[var(--bg-subtle)]" />
        </div>
      ))}
    </div>
  );
};
