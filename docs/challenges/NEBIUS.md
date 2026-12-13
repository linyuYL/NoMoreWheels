# NEBIUS

Pending real usage. [Starter](https://github.com/nerdconf/shipmas-starter/tree/main/nebius-open) reviewed. Original implementation in src/lib/ai.ts. Configure NEBIUS_API_KEY, NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1 and NEBIUS_MODEL_ID from the live account catalog. See [estimate](../COST_ESTIMATE.md). Actual model, usage, spend on inference, latency benchmark and public repo verification pending.

After approval rebuild, enable Nebius AI, submit a new request, and inspect extracted terms. They drive retrieval and the evidence matrix. Compare NebiusModelBadge in src/app/Results.tsx with the response and provider usage dashboard. Elapsed ms from performance.now around the SDK call includes network and prompt time. Rate = completion tokens × 1000 / unrounded elapsed ms. Missing usage is unavailable. Cache hits reuse historical proof. Model failures fall back to local parsing. Batch candidate analysis pending.

Record model ID, date, uncached run, latency, rate, usage and redacted dashboard evidence privately. If unavailable before submission, decide whether to drop the Power-Up.
