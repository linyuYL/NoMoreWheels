import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const url = process.env.TEST_URL ?? "http://127.0.0.1:3106";
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  const ai = page.locator(".controls input");
  if ((await ai.count()) && !process.env.TEST_GATEWAY) await ai.uncheck();
  await page
    .locator("textarea")
    .fill(
      "I want to make an AI application but don't want to spend much on tokens",
    );
  const response = page.waitForResponse((r) => r.url().endsWith("/api/search"));
  await page.locator(".primary").click();
  const r = await (await response).json();
  console.log(r.title, r.needs, r.model.state, r.model.proof);
  if (process.env.TEST_GATEWAY) assert.equal(r.model.state, "Gateway");
  assert.match(
    r.title,
    /cost|budget|cheap|afford|econom|efficient|low|spend|token/i,
  );
  assert.doesNotMatch(r.title, /\b(but|don|and|with|to)$/i);
  assert(!r.needs.some((n) => n.term.toLowerCase() === "free"));
  assert.equal(await page.locator(".intent strong").innerText(), r.title);
  await page.getByText("Copy build prompt", { exact: true }).click();
  await page.getByText("Copied", { exact: true }).waitFor();
  assert(
    (await page.evaluate(() => navigator.clipboard.readText())).includes(
      r.title,
    ),
  );
  for (const format of ["Markdown", "JSON"]) {
    const download = page.waitForEvent("download");
    await page.getByText("↓ " + format, { exact: true }).click();
    const body = await readFile(await (await download).path(), "utf8");
    assert(body.includes(r.title));
  }
  if (process.env.SCREEN_PATH)
    await page.screenshot({ path: process.env.SCREEN_PATH, fullPage: true });
  console.log("PASS title, Markdown, JSON and build prompt");
} finally {
  await browser.close();
}
