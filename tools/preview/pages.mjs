// Takes screenshots of the pages that show a changed file ("UI Preview" workflow).
// Usage: node pages.mjs --select < changed-files   prints the names of the pages to show
//        node pages.mjs [baseUrl] [outDir]         takes them (env PAGES="name name", default: all)
// Expects a running Edge simulator (start-edge.sh) and UI (ng serve with proxy.conf.json).
import { mkdirSync, readFileSync } from "node:fs";

/**
 * All pages: [name, route below /device/0, directory below ui/src/app].
 * A changed file belongs to the page with the longest matching directory. New page = new line.
 */
const pages = [
	["cockpit", "live", "edge/live"],
	["favoriten", "favorites", "shared/components/navigation/favorite"],
	["fahrplan", "schedule", "edge/schedule"],
	["historie", "energy-journey/history", "edge/history"],
	["historie-export", "energy-journey/history/export", "edge/history/common/energy/export"],
	["benutzer", "profile/user", "user"],
	["changelog", "changelog", "changelog"],

	// Energy flow
	["autarkie", "energy-journey/common/autarchy", "edge/live/common/autarchy"],
	["autarkie-historie", "energy-journey/common/autarchy/history", "edge/live/common/autarchy/history"],
	["eigenverbrauch", "energy-journey/common/selfconsumption", "edge/live/common/selfconsumption"],
	["eigenverbrauch-historie", "energy-journey/common/selfconsumption/history", "edge/live/common/selfconsumption/history"],
	["netz", "live/common/grid", "edge/live/common/grid"],
	["netz-einstellungen", "live/common/grid/settings", "edge/live/common/grid/settings"],
	["netz-historie", "live/common/grid/history", "edge/live/common/grid/history"],
	["netz-historie-phasen", "live/common/grid/history/meter0/phase-accurate", "edge/live/common/grid/history/details"],
	["erzeugung", "live/common/production", "edge/live/common/production"],
	["erzeugung-details", "live/common/production/details", "edge/live/common/production/details"],
	["erzeugung-historie", "live/common/production/history", "edge/live/common/production/history"],
	["verbrauch", "live/common/consumption", "edge/live/common/consumption"],
	["verbrauch-details", "live/common/consumption/details", "edge/live/common/consumption/details"],
	["verbrauch-historie", "live/common/consumption/history", "edge/live/common/consumption/history"],
	["speicher", "live/common/storage", "edge/live/common/storage"],
	["speicher-details", "live/common/storage/details", "edge/live/common/storage/details"],
	["speicher-einstellungen", "live/common/storage/settings", "edge/live/common/storage/settings"],
	["speicher-steuerung", "live/common/storage/manual-control", "edge/live/common/storage/manual-control"],
	["speicher-historie", "live/common/storage/history", "edge/live/common/storage/history"],
	["wetter", "live/common/weather/weather0", "edge/live/common/weather"],

	// Apps, below the page of the consumption or the storage like in the menu
	...app("evcs", "consumption/controller/evcs/evcs0", "Evcs", ["settings"]),
	...app("heizstab", "consumption/controller/heatingelement/ctrlIoHeatingElement0", "Io/HeatingElement", ["base-mode", "settings", "history"]),
	...app("waermepumpe", "consumption/controller/heatpump/ctrlIoHeatPump0", "Io/Heatpump", ["baseMode", "schedule", "settings", "history"]),
	...app("heizung", "consumption/controller/heat/heat0", "Heat", ["schedule", "settings", "history"]),
	...app("raumheizung", "consumption/io-heating-room/ctrlHeatingRoom0", "Io/HeatingRoom"),
	...app("bhkw", "consumption/controller/chp/ctrlChpSoc0", "ChpSoc", ["settings", "history"]),
	...app("relais", "consumption/controller/io-fix-digital-output/ctrlIoFixDigitalOutput0", "Io/FixDigitalOutput", ["history"]),
	...app("schwellwert", "consumption/controller/io-channel-single-threshold/ctrlChannelSingleThreshold0", "Io/ChannelSingleThreshold", ["settings", "history"]),
	...app("kanal-schwellwert", "consumption/controller/channelthreshold/ctrlChannelThreshold0", "Channelthreshold", ["history"]),
	...app("netzdienliche-beladung", "storage/controller/grid-optimized-charge/ctrlGridOptimizedCharge0", "Ess/GridOptimizedCharge", ["settings", "history"]),
	...app("stromtarif", "storage/controller/time-of-use/ctrlEssTimeOfUseTariff0", "Ess/TimeOfUseTariff", ["settings", "history"]),
	...app("wirkleistung", "storage/controller/ess-fix-active-power/ctrlFixActivePower0", "Ess/FixActivePower"),
	...app("blindleistung", "storage/controller/ess-fix-reactive-power/ctrlFixReactivePower0", "symmetric/FixReactivePower"),
	...app("modbus-tcp", "storage/controller/modbus-tcp-api/ctrlApiModbusTcp1", "ModbusTcpApi", ["settings", "history"]),
	...app("lastspitzen", "storage/controller/peak-shaving-symmetric/ctrlPeakShaving0", "peak-shaving/symmetric", ["settings", "history"]),
	...app("lastspitzen-phasen", "storage/controller/peak-shaving-asymmetric/ctrlPeakShaving1", "peak-shaving/Asymmetric", ["settings", "history"]),
	...app("lastspitzen-zeitfenster", "storage/controller/peak-shaving-symmetric-time-slot/ctrlTimeslotPeakshaving0", "peak-shaving/Symmetric_TimeSlot", ["settings", "history"]),

	// Settings
	["einstellungen", "profile/settings", "edge/settings"],
	["einstellungen-profil", "profile/settings/profile", "edge/settings/profile"],
	["einstellungen-standort", "profile/settings/profile/location-validation", "edge/settings/profile/location"],
	["einstellungen-netzwerk", "profile/settings/network", "edge/settings/network"],
	["einstellungen-benachrichtigung", "profile/settings/alerting", "edge/settings/alerting"],
	["einstellungen-app-center", "energy-journey/appcenter", "edge/settings/app"],
	["einstellungen-system", "profile/settings/system", "edge/settings/system"],
	["einstellungen-systemlog", "profile/settings/systemlog", "edge/settings/systemlog"],
	["einstellungen-systembefehl", "profile/settings/systemexecute", "edge/settings/systemexecute"],
	["einstellungen-kanaele", "profile/settings/channels", "edge/settings/channels"],
	["einstellungen-komponenten-neu", "profile/settings/component.install", "edge/settings/component/install"],
	["einstellungen-komponente-neu", "profile/settings/component.install/Simulator.Evcs", "edge/settings/component/install"],
	["einstellungen-komponenten", "profile/settings/component.update", "edge/settings/component/update"],
	["einstellungen-komponente", "profile/settings/component.update/ess0", "edge/settings/component/update"],
	["einstellungen-jsonrpc", "profile/settings/jsonrpctest", "edge/settings/jsonrpctest"],
	["einstellungen-assistent", "profile/settings/powerAssistant", "edge/settings/assistant"],
];

/** Shown if a change outside of all page directories may affect every page */
const SHARED = /^ui\/src\/(app\/shared\/|global\.scss|themes\/)/;
const SHARED_PAGES = ["cockpit", "historie", "speicher", "einstellungen"];

/** Shown by screenshots.mjs in more detail */
const EVSE = "ui/src/app/edge/live/Controller/Evse/";

/** Home page of an app and its subpages, whose directories are called like their routes. */
function app(name, route, dir, subpages = []) {
	const german = { "settings": "einstellungen", "history": "historie", "schedule": "fahrplan", "base-mode": "modus", "baseMode": "modus" };
	return [
		[name, `live/common/${route}`, `edge/live/Controller/${dir}`],
		...subpages.map((sub) => [
			`${name}-${german[sub]}`, `live/common/${route}/${sub}`,
			`edge/live/Controller/${dir}/${sub.replace("-", "").toLowerCase()}`,
		]),
	];
}

function select(files) {
	const names = new Set();
	const relevant = files.filter((file) => !file.endsWith(".spec.ts") && !file.startsWith(EVSE));
	for (const file of relevant) {
		const matches = pages.filter(([, , dir]) => file.startsWith(`ui/src/app/${dir}/`));
		const longest = Math.max(...matches.map(([, , dir]) => dir.length));
		matches.filter(([, , dir]) => dir.length === longest).forEach(([name]) => names.add(name));
	}
	if (names.size === 0 && relevant.some((file) => SHARED.test(file))) {
		return SHARED_PAGES;
	}
	return [...names];
}

if (process.argv[2] === "--select") {
	console.log(select(readFileSync(0, "utf8").split("\n")).join(" "));
	process.exit();
}

const baseUrl = process.argv[2] ?? "http://localhost:4200";
const outDir = process.argv[3] ?? "screenshots";
const selected = process.env.PAGES?.split(" ").filter(Boolean) ?? [];
mkdirSync(outDir, { recursive: true });

const { chromium } = await import("playwright");
const browser = await chromium.launch();
const formats = [
	["1-desktop", { viewport: { width: 1280, height: 900 } }],
	["2-handy", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
];
await Promise.all(formats.map(async ([format, options]) => {
	const page = await browser.newPage({ ...options, deviceScaleFactor: 2, locale: "de-DE" });

	// Login: Edge accepts password "admin"
	await page.goto(`${baseUrl}/login`);
	await page.locator("input[type=password]").first().fill("admin");
	await page.locator("input[type=password]").first().press("Enter");
	await page.waitForURL(/\/device\/[^/]+\/live/, { timeout: 60_000 });
	const deviceUrl = page.url().replace(/\/live.*/, "");

	for (const [name, route] of pages.filter(([name]) => selected.length === 0 || selected.includes(name))) {
		await page.setViewportSize(options.viewport);
		// Navigate like the back button, as a reload always ends on the live view
		await page.evaluate((url) => {
			history.pushState(null, "", url);
			dispatchEvent(new PopStateEvent("popstate", { state: null }));
		}, `${deviceUrl}/${route}`);
		await page.waitForTimeout(5000);
		if (!page.url().endsWith(`/${route}`)) {
			console.log(`::warning::Page "${name}" is not available, got ${page.url()}`);
			continue;
		}
		// Pages scroll inside of ion-content, so enlarge the window to show all of it
		const hidden = await page.evaluate(async () => {
			const contents = [...document.querySelectorAll("ion-content")].filter((e) => e.offsetParent !== null);
			const elements = await Promise.all(contents.map((e) => e.getScrollElement()));
			return Math.max(0, ...elements.map((e) => e.scrollHeight - e.clientHeight));
		});
		if (hidden > 0) {
			await page.setViewportSize({ ...options.viewport, height: Math.min(options.viewport.height + hidden, 2500) });
			await page.waitForTimeout(1000);
		}
		await page.screenshot({ path: `${outDir}/${name}-${format}.png` });
		console.log(`Saved ${outDir}/${name}-${format}.png`);
	}
}));

await browser.close();
