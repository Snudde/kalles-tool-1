# api

Appens separata API: en Fastify-tjänst. Gatewayen skickar `/apps/<id>/api/*` hit och allt annat
till Next.js i [web/](../web). Webbläsaren anropar API:t direkt via gatewayen, till exempel med
`fetch(apiUrl('/api/example'))`. Next.js-servern anropar aldrig API:t med användarens token.

| Fil                                  | Innehåll                                                             |
| ------------------------------------ | -------------------------------------------------------------------- |
| [src/app.ts](src/app.ts)             | Routes, tokenkontrollen på varje anrop och `requires(roll)`          |
| [src/main.ts](src/main.ts)           | Start. Läser `TOOLBOX_ISSUER`, `TOOLBOX_JWKS_URL`, `PORT` och `HOST` |
| [src/manifest.ts](src/manifest.ts)   | Id, base path och rollnamn ur `toolbox.json`                         |
| [test/app.test.ts](test/app.test.ts) | Tester med riktiga tokens                                            |

## Regler

- Varje anrop kräver en giltig token från gatewayen, utom healthcheck. Det sköter `onRequest`-hooken
  i `src/app.ts`. Ändra den inte utan att fråga plattformsteamet.
- Varje route som ändrar data har `preHandler: requires(ADMIN_ROLE)` eller en annan roll. `npm run
check-rules` kontrollerar det för `post`, `put`, `patch` och `delete`.
- Samma rollnamn som i frontenden: `tool.<id>.user` och `tool.<id>.admin`.
- Healthcheck svarar bara `{ "status": "ok" }`.

## Kör

`npm run dev` i repots rot startar API:t på port 4000 tillsammans med toolbox-dev och Next.js.
`npm test --workspace api` kör testerna.
