@AGENTS.md

# Det viktigaste i korthet

Reglerna i AGENTS.md ovan gäller fullt ut. Det här är de som oftast bryts:

- Ingen egen inloggning och inga auth-bibliotek. Använd `getUser()` och `withRole()`.
- `withRole()` runt varje `POST`, `PUT`, `PATCH` och `DELETE`. En dold knapp skyddar inget.
- Inga inline-skript, inget `dangerouslySetInnerHTML`, inga `style`-attribut och inga CDN:er.
- Hårdkoda aldrig `/apps/<id>` eller en domän. Använd `<Link>` och `apiUrl()`.
- Fråga innan du ändrar `web/proxy.ts`, `web/lib/toolbox.ts`, `web/next.config.ts`,
  `eslint.config.js`, `scripts/` eller `.github/`.
- Kör `npm run check` innan du säger att något är klart.
