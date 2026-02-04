import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { submitOptionsOrder } from '@/lib/options';

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    const order = await submitOptionsOrder(body);
    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 400 }
    );
  }
});
