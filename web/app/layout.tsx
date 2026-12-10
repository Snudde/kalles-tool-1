import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import manifest from '../../toolbox.json';
import { getNonce } from '../lib/toolbox';
import './globals.css';

export const metadata: Metadata = {
  title: manifest.name,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is rendered per request. A page rendered at build time has no
  // CSP nonce, and the gateway's policy would block its scripts.
  await connection();
  const nonce = await getNonce();

  return (
    <html lang="sv">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {/* The Toolbox top bar. The gateway serves the script on the same origin.
            async, because React then loads it also when it renders the layout in
            the browser: Next.js does that for pages that call forbidden() or
            notFound(). The classes keep the bar's place until the script has
            run, so the page does not jump. */}
        <script async src="/toolbox/bar.v1.js" nonce={nonce} />
        <toolbox-bar className="[&:not(:defined)]:block [&:not(:defined)]:min-h-11 [&:not(:defined)]:bg-slate-900" />
        <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
