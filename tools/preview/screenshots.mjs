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
// Optional schedule of one ESHS that matches the overridden state:
// { id, plan: (hoursFromNow) => ({ mode, power }) } with mode 0 to 3 and power in [W]
let scheduleOverride = null;
function applyScheduleOverride(entry) {
	const esh = entry.eshs.find((e) => e.id === scheduleOverride.id);
	if (esh === undefined) {
		return;
	}
	const { mode, power } = scheduleOverride.plan((Date.parse(entry.timestamp) - Date.now()) / 3_600_000);
	esh.mode = mode;
	esh.managedConsumption = power;
}
function applyOverrides(value) {
	if (value === null || typeof value !== "object") {
		return;
	}
	if (scheduleOverride !== null && Array.isArray(value.eshs) && typeof value.timestamp === "string") {
		applyScheduleOverride(value);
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
		if ((Object.keys(overrides).length === 0 && scheduleOverride === null) || typeof message !== "string") {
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

// Use cases of "Wallbox Carport" the simulator does not reach by itself. State, mode and the
// 4 h / 20 h schedule are set to match each other. Modes: 0 none, 1 minimum, 2 surplus, 3 force.
// As on a real Edge, ActualMode is 0 whenever no power flows, while TargetMode keeps the applicable mode.
const ctrl = "ctrlEvseSingle0";
const cp = "evseChargePoint0";
const phases = (l1, l2, l3) => ({ [`${cp}/CurrentL1`]: l1, [`${cp}/CurrentL2`]: l2, [`${cp}/CurrentL3`]: l3 });
const surplus = (state, actualMode, powerW, targetMode = 2) => ({
	[`${ctrl}/TargetMode`]: targetMode,
	[`${ctrl}/StateMachine`]: state,
	[`${ctrl}/_PropertyMode`]: "SURPLUS",
	[`${ctrl}/ActualMode`]: actualMode,
	[`${cp}/ActivePower`]: powerW,
});
const force = (state, powerW, targetMode = 3) => ({
	[`${ctrl}/TargetMode`]: targetMode,
	[`${ctrl}/StateMachine`]: state,
	[`${ctrl}/_PropertyMode`]: "FORCE",
	[`${ctrl}/ActualMode`]: powerW > 0 ? 3 : 0,
	[`${cp}/ActivePower`]: powerW,
});
const between = (h, from, to) => h >= from && h < to;
const scenarios = [
	["04-nicht-gesteckt", { ...surplus(10, 0, 0), ...phases(0, 0, 0) }, () => ({ mode: 2, power: 0 })],
	["05-gesteckt", { ...surplus(20, 0, 0), [`${ctrl}/SessionEnergy`]: 0, ...phases(0, 0, 0) },
		(h) => ({ mode: 2, power: between(h, 13, 17) ? 3700 : 0 })],
	["06-laedt-1-phasig", { ...surplus(50, 2, 3680), ...phases(16000, 0, 0) },
		(h) => ({ mode: 2, power: between(h, -1.5, 1.5) ? 3680 : 0 })],
	["07-pausiert-ueberschuss", { ...surplus(40, 0, 0), ...phases(0, 0, 0) },
		(h) => ({ mode: 2, power: between(h, -3, -0.5) || between(h, 14, 18) ? 3700 : 0 })],
	["08-phasenwechsel-3-phasig", { ...surplus(91, 0, 0), ...phases(0, 0, 0) },
		(h) => ({ mode: 2, power: between(h, -2, 0) ? 1400 : between(h, 0, 2) ? 7000 : 0 })],
	["09-zeitplan-uebersteuert", { ...surplus(50, 3, 11000, 3), ...phases(16000, 16000, 16000) },
		(h) => (between(h, -1, 2) ? { mode: 3, power: 11000 } : { mode: 2, power: 0 })],
	["10-fertig", { ...force(60, 0), ...phases(0, 0, 0) },
		(h) => ({ mode: 3, power: between(h, -3, -0.5) ? 11000 : 0 })],
	["12-energielimit-erreicht", { ...force(61, 0), ...phases(0, 0, 0) },
		(h) => ({ mode: 3, power: between(h, -3, -0.5) ? 11000 : 0 })],
	["13-zeitplan-pausiert", { ...force(40, 0, 2), ...phases(0, 0, 0) },
		(h) => (between(h, -2, 3) ? { mode: 2, power: h < -0.5 ? 3700 : 0 } : { mode: 3, power: 0 })],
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
for (const [name, values, plan] of scenarios) {
	overrides = values;
	scheduleOverride = { id: ctrl, plan };
	await openCarport();
	await shot(name);
}

// Smartphone, charging
overrides = scenarios[5][1];
scheduleOverride = { id: ctrl, plan: scenarios[5][2] };
await page.setViewportSize({ width: 390, height: 1600 });
await page.goto(carportUrl);
await shot("11-smartphone-laedt");

await browser.close();
