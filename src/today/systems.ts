/**
 * Every system on the Today page. To add one: write a file that exports { id, items(ctx) } (the item's shape is in day.ts),
 * then add it to this list. Nothing else changes; test/acceptance/today.test.ts joins a made-up one to prove it.
 */
import { sleep } from './sleep.ts';
import { lift } from './lift.ts';
import { ride } from './ride.ts';
import { work } from './work.ts';

/* any of them can be asked for: each is a card of today's page */
export const SYSTEMS = [sleep, lift, ride, work];
