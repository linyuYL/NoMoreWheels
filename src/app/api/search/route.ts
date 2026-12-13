import { z } from "zod";
import { createHash } from "node:crypto";
import { parse, rank } from "../../../lib/decision";
import { search } from "../../../lib/search";
import { understand } from "../../../lib/ai";
import { allowed, body } from "../../../lib/guard";
const input = z.object({
  q: z.string().trim().min(2).max(500),
  ai: z.boolean().default(false),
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
  { q, ai, needs }: z.infer<typeof input>,
  signal: AbortSignal,
) {
  const base = parse(q);
  const model = await understandIfEnabled();
  async function understandIfEnabled() {
    if (ai && !needs) return understand(q, signal);
    return { state: "Off", data: undefined, proof: undefined };
  }
  const terms =
    needs ??
    (model.data
      ? [
          ...new Set([
            ...model.data.features,
            ...base.needs.slice(base.features.length).map((x) => x.term),
          ]),
        ].map((term) => ({ term, required: true }))
      : base.needs);
  const core = terms[0]?.term ?? "";
  const related = terms.filter((n) => n.required).map((n) => n.term);
  const extra: Record<string, string> = {
    clipboard: "sync",
    news: "summarizer",
    "research paper": "reproducibility",
    "robot dataset": "data quality",
    OCR: "Offline",
  };
  const query =
    model.data?.keywords ??
    (related.includes(extra[core]) ? core + " " + extra[core] : core);
  const { items, status } = query
    ? await search(query, signal)
    : { items: [], status: {} };
  return {
    query,
    needs: terms,
    intent: base.intent,
    model,
    status,
    ...rank(items, terms),
  };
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
    .update(JSON.stringify(parsed.data))
    .digest("hex");
  const hit = cache.get(key);
  if (hit && hit.until > Date.now())
    return Response.json({ ...hit.result, cached: true });
  const result = await run(parsed.data, req.signal);
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  if (
    !req.signal.aborted &&
    Object.values(result.status).some((x) => Number(x) > 0) &&
    result.model.state !== "Unavailable"
  )
    cache.set(key, { until: Date.now() + 300000, result });
  return Response.json({ ...result, cached: false });
}
export type Report = Awaited<ReturnType<typeof run>> & { cached: boolean };
