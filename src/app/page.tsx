'use client';

import { useEffect, useState } from 'react';

interface AccountData {
  equity: string;
  cash: string;
  buying_power: string;
  portfolio_value: string;
  daytrade_count: number;
}

interface Position {
  symbol: string;
  qty: string;
  avg_entry_price: string;
  current_price: string;
  unrealized_pl: string;
  unrealized_plpc: string;
  asset_class: string;
  side: string;
}

interface SleeveData {
  id: string;
  name: string;
  allocatedCapital: number;
  cashRemaining: number;
  realizedPnl: number;
  status: string;
  strategy?: { name: string } | null;
  positions: { symbol: string; qty: number; unrealizedPnl: number | null }[];
}

export default function Dashboard() {
  const [account, setAccount] = useState<AccountData | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [sleeves, setSleeves] = useState<SleeveData[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/account').then(r => r.json()),
      fetch('/api/positions').then(r => r.json()),
      fetch('/api/sleeves').then(r => r.json()),
    ]).then(([acct, pos, slv]) => {
      if (acct.success) setAccount(acct.data);
      if (pos.success) setPositions(pos.data);
      if (slv.success) setSleeves(slv.data);
    }).catch(e => setError(e.message));
  }, []);

  const fmtUsd = (v: string | number) => {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  };

  const pnlClass = (v: string | number) => {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n >= 0 ? 'pnl-positive' : 'pnl-negative';
  };

  if (error) return <div style={{ color: 'var(--red)' }}>Error: {error}</div>;

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'EQUITY', value: account?.equity },
          { label: 'CASH', value: account?.cash },
          { label: 'BUYING POWER', value: account?.buying_power },
          { label: 'PORTFOLIO', value: account?.portfolio_value },
        ].map(({ label, value }) => (
          <div key={label} className="p-3 rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</div>
            <div className="text-lg font-bold">{value ? fmtUsd(value) : '—'}</div>
          </div>
        ))}
      </div>

      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>STRATEGY SLEEVES</span>
        </div>
        {sleeves.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>
            No sleeves yet. Go to Sleeves page to create one.
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Strategy</th><th>Allocated</th><th>Cash</th><th>Realized P&amp;L</th><th>Positions</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sleeves.map(s => (
                <tr key={s.id}>
                  <td><a href={`/sleeves/${s.id}`} className="hover:underline" style={{ color: 'var(--cyan)' }}>{s.name}</a></td>
                  <td style={{ color: 'var(--text-secondary)' }}>{s.strategy?.name || '—'}</td>
                  <td>{fmtUsd(s.allocatedCapital)}</td>
                  <td>{fmtUsd(s.cashRemaining)}</td>
                  <td className={pnlClass(s.realizedPnl)}>{fmtUsd(s.realizedPnl)}</td>
                  <td>{s.positions.length}</td>
                  <td><span className="text-xs px-1.5 py-0.5 rounded" style={{ background: s.status === 'active' ? 'var(--green)' : 'var(--yellow)', color: '#000', fontWeight: 600 }}>{s.status.toUpperCase()}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>ALPACA POSITIONS</span>
        </div>
        {positions.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>No open positions</div>
        ) : (
          <table>
            <thead>
              <tr><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Current</th><th>P&amp;L</th><th>P&amp;L %</th><th>Class</th></tr>
            </thead>
            <tbody>
              {positions.map(p => (
                <tr key={p.symbol}>
                  <td style={{ color: 'var(--cyan)', fontWeight: 600 }}>{p.symbol}</td>
                  <td>{p.side}</td>
                  <td>{p.qty}</td>
                  <td>{fmtUsd(p.avg_entry_price)}</td>
                  <td>{fmtUsd(p.current_price)}</td>
                  <td className={pnlClass(p.unrealized_pl)}>{fmtUsd(p.unrealized_pl)}</td>
                  <td className={pnlClass(p.unrealized_plpc)}>{(parseFloat(p.unrealized_plpc) * 100).toFixed(2)}%</td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.asset_class}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
