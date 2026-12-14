import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const requests = [];
  const needs = [
    { term: "PDF editor", required: true },
    { term: "Free", required: true },
  ];
  const row = {
    url: "https://example.org",
    name: "Test Editor",
    source: "GitHub",
    date: "2026-12-14",
    excerpt: "PDF editor",
    cells: ["Supported", "Unknown"],
  };
  await p.route("**/api/search", (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const failed = body.q === "outage" && !body.refresh;
    const use = body.needs?.[1]?.required === false;
    return route.fulfill({
      json: {
        query: "PDF editor",
        needs: body.needs ?? needs,
        rows: failed ? [] : [row],
        model: { state: "Off" },
        picks: use ? [row.name] : [],
        decision: failed
          ? "Search unavailable"
          : use
            ? "Use"
            : "Potential matches",
        status: { GitHub: failed ? "Timeout" : "1" },
        offline: failed,
        cached: false,
      },
    });
  });
  await p.goto(process.env.TEST_URL ?? "http://127.0.0.1:3105");
  await p.waitForLoadState("networkidle");
  p.setDefaultTimeout(6000);
  await p.locator("textarea").fill("outage");
  await p.locator(".primary").click();
  await p.getByText("Search unavailable", { exact: true }).waitFor();
  await p.getByText("Retry sources").click();
  await p.locator(".gaps").waitFor();
  assert.equal(requests.at(-1).refresh, true);
  assert.deepEqual(requests.at(-1).needs, needs);
  assert.match(await p.locator(".gaps").innerText(), /Free · Unknown/);
  await p.locator('a[href="#comparison"]').click();
  await p.locator(".cell-button").last().click();
  assert.equal(await p.locator(".excerpt").innerText(), "PDF editor");
  await p.keyboard.press("Escape");
  await p.getByText("Make optional", { exact: false }).click();
  await p.locator('[data-state="Use"]').waitFor();
  assert.deepEqual(requests.at(-1).needs, [
    needs[0],
    { term: "Free", required: false },
  ]);
  assert.match(await p.locator(".cell-button").last().innerText(), /Unknown/);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("PASS outage, retry, evidence, optional condition, mobile width");
} finally {
  await browser.close();
}
