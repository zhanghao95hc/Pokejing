"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const G=require("../game"),C=require("../catalog"),T=require("../trail"),I=require("../invitations");
const fixed=()=>.42;
const skill=id=>({id,pp:C.moves[id][4]});
function atBeacon(){
  const s=G.fresh();
  G.start(s,"ember",fixed);
  s.camp=s.badge=s.secondBadge=true;
  s.chapters.ridge=s.chapters.marsh=2;
  s.expedition.ridge=s.expedition.marsh=3;
  s.pos=T.toGrid(T.sites.beacon.at,"coast");
  return s;
}
function reload(s){
  const copy=G.loadSave(JSON.parse(JSON.stringify(s)));
  assert.ok(copy);
  return copy;
}
function knockOut(s){
  // Keep the real turn, switching, experience, journal and reward logic deterministic.
  const enemy=s.battle.rivals[s.battle.foe];
  enemy.hp=1;
  enemy.skills=[skill("bump")];
  assert.ok(G.act(s,"move","dash",fixed));
  assert.equal(enemy.hp,0);
}

test("双徽章后只在雾岬灯台接帖，拒绝无效席号、全队倒下、重复入场、逃跑和结缘",()=>{
  for(const patch of [{starter:null},{badge:false},{secondBadge:false},{region:"cove"},{pos:T.spawn}]){
    const s=Object.assign(atBeacon(),patch);
    assert.equal(G.startChallenge(s,0,fixed),false);
    assert.equal(s.battle,null);
  }
  const s=atBeacon();
  for(const index of [-1,10,1.5,NaN,"1",undefined]){
    assert.equal(G.startChallenge(s,index,fixed),false);
    assert.equal(s.battle,null);
  }
  s.party[0].hp=0;
  assert.equal(G.startChallenge(s,0,fixed),false);
  s.party.push(G.makeMon("tide",5,fixed));
  assert.ok(G.startChallenge(s,0,fixed));
  assert.equal(s.battle.lead,1);
  const before=structuredClone(s);
  assert.equal(G.startChallenge(s,1,fixed),false);
  assert.equal(G.act(s,"run",null,fixed),false);
  assert.equal(G.act(s,"bell",null,fixed),false);
  assert.deepEqual(s,before);
});
test("十席首战各有保底等级与天气，按全队最高等级提升并按进化门槛选择形态",()=>{
  const levels=[15,17,19,21,23,25,27,29,31,34];
  const weather=["clear","sun","rain","sun","rain","clear","sun","clear","rain","clear"];
  assert.equal(I.hosts.length,levels.length);
  for(const [index,floor] of levels.entries())for(const level of [5,22,50]){
    const s=atBeacon();
    if(level>5)s.party.push(G.makeMon("dawnfox",level,fixed));
    const card=I.preview(s,index);
    assert.ok(G.startChallenge(s,index,fixed));
    const b=s.battle;
    assert.equal(b.mode,"challenge");
    assert.equal(b.challenge,index);
    assert.equal(b.entry,"trainer");
    assert.equal(b.weather,weather[index]);
    assert.equal(b.weatherTurns,weather[index]==="clear"?0:5);
    assert.equal(b.rivals[2].held,"berry");
    assert.equal(card.level,b.rivals[2].level);
    assert.deepEqual(b.rivals.map(({kind,level})=>({kind,level})),card.team);
    for(const [i,rival] of b.rivals.entries()){
      assert.equal(rival.level,Math.max(floor,level)-2+i);
      let kind=C.reserve[index].families[I.hosts[index].order[i]].id;
      while(C.evolutions[kind]&&C.evolutionLevels[kind]<=rival.level)kind=C.evolutions[kind];
      assert.equal(rival.kind,kind);
    }
    assert.ok(G.valid(s));
  }
});
test("十席初战各发一枚印记，复战换两族并保留压阵伙伴，五十族全部实际登场",()=>{
  let s=atBeacon();
  s.party=[G.makeMon("dawnfox",50,fixed)];
  s.party[0].skills=[skill("dash")];
  const appeared=new Set(),wins=[];
  for(const rematch of [false,true])for(const [index,area] of C.reserve.entries()){
    G.restore(s);
    const coins=s.coins,card=I.preview(s,index);
    if(!rematch)assert.equal(I.next(s),index);
    assert.equal(card.cleared,rematch);
    assert.equal(card.reward,rematch?35:100+10*index);
    assert.ok(G.startChallenge(s,index,fixed));
    assert.deepEqual(s.battle.rivals.map(({kind,level})=>({kind,level})),card.team);
    for(let i=0;i<3;i++){
      assert.equal(s.battle.foe,i);
      const kind=s.battle.rivals[i].kind,family=C.familyOf[kind][0];
      assert.ok(area.families.some(f=>f.id===family));
      assert.ok(s.seen.includes(kind));
      if(rematch&&i===2)assert.equal(family,area.families[I.hosts[index].order[2]].id);
      else assert.ok(!appeared.has(family));
      appeared.add(family);
      assert.equal(s.coins,coins);
      assert.deepEqual(s.challengeWins??[],wins);
      knockOut(s);
      if(i===0)s=reload(s);
    }
    assert.equal(s.battle.result,"win");
    if(!rematch)wins.push(index);
    assert.equal(s.battle.lines.some(line=>line.includes("十方印成")),!rematch&&index===9);
    s=reload(s);
    assert.equal(G.act(s,"move","dash",fixed),false);
    assert.ok(G.leaveBattle(s));
    assert.deepEqual(s.challengeWins,wins);
    assert.equal(s.coins,coins+card.reward);
  }
  assert.equal(appeared.size,50);
  assert.equal(I.next(s),0);
  assert.deepEqual(reload(s).challengeWins,wins);
});
test("败北读档回研究站，保留该席首胜资格，拒绝重复或越界印记与损坏的对手信息",()=>{
  let s=reload(atBeacon());
  const coins=s.coins;
  assert.ok(G.startChallenge(s,2,fixed));
  for(const challengeWins of [[0,0],[10],[-1],["2"]]){
    assert.equal(G.loadSave({...structuredClone(s),challengeWins}),null);
  }
  const badSeat=structuredClone(s);
  badSeat.battle.challenge=10;
  assert.equal(G.loadSave(badSeat),null);
  const badTeam=structuredClone(s);
  badTeam.battle.rivals.pop();
  assert.equal(G.loadSave(badTeam),null);
  s.party[0].hp=1;
  s.party[0].skills=[skill("bump")];
  s.battle.rivals[0].skills=[skill("dash")];
  assert.ok(G.act(s,"move","bump",fixed));
  assert.equal(s.battle.result,"loss");
  s=reload(s);
  assert.ok(G.leaveBattle(s));
  assert.equal(T.near(s.pos,s.region),"lab");
  assert.equal(s.coins,coins);
  assert.equal(I.preview(s,2).cleared,false);
  assert.deepEqual(s.challengeWins??[],[]);
});
