import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { submitStockOrder, cancelStockOrder } from '@/lib/stocks';

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    const order = await submitStockOrder(body);
    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 400 }
    );
  }
});

export const DELETE = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    if (!body.order_id) {
      return NextResponse.json({ success: false, error: 'order_id is required' }, { status: 400 });
    }
    await cancelStockOrder(body.order_id);
    return NextResponse.json({ success: true, data: { cancelled: true } });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
