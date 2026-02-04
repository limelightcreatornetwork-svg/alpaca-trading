'use client';

import { useEffect, useState } from 'react';

interface SleeveData {
  id: string;
  name: string;
  allocatedCapital: number;
  cashRemaining: number;
  realizedPnl: number;
  status: string;
  strategy?: { name: string } | null;
  positions: { symbol: string }[];
}

export default function SleevesPage() {
  const [sleeves, setSleeves] = useState<SleeveData[]>([]);
  const [name, setName] = useState('');
  const [capital, setCapital] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSleeves = () => {
    fetch('/api/sleeves').then(r => r.json()).then(res => {
      if (res.success) setSleeves(res.data);
    });
  };

  useEffect(() => { fetchSleeves(); }, []);

  const createSleeve = async () => {
    if (!name || !capital) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/sleeves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, allocatedCapital: parseFloat(capital) }),
      });
      const data = await res.json();
      if (data.success) {
        setName('');
        setCapital('');
        fetchSleeves();
      } else {
        setError(data.error);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setCreating(false);
    }
  };

  const fmtUsd = (v: number) => v.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const pnlClass = (v: number) => v >= 0 ? 'pnl-positive' : 'pnl-negative';

  return (
    <div className="grid gap-4">
      <div className="rounded p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-xs font-bold mb-3" style={{ color: 'var(--text-muted)' }}>CREATE NEW SLEEVE</div>
        <div className="flex gap-3 items-end">
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Name</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. momentum-v1"
              className="px-3 py-1.5 rounded text-sm" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Capital ($)</label>
            <input type="number" value={capital} onChange={e => setCapital(e.target.value)} placeholder="10000"
              className="px-3 py-1.5 rounded text-sm" style={{ background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-primary)' }} />
          </div>
          <button onClick={createSleeve} disabled={creating}
            className="px-4 py-1.5 rounded text-sm font-bold" style={{ background: 'var(--cyan)', color: '#000' }}>
            {creating ? 'Creating...' : 'Create Sleeve'}
          </button>
        </div>
        {error && <div className="mt-2 text-xs" style={{ color: 'var(--red)' }}>{error}</div>}
      </div>

      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>ALL SLEEVES</span>
        </div>
        {sleeves.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>No sleeves yet</div>
        ) : (
          <table>
            <thead>
              <tr><th>Name</th><th>Strategy</th><th>Allocated</th><th>Cash</th><th>P&amp;L</th><th>Positions</th><th>Status</th></tr>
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
    </div>
  );
}
