# API

POST /api/search with application/json, e.g. `{"q":"open source PDF editor","ai":false}`. Optional needs array overrides extraction, 1–20 items of {term, required}. First item anchors retrieval. Refinements can pass the existing title as subject. Returns title, query, intent, needs, rows with ordered cells, decision, picks, provider status, model and cached. 400 invalid payload, 429 rate limit. Each source has 5500 ms. The optional model has a separate 5500 ms timeout with no SDK retries. Client cancellation propagates through AbortSignal.

Set ENABLE_GATEWAY=1 before building to enable Vercel AI Gateway using the project's VERCEL_OIDC_TOKEN or a server-only AI_GATEWAY_API_KEY. Check the team's credit status before activation. The app does not configure billing or enforce a team-wide spend limit. Only uncached initial AI searches invoke the model. On missing credentials, timeout, rejected requests or invalid JSON, the parser falls back to local rules. Model output only guides search. Source evidence determines matches.

POST /api/events accepts a strict event and traffic enum plus optional feedback and source. Example `{"event":"feedback_submitted","traffic":"development","feedback":"helpful"}`. 204 logs accepted. Limits per minute are 20 searches and 150 events per process per Vercel forwarded address, with one shared fallback bucket elsewhere.
