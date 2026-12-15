import { it, expect, vi, afterEach } from "vitest";
import { check, parse, rank, type Candidate } from "../src/lib/decision";
import { link, search } from "../src/lib/search";
import { schema, understand, verify } from "../src/lib/ai";
import { POST } from "../src/app/api/search/route";
const cases = [
  ["免费 Windows 桌面美化工具", "live wallpaper"],
  ["开源 PDF 编辑器", "PDF editor"],
  ["论文复现助手", "research paper"],
  ["GitHub 项目搜索工具", "GitHub repository search"],
  ["机器人数据质量检测工具", "robot dataset"],
  ["自动生成每日新闻摘要的工具", "news"],
  ["跨设备剪贴板", "clipboard"],
  ["本地运行的 OCR 工具", "OCR"],
  ["免费软件替代品", "alternatives"],
  ["Check if my idea already exists", "idea validation"],
];
it.each(cases)("%s", (q, term) => expect(parse(q).features).toContain(term));
function item(excerpt: string) {
  return {
    name: excerpt,
    excerpt,
    url: "https://example.org",
    source: "test",
    date: "test",
  };
}
function decide(q: string, ...items: string[]) {
  return rank(items.map(item), parse(q).needs).decision;
}
it("keeps missing facts unknown", () => {
  expect(check(item("free trial"), "Free")).toBe("Partial");
  expect(check(item("open source"), "Free")).toBe("Unknown");
  expect(parse("paid only OCR").needs[1].term).toBe("Paid");
  expect(decide("free Windows OCR", "free OCR", "Windows OCR")).toBe(
    "Close match",
  );
  expect(decide("free Windows OCR", "free Windows OCR")).toBe("Use");
  expect(decide("OCR clipboard widgets", "OCR clipboard", "OCR widgets")).toBe(
    "Combine",
  );
  expect(decide("OCR widgets", "open source OCR without widgets")).toBe(
    "Modify",
  );
  expect(decide("OCR widgets", "OCR without widgets", "OCR no widgets")).toBe(
    "Build",
  );
  expect(decide("GitHub 项目搜索工具", "via GitHub search")).toBe(
    "Potential matches",
  );
  expect(decide("论文复现助手", "research papers for reproducibility")).toBe(
    "Close match",
  );
  expect(decide("something")).toBe("No matches");
});
it("separates common use cases from conditions", () => {
  expect(
    parse("I need a video editor for beginners").needs.map((n) => n.term),
  ).toEqual(["video editor", "Beginner friendly"]);
  expect(parse("我想要一款免费录屏软件").needs.map((n) => n.term)).toEqual([
    "screen recorder",
    "Free",
  ]);
  expect(
    parse("free task manager for my team").needs.map((n) => n.term),
  ).toEqual(["task manager", "Free", "Team"]);
  expect(parse("我想找一个开源的思维导图工具").features).toEqual(["思维导图"]);
  expect(parse("Docker").features).toEqual(["docker"]);
  expect(parse("I need to edit a PDF").features).toEqual(["PDF editor"]);
});
it("offers candidates without certifying unknown requirements", () => {
  expect(decide("free PDF editor", "PDF editor")).toBe("Potential matches");
  expect(decide("free PDF editor", "PDF editor free trial")).toBe(
    "Potential matches",
  );
  expect(decide("free PDF editor", "PDF editor not free")).toBe(
    "Conflicting requirements",
  );
  expect(decide("free PDF editor", "free video editor")).toBe("No matches");
  expect(decide("video editor for beginners", "Video editing")).toBe(
    "Potential matches",
  );
  expect(
    decide("video editor for beginners", "Easy to use video editing"),
  ).toBe("Use");
  expect(decide("free PDF editor", "Free PDF editor")).toBe("Use");
  expect(decide("free PDF editor", "ad-free PDF editor")).toBe(
    "Potential matches",
  );
  expect(decide("free PDF editor", "Free PDF editing")).toBe("Use");
});
it("never drops a complete match in favor of optional terms", () => {
  const needs = ["OCR", "Free", "Linux", "Windows"].map((term, i) => ({
    term,
    required: i < 2,
  }));
  const result = rank(
    [...Array(6).fill(item("OCR Linux Windows")), item("free OCR")],
    needs,
  );
  expect(result.picks).toEqual(["free OCR"]);
  expect(result.rows[0].name).toBe("free OCR");
});
async function askSearch(q: string, refresh = false) {
  const res = await POST(
    new Request("http://localhost/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q, refresh }),
    }),
  );
  return res.json();
}
it("distinguishes outages from empty results and still uses verified references", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 429 }));
  expect((await askSearch("zqxnonexistent")).decision).toBe(
    "Search unavailable",
  );
  const video = await askSearch("I need a video editor for beginners");
  expect(video.offline).toBe(true);
  expect(video.picks).toContain("OpenShot");
  expect((await askSearch("免费录屏软件")).picks).toContain("OBS Studio");
  vi.stubGlobal("fetch", async () =>
    Response.json({ hits: [], items: [], query: { search: [] } }),
  );
  expect((await askSearch("zqxnonexistent")).decision).toBe("No matches");
  expect((await askSearch("something")).decision).toBe("Need more detail");
  expect((await askSearch("free software")).decision).toBe("Need more detail");
});
it("broadens a query only for retrieval and preserves mandatory conditions", async () => {
  vi.stubGlobal("fetch", async (url: string) =>
    Response.json({
      hits: url.endsWith("query=clipboard")
        ? [{ title: "clipboard manager", url: null, objectID: "123" }]
        : [],
      items: [],
      query: { search: [] },
    }),
  );
  const r = await askSearch("clipboard sync");
  expect(r.fallback).toBe("clipboard");
  expect(r.decision).toBe("Potential matches");
  expect(r.rows[0].cells).toEqual(["Supported", "Unknown"]);
  expect((await askSearch("clipboard sync")).cached).toBe(true);
  expect((await askSearch("clipboard sync", true)).cached).toBe(false);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("does not force specific products or prices on offline queries", () => {
  const needs = parse(
    "I want to make an AI application but don't want to spend much on tokens",
  ).needs;
  expect(needs[0].term).toBe("ai application");
  expect(needs.some((n) => n.term === "Free")).toBe(false);
});
it("uses a separate title, search query and optional features and skips AI on refinement", async () => {
  vi.stubEnv("ENABLE_GATEWAY", "1");
  vi.stubEnv("AI_GATEWAY_API_KEY", "fixture");
  let calls = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    if (String(url).endsWith("/credits"))
      return Response.json({ balance: "4.20" });
    if (String(url).includes("ai-gateway.vercel.sh")) {
      calls++;
      return Response.json({
        model: "mock",
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: "跨设备剪贴板",
                intent: "Find",
                queries: ["clipboard sync", "shared clipboard"],
                core: "clipboard",
                constraints: [
                  {
                    term: "sync",
                    source: "手机电脑复制粘贴",
                    priority: "required",
                  },
                  { term: "Free", source: "最好免费", priority: "optional" },
                  {
                    term: "Cloud",
                    source: "not present",
                    priority: "required",
                  },
                ],
              }),
            },
          },
        ],
      });
    }
    return Response.json({ hits: [], items: [], query: { search: [] } });
  });
  const ask = async (extra: object) =>
    (
      await POST(
        new Request("http://localhost/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: "手机电脑复制粘贴，最好免费",
            ai: true,
            ...extra,
          }),
        }),
      )
    ).json();
  const r = await ask({});
  expect(r.title).toBe("跨设备剪贴板");
  expect(r.query).toBe("clipboard sync");
  expect(r.needs).toHaveLength(3);
  expect(r.needs[2]).toEqual({ term: "Free", required: false });
  expect((await ask({ needs: r.needs, subject: r.title })).title).toBe(r.title);
  expect(calls).toBe(2);
});
it("rejects clipped or unsafe generated labels", () => {
  for (const title of ["AI powered app but don", "https://example.com"])
    expect(
      schema.safeParse({
        title,
        intent: "Find",
        queries: ["LLM"],
        core: "LLM",
        constraints: [],
      }).success,
    ).toBe(false);
});
it("bounds source links and model output", async () => {
  expect(link("javascript:alert(1)")).toBeUndefined();
  expect(link("https://localhost")).toBeUndefined();
  expect(link("https://github.com")).toBe("https://github.com/");
  expect(schema.safeParse({ features: "invalid" }).success).toBe(false);
  vi.stubEnv("ENABLE_GATEWAY", "0");
  expect(
    (await understand("OCR", new AbortController().signal)).proof,
  ).toBeUndefined();
});
it("handles invalid JSON without inventing token usage", async () => {
  vi.stubEnv("ENABLE_GATEWAY", "1");
  vi.stubEnv("AI_GATEWAY_API_KEY", "fixture");
  vi.stubGlobal("fetch", async (url: string) =>
    String(url).endsWith("/credits")
      ? Response.json({ balance: 4 })
      : Response.json({
          model: "fixture",
          choices: [{ message: { content: "bad json" } }],
        }),
  );
  const r = await understand("test", new AbortController().signal);
  expect(r.state).toBe("Unavailable");
  expect(r.proof?.rate).toBeUndefined();
});
it("isolates timeout and rate limits", async () => {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes("github")) return new Response(null, { status: 429 });
    throw new DOMException("", "TimeoutError");
  });
  const r = await search("OCR", new AbortController().signal);
  expect(r.status.GitHub).toBe("Limited");
  expect(r.status.Wikipedia).toBe("Timeout");
});
it("checks request limits and repeat queries", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ hits: [{ title: "OCR", url: null, objectID: "1" }] }),
  );
  const ask = (q: string) =>
    POST(
      new Request("http://localhost/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q }),
      }),
    );
  expect((await ask("x".repeat(501))).status).toBe(400);
  expect((await (await ask("OCR")).json()).cached).toBe(false);
  expect((await (await ask("OCR")).json()).cached).toBe(true);
});
it("keeps a coherent budget goal when the gateway refuses access", async () => {
  vi.stubEnv("ENABLE_GATEWAY", "1");
  vi.stubEnv("AI_GATEWAY_API_KEY", "fixture");
  vi.stubGlobal("fetch", async () => new Response(null, { status: 403 }));
  const r = await POST(
    new Request("http://localhost/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        q: "想开发 AI 应用，尽量降低 token 成本",
        ai: true,
      }),
    }),
  );
  const data = await r.json();
  expect(data.model.state).toBe("Unavailable");
  expect(data.title).toContain("降低 token 成本");
  expect(data.needs.map((n: { term: string }) => n.term)).not.toContain("Free");
});
function mockGateway(content: unknown, balance: unknown = "4.9", status = 200) {
  vi.stubEnv("ENABLE_GATEWAY", "1");
  vi.stubEnv("AI_GATEWAY_API_KEY", "fixture");
  const models: string[] = [];
  vi.stubGlobal("fetch", async (url: string, opts: RequestInit) => {
    if (url.endsWith("/credits")) return Response.json({ balance });
    models.push(JSON.parse(String(opts.body)).model);
    if (models.length === 1 && status !== 200)
      return new Response(null, { status });
    return Response.json({
      choices: [{ message: { content: JSON.stringify(content) } }],
    });
  });
  return models;
}
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-vercel-oidc-token": "fixture" }),
}));
const signal = new AbortController().signal;
it("uses the Vercel request identity in production without a static key", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("AI_GATEWAY_API_KEY", "");
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");

  vi.stubEnv("ENABLE_GATEWAY", "1");
  vi.stubGlobal("fetch", async () => Response.json({ balance: "0.01" }));
  expect((await understand("test", signal)).state).toBe("Budget");
});
it.each(["0.10", "0", "8.2", null, "NaN", true])(
  "blocks model requests with unsafe balance %s",
  async (balance) => {
    const calls = mockGateway({}, balance);
    expect((await understand("a calendar", signal)).state).toBe("Budget");
    expect(calls).toEqual([]);
  },
);
it("fails over only when appropriate and protects against quota retries", async () => {
  const plan = {
    title: "Event planning",
    intent: "Find",
    queries: ["event planner"],
    core: "event planning",
    constraints: [],
  };
  const retry = mockGateway(plan, 4, 503);
  expect((await understand("plan an event", signal)).data).toEqual(plan);
  expect(retry).toEqual(["google/gemini-2.5-flash-lite", "openai/gpt-4o-mini"]);
  for (const status of [401, 402, 403, 429]) {
    const limited = mockGateway(plan, 4, status);
    expect((await understand("plan an event", signal)).state).toBe(
      status === 429 ? "Limited" : "Unavailable",
    );
    expect(limited).toHaveLength(1);
  }
});
it("accepts exact semantic quotes only for the corresponding row and unresolved feature", async () => {
  const sources: Candidate[] = [
    item("Scheduling daily shifts. No offline mode. Free trial."),
    item("Team rotas only."),
  ];
  const needs = ["shift scheduling", "Offline", "Free", "Linux"].map(
    (term) => ({ term, required: true }),
  );
  mockGateway({
    matches: [
      { row: 0, need: 0, quote: "Scheduling daily shifts" },
      { row: 0, need: 1, quote: "offline mode" },
      { row: 0, need: 2, quote: "Free trial" },
      { row: 0, need: 3, quote: "Linux compatible" },
      { row: 1, need: 0, quote: "Scheduling daily shifts" },
      { row: 20, need: 20, quote: "missing" },
    ],
  });
  await verify(sources, needs, signal);
  expect(sources[0].quotes).toEqual({ 0: "Scheduling daily shifts" });
  expect(sources[1].quotes).toBeUndefined();
  expect(rank(sources, needs).rows[0].cells).toEqual([
    "Supported",
    "Unsupported",
    "Partial",
    "Unknown",
  ]);
});
it("skips the semantic check if every need already has evidence", async () => {
  const calls = mockGateway({});
  await verify(
    [item("Task manager")],
    [{ term: "task manager", required: true }],
    signal,
  );
  expect(calls).toEqual([]);
});
it("rejects unrelated, out-of-context and misquoted passages individually", async () => {
  const sources: Candidate[] = [
    item(
      "Trims silent sections. Does not offer speed controls. Handles 10 files.",
    ),
  ];
  mockGateway({
    matches: [
      { row: 0, need: 0, quote: "Trims silent sections" },
      { row: 0, need: 1, quote: "speed controls" },
      { row: 0, need: 2, quote: "Handles 10 files" },
      { row: 0, need: 3, quote: "abc" },
      { row: 0, need: 4, quote: "Trims silent sections" },
    ],
  });
  await verify(
    sources,
    [
      "preserve speed",
      "speed control",
      "100 file processing",
      "speech",
      "silent section trimming",
    ].map((term) => ({ term, required: true })),
    signal,
  );
  expect(sources[0].quotes).toEqual({ 4: "Trims silent sections" });
});
it("keeps an encyclopedia entry as a lead, not a verified product", () => {
  const entry = { ...item("time tracking"), source: "Wikipedia" };
  const result = rank([entry], [{ term: "time tracking", required: true }]);
  expect(result.decision).toBe("Potential matches");
  expect(result.picks).toEqual([]);
});
it("keeps the extracted goal and reuses quotes only for unchanged excerpts on refinement", async () => {
  vi.stubEnv("ENABLE_GATEWAY", "1");
  vi.stubEnv("AI_GATEWAY_API_KEY", "fixture");
  let calls = 0;
  let title = "Detect duplicate images in personal albums";
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/credits")) return Response.json({ balance: 4 });
    if (url.endsWith("/chat/completions")) {
      calls++;
      const content =
        calls === 1
          ? {
              title: "Photo deduplication",
              intent: "Find",
              core: "duplicate image detection",
              queries: ["image deduplication", "image similarity"],
              constraints: [],
            }
          : { matches: [{ row: 0, need: 0, quote: title }] };
      return Response.json({
        choices: [{ message: { content: JSON.stringify(content) } }],
      });
    }
    return Response.json({
      items: [],
      query: { search: [] },
      hits: [{ title, objectID: "77", url: null }],
    });
  });
  const ask = async (needs?: unknown) =>
    (
      await POST(
        new Request("http://localhost/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: "Find duplicates in my Android wallpaper collection",
            ai: true,
            needs,
          }),
        }),
      )
    ).json();
  const initial = await ask();
  expect(initial.needs).toEqual([
    { term: "duplicate image detection", required: true },
  ]);
  expect(initial.rows[0].quotes[0]).toBe(title);
  const revised = [...initial.needs, { term: "Offline", required: false }];
  expect((await ask(revised)).rows[0].quotes[0]).toBe(title);
  title = "No duplicate image detection";
  expect((await ask(initial.needs)).rows).toEqual([]);
  expect(calls).toBe(2);
});
