'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

interface SleeveDetail {
  id: string;
  name: string;
  allocatedCapital: number;
  cashRemaining: number;
  realizedPnl: number;
  status: string;
  strategy?: { name: string } | null;
  positions: { id: string; symbol: string; side: string; qty: number; avgEntryPrice: number; currentPrice: number | null; unrealizedPnl: number | null; status: string }[];
  orders: { id: string; symbol: string; side: string; qty: number; type: string; status: string; filledQty: number | null; filledAvgPrice: number | null; createdAt: string }[];
  transactions: { id: string; type: string; amount: number; description: string | null; createdAt: string }[];
}

export default function SleeveDetailPage() {
  const params = useParams();
  const [sleeve, setSleeve] = useState<SleeveDetail | null>(null);
  const [allocateAmount, setAllocateAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchSleeve = () => {
    fetch(`/api/sleeves/${params.id}`).then(r => r.json()).then(res => {
      if (res.success) setSleeve(res.data);
      else setError(res.error);
    });
  };

  useEffect(() => { fetchSleeve(); }, [params.id]);

  const allocate = async () => {
    const amount = parseFloat(allocateAmount);
    if (!amount) return;
    const res = await fetch(`/api/sleeves/${params.id}/allocate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
    });
    const data = await res.json();
    if (data.success) { setAllocateAmount(''); fetchSleeve(); }
  };

  const toggleStatus = async () => {
    if (!sleeve) return;
    const newStatus = sleeve.status === 'active' ? 'paused' : 'active';
    const res = await fetch(`/api/sleeves/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    const data = await res.json();
    if (data.success) fetchSleeve();
  };

  const fmtUsd = (v: number) => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const pnlClass = (v: number | null) => (v ?? 0) >= 0 ? 'pnl-positive' : 'pnl-negative';

  if (error) return <div style={{ color: 'var(--red)' }}>Error: {error}</div>;
  if (!sleeve) return <div style={{ color: 'var(--text-muted)' }}>Loading...</div>;

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold" style={{ color: 'var(--cyan)' }}>{sleeve.name}</h1>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{sleeve.strategy?.name || 'No strategy'}</div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs px-2 py-0.5 rounded" style={{ background: sleeve.status === 'active' ? 'var(--green)' : 'var(--yellow)', color: '#000', fontWeight: 600 }}>{sleeve.status.toUpperCase()}</span>
          <button onClick={toggleStatus} className="text-xs px-3 py-1 rounded" style={{ border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
            {sleeve.status === 'active' ? 'Pause' : 'Resume'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'ALLOCATED', value: fmtUsd(sleeve.allocatedCapital) },
          { label: 'CASH REMAINING', value: fmtUsd(sleeve.cashRemaining) },
          { label: 'REALIZED P&L', value: fmtUsd(sleeve.realizedPnl), cls: pnlClass(sleeve.realizedPnl) },
        ].map(({ label, value, cls }) => (
          <div key={label} className="p-3 rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</div>
            <div className={`text-lg font-bold ${cls || ''}`}>{value}</div>
          </div>
        ))}
      </div>

      <div className="rounded p-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-xs font-bold mb-2" style={{ color: 'var(--text-muted)' }}>ALLOCATE CAPITAL</div>
        <div className="flex gap-2">
          <input type="number" value={allocateAmount} onChange={e => setAllocateAmount(e.target.value)} placeholder="Amount (negative to remove)"
            className="px-3 py-1 rounded text-sm flex-1" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          <button onClick={allocate} className="px-4 py-1 rounded text-sm font-bold" style={{ background: 'var(--cyan)', color: '#000' }}>Allocate</button>
        </div>
      </div>

      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>POSITIONS</span>
        </div>
        {sleeve.positions.filter(p => p.status === 'open').length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>No open positions</div>
        ) : (
          <table>
            <thead><tr><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Current</th><th>P&amp;L</th></tr></thead>
            <tbody>
              {sleeve.positions.filter(p => p.status === 'open').map(p => (
                <tr key={p.id}>
                  <td style={{ color: 'var(--cyan)' }}>{p.symbol}</td>
                  <td>{p.side}</td>
                  <td>{p.qty}</td>
                  <td>{fmtUsd(p.avgEntryPrice)}</td>
                  <td>{p.currentPrice ? fmtUsd(p.currentPrice) : '—'}</td>
                  <td className={pnlClass(p.unrealizedPnl)}>{p.unrealizedPnl != null ? fmtUsd(p.unrealizedPnl) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>RECENT ORDERS</span>
        </div>
        {sleeve.orders.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>No orders yet</div>
        ) : (
          <table>
            <thead><tr><th>Symbol</th><th>Side</th><th>Qty</th><th>Type</th><th>Status</th><th>Filled</th><th>Date</th></tr></thead>
            <tbody>
              {sleeve.orders.map(o => (
                <tr key={o.id}>
                  <td style={{ color: 'var(--cyan)' }}>{o.symbol}</td>
                  <td>{o.side}</td>
                  <td>{o.qty}</td>
                  <td>{o.type}</td>
                  <td>{o.status}</td>
                  <td>{o.filledQty ?? '—'} @ {o.filledAvgPrice ? fmtUsd(o.filledAvgPrice) : '—'}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{new Date(o.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>TRANSACTION LEDGER</span>
        </div>
        {sleeve.transactions.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>No transactions</div>
        ) : (
          <table>
            <thead><tr><th>Type</th><th>Amount</th><th>Description</th><th>Date</th></tr></thead>
            <tbody>
              {sleeve.transactions.map(t => (
                <tr key={t.id}>
                  <td>{t.type}</td>
                  <td className={t.amount >= 0 ? 'pnl-positive' : 'pnl-negative'}>{fmtUsd(t.amount)}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{t.description || '—'}</td>
                  <td style={{ color: 'var(--text-muted)' }}>{new Date(t.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
