import { it, expect, vi, afterEach } from "vitest";
import { check, parse, rank } from "../src/lib/decision";
import { link, search } from "../src/lib/search";
import { schema, understand } from "../src/lib/ai";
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
it("bounds source links and model output", async () => {
  expect(link("javascript:alert(1)")).toBeUndefined();
  expect(link("https://localhost")).toBeUndefined();
  expect(link("https://github.com")).toBe("https://github.com/");
  expect(schema.safeParse({ features: "invalid" }).success).toBe(false);
  vi.stubEnv("NEBIUS_API_KEY", "");
  expect(
    (await understand("OCR", new AbortController().signal)).proof,
  ).toBeUndefined();
});
it("handles invalid JSON without inventing token usage", async () => {
  vi.stubEnv("NEBIUS_API_KEY", "fixture");
  vi.stubEnv("NEBIUS_MODEL_ID", "fixture");
  vi.stubGlobal("fetch", async () =>
    Response.json({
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
