# Toolbox-app

Mallen för ett nytt verktyg i Toolbox. Skapa ett repo från den, så har du en fungerande app med
inloggad användare, toppbar och roller på din egen dator, utan att röra Entra eller Azure.

- [Vad är det här?](#vad-är-det-här)
- [Kom igång](#kom-igång)
- [Användaren och roller i koden](#användaren-och-roller-i-koden)
- [Ett separat API](#ett-separat-api)
- [Registrera appen i Toolbox](#registrera-appen-i-toolbox)
- [Vanliga fel](#vanliga-fel)
- [Kommandon](#kommandon)

## Vad är det här?

Toolbox är företagets portal för interna verktyg. Alla verktyg nås på samma adress,
`https://toolbox.foretag.se/apps/<id>/`, och framför dem står **gatewayen**:

```
webbläsaren ──> gatewayen ──> din app (Next.js)           /apps/<id>/*
                   │     └──> ditt API, om du har ett     /apps/<id>/api/*
                   └── loggar in användaren med Entra och kontrollerar rollen
```

Gatewayen loggar in användaren, kontrollerar att hen har en roll i din app och skickar sedan varje
anrop vidare med en kortlivad token (en JWT) som säger vem användaren är och vilka roller hen har.
Gatewayen sätter också säkerhetsreglerna för webbläsaren (CSP) och visar Toolbox toppbar överst.

Det betyder att din app **aldrig** har en egen inloggning. Den läser användaren ur gatewayens token
och avvisar varje anrop som saknar en giltig token. Det sköter Toolbox-SDK:t, som mallen redan
använder. Du skriver bara själva verktyget.

På din dator ersätts gatewayen av **toolbox-dev**. Den beter sig likadant, men i stället för Entra
väljer du en testanvändare.

Mallen innehåller:

| Mapp eller fil                          | Innehåll                                                             |
| --------------------------------------- | -------------------------------------------------------------------- |
| [web/](web/)                            | Appen: Next.js med App Router, TypeScript och Tailwind               |
| [web/app/page.tsx](web/app/page.tsx)    | Startsidan, som visar den inloggade användaren                       |
| [web/app/admin/](web/app/admin/)        | En sida som bara admin når                                           |
| [web/app/api/](web/app/api/)            | API-routes: ett exempel med rollkontroll och en hälsokontroll        |
| [web/proxy.ts](web/proxy.ts)            | Kontrollerar gatewayens token på varje anrop. Ändra den inte         |
| [api/](api/)                            | Tom. Här hamnar ett separat API om du behöver ett                    |
| [toolbox.json](toolbox.json)            | Manifestet: appens id, namn, ägare, roller och adresser              |
| [toolbox.dev.json](toolbox.dev.json)    | Testanvändare för toolbox-dev                                        |
| [AGENTS.md](AGENTS.md)                  | Reglerna för appen, för människor och AI-verktyg                     |
| [.github/workflows/](.github/workflows) | CI med alla kontroller, och en `deploy.yml` som ännu bara är en TODO |
| [vendor/](vendor/)                      | Toolbox-paketen: SDK:t, toolbox-dev och konformitetstestet           |

## Kom igång

Du behöver [Node.js](https://nodejs.org/) 22.13 eller senare och git. Versionen står i
[.nvmrc](.nvmrc), så med nvm räcker `nvm install`, som hämtar den senaste Node 22.

### 1. Skapa ett repo från mallen

På mallens sida på GitHub: **Use this template → Create a new repository**. Välj organisationen,
ett namn och **Private**. Klona sedan ditt nya repo och gå in i mappen:

```
git clone https://github.com/<organisation>/<ditt-repo>.git
cd <ditt-repo>
```

### 2. Installera

```
npm install
```

Toolbox-paketen ligger som filer i [vendor/](vendor/), så inget särskilt paketregister behövs.

### 3. Ge appen ett id och ett namn

```
npm run init
```

Skriptet frågar efter fyra saker och fyller i `toolbox.json` och `toolbox.dev.json`:

| Fråga | Exempel                | Betydelse                                                             |
| ----- | ---------------------- | --------------------------------------------------------------------- |
| Id    | `lokalbokning`         | Blir adressen `/apps/lokalbokning` och rollerna `tool.lokalbokning.*` |
| Namn  | `Lokalbokning`         | Visas i toppbaren och portalen                                        |
| Ägare | `fastighet@foretag.se` | Den som ansvarar för appen. Gärna en gruppadress                      |
| Ikon  | `calendar`             | Ikonen i portalen. Skriptet listar de som finns                       |

Samma sak utan frågor:

```
npm run init -- --id lokalbokning --name "Lokalbokning" --owner fastighet@foretag.se --icon calendar
```

Id:t går att byta senare genom att köra `npm run init` igen. Skriptet sätter också namnet i
`package.json`. TODO-värdena som det listar till sist fyller du i först inför registreringen.

### 4. Starta

```
npm run dev
```

Öppna adressen som skrivs ut, till exempel <http://localhost:3000/apps/lokalbokning/>, och välj en
testanvändare:

| Testanvändare  | Roller          | Visar                                    |
| -------------- | --------------- | ---------------------------------------- |
| Ulla Användare | `user`          | Hur appen ser ut för en vanlig användare |
| Adam Admin     | `user`, `admin` | Admin-sidan och formuläret               |
| Dev Utvecklare | alla            | Läggs till av toolbox-dev                |

Byt användare i panelen märkt **DEV** i toppbaren. Dev Utvecklare finns alltid och har alla roller,
så den visar inte vad en vanlig användare ser: testa behörigheter som Ulla och Adam. Admin-sidan
ligger på `/apps/<id>/admin`, och för Adam finns en länk dit på startsidan. Testanvändarna står i
`toolbox.dev.json`.

`npm run dev` startar tre saker: toolbox-dev på port 3000, Next.js på 3001 och, om appen har ett
separat API, API:t på 4000. Öppna alltid port 3000. Ändringar i koden syns direkt. Stoppa med
Ctrl+C.

toolbox-dev skriver också ut miljövariabler för att starta appen. Dem sätter `npm run dev` själv.
Är en port upptagen stoppar `npm run dev` och säger varför, se
[Port 3000 är upptagen](#port-3000-är-upptagen).

### 5. Bygg ditt verktyg

Exemplet med anteckningar visar mönstren: en sida för alla, en sida för admin och ett API som
kontrollerar rollen. Byt ut det mot ditt eget verktyg. Läs [AGENTS.md](AGENTS.md) först. Den är
kort, och det är den som AI-verktyg som Claude Code och Copilot läser.

Kör `npm run check` innan du öppnar en pull request. Den kör samma kontroller som CI.

## Användaren och roller i koden

Varje app har två roller från start: `tool.<id>.user`, som alla användare av appen har, och
`tool.<id>.admin`. Namnen finns som konstanterna `USER_ROLE` och `ADMIN_ROLE` i
[web/lib/manifest.ts](web/lib/manifest.ts).

### Visa användaren på en sida

```tsx
import { getUser } from '../lib/toolbox';

export default async function Page() {
  const user = await getUser();
  return <p>Hej {user.name}!</p>;
}
```

`user` har `id` (stabilt, använd det som nyckel i en databas), `name`, `email` och `roles`.
`getUser()` fungerar i server-komponenter och API-routes. Gatewayen har redan loggat in
användaren, så be aldrig om lösenord och läs aldrig cookies själv.

### Visa olika saker beroende på roll

```tsx
import Link from 'next/link';
import { ADMIN_ROLE } from '../lib/manifest';
import { hasRole } from '../lib/roles';
import { getUser } from '../lib/toolbox';

export default async function Page() {
  const user = await getUser();
  return hasRole(user, ADMIN_ROLE) ? <Link href="/admin">Administrera</Link> : null;
}
```

Att dölja en knapp är bara för användarens skull. Det skyddar ingenting, eftersom vem som helst kan
skicka anropet bakom knappen själv. Skyddet ligger i backend, se nästa avsnitt.

### Kräv en roll i en API-route

Varje route som ändrar data ska kontrollera rollen själv, med `withRole`:

```ts
// web/app/api/bookings/route.ts
import { ADMIN_ROLE, USER_ROLE } from '../../../lib/manifest';
import { withRole } from '../../../lib/toolbox';

// Alla användare av appen får läsa.
export const GET = withRole(USER_ROLE, () => Response.json({ bookings: [] }));

// Bara admin får boka. Alla andra får 403, utan att koden nedan körs.
export const POST = withRole(ADMIN_ROLE, async (request, user) => {
  const body = (await request.json()) as { room?: unknown };
  if (typeof body.room !== 'string' || body.room.length > 100) {
    return Response.json({ error: 'invalid-booking' }, { status: 400 });
  }
  // ... spara bokningen här
  const booking = { room: body.room, bookedBy: user.id };
  return Response.json({ booking }, { status: 201 });
});
```

`withRole` svarar 401 utan giltig token och 403 utan rollen. `npm run check-rules` och CI stoppar en
`POST`, `PUT`, `PATCH` eller `DELETE` som saknar `withRole`. Ett fullständigt exempel finns i
[web/app/api/example/route.ts](web/app/api/example/route.ts).

### Kräv en roll för en hel sida

```tsx
import { ADMIN_ROLE } from '../../lib/manifest';
import { requirePageRole } from '../../lib/roles';

export default async function AdminPage() {
  const user = await requirePageRole(ADMIN_ROLE);
  // Bara admin kommer hit. Alla andra får 403-sidan i web/app/forbidden.tsx.
  return <h1>Välkommen, {user.name}</h1>;
}
```

### Anropa API:t från webbläsaren

Använd `apiUrl()`, som lägger till appens base path, och `<Link>` för länkar:

```tsx
import { apiUrl } from '../lib/api-url';

const response = await fetch(apiUrl('/api/bookings'));
```

Skriv aldrig `/apps/<id>` eller en domän i koden. Webbläsaren skickar inloggningen själv, så det
behövs ingen token i JavaScript.

### Lägga till en roll

1. Lägg rollen i `roles` i `toolbox.json`, till exempel `"tool.lokalbokning.godkannare": []`.
2. Ge en testanvändare rollen i `toolbox.dev.json`.
3. Lägg en konstant i [web/lib/manifest.ts](web/lib/manifest.ts) och använd den med `withRole` och
   `requirePageRole`.
4. Lägg adresser som kräver rollen i `conformance.protectedRoutes` i `toolbox.dev.json`, så att
   konformitetstestet kontrollerar dem.

### Testa

Testerna i [web/test/](web/test) använder riktiga tokens för valfria roller, se
[example-api.test.ts](web/test/example-api.test.ts). Skriv ett test för varje ny route som kräver en
roll: ett där rollen saknas (403) och ett där den finns. Kör dem med `npm test`.

### Data

Mallen har ingen databas. Exemplet sparar anteckningarna i minnet, så de försvinner när servern
startar om. Behöver appen spara data, prata med plattformsteamet om var. Vår rekommendation är en
PostgreSQL-databas per app, som bara appens server når. Läs anslutningen från en miljövariabel på
servern, och använd `user.id` som nyckel för användaren, aldrig e-postadressen.

## Ett separat API

Next.js räcker för de flesta appar: sidor och API-routes ligger i samma projekt i `web/`. Lägg till
ett separat API bara när det behövs, till exempel för:

- jobb som tar lång tid eller körs i bakgrunden,
- WebSocket,
- tung beräkning som inte ska belasta sidorna,
- ett API som ett annat team äger.

```
npm run add-api
```

Skriptet:

- kopierar in en [Fastify](https://fastify.dev/)-tjänst i `api/` som kontrollerar gatewayens token
  på varje anrop,
- lägger till `upstreams.api` i `toolbox.json`, så att gatewayen skickar `/apps/<id>/api/*` till
  API:t och allt annat till Next.js,
- tar bort `web/app/api/`, eftersom gatewayen inte längre skickar `/api` till Next.js,
- kör `npm install`.

Sidorna behöver inte ändras: de anropar samma adresser som förut. Webbläsaren anropar API:t direkt
via gatewayen, och Next.js-servern anropar aldrig API:t med användarens token. Skriptet vägrar om
`web/app/api/` har egna routes. Flytta dem till API:t först.

I API:t skyddas en route med `preHandler: requires(roll)`:

```ts
routes.post('/bookings', { preHandler: requires(ADMIN_ROLE) }, (request, reply) => {
  // Bara admin kommer hit.
});
```

Mer i `api/README.md` efter att du kört skriptet, och i
[templates/api-node/README.md](templates/api-node/README.md). En .NET-variant
(`npm run add-api -- --dotnet`) kommer efter PoC:en.

## Registrera appen i Toolbox

Appen syns i portalen först när den är registrerad.

> **TODO, plattformsteamet:** skriv här hur man når er (kanal och e-post) och länka till
> Toolbox-repot med registret.

Så här går det till:

1. **Är appen känslig?** Hanterar den persondata, HR, lön, ekonomi eller kunddata, kontakta
   plattformsteamet innan du bygger vidare. En känslig app kan behöva fler skydd.
2. **Fyll i manifestet.** Byt alla `TODO` i `toolbox.json`:
   - `owner`: en adress som någon läser. `npm run init` har redan fyllt i den.
   - `roles`: namnen på de Entra-grupper som ska få varje roll, till exempel
     `["Fastighet bokare"]`. Plattformsteamet tilldelar rollen till grupperna i Entra. Listan får
     vara tom, då tilldelas rollen till enskilda personer.
   - `upstreams`: adressen där gatewayen når appen. Den får du av plattformsteamet när hostingen är
     bestämd.

   Allt utom `upstreams` kan du fylla i själv. Så länge hostingen inte är bestämd: kontakta
   plattformsteamet när appen är klar, så fyller ni i adressen tillsammans. När allt är ifyllt ska
   `npm run check-manifest -- --strict` gå igenom. Den räknar även TODO-värden som fel.

3. **Se till att CI är grön.** Den kör lint, typer, tester, beroenden, secret scanning, CodeQL och
   konformitetstestet. Konformitetstestet spelar gateway, försöker ta sig förbi appens skydd med
   falska och utgångna tokens och laddar sidan bakom produktionens CSP.
4. **Öppna en pull request mot registret.** Lägg en kopia av `toolbox.json` som
   `registry/apps/<id>.json` i Toolbox-repot. Dess CI validerar manifestet.
5. **Plattformsteamet granskar och godkänner.** De kontrollerar att:
   - id och roller är rimliga och inte krockar med en annan app,
   - `owner` är en adress som någon läser,
   - `upstreams` pekar på en adress som bara gatewayen når,
   - appens CI är grön, med konformitetstestet.
6. **Plattformsteamet skapar rollerna i Entra** och tilldelar dem till grupperna eller personerna.
   Användarna loggar ut och in igen för att få sina roller.
7. **Driftsättning.** Var appar körs är inte bestämt än, och därför är
   [deploy.yml](.github/workflows/deploy.yml) bara en TODO med de steg en driftsättning ska ha.
   Plattformsteamet hjälper till.

## Vanliga fel

### Ett skript eller en stil blockeras av CSP

I webbläsarens konsol: _Refused to execute inline script_, _Refused to load the script_ eller
_violates the following Content Security Policy directive_.

Gatewayen tillåter bara skript och stilar från appen själv. Det här blockeras:

| Blockeras                                     | Gör så här i stället                              |
| --------------------------------------------- | ------------------------------------------------- |
| `style={{ ... }}`                             | Tailwind-klasser, till exempel `className="mt-4"` |
| Skript, stilar eller typsnitt från ett CDN    | Installera paketet med npm och importera det      |
| `<script>alert(1)</script>` och `onclick="…"` | Kod i en komponent, med `onClick={...}`           |
| `dangerouslySetInnerHTML`                     | Vanlig JSX. React visar text som text             |

`npm run lint` hittar de flesta av dem. I `npm run dev` skriver Next.js egna utvecklarverktyg ut
många CSP-fel om inline-stilar. Dem kan du strunta i: verktygen finns inte i produktion. `npm run conformance` laddar appen bakom
produktionens CSP och visar om något riktigt blockeras.

### Länkar och anrop hamnar fel

Symptom: 404 på länkar, adresser som `/apps/min-app/apps/min-app/...`, eller att allt slutar fungera
efter att id:t bytts. Orsaken är nästan alltid en hårdkodad base path eller domän.

- Skriv `<Link href="/admin">`, inte `<a href="/apps/min-app/admin">`.
- Skriv `fetch(apiUrl('/api/bookings'))`, inte `fetch('/apps/min-app/api/bookings')`.
- Skriv aldrig `https://toolbox.foretag.se` eller `localhost` i koden.

`npm run lint` stoppar strängar som börjar med `/apps/` och `fetch` mot en hel adress.

### 401 lokalt

Appen svarar 401 på allt som inte har en giltig token från toolbox-dev. Vanliga orsaker:

- **Du öppnade port 3001.** Det är Next.js direkt, utan gateway. Öppna port 3000.
- **Du skrev 127.0.0.1.** Inloggningen gäller bara `localhost`. Skriv `http://localhost:3000/...`.
- **toolbox-dev har startats om.** Den skapar nya nycklar vid varje start, så den gamla inloggningen
  gäller inte längre. Ladda om sidan och välj en testanvändare igen.
- **Port 3000 användes av något annat** när du startade. Se nästa avsnitt.

### Port 3000 är upptagen

`npm run dev` stoppar med _Port 3000 är upptagen av ett annat program_, till exempel när en annan
Toolbox-stack körs. Välj en annan port för toolbox-dev överst i `toolbox.dev.json`:

```jsonc
{
  "$schema": "./node_modules/@foretag/toolbox-spec/toolbox.dev.schema.json",
  "port": 3100,
  // ... resten som förut
}
```

Starta igen och öppna den nya adressen som skrivs ut. Next.js ligger kvar på 3001. Är det 3001
eller 4000 som är upptagen kör troligen en tidigare `npm run dev` fortfarande. Stoppa den.

### 403

Användaren saknar rollen som sidan eller routen kräver. Det är meningen. Byt till Adam Admin i
**DEV**-panelen, eller ge testanvändaren rollen i `toolbox.dev.json` och starta om `npm run dev`.

### `npm run check` stannar

- **Secret scanning** kräver Docker. Utan Docker hoppar steget över sig självt med en varning. CI
  kör det alltid.
- **Konformitetstestet** behöver en webbläsare. Det använder Chrome eller Edge om de finns, annars:
  `npx playwright-core install chromium`.
- **CodeQL och dependency review** kräver GitHub Code Security i privata repon. Fråga
  plattformsteamet om de blir röda i CI.

## Kommandon

| Kommando                             | Gör                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------- |
| `npm run dev`                        | Startar toolbox-dev på 3000, Next.js på 3001 och API:t på 4000            |
| `npm run init`                       | Ger appen id, namn, ägare och ikon                                        |
| `npm run add-api`                    | Lägger till ett separat API i `api/`                                      |
| `npm run check-manifest`             | Kontrollerar `toolbox.json` och `toolbox.dev.json`                        |
| `npm run check-manifest -- --strict` | Som ovan, men även TODO-värden är fel. Inför registrering                 |
| `npm run check-rules`                | Kontrollerar reglerna i `AGENTS.md` som lint inte ser                     |
| `npm test`                           | Appens tester                                                             |
| `npm run audit`                      | Kända sårbarheter i beroenden                                             |
| `npm run secret-scan`                | Letar efter hemligheter med gitleaks. Kräver Docker                       |
| `npm run conformance`                | Bygger appen och kör Toolbox konformitetstest mot den                     |
| `npm run check`                      | Allt ovan plus format, lint och typkontroll. Kör före varje pull request  |
| `npm run build`, `npm start`         | Bygger och startar appen som i produktion                                 |
| `npm run update-vendor -- <sökväg>`  | Uppdaterar Toolbox-paketen i `vendor/` från Toolbox-repot. Plattformsteam |
