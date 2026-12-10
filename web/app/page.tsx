import Link from 'next/link';
import manifest from '../../toolbox.json';
import { ADMIN_ROLE } from '../lib/manifest';
import { hasRole } from '../lib/roles';
import { getUser } from '../lib/toolbox';
import { NoteList, TryWithoutRole } from './notes';

const card = 'rounded-lg border border-slate-200 bg-white p-6 shadow-sm';

export default async function Page() {
  // The user the gateway signed in. Never ask for a password or read a cookie yourself.
  const user = await getUser();
  const isAdmin = hasRole(user, ADMIN_ROLE);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{manifest.name}</h1>

      <section className={card}>
        <h2 className="mb-4 text-lg font-medium">Inloggad användare</h2>
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt className="text-slate-500">Namn</dt>
          <dd>{user.name}</dd>
          <dt className="text-slate-500">E-post</dt>
          <dd>{user.email}</dd>
          <dt className="text-slate-500">Roller</dt>
          <dd>
            {user.roles.length === 0 ? (
              'Inga'
            ) : (
              <ul className="flex flex-wrap gap-2">
                {user.roles.map((role) => (
                  <li key={role} className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">
                    {role}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </dl>
      </section>

      <section className={card}>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-lg font-medium">Anteckningar</h2>
          {/* Hidden from users without the role. That is for convenience only:
              the admin page and the API check the role themselves. */}
          {isAdmin && (
            <Link href="/admin" className="text-sm text-blue-700 underline">
              Hantera anteckningar
            </Link>
          )}
        </div>
        <NoteList />
      </section>

      {!isAdmin && (
        <section className={card}>
          <h2 className="mb-2 text-lg font-medium">Behörighet kontrolleras i backend</h2>
          <p className="mb-4 text-sm">
            Du har inte rollen <code className="font-mono text-xs">{ADMIN_ROLE}</code>, så knappen
            för att lägga till anteckningar visas inte. Att dölja en knapp skyddar ingenting. Därför
            kontrollerar API:t rollen själv, och svarar 403 om du skickar anropet ändå.
          </p>
          <TryWithoutRole />
        </section>
      )}
    </div>
  );
}
