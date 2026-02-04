import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getCryptoQuote, getCryptoBars } from '@/lib/crypto';
import { normalizeCryptoSymbol } from '@/lib/crypto';

export const GET = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const { searchParams } = new URL(request.url);
    const symbol = normalizeCryptoSymbol(params.symbol);
    const includeBars = searchParams.get('bars') === 'true';

    const quote = await getCryptoQuote(symbol);
    const result: Record<string, unknown> = { quote };

    if (includeBars) {
      const bars = await getCryptoBars(symbol, {
        timeframe: searchParams.get('timeframe') || '5Min',
        limit: parseInt(searchParams.get('limit') || '100'),
      });
      result.bars = bars;
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
