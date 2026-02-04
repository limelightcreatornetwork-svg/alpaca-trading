import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getAccount } from '@/lib/account';

export const GET = withAuth(async () => {
  try {
    const account = await getAccount();
    return NextResponse.json({ success: true, data: account });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
