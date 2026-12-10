# Instruktioner för GitHub Copilot

Läs [AGENTS.md](../AGENTS.md) i repots rot. Reglerna där gäller fullt ut. Det här är de viktigaste:

- Appen körs bakom Toolbox-gatewayen, som redan har loggat in användaren. Gör ingen egen inloggning
  och lägg inte till auth-bibliotek. Använd `getUser()` och `withRole()` från `web/lib/toolbox.ts`.
- Lägg `withRole()` runt varje `POST`, `PUT`, `PATCH` och `DELETE`. Att dölja en knapp skyddar inget.
- Inga hemligheter i klientkod eller i repot, och inga `NEXT_PUBLIC_`-variabler utom base path.
- Inga inline-skript, inget `dangerouslySetInnerHTML`, inga `style`-attribut, inga externa skript,
  stilar eller typsnitt. Använd Tailwind-klasser.
- Inget känsligt i `localStorage` eller `sessionStorage`.
- Hårdkoda aldrig `/apps/<id>` eller en domän. Använd `<Link>` och `apiUrl()`.
- Ändra inte `web/proxy.ts`, `web/lib/toolbox.ts`, `web/next.config.ts`, `eslint.config.js`,
  `scripts/` eller `.github/` utan att fråga plattformsteamet.
- Next.js 16: middleware heter `proxy.ts`.
