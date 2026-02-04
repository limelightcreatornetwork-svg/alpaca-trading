import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getMarketClock } from '@/lib/account';

export const GET = withAuth(async () => {
  try {
    const clock = await getMarketClock();
    return NextResponse.json({ success: true, data: clock });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
