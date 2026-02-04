import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getSleeves, createSleeve } from '@/lib/sleeve-manager';

export const GET = withAuth(async () => {
  try {
    const sleeves = await getSleeves();
    return NextResponse.json({ success: true, data: sleeves });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    if (!body.name || !body.allocatedCapital) {
      return NextResponse.json(
        { success: false, error: 'name and allocatedCapital are required' },
        { status: 400 }
      );
    }
    const sleeve = await createSleeve(body);
    return NextResponse.json({ success: true, data: sleeve }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
