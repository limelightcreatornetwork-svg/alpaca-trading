import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getPositions } from '@/lib/account';

export const GET = withAuth(async () => {
  try {
    const positions = await getPositions();
    return NextResponse.json({ success: true, data: positions });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
