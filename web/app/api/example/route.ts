import { ADMIN_ROLE, USER_ROLE } from '../../../lib/manifest';
import { addNote, listNotes, parseNewNote } from '../../../lib/notes-store';
import { withRole } from '../../../lib/toolbox';

export const dynamic = 'force-dynamic';

/** Everyone with the app's user role may read. `withRole` answers 401 or 403 for everyone else. */
export const GET = withRole(USER_ROLE, () => Response.json({ notes: listNotes() }));

/**
 * Only admins may write. The check is here, in the backend, even though the
 * page hides the form from everyone else: anyone can send this request by hand.
 */
export const POST = withRole(ADMIN_ROLE, async (request, user) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid-json' }, { status: 400 });
  }
  const text = parseNewNote(body);
  if (text === undefined) {
    return Response.json({ error: 'invalid-note' }, { status: 400 });
  }
  return Response.json({ note: addNote(text, user) }, { status: 201 });
});
