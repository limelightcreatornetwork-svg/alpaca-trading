import './globals.css';

export const metadata = {
  title: 'Alpaca Trading Terminal',
  description: 'Paper trading terminal for stocks, options, and crypto',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen">
        <nav className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
          <div className="flex items-center gap-4">
            <span className="text-sm font-bold" style={{ color: 'var(--cyan)' }}>ALPACA TERMINAL</span>
            <a href="/" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>Dashboard</a>
            <a href="/sleeves" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>Sleeves</a>
            <a href="/trade" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>Trade</a>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs px-2 py-0.5 rounded" style={{ background: 'var(--green)', color: '#000', fontWeight: 600 }}>PAPER</span>
          </div>
        </nav>
        <main className="p-4">{children}</main>
      </body>
    </html>
  );
}
