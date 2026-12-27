# Rounds live service

A small WebSocket server that tells open Rounds tabs when something changed, so a team invite,
an accepted invite or a declined one shows up without a reload. It holds no data and has no
database: the app sends it events, and it passes them on to the right people's open tabs.

It runs apart from the app because Vercel functions cannot keep a socket open. The app on
Vercel keeps working without it; pages then only update when they are reloaded.

```
Browser ──GET /api/live/ticket──▶ App (Vercel)        signs a one-minute ticket
Browser ──WebSocket ?ticket=…───▶ Live service          checks the ticket and the page's origin
App ─────POST /publish (secret)─▶ Live service ──────▶ the person's open tabs
```

## Settings

| Where | Variable | Value |
|---|---|---|
| Live service | `LIVE_SECRET` | 32+ random characters: `openssl rand -base64 48` |
| Live service | `ALLOWED_ORIGINS` | The app's origins, comma separated: `https://rounds.vercel.app` |
| Live service | `PORT` | Set by most hosts. Defaults to 3001 |
| App (Vercel) | `LIVE_SERVER_URL` | The service's public URL: `https://rounds-live.up.railway.app` |
| App (Vercel) | `LIVE_SECRET` | The same value as on the service |

Leave `LIVE_SERVER_URL` unset to turn live updates off.

## Deploy

Any host that runs a long-lived Node process works: Railway, Render, Fly.io or a VPS. It needs
Node 22.18 or later, which runs `server.ts` without a build step.

On Render, the `render.yaml` at the repository root sets up everything except the two secrets:

1. In Render, choose New, then Blueprint, and pick this repository.
2. Enter `LIVE_SECRET` and `ALLOWED_ORIGINS` when asked.
3. Copy the public URL into the app's `LIVE_SERVER_URL` on Vercel, add the same `LIVE_SECRET`,
   and redeploy the app.

The free plan sleeps after about 15 quiet minutes. Point a free monitor such as UptimeRobot at
`/health` every 5 minutes, or use a paid plan.

On Railway or another host:

1. Create a service from this repository and set its root directory to `live-server`.
2. Build command: `npm install`. Start command: `npm start`.
3. Add `LIVE_SECRET` and `ALLOWED_ORIGINS`.
4. Set the health check path to `/health`.
5. Copy the public URL into the app's `LIVE_SERVER_URL` on Vercel, add the same `LIVE_SECRET`,
   and redeploy the app.

Run one instance. Sockets live in memory, so a second instance would not hear events sent to
the first. When one instance is not enough, put Redis pub/sub between them.

## Run locally

With `LIVE_SERVER_URL=http://localhost:3001`, `LIVE_SECRET` and
`ALLOWED_ORIGINS=http://localhost:3000` in the app's `.env`:

```
npm run dev          # the app on 3000
npm run dev:live     # this service on 3001
```

## Check it

```
curl https://rounds-live.up.railway.app/health
# {"ok":true,"open":0}
```

`open` counts the people with at least one tab connected.
