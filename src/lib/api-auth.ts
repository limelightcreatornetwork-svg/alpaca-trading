import { NextRequest, NextResponse } from 'next/server';

interface AuthResult {
  authenticated: boolean;
  error?: string;
}

// Rate limiting store
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;

function getClientId(request: NextRequest): string {
  return request.headers.get('x-forwarded-for') || 'anonymous';
}

function checkRateLimit(clientId: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(clientId);

  if (!entry || now > entry.resetTime) {
    rateLimitStore.set(clientId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  entry.count++;
  return entry.count <= RATE_LIMIT_MAX;
}

export function authenticateRequest(request: NextRequest): AuthResult {
  const apiKey = process.env.TRADING_API_KEY;

  // If no API key configured, allow all requests
  if (!apiKey) {
    return { authenticated: true };
  }

  // Check X-API-Key header
  const headerKey = request.headers.get('x-api-key');
  if (headerKey === apiKey) {
    return { authenticated: true };
  }

  // Check Authorization: Bearer <token>
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    if (token === apiKey) {
      return { authenticated: true };
    }
  }

  return { authenticated: false, error: 'Invalid API key' };
}

type RouteHandler = (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => Promise<NextResponse>;

export function withAuth(handler: RouteHandler): RouteHandler {
  return async (request, context) => {
    // Rate limit check
    const clientId = getClientId(request);
    if (!checkRateLimit(clientId)) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    // Auth check
    const auth = authenticateRequest(request);
    if (!auth.authenticated) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: 401 }
      );
    }

    return handler(request, context);
  };
}
