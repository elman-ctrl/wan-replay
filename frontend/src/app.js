"use strict";
const el = id => document.getElementById(id);
const scenarios = [
  [[18,42],[46,52],[58,61],[83,100]],
  [[20,98]],
  [[7,8],[19,21],[70,71],[86,88]]
];
let imported, current, importGeneration = 0;
function samples() {
  const index = el("scenario").selectedIndex;
  if (index === 3) return imported;
  return Array.from({length:120}, (_, t) => [
    +!scenarios[index].some(([a,b]) => t >= a && t < b),
    +!(index === 1 && t >= 38 && t < 68)
  ]);
}

// Compress adjacent seconds into one SVG rectangle per segment.
function track(label, states) {
  let bars = "", start = 0;
  const colors = ["#108879","#5365d8","#d45644"];
  for (let i=1; i<=states.length; i++) {
    if (states[i] === states[start]) continue;
    const route = states[start];
    bars += `<rect x="${start}" width="${i-start}" height="1" fill="${colors[route]}"><title>${["Fiber","LTE","Offline"][route]} · ${start}–${i}s</title></rect>`;
    start = i;
  }
  return `<div class="track">${label}<svg role="img" aria-label="${label} timeline" viewBox="0 0 ${states.length} 1" preserveAspectRatio="none">${bars}</svg></div>`;
}
function render() {
  const data = samples(), fail = +el("fail").value, restore = +el("restore").value;
  el("f").value = fail + " s";
  el("r").value = restore + " s";
  current = replay(data, fail, restore);
  const base = replay(data, 3, 5);
  const cards = [
    ["Downtime", current.lost, base.lost, "s"],
    ["Longest gap", current.longest, base.longest, "s"],
    ["Switches", current.events.length, base.events.length, ""]
  ];
  el("metrics").innerHTML = cards.map(([name,a,b,u]) =>
    `<div>${name}<b>${a}${u}</b><small>Base ${b}${u}</small></div>`).join("");
  el("duration").textContent = "0 — " + data.length + " s";
  el("chart").innerHTML = track("Policy",current.states) + track("Baseline",base.states);
  el("events").innerHTML = current.events.slice(0,50).map(e =>
    `<tr><td>${e.second}s</td><td>${e.path ? "LTE" : "Fiber"}</td><td>${e.reason}</td></tr>`).join("");
  el("note").textContent = !current.events.length ? "No route changes." :
    current.events.length > 50 ? "Showing first 50 changes. Export for the full list." : "";
}
el("importer").onclick = () => el("file").click();
el("file").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  const generation = ++importGeneration;
  // Keep the File reference and clear the input so reselecting it works.
  event.target.value = "";
  try {
    if (file.size > 1200000) throw Error("File exceeds 1.2 MB.");
    const text = await file.text();
    if (generation !== importGeneration) return;
    imported = parseTrace(text);
    const select = el("scenario");
    if (select.length === 3) select.add(new Option("Imported trace"));
    select.selectedIndex = 3;
    el("error").textContent = "";
    render();
  } catch (err) {
    if (generation === importGeneration) el("error").textContent = err.message;
  }
};
el("save").onclick = () => {
  const rows = current.events.map(e => [e.second,e.path ? "LTE":"Fiber",e.reason].join(","));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([["second,route,reason",...rows].join("\r\n")],{type:"text/csv"}));
  link.download = "route-changes.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
};
for (const id of ["fail","restore","scenario"]) el(id).oninput = render;
render();
