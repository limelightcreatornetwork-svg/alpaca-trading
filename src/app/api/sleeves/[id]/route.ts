import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getSleeve, pauseSleeve, resumeSleeve } from '@/lib/sleeve-manager';

export const GET = withAuth(async (
  _request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const sleeve = await getSleeve(params.id);
    if (!sleeve) {
      return NextResponse.json({ success: false, error: 'Sleeve not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: sleeve });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});

export const PATCH = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const params = await context!.params;
    const body = await request.json();

    if (body.status === 'paused') {
      const sleeve = await pauseSleeve(params.id);
      return NextResponse.json({ success: true, data: sleeve });
    }
    if (body.status === 'active') {
      const sleeve = await resumeSleeve(params.id);
      return NextResponse.json({ success: true, data: sleeve });
    }

    return NextResponse.json({ success: false, error: 'Invalid update' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
