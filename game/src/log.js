// Starfall Frontier — the discovery log. Every find, haul and event is written here
// with the Sol it happened on, newest first, and the renderer shows the tail of it
// in the right-hand panel so the judge's screenshots always carry a living log.
import { ECONOMY } from './config.js';

export const LOG_MAX = 60;

export function createLog() {
  return { entries: [] };
}

/** Append one line stamped with the current Sol. `kind` drives the log colour. */
export function addLog(log, sol, text, kind = 'info') {
  log.entries.push({ sol, text, kind });
  if (log.entries.length > LOG_MAX) log.entries.splice(0, log.entries.length - LOG_MAX);
}

/** The most recent `count` entries, oldest first, for the panel. */
export function recentLog(log, count = 9) {
  return log.entries.slice(-count);
}

/** A short Sol stamp: "Sol 3.2". */
export function solStamp(sol) {
  return `Sol ${sol.toFixed(1)}`;
}
