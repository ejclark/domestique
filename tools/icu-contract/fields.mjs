/**
 * The intervals.icu fields Domestique's reader (src/icu.js) relies on, per
 * endpoint, with the type it reads. Pinned to the fixtures in
 * test/fixtures/icu/ by test/icu-fixtures.test.js, and compared with the live
 * API's shapes by tools/icu-contract/shape.mjs. When icu.js starts reading a
 * new field, add it here and to the fixture in the same commit.
 *
 * optional: the app copes when it is absent (e.g. `_note` only rides on
 * Strava stubs, `lthr` only on rides that carry one).
 */
export const ICU_FIELDS = {
  athlete: {
    fixture: 'athlete.json',
    path: '',
    fields: [
      { path: 'sportSettings', type: 'array' },
      { path: 'sportSettings[].types', type: 'array' },
      { path: 'sportSettings[].types[]', type: 'string' },
      { path: 'sportSettings[].ftp', type: 'number' },
      { path: 'sportSettings[].lthr', type: 'number' },
    ],
  },
  curve42d: {
    fixture: 'power-curve-42d.json',
    path: '/power-curves.json?type=Ride&curves=42d',
    fields: [
      { path: 'list', type: 'array' },
      { path: 'list[].secs', type: 'array' },
      { path: 'list[].secs[]', type: 'number' },
      { path: 'list[].values', type: 'array' },
      { path: 'list[].values[]', type: 'number' },
    ],
  },
  curve1y: {
    fixture: 'power-curve-1y.json',
    path: '/power-curves.json?type=Ride&curves=1y',
    fields: [
      { path: 'list', type: 'array' },
      { path: 'list[].secs[]', type: 'number' },
      { path: 'list[].values[]', type: 'number' },
    ],
  },
  activities: {
    fixture: 'activities.json',
    path: '/activities?oldest={oldest}&newest={newest}',
    fields: [
      { path: '[].start_date_local', type: 'string' },
      { path: '[].type', type: 'string' },
      { path: '[].source', type: 'string' },
      { path: '[].icu_ftp', type: 'number' },
      { path: '[].lthr', type: 'number', optional: true },
      { path: '[].icu_average_watts', type: 'number', optional: true },
      { path: '[].average_watts', type: 'number', optional: true },
      { path: '[].icu_weighted_avg_watts', type: 'number', optional: true },
      { path: '[].device_watts', type: 'boolean', optional: true },
      { path: '[]._note', type: 'string', optional: true },
    ],
  },
};
