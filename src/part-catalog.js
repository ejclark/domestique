/**
 * The parts catalog: every atom, gauge, cluster and screen by id, and the
 * render call the gallery and (later) live screens use. Adding a piece is
 * adding it to one of the level modules; this file only joins them.
 */
import { renderPiece } from './parts.js';
import { ATOMS } from './part-atoms.js';
import { GAUGES } from './part-gauges.js';
import { CLUSTERS, SCREENS } from './part-clusters.js';
import { TEMPLATES, BESPOKE } from './part-templates.js';

/** @type {Record<string, object>} */
export const CATALOG = { ...ATOMS, ...GAUGES, ...CLUSTERS, ...BESPOKE, ...TEMPLATES, ...SCREENS };

/**
 * Draw a piece from the catalog with the rider's picks.
 * @param {string} id @param {object} data
 * @param {{picks?: Record<string, string>, variant?: string, opts?: object}} [env]
 */
export const draw = (id, data, env = {}) => renderPiece(id, data, { catalog: CATALOG, ...env });

/** Ids of one level, in catalog order. @param {string} level */
export const idsAt = (level) => Object.values(CATALOG).filter((p) => p.level === level).map((p) => p.id);
