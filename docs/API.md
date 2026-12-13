# API

POST /api/search with application/json, e.g. `{"q":"open source PDF editor","ai":false}`. Optional needs array overrides extraction, 1–20 items of {term, required}. First item anchors retrieval. Returns query, intent, needs, rows with ordered cells, decision, picks, provider status, model and cached. 400 invalid payload, 429 rate limit. Each search source has 5500 ms, optional model 8500 ms, no SDK retries. Client cancellation propagates through AbortSignal.

POST /api/events accepts a strict event and traffic enum plus optional feedback and source. Example `{"event":"feedback_submitted","traffic":"development","feedback":"helpful"}`. 204 logs accepted. Limits per minute are 20 searches and 150 events per process per Vercel forwarded address, with one shared fallback bucket elsewhere.
