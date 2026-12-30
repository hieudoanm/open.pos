'use client';

import { usePos } from '@/lib/usePos';
import {
  applicablePromotions,
  calculateLineAmount,
  calculateOrderTotals,
  changeDue,
  formatVnd,
} from '@/lib/pos';
import { PiStorefront } from 'react-icons/pi';

export default function CustomerDisplay() {
  const pos = usePos();
  const order = [...pos.data.orders]
    .filter(
      (candidate) => !['completed', 'cancelled'].includes(candidate.status)
    )
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))[0];

  if (!pos.hydrated) {
    return (
      <main className="bg-base-300 grid min-h-dvh place-items-center">
        <span className="loading loading-spinner loading-lg" />
      </main>
    );
  }

  return (
    <main className="bg-base-300 text-base-content flex min-h-dvh flex-col">
      <header className="flex items-center gap-3 px-8 py-5">
        <PiStorefront className="text-3xl" />
        <div>
          <h1 className="text-2xl font-black">{pos.data.restaurant.name}</h1>
          <p className="text-base-content/50 text-sm">
            {order ? `Order ${order.number}` : 'Welcome'}
          </p>
        </div>
      </header>
      {order ? (
        (() => {
          const totals = calculateOrderTotals(
            order,
            applicablePromotions(
              pos.data.promotions ?? [],
              order.channel,
              new Date()
            )
          );
          const change = changeDue(totals.total, totals.paid);
          return (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto px-8 py-4">
                {order.lines
                  .filter((line) => line.status !== 'cancelled')
                  .map((line) => (
                    <div
                      key={line.id}
                      className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-2xl font-bold">
                          {line.quantity} × {line.name}
                        </p>
                        {line.modifiers.length > 0 || line.note ? (
                          <p className="text-base-content/50 text-lg">
                            {line.modifiers
                              .map((modifier) => modifier.name)
                              .join(' · ')}
                            {line.note ? ` · ${line.note}` : ''}
                          </p>
                        ) : null}
                      </div>
                      <span className="font-mono text-2xl">
                        {formatVnd(calculateLineAmount(line))}
                      </span>
                    </div>
                  ))}
              </div>
              <footer className="bg-base-100 space-y-2 px-8 py-6">
                {totals.discount > 0 ? (
                  <div className="flex justify-between text-xl">
                    <span>Discount</span>
                    <span className="font-mono">
                      −{formatVnd(totals.discount)}
                    </span>
                  </div>
                ) : null}
                {totals.appliedPromotions.map((promotion) => (
                  <div
                    key={promotion.id}
                    className="text-success flex justify-between text-lg">
                    <span>⚡ {promotion.name}</span>
                    <span className="font-mono">
                      −{formatVnd(promotion.amount)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-4xl font-black">
                  <span>Total</span>
                  <span className="font-mono">{formatVnd(totals.total)}</span>
                </div>
                {totals.paid > 0 ? (
                  <div className="flex justify-between text-xl">
                    <span>Tendered</span>
                    <span className="font-mono">{formatVnd(totals.paid)}</span>
                  </div>
                ) : null}
                {change > 0 ? (
                  <div className="text-success flex justify-between text-2xl font-bold">
                    <span>Change</span>
                    <span className="font-mono">{formatVnd(change)}</span>
                  </div>
                ) : totals.paid > 0 && totals.balance > 0 ? (
                  <div className="flex justify-between text-2xl font-bold">
                    <span>Remaining</span>
                    <span className="font-mono">
                      {formatVnd(totals.balance)}
                    </span>
                  </div>
                ) : null}
              </footer>
            </>
          );
        })()
      ) : (
        <div className="grid flex-1 place-items-center">
          <div className="text-center">
            <PiStorefront className="text-base-content/20 mx-auto text-8xl" />
            <p className="text-base-content/50 mt-4 text-3xl font-bold">
              Welcome to {pos.data.restaurant.name}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
