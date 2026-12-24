// Paths: ^ui/src/app/(shared/(components/(header|pickdate|navigation/(bottom-bar|label-line))|directive/fit-text)|edge/live/energymonitor)
// Screenshots of a smartphone with a large system font (180 %) for the "UI Preview" workflow.
// Usage: node large-font.mjs [baseUrl] [outDir]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const baseUrl = process.argv[2] ?? "http://localhost:4200";
const outDir = process.argv[3] ?? "screenshots";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
	viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "de-DE",
});
// Chromium applies this to all texts, like Android does with the font size of the system
await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
	const style = document.createElement("style");
	style.textContent = "html, body { -webkit-text-size-adjust: 180% !important; text-size-adjust: 180% !important; }";
	document.head.append(style);
}));

// Login: Edge accepts password "admin"
await page.goto(`${baseUrl}/login`);
await page.locator("input[type=password]").first().fill("admin");
await page.locator("input[type=password]").first().press("Enter");
await page.waitForURL(/\/device\/[^/]+\/live/, { timeout: 60_000 });
const liveUrl = page.url();

// Name of the screenshot and the texts to click on the way there, starting at the live view
const shots = [
	["grosse-schrift-1-cockpit", []],
	["grosse-schrift-2-favoriten", [["ion-tab-button", "Favoriten"]]],
	["grosse-schrift-3-historie", [["ion-tab-button", "Journey"], ["ion-item", "Historie"]]],
	["grosse-schrift-4-verbrauch", [["ion-item", "Verbrauch"]]],
	["grosse-schrift-5-speicher", [["ion-item", "Speichersystem"]]],
	["grosse-schrift-6-fahrplan", [["ion-tab-button", "Fahrplan"]]],
];
for (const [name, clicks] of shots) {
	await page.goto(liveUrl);
	for (const [selector, text] of clicks) {
		await page.locator(`${selector}:visible`, { hasText: text }).first().click({ timeout: 20_000 });
		await page.waitForTimeout(1000);
	}
	await page.waitForTimeout(4000);
	await page.screenshot({ path: `${outDir}/${name}.png` });
	console.log(`Saved ${outDir}/${name}.png`);
}

await browser.close();
