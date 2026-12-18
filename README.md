# NoMoreWheels

[Try the live V4](https://nomorewheels.vercel.app) · [Changelog](CHANGELOG.md)

Stop reinventing the wheel. Describe a software need, review source excerpts, and decide what to reuse.

Filter the comparison by platform, offline use, price and open-source status. Adjust weights to rank the visible candidates. Clear filters to restore the full shortlist without losing your weights.

Local keyword search works without credentials. For optional Gemini analysis through Vercel AI Gateway, see [setup and credit safeguards](docs/API.md) and [privacy](docs/PRIVACY.md).

Node 24. Run `npm ci`, then `npm run dev` on http://localhost:3101. No keys required. Optional server credentials in .env.local, see [.env.example](.env.example). Leave paid integrations blank until approved.

Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm start`. With a running server, run `node tests/browser.mjs` (Edge).

[Evidence and architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) · [Shelled contribution](docs/challenges/SHELLED.md)
