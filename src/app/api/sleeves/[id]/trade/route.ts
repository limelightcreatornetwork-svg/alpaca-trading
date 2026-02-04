import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getSleeve, validateSleeveOrder, recordSleeveOrder } from '@/lib/sleeve-manager';
import { submitStockOrder, getStockQuote } from '@/lib/stocks';
import { submitOptionsOrder } from '@/lib/options';
import { submitCryptoOrder, getCryptoQuote } from '@/lib/crypto';

export const POST = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const body = await request.json();
    const { asset_class, ...orderParams } = body;

    const sleeve = await getSleeve(params.id);
    if (!sleeve) {
      return NextResponse.json({ success: false, error: 'Sleeve not found' }, { status: 404 });
    }

    let estimatedPrice = orderParams.limit_price || 0;
    if (!estimatedPrice && orderParams.side === 'buy') {
      if (asset_class === 'crypto') {
        const quote = await getCryptoQuote(orderParams.symbol);
        estimatedPrice = quote.ask || quote.bid;
      } else if (asset_class !== 'option') {
        const quote = await getStockQuote(orderParams.symbol);
        estimatedPrice = quote.ask || quote.last;
      }
    }

    const validation = validateSleeveOrder(
      { cashRemaining: sleeve.cashRemaining, status: sleeve.status },
      { qty: orderParams.qty, estimatedPrice, side: orderParams.side }
    );
    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    let alpacaOrder: Record<string, unknown>;
    const assetClass = asset_class || 'us_equity';

    if (assetClass === 'option') {
      alpacaOrder = await submitOptionsOrder(orderParams);
    } else if (assetClass === 'crypto') {
      alpacaOrder = await submitCryptoOrder(orderParams);
    } else {
      alpacaOrder = await submitStockOrder(orderParams) as unknown as Record<string, unknown>;
    }

    const sleeveOrder = await recordSleeveOrder({
      sleeveId: params.id,
      alpacaOrderId: alpacaOrder.id as string,
      symbol: orderParams.symbol,
      assetClass,
      side: orderParams.side,
      qty: orderParams.qty,
      type: orderParams.type,
      timeInForce: orderParams.time_in_force,
      limitPrice: orderParams.limit_price,
      stopPrice: orderParams.stop_price,
      estimatedCost: validation.estimatedCost,
    });

    return NextResponse.json({
      success: true,
      data: { sleeveOrder, alpacaOrder },
    }, { status: 201 });

  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
