// Explicit opt-in. Uses real search sources and Gateway credits via the local app.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const cases = [
  "拍了好几年的照片，想把长得差不多的挑出来，不能传到云上，最好能在 Mac 用。",
  "I do freelance design. Turn tracked hours into client invoices. PDF export would be nice.",
  "播客录完有很多空白，想自动剪掉长停顿，别动我的语速。",
  "Our club lends out camping gear. Who has what and when is it due back? No barcode scanner required.",
  "想自己做个能读合同的助手，但每次都发整份文档太费钱，有什么现成组件能省点？",
  "I want to watch a product page for price drops and get a message on Telegram, ideally self-hosted.",
  "想给老录像自动配字幕，要能导出 SRT，不要求翻译。",
  "Can I scrub names and phone numbers from resumes before sharing them? Must run offline.",
  "租房室友轮流买菜，月底算谁该转给谁，最好不用注册。",
  "I need an alternative to Calendly that syncs with Google Calendar. Paid is fine.",
  "我每天要把一堆扫描件按内容改文件名，能批量处理就好，开源加分。",
  "I want to build an app that routes requests to cheaper language models to keep inference costs low.",
];
assert.equal(process.env.TEST_GATEWAY, "1");
const endpoint = new URL("/api/search", process.env.TEST_URL);
assert.equal(endpoint.hostname, "127.0.0.1");
for (const [i, q] of cases.entries()) {
  if (i) await new Promise((resolve) => setTimeout(resolve, 8500));
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q, ai: true }),
  });
  assert.ok(response.ok, String(response.status));
  const r = await response.json();
  console.log(
    i,
    r.model.proof?.model ?? r.model.state,
    r.title,
    r.needs.map((n) => n.term + (n.required ? "" : "?")).join("|"),
    r.rows.length,
    r.decision,
    r.evidence?.state,
  );
  if (process.env.SAVE_RESULTS)
    await writeFile(
      "private/" + process.env.SAVE_RESULTS + "-" + i + ".json",
      JSON.stringify({ q, ...r }, null, 2),
    );
  if (r.model.state !== "Gateway") {
    process.exitCode = 1;
    continue;
  }
  assert.ok(r.title && r.query && r.needs[0]?.required);
  for (const row of r.rows)
    for (const [id, quote] of Object.entries(row.quotes ?? {})) {
      assert.ok(row.excerpt.includes(quote));
      assert.equal(row.cells[id], "Supported");
    }
}
