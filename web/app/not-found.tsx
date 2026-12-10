import Link from 'next/link';

/**
 * The app's own 404 page. The one built into Next.js styles itself with inline
 * styles, which the gateway's CSP blocks.
 */
export default function NotFound() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Sidan finns inte</h1>
      <p>Adressen leder ingenstans i den här appen.</p>
      <Link href="/" className="text-blue-700 underline">
        Till appens startsida
      </Link>
    </div>
  );
}
