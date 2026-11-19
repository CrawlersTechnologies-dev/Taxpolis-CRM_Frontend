# Taxpolis CRM: frontend

React + Vite screens for staff and the client portal. It talks to the Django API in the separate backend repo (`Taxpolis-CRM-`).

## Run it on a laptop

```
npm ci
copy .env.example .env      then set VITE_API_URL and VITE_GOOGLE_CLIENT_ID
npm run dev                 (opens on the port Vite shows; the backend usually runs on 8001)
```

## Build for a server

```
npm ci
npm run build               creates the dist/ folder
```

Serve `dist/` from nginx (or the host's static hosting) on the site address, and proxy `/api/` to the Django backend.
Set `VITE_API_URL` to the real API address **before** building, because the value is baked into the build.

## Rules

- Everything starting with `VITE_` goes into the browser code, so only public values belong in `.env`. Never a secret, a client secret or a private key.
- The Google value is the public OAuth client ID only (the same as `GOOGLE_CLIENT_ID` in the backend).
