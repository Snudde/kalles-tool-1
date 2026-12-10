// The rules of AGENTS.md that ESLint can check. Ask the platform team before changing this file.

/** Libraries for a login of the app's own. The gateway has already signed the user in. */
export const AUTH_LIBRARIES = [
  'next-auth',
  '@auth/*',
  '@azure/msal-*',
  'passport',
  'passport-*',
  'jsonwebtoken',
  'express-session',
  'iron-session',
  'lucia',
  'better-auth',
  '@clerk/*',
  'openid-client',
  'oidc-client-ts',
];

const STORAGE =
  'AGENTS.md regel 5: localStorage och sessionStorage delas av alla appar i Toolbox. Spara ingenting där.';

/** For the code of the app in web/ (and api/, when it has one). */
export const toolboxRules = {
  rules: {
    // Rule 4: the CSP of the gateway blocks eval in production.
    'no-eval': 'error',
    'no-new-func': 'error',

    // Rule 1.
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: AUTH_LIBRARIES,
            message:
              'AGENTS.md regel 1: ingen egen inloggning. Använd getUser() och withRole() från lib/toolbox.ts.',
          },
        ],
      },
    ],

    // Rule 5.
    'no-restricted-globals': [
      'error',
      { name: 'localStorage', message: STORAGE },
      { name: 'sessionStorage', message: STORAGE },
    ],
    'no-restricted-properties': [
      'error',
      ...['window', 'globalThis', 'self'].flatMap((object) => [
        { object, property: 'localStorage', message: STORAGE },
        { object, property: 'sessionStorage', message: STORAGE },
      ]),
    ],

    'no-restricted-syntax': [
      'error',
      // Rule 4.
      {
        selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
        message:
          'AGENTS.md regel 4: dangerouslySetInnerHTML öppnar för XSS. Rendera text med JSX, som escapar den.',
      },
      {
        selector: "JSXAttribute[name.name='style']",
        message:
          'AGENTS.md regel 4: gatewayens CSP blockerar style-attribut. Använd Tailwind-klasser.',
      },
      {
        selector: 'JSXElement[openingElement.name.name=/^(script|Script)$/][children.length>0]',
        message:
          'AGENTS.md regel 4: inline-skript blockeras av gatewayens CSP. Lägg koden i en komponent.',
      },
      {
        selector:
          'JSXOpeningElement[name.name=/^(script|Script|link|iframe)$/] > JSXAttribute[name.name=/^(src|href)$/] > Literal[value=/^(https?:)?\\/\\//]',
        message:
          'AGENTS.md regel 4: externa skript, stilar och ramar blockeras av gatewayens CSP. Installera biblioteket med npm.',
      },
      // Rule 6.
      {
        selector: 'Literal[value=/^\\/apps\\//]',
        message:
          'AGENTS.md regel 6: hårdkoda inte base path. Använd <Link href="/..."> eller apiUrl("/api/...").',
      },
      {
        selector: 'TemplateElement[value.raw=/^\\/apps\\//]',
        message:
          'AGENTS.md regel 6: hårdkoda inte base path. Använd <Link href="/..."> eller apiUrl("/api/...").',
      },
      {
        selector:
          "CallExpression[callee.name='fetch'] > Literal:first-child[value=/^(https?:)?\\/\\//]",
        message:
          'AGENTS.md regel 6: anropa appens eget API med apiUrl("/api/..."). Webbläsaren får bara prata med gatewayen.',
      },
      {
        selector:
          "CallExpression[callee.name='fetch'] > TemplateLiteral:first-child > TemplateElement:first-child[value.raw=/^(https?:)?\\/\\//]",
        message:
          'AGENTS.md regel 6: anropa appens eget API med apiUrl("/api/..."). Webbläsaren får bara prata med gatewayen.',
      },
    ],
  },
};
