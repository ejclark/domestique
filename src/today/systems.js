/**
 * Every system on the Today page. To add one: write a file that exports { id, items(ctx) } (the item's shape is in day.js),
 * then add it to this list. Nothing else changes; test/acceptance/today.test.js joins a made-up one to prove it.
 */
import { sleep } from './sleep.js';
import { lift } from './lift.js';
import { ride } from './ride.js';
import { work } from './work.js';

/* any of them can be asked for: each is a card of today's page */
export const SYSTEMS = [sleep, lift, ride, work];
