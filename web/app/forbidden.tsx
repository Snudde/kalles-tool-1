import Link from 'next/link';

/** Shown with status 403 when a page calls requirePageRole() for a role the user lacks. */
export default function Forbidden() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Du har inte behörighet</h1>
      <p>Sidan kräver en roll som du inte har. Kontakta appens ägare om du behöver den.</p>
      <Link href="/" className="text-blue-700 underline">
        Till appens startsida
      </Link>
    </div>
  );
}
