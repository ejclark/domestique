#!/usr/bin/env node
/** Every file of the lifting page lost once, in parts: node tools/look/ask.mjs run tools/e2e/lost-files.mjs --part 1/4 (what it does: lost-file.mjs). */
import { SCENARIOS, launch, Cdp, findChrome, serve } from './run.mjs';
import { pickDevices } from './devices.mjs';

const [n, of] = (process.argv[process.argv.indexOf('--part') + 1] ?? '1/1').split('/').map(Number);
const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
const check = SCENARIOS.find((s) => /lost once/.test(s.name));
const code = await check.run(await cdp.page(pickDevices()[0]), site.url, null, { n: n || 1, of: of || 1 }).then((r) => { console.log(JSON.stringify(r)); return 0; }, (e) => { console.log(`FAIL ${e.message}`); return 1; });
await browser.stop();
site.close();
process.exit(code);
