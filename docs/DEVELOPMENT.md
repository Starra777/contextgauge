# Development

How to run, change and host ContextGauge. To just use it, go to [contextgauge.vercel.app](https://contextgauge.vercel.app).

## Run it

Requires Node 22 or later and a free key from [Google AI Studio](https://aistudio.google.com/api-keys).

```bash
npm install
cp .env.example .env.local   # paste your key after GEMINI_API_KEY=
npm run dev                  # http://localhost:3000
```

Restart the server after changing the key.

`npm test` runs against a stubbed API, so it needs no key. `npm run typecheck` checks types and `npm run build` makes a production build.

## `POST /api/count-tokens`

```json
{
  "model": "gemini-3.8-flash",
  "system": "Optional",
  "messages": [{ "role": "user", "content": "Hello" }],
  "tools": [{ "name": "f", "description": "What it does", "parameters": { "type": "object" } }]
}
```

Roles are `user` and `model`. Tools use Gemini's function declaration format. Returns `{ "ok": true, "model", "inputTokens" }` or `{ "ok": false, "error": { "code", "message" } }`.

## Where things live

- `app/page.tsx`: landing page. `app/app/page.tsx`: the tool.
- `lib/models.ts`: models, context windows and fallback prices. To add a model, add a row here.
- `lib/pricing.ts`, `lib/server/prices.ts`: read prices and free-plan status from Google's pricing page about once a day. If a model's price can't be read, or changes more than tenfold, the fallback is used and the app says so.
- `lib/samples.ts`: measured counts shown on the landing page.
- `lib/server/gemini.ts`: the call to Gemini. To use a gateway such as LiteLLM, change this file.
- `lib/contract.ts`: request schema and size limits, shared by the browser and the server.

## Privacy and deployment

- The key is read only on the server. Modules that touch it import `server-only`, so the build fails if client code pulls them in.
- Prompts are held in memory for the count and never logged or stored. Gemini's error text is discarded, because it can quote the prompt.
- On the free plan, Google may use what you send to improve its products. Don't paste confidential text.
- `npm run dev` and `npm start` listen on `127.0.0.1` only, so other devices on your network can't reach the app.
- There is no login: anyone who can reach a deployed copy can count tokens with your key. Use a key from a Google project **without billing**, so it can never be charged.
- The app allows 240 counts a minute per visitor and 1,500 in total, but each server instance keeps its own tally in memory. Hosts such as Vercel spread requests across instances, so this does **not** hold there. Add a rate limiting rule for `/api/count-tokens` in the host's firewall. The public site uses a Vercel Firewall rule: 240 requests per 60 seconds per IP address.
- The limiter trusts `x-forwarded-for`. Vercel sets it. Behind another proxy, make sure yours overwrites it.

### Deploy to Vercel

1. Import this repository at [vercel.com/new](https://vercel.com/new). The defaults are right.
2. Add an environment variable named `GEMINI_API_KEY` and mark it Sensitive.
3. Deploy. After changing the key, redeploy.

Once the repository is connected, every push to `main` is deployed automatically.

Requests are limited to 4 MB because Vercel rejects bodies over 4.5 MB.
