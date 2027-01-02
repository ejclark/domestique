#!/usr/bin/env node
/** Every file of the lifting page lost once, in parts: node tools/look/ask.mts run tools/e2e/lost-files.mts --part 1/4 (what it does: lost-file.mts). */
import { SCENARIOS, launch, Cdp, findChrome, serve } from './run.mts';
import { pickDevices } from './devices.mts';
import type { lostFileScenario } from './lost-file.mts';

const [n, of] = (process.argv[process.argv.indexOf('--part') + 1] ?? '1/1').split('/').map(Number);
const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
const check = SCENARIOS.find((s) => /lost once/.test(s.name)) as typeof lostFileScenario;
const code = await check.run(await cdp.page(pickDevices()[0]), site.url, null, { n: n || 1, of: of || 1 }).then((r) => { console.log(JSON.stringify(r)); return 0; }, (e) => { console.log(`FAIL ${e.message}`); return 1; });
await browser.stop();
site.close();
process.exit(code);
