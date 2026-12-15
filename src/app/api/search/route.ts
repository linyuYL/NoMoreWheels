import { z } from "zod";
import { createHash } from "node:crypto";
import { parse, rank, type Need } from "../../../lib/decision";
import { search } from "../../../lib/search";
import { understand, verify } from "../../../lib/ai";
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
  previous?: {
    needs: Need[];
    rows: ReturnType<typeof rank>["rows"];
    query: string;
    intent: string;
    model: { data?: { queries: string[] } };
  },
) {
  const model =
    ai && !needs
      ? await understand(q, signal)
      : { state: "Off", data: undefined, proof: undefined };
  const data = model.data;
  const base = data || needs ? undefined : parse(q);
  const terms: Need[] = needs ?? (data ? mergeTerms(data) : base!.needs);
  const core = base && !base.features.length ? "" : (terms[0]?.term ?? "");
  // Reuse only server-verified excerpts for the same request and unchanged source.
  const prior = previous?.needs[0]?.term === core ? previous : undefined;
  const query =
    data?.queries[0] ??
    prior?.query ??
    (base ? base.features.slice(0, 2).join(" ") : core);
  const { items, status, fallback } = query
    ? await search(
        query,
        signal,
        core,
        data?.queries[1] ?? prior?.model.data?.queries[1],
      )
    : { items: [], status: {}, fallback: undefined };
  const evidence = data ? await verify(items, terms, signal) : undefined;
  if (prior)
    for (const item of items) {
      const row = prior.rows.find(
        (r) => r.url === item.url && r.excerpt === item.excerpt,
      );
      if (!row?.quotes) continue;
      terms.forEach(({ term }, i) => {
        const quote =
          row.quotes?.[prior.needs.findIndex((n) => n.term === term)];
        if (quote) (item.quotes ??= {})[i] = quote;
      });
    }
  const result = rank(items, terms);
  const offline =
    !!query && Object.values(status).every((s) => !Number.isFinite(Number(s)));
  if (!query) result.decision = "Need more detail";
  else if (!result.rows.length && offline)
    result.decision = "Search unavailable";
  return {
    query,
    title: data?.title ?? (subject || base?.title || core),
    needs: core ? terms : [],
    intent: data?.intent ?? prior?.intent ?? base?.intent ?? "Find",
    model,
    evidence,
    status,
    fallback,
    offline,
    ...result,
  };
}
function mergeTerms(
  data: NonNullable<Awaited<ReturnType<typeof understand>>["data"]>,
) {
  const map = new Map<string, Need>();
  map.set(data.core.toLowerCase(), { term: data.core, required: true });
  for (const { term, priority } of data.constraints) {
    const key = term.toLowerCase();
    if (!map.has(key))
      map.set(key, { term, required: priority === "required" });
  }
  return [...map.values()];
}
const cache = new Map<
  string,
  { until: number; result: Awaited<ReturnType<typeof run>> }
>();
function keyFor(data: z.infer<typeof input>) {
  return createHash("sha256")
    .update(JSON.stringify({ ...data, refresh: false }))
    .digest("hex");
}
export async function POST(req: Request) {
  if (!allowed(req, "search", 20)) return new Response(null, { status: 429 });
  const parsed = input.safeParse(await body(req));
  if (!parsed.success) return new Response(null, { status: 400 });
  const key = keyFor(parsed.data);
  const hit = cache.get(key);
  if (!parsed.data.refresh && hit && hit.until > Date.now())
    return Response.json({ ...hit.result, cached: true });
  const { q, ai, needs } = parsed.data;
  const previous =
    needs && ai ? cache.get(keyFor({ q, ai, refresh: false })) : undefined;
  const result = await run(
    parsed.data,
    req.signal,
    previous && previous.until > Date.now() ? previous.result : undefined,
  );
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  if (
    !req.signal.aborted &&
    result.rows.length > 0 &&
    Object.values(result.status).some((x) => Number(x) > 0) &&
    !["Unavailable", "Budget", "Limited"].includes(result.model.state)
  )
    cache.set(key, { until: Date.now() + 300000, result });
  return Response.json({ ...result, cached: false });
}
export type Report = Awaited<ReturnType<typeof run>> & { cached: boolean };
