#!/usr/bin/env node
/** The app from its source, on this machine: npm run serve [port]. The server is the browser checks' own (tools/e2e/run.mts). */
import { serve } from '../e2e/run.mts';

const { url } = await serve(undefined, {}, Number(process.argv[2] ?? 8000));
console.log(url);
