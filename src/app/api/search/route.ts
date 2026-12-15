import { z } from "zod";
import { createHash } from "node:crypto";
import { parse, rank, type Need } from "../../../lib/decision";
import { search } from "../../../lib/search";
import { understand } from "../../../lib/ai";
import { allowed, body } from "../../../lib/guard";
const input = z.object({
  q: z.string().trim().min(2).max(500),
  ai: z.boolean().default(false),
  refresh: z.boolean().default(false),
  subject: z.string().trim().max(65).optional(),
  needs: z
    .array(
      z.object({
        term: z.string().trim().min(1).max(65),
        required: z.boolean(),
      }),
    )
    .min(1)
    .max(20)
    .optional(),
});
async function run(
  { q, ai, needs, subject }: z.infer<typeof input>,
  signal: AbortSignal,
) {
  const base = parse(q);
  const model = await understandIfEnabled();
  async function understandIfEnabled() {
    if (ai && !needs) return understand(q, signal);
    return { state: "Off", data: undefined, proof: undefined };
  }
  // Use canonical evidence terms for known intents, without inferred deployment requirements.
  const anchored = base.features[0] === "LLM cost optimization" ||
    (base.features[0] === "clipboard" && base.features.includes("sync"));
  const terms =
    needs ??
    (model.data
      ? mergeTerms(anchored ? {...model.data,features:base.features} : model.data, base.needs.slice(base.features.length))
      : base.needs);
  const core =
    !needs && !model.data && !base.features.length
      ? ""
      : (terms[0]?.term ?? "");
  const related = terms.filter((n) => n.required).map((n) => n.term);
  const extra: Record<string, string> = {
    clipboard: "sync",
    news: "summarizer",
    "research paper": "reproducibility",
    "robot dataset": "data quality",
    OCR: "Offline",
  };
  const query =
    (anchored ? undefined : model.data?.keywords) ??
    (related.includes(extra[core]) ? core + " " + extra[core] : core);
  const { items, status, fallback } = query
    ? await search(query, signal, core)
    : { items: [], status: {}, fallback: undefined };
  const result = rank(items, terms);
  const offline =
    !!query && Object.values(status).every((s) => !Number.isFinite(Number(s)));
  if (!query) result.decision = "Need more detail";
  else if (!result.rows.length && offline)
    result.decision = "Search unavailable";
  return {
    query,
    title:
      model.data?.title ??
      (needs && subject
        ? subject
        : core === "LLM cost optimization"
          ? "Low-cost AI app development"
          : core),
    needs: core ? terms : [],
    intent: base.intent,
    model,
    status,
    fallback,
    offline,
    ...result,
  };
}
function mergeTerms(
  data: { features: string[]; optional: string[] },
  limits: Need[],
) {
  const map = new Map<string, Need>();
  for (const term of data.features)
    map.set(term.toLowerCase(), { term, required: true });
  for (const limit of limits) map.set(limit.term.toLowerCase(), limit);
  for (const term of data.optional) {
    if (term.toLowerCase() !== data.features[0].toLowerCase())
      map.set(term.toLowerCase(), { term, required: false });
  }
  return [...map.values()].slice(0, 20);
}
const cache = new Map<
  string,
  { until: number; result: Awaited<ReturnType<typeof run>> }
>();
export async function POST(req: Request) {
  if (!allowed(req, "search", 20)) return new Response(null, { status: 429 });
  const parsed = input.safeParse(await body(req));
  if (!parsed.success) return new Response(null, { status: 400 });
  const key = createHash("sha256")
    .update(JSON.stringify({ ...parsed.data, refresh: false }))
    .digest("hex");
  const hit = cache.get(key);
  if (!parsed.data.refresh && hit && hit.until > Date.now())
    return Response.json({ ...hit.result, cached: true });
  const result = await run(parsed.data, req.signal);
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  if (
    !req.signal.aborted &&
    result.rows.length > 0 &&
    Object.values(result.status).some((x) => Number(x) > 0) &&
    result.model.state !== "Unavailable"
  )
    cache.set(key, { until: Date.now() + 300000, result });
  return Response.json({ ...result, cached: false });
}
export type Report = Awaited<ReturnType<typeof run>> & { cached: boolean };
