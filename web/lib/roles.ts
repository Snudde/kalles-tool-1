import type { ToolboxUser } from '@foretag/toolbox-sdk';
import { forbidden } from 'next/navigation';
import { getUser } from './toolbox';

/** Whether the user has a role. Use it to decide what a page shows, never as the only check. */
export function hasRole(user: ToolboxUser, role: string): boolean {
  return user.roles.includes(role);
}

/**
 * For pages: the signed-in user, or the 403 page (app/forbidden.tsx) if they
 * lack the role. Call it at the top of the page, before anything is rendered.
 */
export async function requirePageRole(role: string): Promise<ToolboxUser> {
  const user = await getUser();
  if (!hasRole(user, role)) {
    forbidden();
  }
  return user;
}
