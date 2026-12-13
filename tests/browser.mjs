import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("docs/screens", { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.goto("http://localhost:3101");
  await page.waitForLoadState("networkidle");
  for (const width of [1920, 1440, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: "docs/screens/home-" + width + ".png" });
  }
  await page.getByText("Open-source PDF editor", { exact: true }).click();
  await page.waitForSelector("table", { timeout: 20000 });
  console.log(await page.locator("article").innerText());
  await page.locator(".cell-button").first().click();
  await page.screenshot({ path: "docs/screens/matrix.png", fullPage: true });
  await page.keyboard.press("Escape");
  await page.getByText("Helpful", { exact: true }).click();
  await page.getByText("Feedback received").waitFor();
  await page.getByText("中文", { exact: true }).click();
  await page.locator("textarea").fill("找免费 Windows 动态壁纸工具");
  await page.getByText("寻找方案", { exact: true }).click();
  await page.waitForSelector("table");
  console.log(await page.locator("article").innerText());
  await page.getByText("收藏报告", { exact: true }).click();
  await page.getByText("历史", { exact: true }).click();
  await page.locator(".record").first().click();
  await page.getByText("取消收藏报告", { exact: true }).waitFor();
} finally {
  await browser.close();
}
