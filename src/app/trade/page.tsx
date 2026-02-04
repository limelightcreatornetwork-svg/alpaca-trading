'use client';

import { useState, useEffect } from 'react';

interface SleeveOption { id: string; name: string; cashRemaining: number; status: string }

export default function TradePage() {
  const [sleeves, setSleeves] = useState<SleeveOption[]>([]);
  const [assetClass, setAssetClass] = useState<'us_equity' | 'option' | 'crypto'>('us_equity');
  const [sleeveId, setSleeveId] = useState<string>('direct');
  const [symbol, setSymbol] = useState('');
  const [qty, setQty] = useState('');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [orderType, setOrderType] = useState<'market' | 'limit'>('market');
  const [timeInForce, setTimeInForce] = useState('day');
  const [limitPrice, setLimitPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/sleeves').then(r => r.json()).then(res => {
      if (res.success) setSleeves(res.data);
    });
  }, []);

  const submitOrder = async () => {
    setSubmitting(true);
    setResult(null);
    setError(null);
    try {
      const order: Record<string, unknown> = {
        symbol, qty: parseFloat(qty), side, type: orderType, time_in_force: timeInForce,
      };
      if (orderType === 'limit' && limitPrice) order.limit_price = parseFloat(limitPrice);

      let url: string;
      let body: Record<string, unknown>;

      if (sleeveId === 'direct') {
        if (assetClass === 'crypto') url = '/api/crypto/trade';
        else if (assetClass === 'option') url = '/api/options/trade';
        else url = '/api/stocks/trade';
        body = order;
      } else {
        url = `/api/sleeves/${sleeveId}/trade`;
        body = { ...order, asset_class: assetClass };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.success) {
        setResult(`Order submitted successfully!`);
        setSymbol('');
        setQty('');
        setLimitPrice('');
      } else {
        setError(data.error);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  };

  const selectStyle = { background: 'var(--bg-primary)', border: '1px solid var(--border)', color: 'var(--text-primary)' };
  const inputStyle = { ...selectStyle };

  return (
    <div className="max-w-xl mx-auto">
      <div className="rounded p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="text-xs font-bold mb-4" style={{ color: 'var(--text-muted)' }}>PLACE ORDER</div>

        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Asset Class</label>
              <select value={assetClass} onChange={e => setAssetClass(e.target.value as typeof assetClass)} className="w-full px-3 py-1.5 rounded text-sm" style={selectStyle}>
                <option value="us_equity">Stock</option>
                <option value="option">Option</option>
                <option value="crypto">Crypto</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Sleeve</label>
              <select value={sleeveId} onChange={e => setSleeveId(e.target.value)} className="w-full px-3 py-1.5 rounded text-sm" style={selectStyle}>
                <option value="direct">Direct (no sleeve)</option>
                {sleeves.filter(s => s.status === 'active').map(s => (
                  <option key={s.id} value={s.id}>{s.name} (${s.cashRemaining.toFixed(0)})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Symbol</label>
            <input type="text" value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} placeholder={assetClass === 'crypto' ? 'BTC/USD' : assetClass === 'option' ? 'AAPL240119C00150000' : 'AAPL'}
              className="w-full px-3 py-1.5 rounded text-sm" style={inputStyle} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Side</label>
              <div className="flex gap-2">
                <button onClick={() => setSide('buy')} className="flex-1 py-1.5 rounded text-sm font-bold" style={{ background: side === 'buy' ? 'var(--green)' : 'var(--bg-primary)', color: side === 'buy' ? '#000' : 'var(--text-secondary)', border: '1px solid var(--border)' }}>BUY</button>
                <button onClick={() => setSide('sell')} className="flex-1 py-1.5 rounded text-sm font-bold" style={{ background: side === 'sell' ? 'var(--red)' : 'var(--bg-primary)', color: side === 'sell' ? '#fff' : 'var(--text-secondary)', border: '1px solid var(--border)' }}>SELL</button>
              </div>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Quantity</label>
              <input type="number" value={qty} onChange={e => setQty(e.target.value)} placeholder="10" className="w-full px-3 py-1.5 rounded text-sm" style={inputStyle} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Order Type</label>
              <select value={orderType} onChange={e => setOrderType(e.target.value as typeof orderType)} className="w-full px-3 py-1.5 rounded text-sm" style={selectStyle}>
                <option value="market">Market</option>
                <option value="limit">Limit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>TIF</label>
              <select value={timeInForce} onChange={e => setTimeInForce(e.target.value)} className="w-full px-3 py-1.5 rounded text-sm" style={selectStyle}>
                <option value="day">Day</option>
                <option value="gtc">GTC</option>
                <option value="ioc">IOC</option>
                <option value="fok">FOK</option>
              </select>
            </div>
            {orderType === 'limit' && (
              <div>
                <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Limit Price</label>
                <input type="number" step="0.01" value={limitPrice} onChange={e => setLimitPrice(e.target.value)} className="w-full px-3 py-1.5 rounded text-sm" style={inputStyle} />
              </div>
            )}
          </div>

          <button onClick={submitOrder} disabled={submitting || !symbol || !qty}
            className="w-full py-2 rounded text-sm font-bold mt-2" style={{ background: side === 'buy' ? 'var(--green)' : 'var(--red)', color: side === 'buy' ? '#000' : '#fff', opacity: submitting || !symbol || !qty ? 0.5 : 1 }}>
            {submitting ? 'Submitting...' : `${side.toUpperCase()} ${symbol || '...'}`}
          </button>

          {result && <div className="text-xs p-2 rounded" style={{ background: 'rgba(34,197,94,0.1)', color: 'var(--green)' }}>{result}</div>}
          {error && <div className="text-xs p-2 rounded" style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--red)' }}>{error}</div>}
        </div>
      </div>
    </div>
  );
}
