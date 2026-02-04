import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getStockQuote, getStockBars } from '@/lib/stocks';

export const GET = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const { searchParams } = new URL(request.url);
    const includeBars = searchParams.get('bars') === 'true';

    const quote = await getStockQuote(params.symbol);
    const result: Record<string, unknown> = { quote };

    if (includeBars) {
      const bars = await getStockBars(params.symbol, {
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
