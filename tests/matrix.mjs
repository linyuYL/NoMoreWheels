import { chromium } from "playwright";
import assert from "node:assert/strict";
const needs = ["OCR", "Offline", "Free", "Linux"].map((term, i) => ({
  term,
  required: i !== 3,
}));
const states = ["Supported", "Partial", "Unknown", "Unsupported"];
const rows = [
  [0, 1, 2, 3],
  [0, 0, 0, 3],
  [0, 3, 2, 0],
  [0, 2, 1, 0],
].map((data, i) => ({
  name: ["Amber", "Birch", "Cedar", "Delta"][i],
  url: "https://example.com/" + i,
  source: "GitHub",
  excerpt: i
    ? "Test excerpt " + i + (i === 3 ? " Windows open source" : "")
    : "",
  date: "2026-12-13",
  stars: 11,
  cells: data.map((j) => states[j]),
}));

const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage();
  let searches = 0;
  p.on("request", (r) => {
    if (r.url().endsWith("/api/search")) searches++;
  });
  p.on("pageerror", (e) => console.error(e.message));
  await p.route("**/api/search", (r) =>
    r.fulfill({
      json: {
        query: "OCR",
        needs,
        rows,
        decision: "Use",
        picks: ["Birch"],
        model: { state: "Off" },
        status: { GitHub: "4" },
        cached: false,
      },
    }),
  );
  await p.goto(process.env.TEST_URL || "http://127.0.0.1:3101");
  await p.waitForLoadState("networkidle");
  await p.locator("textarea").fill("OCR");
  await p.locator(".primary").click();
  await p.locator("table").waitFor({ timeout: 7000 });
  for (const width of [1440, 768, 390]) {
    await p.setViewportSize({ width, height: 880 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }

  p.setDefaultTimeout(4000);
  await p.setViewportSize({ width: 1440, height: 920 });
  const names = () => p.locator(".candidate-head a").allTextContents();
  await p.locator(".simulator").click();
  const sliders = p.locator(".priorities input");
  const result = p.locator(".priorities output");
  assert.match(await result.innerText(), /Birch/);
  const quick = p.locator(".quick");
  await sliders.first().fill("65");
  await quick.locator("select").selectOption("Windows");
  assert.deepEqual(await names(), ["Delta"]);
  assert.match(await result.innerText(), /Delta/);
  await quick.getByLabel("Open source").check();
  await quick.getByLabel("Offline").check();
  assert.match(await result.innerText(), /No visible/);
  await quick.getByLabel("Confirmed only").uncheck();
  assert.deepEqual(await names(), ["Birch", "Delta", "Amber"]);
  await quick.getByLabel("Confirmed only").check();
  await p.locator(".empty button").click();
  assert.equal(await sliders.first().inputValue(), "65");
  await quick.getByLabel("Free").check();
  assert.deepEqual(await names(), ["Birch"]);
  await quick.locator("button").click();
  assert.equal(searches, 1);
  await sliders.first().fill("100");
  for (let i = 0; i < 3; i++) await sliders.nth(i).fill("0");
  assert.match(await result.innerText(), /Delta/);
  assert.equal((await names()).at(-1), "Cedar");
  await sliders.nth(3).fill("0");
  assert.match(await result.innerText(), /Raise a weight/);
  await sliders.first().fill("100");
  assert.match(await result.innerText(), /Tied/);
  await p.locator(".reset").click();
  assert.deepEqual(
    await names(),
    rows.map((r) => r.name),
  );
  const cell = p.locator(".cell-button").first();
  await cell.click();
  assert.match(await p.locator(".excerpt").innerText(), /No evidence/);
  await p.keyboard.press("Escape");
  assert(await cell.evaluate((el) => el === document.activeElement));
  await cell.click();
  await p.locator(".toolbar .control").first().click();
  assert.deepEqual(await names(), ["Birch", "Amber", "Cedar", "Delta"]);
  assert.match(await p.locator("#evidence-title").innerText(), /Amber/);
  await p.keyboard.press("Escape");
  await p.locator("tbody tr").first().locator(".cell-button").nth(2).click();
  await p.locator(".switch-track").click();
  assert.equal(await p.locator(".drawer").count(), 0);
  assert.deepEqual(await names(), ["Birch", "Amber", "Delta"]);
  await p.locator(".hide-button").first().click();
  assert.deepEqual(await names(), ["Amber", "Delta"]);
  await p.locator(".hidden-list button").click();
  assert.deepEqual(await names(), ["Birch", "Amber", "Delta"]);
  for (let i = 0; i < 3; i++) await p.locator(".hide-button").first().click();
  await p.locator(".empty button").click();
  assert.deepEqual(
    await names(),
    rows.map((r) => r.name),
  );
  await p.locator(".save").click();
  await p.locator("textarea").fill("Second query");
  await p.locator(".primary").click();
  await p.locator(".hide-button").first().click();
  await p.getByText("History", { exact: true }).click();
  await p.locator(".record").filter({ hasText: "OCR" }).first().click();
  await p.locator(".candidate-head a").first().waitFor();
  assert.deepEqual(
    await names(),
    rows.map((r) => r.name),
  );
  console.log(
    "PASS history,  layout, fallback, focus, stable sort, selection, mandatory conflicts only, restore and reset",
  );
} finally {
  await browser.close();
}
