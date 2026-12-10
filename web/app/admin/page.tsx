import Link from 'next/link';
import { ADMIN_ROLE } from '../../lib/manifest';
import { requirePageRole } from '../../lib/roles';
import { NoteManager } from '../notes';

/**
 * A page only admins may open. The role is checked here, on the server, before
 * anything is rendered: everyone else gets the 403 page in app/forbidden.tsx.
 * The API that the form calls checks the role again by itself.
 */
export default async function AdminPage() {
  const user = await requirePageRole(ADMIN_ROLE);

  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-blue-700 underline">
        Tillbaka
      </Link>
      <h1 className="text-2xl font-semibold">Hantera anteckningar</h1>
      <p className="text-sm">
        Bara användare med rollen <code className="font-mono text-xs">{ADMIN_ROLE}</code> når den
        här sidan. Du är inloggad som {user.name}.
      </p>
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <NoteManager />
      </section>
    </div>
  );
}
