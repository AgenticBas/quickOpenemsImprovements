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

// Channel values that replace the simulator values in every message from the Edge, e.g.
// { "ctrlEvseSingle0/StateMachine": 50 }. Used to show states the simulator does not reach.
let overrides = {};
function applyOverrides(value) {
	if (value === null || typeof value !== "object") {
		return;
	}
	for (const [key, child] of Object.entries(value)) {
		if (key in overrides) {
			value[key] = overrides[key];
		} else {
			applyOverrides(child);
		}
	}
}
await page.routeWebSocket(/openems-edge/, (ws) => {
	const server = ws.connectToServer();
	ws.onMessage((message) => server.send(message));
	server.onMessage((message) => {
		if (Object.keys(overrides).length === 0 || typeof message !== "string") {
			ws.send(message);
			return;
		}
		try {
			const json = JSON.parse(message);
			applyOverrides(json);
			ws.send(JSON.stringify(json));
		} catch {
			ws.send(message);
		}
	});
});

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

// Use cases of "Wallbox Carport" (base mode FORCE) the simulator does not reach by itself
const ctrl = "ctrlEvseSingle0";
const cp = "evseChargePoint0";
const phases = (l1, l2, l3) => ({ [`${cp}/CurrentL1`]: l1, [`${cp}/CurrentL2`]: l2, [`${cp}/CurrentL3`]: l3 });
const scenarios = [
	["04-nicht-gesteckt", { [`${ctrl}/StateMachine`]: 10, [`${cp}/ActivePower`]: 0, ...phases(0, 0, 0) }],
	["05-gesteckt", { [`${ctrl}/StateMachine`]: 20, [`${cp}/ActivePower`]: 0, [`${ctrl}/SessionEnergy`]: 0, ...phases(0, 0, 0) }],
	["06-laedt-1-phasig", { [`${ctrl}/StateMachine`]: 50, [`${cp}/ActivePower`]: 3680, ...phases(16000, 0, 0) }],
	["07-pausiert-ueberschuss", { [`${ctrl}/StateMachine`]: 40, [`${ctrl}/_PropertyMode`]: "SURPLUS", [`${ctrl}/ActualMode`]: 2, [`${cp}/ActivePower`]: 0, ...phases(0, 0, 0) }],
	["08-phasenwechsel-3-phasig", { [`${ctrl}/StateMachine`]: 91, [`${ctrl}/ActualMode`]: 2, [`${cp}/ActivePower`]: 0, ...phases(0, 0, 0) }],
	["09-zeitplan-uebersteuert", { [`${ctrl}/StateMachine`]: 50, [`${ctrl}/ActualMode`]: 2, [`${cp}/ActivePower`]: 7400, ...phases(10700, 10700, 10700) }],
	["10-fertig", { [`${ctrl}/StateMachine`]: 60, [`${cp}/ActivePower`]: 0, ...phases(0, 0, 0) }],
	["12-energielimit-erreicht", { [`${ctrl}/StateMachine`]: 61, [`${cp}/ActivePower`]: 0, ...phases(0, 0, 0) }],
];
await page.goto(liveUrl);
await page.locator(`text="Wallbox Carport" >> visible=true`).first().click();
await page.waitForLoadState("networkidle").catch(() => { });
const carportUrl = page.url();
// The page scrolls inside ion-content, so a full page screenshot only shows the viewport: use a tall one
await page.setViewportSize({ width: 1280, height: 1600 });
async function openCarport() {
	await page.goto(carportUrl);
	await page.waitForLoadState("networkidle").catch(() => { });
	if (page.url() !== carportUrl) {
		// Reload sometimes ends on the live view: open the page via the navigation instead
		await page.goto(liveUrl);
		await page.locator(`text="Wallbox Carport" >> visible=true`).first().click();
	}
}
for (const [name, values] of scenarios) {
	overrides = values;
	await openCarport();
	await shot(name);
}

// Smartphone, charging
overrides = scenarios[5][1];
await page.setViewportSize({ width: 390, height: 1600 });
await page.goto(carportUrl);
await shot("11-smartphone-laedt");

await browser.close();
