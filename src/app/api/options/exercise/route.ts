import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { exerciseOption } from '@/lib/options';

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    if (!body.contract_id) {
      return NextResponse.json({ success: false, error: 'contract_id is required' }, { status: 400 });
    }
    const result = await exerciseOption(body.contract_id);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
