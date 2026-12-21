// Takes screenshots of the OpenEMS UI for previews ("UI Preview" workflow).
// Usage: node screenshots.mjs [baseUrl] [outDir]
// Expects a running Edge simulator (start-edge.sh) and UI (ng serve with proxy.conf.json).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const baseUrl = process.argv[2] ?? "http://localhost:4200";
const outDir = process.argv[3] ?? "screenshots";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, locale: "de-DE" });

async function shot(name) {
	await page.waitForLoadState("networkidle").catch(() => { });
	await page.waitForTimeout(3000);
	await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
	console.log(`Saved ${outDir}/${name}.png`);
}

// Login: Edge accepts password "admin"
await page.goto(`${baseUrl}/login`);
await page.locator("input[type=password]").first().fill("admin");
await page.locator("input[type=password]").first().press("Enter");
await page.waitForURL(/\/device\/[^/]+\/live/, { timeout: 60_000 });
const liveUrl = page.url();
await shot("01-live");

// Open each EVSE charge point from the navigation
const names = ["Wallbox Carport", "Wallbox Garage"];
for (const [i, name] of names.entries()) {
	await page.goto(liveUrl);
	await page.locator(`text="${name}" >> visible=true`).first().click();
	await shot(`0${i + 2}-${name.toLowerCase().replace(/\s+/g, "-")}`);
}

await browser.close();
