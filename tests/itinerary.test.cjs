"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const G=require("../game"),T=require("../trail"),I=require("../itinerary"),J=G.chapters;
const at=(region,site)=>T.toGrid(T.siteList(region)[site].at,region);
function start(){
  const s=G.fresh();
  G.start(s,"moss",()=>.42);
  return s;
}
function follow(s,expected){
  const {region,site}=I.current(s);
  assert.equal(site,expected);
  const before=structuredClone(s),legs=I.route(s,region,site);
  assert.deepEqual(s,before);
  assert.ok(legs.length);
  for(const leg of legs){
    assert.equal(leg.region,s.region);
    const path=T.route(s.pos,at(s.region,leg.site),s.region);
    assert.ok(path,leg.site);
    for(const step of path)assert.ok(G.step(s,step,()=>.99));
    assert.equal(T.near(s.pos,s.region),leg.site);
    if(leg.action==="walkPassage")assert.ok(J.walkPassage(s));
    else if(leg.action==="cross")assert.ok(J.crossing(s,leg.arg));
    else if(leg.action==="sail")assert.ok(G.sail(s));
    else assert.equal(leg.action,"arrive");
    assert.equal(s.region,leg.to);
  }
  assert.deepEqual(legs.at(-1),{region,site,action:"arrive",arg:"",to:region});
  return legs;
}
test("从草里回平地优先少踩草，同样风险走最短路，点选草丛则直接进入",()=>{
  const region="saltRoad",goal=at(region,"dikeEast");
  const grassSteps=path=>path.filter(p=>T.tallGrass(p,region)).length;
  const edge={x:9,y:36},deep={x:17,y:36};
  assert.ok(T.tallGrass(edge,region)&&T.tallGrass(deep,region));
  const detour=T.route(edge,goal,region);
  assert.equal(grassSteps(detour),0);
  assert.equal(detour.length,96);
  const shortestExit=T.route(deep,goal,region);
  assert.equal(grassSteps(shortestExit),2);
  assert.equal(shortestExit.length,92);
  assert.equal(T.route(edge,deep,region).length,8);
  assert.deepEqual(T.route(deep,deep,region),[]);
});
test("新档先开栈门，或先入镇取灯片，两种顺序都能按指引上岭点灯",()=>{
  for(const townFirst of [false,true]){
    const s=start();
    assert.deepEqual(I.route(s,"ridge","rack"),[]);
    assert.deepEqual(I.route(s,"saltport","shipGuild"),[]);
    if(townFirst)assert.ok(J.walkPassage(s));
    else{follow(s,"camp");s.camp=true;}
    follow(s,"lampMaker");assert.ok(J.doErrand(s,"inspect"));
    follow(s,"postShelter");assert.ok(J.doErrand(s,"inspect"));
    follow(s,"glassTable");assert.match(I.current(s).clue,/蜜黄/);
    assert.ok(J.doErrand(s,"amber"));
    if(townFirst){follow(s,"camp");s.camp=true;}
    const toRidge=follow(s,"rack");
    assert.equal(toRidge[0].site,townFirst?"camp":"kilnMouth");
    assert.doesNotMatch(I.current(s).text,/练习场/);
    assert.ok(J.investigate(s,"inspect"));
    follow(s,"lantern");assert.match(I.current(s).clue,/东南/);
    assert.ok(J.investigate(s,"south"));
    assert.equal(follow(s,"beacon")[0].action,"cross");
    assert.ok(G.canBeacon(s));
  }
});
test("取第二枚徽章途中选择最近的渡船，跨图保留巡堤簿与半程钟谱，通关能返航",()=>{
  let s=start();s.camp=s.badge=true;s.chapters.ridge=2;s.expedition.ridge=3;
  assert.equal(I.route(s,"saltport","shipGuild")[0].site,"lab");
  s.pos=at("coast","beacon");
  const outward=follow(s,"shipGuild");
  assert.deepEqual(outward.map(x=>x.site),["beacon","dock","shipGuild"]);
  assert.ok(J.doErrand(s,"inspect"));
  follow(s,"tidePost");assert.ok(J.doErrand(s,"inspect"));
  follow(s,"bellNiche");assert.match(I.current(s).clue,/回声低/);
  assert.ok(J.doErrand(s,"low"));
  follow(s,"gauge");assert.ok(J.investigate(s,"inspect"));
  follow(s,"gong");assert.ok(J.investigate(s,"short"));
  s=G.loadSave(structuredClone(s));
  assert.match(I.current(s).text,/1 声短钟/);assert.match(I.current(s).clue,/两促一延/);
  assert.ok(J.investigate(s,"short"));assert.match(I.current(s).text,/2 声短钟/);
  assert.ok(J.investigate(s,"long"));
  follow(s,"pool");assert.ok(T.tallGrass(s.pos,s.region));
  s.caught.push("chimingconch");
  follow(s,"dome");assert.ok(G.canDuel(s));
  s.secondBadge=true;
  const returnTrip=follow(s,"beacon");
  assert.equal(returnTrip[0].site,"dock");
  assert.equal(returnTrip[0].action,"sail");assert.match(I.current(s).title,/远域/);
});
test("旧存档已开始风向调查时保留进度，战时、无效目的地和未出发时不导航",()=>{
  const old=start();old.camp=true;old.chapters.ridge=1;delete old.expedition;
  const s=G.loadSave(old);
  follow(s,"lantern");assert.match(I.current(s).clue,/东南/);
  assert.deepEqual(I.route(s,"coast","missing"),[]);
  assert.deepEqual(I.route(s,"missing","lab"),[]);
  assert.deepEqual(I.route(G.fresh(),"coast","lab"),[]);
  assert.ok(G.encounter(s,"wild",()=>.5));
  assert.deepEqual(I.route(s,"ridge","lantern"),[]);
});

test("会武手记指向下一个未得印的擂主，集齐后给出复战提示",()=>{
  const s=start();
  s.badge=s.secondBadge=true;
  s.challengeWins=[0,1,3];
  assert.match(I.current(s).text,/渡海客北溟/);
  s.challengeWins=Array.from({length:10},(_,i)=>i);
  assert.match(I.current(s).text,/复战/);
});
