import type { NextRequest, NextResponse } from 'next/server';
import { HEALTHCHECK } from './lib/manifest';
import { toolboxMiddleware } from './lib/toolbox';

// Do not change this file without asking the platform team. It is what makes
// the app refuse every request that does not come from the gateway.
const handle = toolboxMiddleware({ healthcheck: HEALTHCHECK });

/**
 * Runs before every request (Next.js called this file `middleware.ts` before
 * version 16). It has no `matcher` on purpose: pages, API routes and static
 * files all need a valid token from the gateway. The one exception is the
 * healthcheck, which answers with nothing but its status.
 */
export function proxy(request: NextRequest): Promise<NextResponse> {
  return handle(request);
}
