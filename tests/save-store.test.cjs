"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../game.js");
const Saves = require("../save-store.js");
const {KEY} = Saves;

function memory(raw) {
  const map = new Map();
  if (raw !== undefined) map.set(KEY,raw);
  return {
    getItem(key) { return map.get(key) ?? null; },
    setItem(key,value) { map.set(key,value); }
  };
}
function start() {
  const s = G.fresh();
  G.start(s,"moss",()=>.4);
  return s;
}

test("老版本预览与写回保留原文、队伍、偏好及战斗位置",()=>{
  const s = start();
  s.sound = true;
  s.follow = false;
  G.encounter(s,"wild");
  s.version = 1;
  delete s.chapters;
  delete s.expedition;
  for (const m of [...s.party,...s.battle.rivals]) {
    for (const key of ["ev","nature","held","sleep"]) delete m[key];
  }
  const raw = JSON.stringify(s);
  const db = memory(raw), store = Saves.create(db);
  const loaded = store.read();
  assert.equal(loaded.status,"ok");
  assert.equal(loaded.state.version,2);
  assert.equal(loaded.state.battle.round,1);
  assert.equal(loaded.state.sound,true);
  assert.equal(loaded.state.follow,false);
  assert.deepEqual(store.preview("\uFEFF"+raw),loaded.state);
  assert.equal(db.getItem(KEY),raw);
  assert.equal(store.write(loaded.state),"ok");
  assert.equal(db.getItem(KEY+".v1"),raw);
  assert.deepEqual(Saves.create(db).read().state,loaded.state);
});

test("自动存档保留上一份可读进度，主存档损坏后可以继续，坏档原文仍在",()=>{
  const db = memory(), store = Saves.create(db);
  assert.equal(store.read().status,"empty");
  const s = start();
  assert.equal(store.write(s),"ok");
  s.steps++;
  assert.equal(store.write(s),"ok");
  assert.equal(store.backup().steps,0);
  db.setItem(KEY,"{broken");
  const retry = Saves.create(db), loaded = retry.read();
  assert.equal(loaded.status,"recovered");
  assert.equal(loaded.state.steps,0);
  assert.equal(retry.write(loaded.state),"ok");
  assert.equal(db.getItem(KEY+".invalid"),"{broken");
  assert.deepEqual(Saves.create(db).read().state,loaded.state);
});

test("仅有损坏主档时先隔离，无法隔离时禁止覆盖唯一原文",()=>{
  const bad = start();
  bad.party[0].skills = [null];
  const raw = JSON.stringify(bad);
  const db = memory(raw), store = Saves.create(db);
  const set = db.setItem;
  db.setItem = (key,value)=>{
    if(key !== KEY) throw new Error("quota");
    set(key,value);
  };
  assert.equal(store.read().status,"invalid");
  assert.equal(store.write(start()),"unavailable");
  assert.equal(db.getItem(KEY),raw);
  db.setItem = set;
  assert.equal(store.write(start()),"ok");
  assert.equal(db.getItem(KEY+".invalid"),raw);
});

test("另一个标签页的移动不会被旧窗口的设置或恢复操作覆盖",()=>{
  const db = memory(JSON.stringify(start()));
  const a = Saves.create(db), b = Saves.create(db);
  const first = a.read().state, second = b.read().state;
  first.steps++;
  assert.equal(a.write(first),"ok");
  second.follow = false;
  assert.equal(b.changed(),true);
  assert.equal(b.write(second),"conflict");
  assert.equal(b.replace(second),"conflict");
  assert.deepEqual(b.read().state,first);
  assert.equal(b.changed(),false);
});

test("导入确认前无副作用，导入后正常走路仍能还原之前的冒险",()=>{
  const before = start(), db = memory(JSON.stringify(before)), store = Saves.create(db);
  store.read();
  const imported = start();
  imported.coins = 998;
  imported.challengeWins = [0,9];
  const candidate = store.preview(JSON.stringify(imported));
  assert.deepEqual(candidate,imported);
  assert.deepEqual(JSON.parse(db.getItem(KEY)),before);
  assert.equal(store.replace(candidate),"ok");
  candidate.steps++;
  assert.equal(store.write(candidate),"ok");
  assert.deepEqual(store.backup(),before);
  assert.equal(store.replace(store.backup()),"ok");
  assert.deepEqual(JSON.parse(db.getItem(KEY)),before);
});

test("主档写入失败时原进度及上一次导入前的回退点均可继续读取",()=>{
  const before = start(), db = memory(JSON.stringify(before)), store = Saves.create(db);
  store.read();
  const second = start();
  second.coins = 1000;
  assert.equal(store.replace(second),"ok");
  const set = db.setItem;
  db.setItem = (key,value)=>{
    if(key === KEY) throw new Error("quota");
    set(key,value);
  };
  assert.equal(store.replace(G.fresh()),"unavailable");
  assert.deepEqual(store.read().state,second);
  assert.deepEqual(store.backup(),before);
});

test("非法结构、HTML、失效招式与错误双打阵容不能通过预览或继续战斗",()=>{
  const pair = start();
  pair.badge = true;
  pair.party.push(G.makeMon("tide",6));
  G.startPair(pair);
  for(const corrupt of [
    s=>s.party[0].skills=[null],s=>s.party[0].skills[0].pp=999,
    s=>s.party[0].status="oops",s=>s.battle.weather="unknown",
    s=>s.battle.allies=[],s=>s.battle.allies=[1,1],s=>s.battle.modF[1]=null,
    s=>s.battle.modA[1].attack=7,s=>s.battle.round=0,s=>s.battle.result="done",
    s=>s.pendingEvolutions=["unknown"],s=>s.challengeWins=[9,9],s=>s.challengeWins=[10],
    s=>s.notice="<img src=x>",s=>s.sound="true"
  ]){
    const bad = structuredClone(pair);
    corrupt(bad);
    assert.equal(G.loadSave(bad),null,String(corrupt));
    assert.equal(Saves.preview(JSON.stringify(bad)),null);
  }
  assert.equal(Saves.preview(JSON.stringify({...pair,extra:"<button>"})),null);
  assert.equal(Saves.preview('{"__proto__":{}}'),null);
  assert.deepEqual(Saves.preview(JSON.stringify(pair)),pair);
});
