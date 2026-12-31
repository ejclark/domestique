/** What people say about their gear, and what is only talk. Every line is one a person could type into Your gear or say between sets. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gearIn } from '../../src/strength/gear-words.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { changeWords, changed } from '../../src/strength/kit.js';

const said = (line, kit = DEFAULT_KIT) => { const g = gearIn(line, kit); return g && (g.unknown ? `? ${g.unknown}` : `${changeWords(kit, changed(kit, g.changes)).join('; ')} | ${g.scope}`); };
const LINES = {
  'I got 60 lb dumbbells': 'Fixed dumbbells: 60 lb added | always',
  'I bought a pair of sixties': 'Fixed dumbbells: 60 lb added | always',
  'we picked up 60 and 70 pound dumbbells': 'Fixed dumbbells: 60 and 70 lb added | always',
  'I got rid of the 15 pound dumbbells': 'Fixed dumbbells: 15 lb gone | always',
  'I have a pull-up bar now': 'Pull-up bar added | always',
  'the pull-up bar is up': 'Pull-up bar added | always',
  'no bench today': 'No bench | today',
  "today I don't have the bench": 'No bench | today',
  "I don't have a bench anymore": 'No bench | always',
  'I sold the EZ bar': 'No EZ bar | always',
  'the bench is broken': 'No bench | null',
  'my leg curl broke': 'No leg curl | null',
  'the bench is upstairs': 'No bench | null',
  "someone's using the bench": 'No bench | today',
  'no bands or bench today': 'No bench; No bands | today',
  'my friend has the bench for a week': 'No bench | always',
  'no bench till it’s back': 'No bench | always',
  'no dumbbells today': 'No adjustable dumbbells; No fixed dumbbells | today',
  'I got another pair of 45 plates': 'Plates: 45 lb added | always',
  'my heavy band snapped, no heavy band': null,
  "I don't have the heavy band": 'Resistance bands: heavy gone | null',
  'only bands today': 'No adjustable dumbbells; No fixed dumbbells; No EZ bar; No bench; No leg extension; No leg curl | today',
  'all I have today is my bodyweight': 'No adjustable dumbbells; No fixed dumbbells; No EZ bar; No bench; No leg extension; No leg curl; No bands | today',
  'I only have dumbbells up to 50 here today': 'No adjustable dumbbells; Fixed dumbbells: now 5 to 50 lb; No EZ bar; No bench; No leg extension; No leg curl; No bands | today',
  'I got a kettlebell': '? kettlebell',
  'we have a cable machine here': '? cable machine',
  'my wife is using the dumbbells': 'No adjustable dumbbells; No fixed dumbbells | today',
};
for (const [line, want] of Object.entries(LINES)) test(`Q: "${line}": what does it take from that?`, () => assert.equal(said(line), want));

test('Q: Is it still talk when it is talk?', () => {
  for (const line of ['how do I set the bench', 'bench 40', 'I got eight', 'got 12', 'I got 30 pound dumbbells', 'the bench press felt good', 'what weight is the bar', 'I just did bench', 'no', 'no more reps', 'I have two left', 'is the bench flat', 'the band is too light', 'my back is broken', 'take 5 pounds off the bar', 'I got the bar up', 'only 8', 'just 10 reps', 'I have to move the bench', 'leave two in the tank', 'skip the bench press', 'no curls today', 'not today', 'only got 6, had nothing left', 'coach, thirty on bench', 'carry on bench and rows', 'no rest before the bench', 'no bands of pain today just tired legs', 'dumbbells down at the chest', 'lying on the flat bench']) assert.equal(said(line), null, line);
});
test('Q: A piece that came back', () => {
  assert.equal(said('the bench is back', { ...DEFAULT_KIT, bench: false }), 'Adjustable bench added | always');
  assert.equal(said('the bench is fixed', { ...DEFAULT_KIT, bench: false }), 'Adjustable bench added | always');
});
