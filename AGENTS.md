# Regler för den här appen

Gäller alla som ändrar koden, människor och AI-verktyg. Läs dem innan du börjar.

Appen körs i Toolbox, bakom en gateway på `toolbox.foretag.se/apps/<id>/`. Gatewayen loggar in
användaren med Entra ID, kontrollerar att hen har appens roll och skickar varje anrop vidare med en
kortlivad token. Appen litar bara på den token och avvisar allt annat. Lokalt ersätts gatewayen av
toolbox-dev med testanvändare (`npm run dev`).

## Regler

1. **Gör aldrig egen inloggning och lägg aldrig till auth-bibliotek** (next-auth, MSAL, passport,
   jsonwebtoken och liknande). Använd `getUser()` och `withRole()` från `web/lib/toolbox.ts`.
   Användaren är redan inloggad, och en egen inloggning går förbi rollerna i Toolbox.
2. **Kontrollera behörighet i backend för varje handling som ändrar data.** Lägg `withRole()` runt
   varje `POST`, `PUT`, `PATCH` och `DELETE`. Att dölja en knapp skyddar ingenting, eftersom vem som
   helst kan skicka anropet själv. Se `web/app/api/example/route.ts`. I ett separat API i `api/`
   får varje sådan route `{ preHandler: requires(ROLE) }`, se `api/src/app.ts`.
3. **Inga hemligheter i klientkod eller i repot.** Läs dem från miljövariabler på servern. Använd
   aldrig `NEXT_PUBLIC_` för något annat än base path: de variablerna hamnar i webbläsaren.
4. **Inga inline-skript, inget `dangerouslySetInnerHTML`, inga `style`-attribut, inga externa
   skript, stilar eller typsnitt.** Gatewayens CSP blockerar dem ändå. Styla med Tailwind-klasser
   och installera bibliotek med npm i stället för att länka till ett CDN.
5. **Inget känsligt i `localStorage` eller `sessionStorage`.** Alla appar i Toolbox delar samma
   adress, så andra appar kan läsa det.
6. **Använd relativa URL:er. Hårdkoda aldrig base path eller domän.** Använd `<Link href="/...">`
   och `apiUrl('/api/...')`. Base path kommer från `toolbox.json`.
7. **Ändra inte `web/proxy.ts`, `web/lib/toolbox.ts`, `web/next.config.ts`, tokenkontrollen i
   `api/src/app.ts`, `eslint.config.js`, `scripts/` eller `.github/` utan att fråga
   plattformsteamet.** De gör att appen bara svarar på
   anrop från gatewayen, och att kontrollerna nedan körs.
8. **Persondata, HR, lön, ekonomi eller kunddata gör appen känslig.** Kontakta plattformsteamet
   innan du bygger. En känslig app kan behöva en egen adress och fler skydd.
9. **Kör `npm run check` innan du öppnar en pull request.** CI kör samma kontroller.

## Bra att veta

- Next.js 16 har ändrat saker. Middleware heter `proxy.ts`. Läs dokumentationen i
  `node_modules/next/dist/docs/` innan du använder ett API du inte är säker på.
- En sida som kräver en roll börjar med `await requirePageRole(ROLE)`, se `web/app/admin/page.tsx`.
- Rollerna heter `tool.<id>.user` och `tool.<id>.admin` och finns i `web/lib/manifest.ts`. En ny roll
  läggs först i `toolbox.json`.
- Tester ligger i `web/test/` och `api/test/`, med riktiga tokens för valfria roller. Skriv ett test
  för varje ny route som kräver en roll.
- Next.js räcker för det mesta. `npm run add-api` lägger till ett separat API när det inte gör det.
- Fråga hellre än att gissa när något i en regel är oklart.

## Vad som faktiskt skyddar

Reglerna är vägledning. Det som skyddar är gatewayen, som loggar in och kontrollerar roller, SDK:t,
som avvisar allt utom gatewayens token, och kontrollerna i CI: lint, `npm run check-rules`,
secret scanning, CodeQL och konformitetstestet, som angriper appen utifrån. Bryter koden mot en
regel som går att kontrollera blir CI rött och appen kan inte registreras.
