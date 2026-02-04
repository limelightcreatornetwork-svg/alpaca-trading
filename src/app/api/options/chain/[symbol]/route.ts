import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getOptionsChain } from '@/lib/options';

export const GET = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const { searchParams } = new URL(request.url);
    const chain = await getOptionsChain(params.symbol, {
      expiration_date: searchParams.get('expiration_date') || undefined,
      type: (searchParams.get('type') as 'call' | 'put') || undefined,
      strike_price_gte: searchParams.get('strike_gte') ? parseFloat(searchParams.get('strike_gte')!) : undefined,
      strike_price_lte: searchParams.get('strike_lte') ? parseFloat(searchParams.get('strike_lte')!) : undefined,
    });
    return NextResponse.json({ success: true, data: chain });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
