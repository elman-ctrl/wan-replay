const test = require("node:test");
const assert = require("node:assert/strict");
const {parseTrace, replay} = require("../src/engine");
const ok = [1,1], broken = [0,1], dead = [0,0];
test("normalizes Windows traces", () =>
  assert.deepEqual(parseTrace("second,fiber,lte\r\n0,1,1\r\n"), [ok]));
test("rejects gaps, invalid bits and empty data", () => {
  for (const row of ["", "1,0,0", "0,1,2", "0,1,0,0", "0,1,1\n0,1,1"])
    assert.throws(() => parseTrace("second,fiber,lte\n" + row));
});
test("waits for consecutive misses", () =>
  assert.deepEqual(replay([broken, ok, broken, broken],2,3).states,[2,0,2,1]));
test("brief recovery cannot cause failback", () =>
  assert.deepEqual(replay([broken, ok, broken, ok, ok],1,2).states,[1,1,1,1,0]));
test("backup failure overrides recovery timer", () =>
  assert.deepEqual(replay([broken,[1,0]],1,8).states,[1,0]));
test("never switches onto a dead link", () => {
  const run = replay([dead,dead,dead,broken],2,4);
  assert.equal(run.longest,3);
  assert.equal(run.events.length,1);
});
test("invalid policy", () => assert.throws(() => replay([ok],0,1)));
test("instant switching loses only simultaneous outages across all 4-sample traces", () => {
  for (let i=0;i<256;i++) {
    const trace = Array.from({length:4},(_,j)=>[i>>(2*j)&1,i>>(2*j+1)&1]);
    assert.equal(replay(trace,1,1).lost,trace.filter(([a,b])=>!a&&!b).length);
  }
});

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Run the actual browser scripts with a small deterministic DOM harness so that
// file read completions can deliberately be delivered in either order.
function importHarness() {
  const elements = Object.fromEntries(
    ["file","importer","scenario","fail","restore","f","r","metrics","duration",
     "chart","events","note","error","save"].map(id => [id, {textContent:""}])
  );
  Object.assign(elements.scenario, {
    selectedIndex:0, length:3,
    add() { this.length++; }
  });
  elements.fail.value = "2";
  elements.restore.value = "12";
  const context = vm.createContext({
    document:{getElementById:id => elements[id]},
    Option:function Option(){},
  });
  for (const filename of ["engine.js","app.js"]) {
    const source = fs.readFileSync(path.join(__dirname,"../src",filename),"utf8");
    vm.runInContext(source,context,{filename});
  }
  function startImport() {
    let resolve;
    const pending = new Promise(r => { resolve = r; });
    elements.file.files = [{size:100, text:() => pending}];
    elements.file.value = "selected.csv";
    const completed = elements.file.onchange({target:elements.file});
    return {resolve, completed};
  }
  return {elements,startImport};
}
const traceWithRows = count => "second,fiber,lte\n" +
  Array.from({length:count},(_,i) => i + ",1,1").join("\n");

test("the latest selected trace wins when an older file finishes last", async () => {
  const {elements,startImport} = importHarness();
  const older = startImport();
  const newer = startImport();
  newer.resolve(traceWithRows(5));
  await newer.completed;
  assert.equal(elements.duration.textContent,"0 — 5 s");
  older.resolve(traceWithRows(3));
  await older.completed;
  assert.equal(elements.duration.textContent,"0 — 5 s");
  assert.equal(elements.error.textContent,"");
  assert.equal(elements.scenario.length,4);
});

test("an older malformed file cannot overwrite a newer successful import", async () => {
  const {elements,startImport} = importHarness();
  const older = startImport();
  const newer = startImport();
  newer.resolve(traceWithRows(5));
  await newer.completed;
  older.resolve("invalid");
  await older.completed;
  assert.equal(elements.error.textContent,"");
  assert.equal(elements.duration.textContent,"0 — 5 s");
});

test("an older valid file cannot hide the newest invalid import", async () => {
  const {elements,startImport} = importHarness();
  const older = startImport();
  const newer = startImport();
  newer.resolve("invalid");
  await newer.completed;
  const error = elements.error.textContent;
  assert.ok(error);
  assert.equal(elements.duration.textContent,"0 — 120 s");
  older.resolve(traceWithRows(3));
  await older.completed;
  assert.equal(elements.error.textContent,error);
  assert.equal(elements.duration.textContent,"0 — 120 s");
});

test("new selection clears the input immediately so the same file can be chosen again", async () => {
  const {elements,startImport} = importHarness();
  const task = startImport();
  assert.equal(elements.file.value,"");
  task.resolve(traceWithRows(3));
  await task.completed;
  assert.equal(elements.duration.textContent,"0 — 3 s");
});
