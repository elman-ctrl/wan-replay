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
