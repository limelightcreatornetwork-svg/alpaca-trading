import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { submitCryptoOrder } from '@/lib/crypto';

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    const order = await submitCryptoOrder(body);
    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 400 }
    );
  }
});
