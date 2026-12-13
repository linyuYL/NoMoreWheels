# DEPLOYMENT

Pending approval. No public URL. Use a new Next.js project at the repository root. Node 24, npm ci, npm run build, standard Next output. Omit .env*, private/, local caches and .git from uploads. Set optional keys in server environment only. Set NEXT_PUBLIC_REPO_URL after repository publication. Rebuild when enabling Nebius. Configure at least 20 seconds of function time for the two sequential network stages. JSON responses are buffered. State is process-local and browser-local.

[Vercel Hobby](https://vercel.com/docs/plans/hobby) supports personal noncommercial use only. Verify contest and business eligibility before choosing it. Recheck duration, build quota, region, logs and spend caps on the account. [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) free plan lists 100k requests/day and 10 ms CPU per invocation. Next adapter compatibility and CPU budget untested. No hosting plan activated.

After authorization: deploy exact tested commit, disable login protection for production, open in a fresh browser from two regions, exercise desktop/mobile searches, verify source failures and response payloads, inspect client bundle for secrets, record deployment time, SHA and URL. Verify sponsor telemetry only with approved credentials. Roll back to prior deployment on regressions.
