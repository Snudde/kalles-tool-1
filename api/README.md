# api

Tom. Appen är en fullstack-app: sidor och API-routes ligger i Next.js under [web/](../web), och
gatewayen skickar allt till `web`.

En separat backend behövs bara när Next.js inte räcker, till exempel för långa jobb, WebSocket,
tung beräkning eller när ett annat team äger API:t. Då läggs den in här med:

```
npm run add-api
```

Skriptet kopierar in en Fastify-tjänst som validerar gatewayens JWT och lägger till `api` i
manifestets `upstreams`. Gatewayen skickar sedan `/apps/<id>/api/*` hit och allt annat till `web`.
