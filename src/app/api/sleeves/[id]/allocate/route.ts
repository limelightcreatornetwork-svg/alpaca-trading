import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { allocateToSleeve } from '@/lib/sleeve-manager';

export const POST = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const body = await request.json();
    if (typeof body.amount !== 'number') {
      return NextResponse.json({ success: false, error: 'amount is required' }, { status: 400 });
    }
    const sleeve = await allocateToSleeve(params.id, body.amount);
    return NextResponse.json({ success: true, data: sleeve });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
