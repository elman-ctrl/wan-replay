"use strict";

function parseTrace(text) {
  const [header, ...rows] = text.trim().split(/\r?\n/);
  if (header !== "second,fiber,lte" || !rows.length || rows.length > 86400)
    throw Error("Expected second,fiber,lte and 1 to 86,400 samples.");
  return rows.map((row, i) => {
    const [s, a, b] = row.split(",");
    if (s !== String(i) || !/^\d+,[01],[01]$/.test(row))
      throw Error("Check line " + (i + 2) + ". Use consecutive seconds from 0 and binary states.");
    return [+a, +b];
  });
}

function replay(samples, fail, restore) {
  if (![fail, restore].every(n => Number.isInteger(n) && n > 0))
    throw Error("Thresholds must be positive integers.");
  let path = 0, misses = 0, healthy = 0, lost = 0, longest = 0, streak = 0;
  const events = [];
  const states = samples.map((links, second) => {
    misses = links[path] ? 0 : misses + 1;
    healthy = links[0] ? healthy + 1 : 0;
    const fallback = misses >= fail && links[1 - path];
    const preferred = path === 1 && healthy >= restore;
    if (fallback || preferred) {
      path = 1 - path;
      events.push({second, path, reason: fallback ? "Active path failed" : "Fiber stable"});
      misses = healthy = 0;
    }
    streak = links[path] ? 0 : streak + 1;
    if (streak) lost++;
    longest = Math.max(longest, streak);
    return streak ? 2 : path;
  });
  return {states, events, lost, longest};
}
if (typeof module !== "undefined") module.exports = {parseTrace, replay};
