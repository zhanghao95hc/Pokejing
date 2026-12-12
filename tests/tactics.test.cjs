"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const G=require("../game"),C=require("../catalog");
const fixed=()=>.45;
function unit(kind,level,...skills){
  const m=G.makeMon(kind,level,fixed);
  if(skills.length)m.skills=skills.map(id=>({id,pp:C.moves[id][4]}));
  return m;
}
function start(...party){
  const s=G.fresh();G.start(s,"moss",fixed);
  s.party=party;s.badge=true;
  if(party.length>1)assert.ok(G.startPair(s,fixed));
  else assert.ok(G.encounter(s,"camp",fixed));
  return s;
}

test("伤害预估与实际非要害攻击共用攻防、携带物、天气和分段取整，且不更改战况",()=>{
  for(const move of ["tideclaw","rainwake","twinrill","seagate","pearljet"]){
    const m=unit("tide",12,move),t=unit("stone",48,"call");
    const s=start(m),b=s.battle;
    b.rivals=[t];b.weather="rain";b.weatherTurns=3;m.held="lens";m.status="burn";
    Object.assign(b.playerStage,{attack:2,special:1,speed:6});
    Object.assign(b.foeStage,{guard:2,resist:3});
    const copy=structuredClone(s);
    const range=G.previewMove(m,move,t,b,b.playerStage,b.foeStage);
    assert.deepEqual(s,copy);assert.ok(range.max>=range.min&&range.min>0);
    const events=[];assert.ok(G.act(s,"move",move,fixed,events));
    const hits=events.filter(e=>e.source.key==="ally0").flatMap(e=>e.hits);
    assert.equal(hits.length,move==="twinrill"?2:1);
    const lost=hits.reduce((n,h)=>n+h.before.hp-h.after.hp,0);
    assert.ok(lost>=range.min&&lost<=range.max,move);
  }
});
test("变化招无直接伤害，训练师避免向蓄流目标送电，双属性副属性也免疫相应异常",()=>{
  const a=unit("spark",16,"shelter"),s=start(a);
  const enemy=s.battle.rivals[0]=unit("spark",12,"jolt","bump");
  assert.deepEqual(G.previewMove(enemy,"jolt",a,s.battle),{min:0,max:0,absorbed:true});
  assert.deepEqual(G.previewMove(enemy,"coilbreath",a,s.battle),{min:0,max:0,absorbed:false});
  const events=[];G.act(s,"move","shelter",fixed,events);
  assert.equal(events.find(e=>e.source.key==="foe0").move,"bump");
  for(const [target,move] of [["snail","jolt"],["ochresnake","cinder"]]){
    const duel=start(unit("moss",8,move)),t=duel.battle.rivals[0]=unit(target,32,"shelter");
    assert.ok(G.act(duel,"move",move,()=>.13));assert.equal(t.status,"");
  }
});
test("双打选招评估真实守备等级、双目标衰减和吸收回血，不把群攻当成单次满额攻击",()=>{
  const m=unit("spark",17,"thundernet","jolt","bump"),s=start(m,unit("tide",17));
  const b=s.battle,absorber=b.rivals[0]=unit("spark",40),t=b.rivals[1]=unit("stone",40);
  absorber.hp=8;
  const score=(id,target)=>G.moveScore(m,id,target,b,b.modA[0]);
  assert.ok(score("jolt",absorber)<score("bump",absorber));
  assert.equal(score("thundernet",absorber),score("thundernet",t));
  assert.ok(score("thundernet",t)<score("bump",t));
  const initial=score("bump",t);b.modF[1].guard=4;assert.ok(score("bump",t)<initial);
  const normal=G.previewMove(m,"thundernet",t,b,b.modA[0],b.modF[1]);
  const split=G.previewMove(m,"thundernet",t,b,b.modA[0],b.modF[1],.75);
  assert.ok(split.max<normal.max);
});
test("双打训练师仅余雷电招时可绕过蓄流，指向另一名场上伙伴",()=>{
  const s=start(unit("spark",25,"shelter"),unit("moss",25,"shelter"));
  const b=s.battle;b.rivals=[unit("spark",10,"jolt"),unit("stone",10,"shelter")];
  const events=[];
  assert.ok(G.pairRound(s,[{move:"shelter",target:0},{move:"shelter",target:1}],()=>.1,events));
  assert.equal(events.find(e=>e.move==="jolt").hits[0].before.key,"ally1");
});
test("双打左侧倒下时替补接管同一位置，右侧伙伴保留能力与指令位置",()=>{
  const s=start(unit("moss",5,"shelter"),unit("tide",7,"shelter"),unit("wind",7));
  s.party[0].hp=1;s.party[0].status="burn";
  for(const t of s.battle.rivals){t.status="sleep";t.sleep=1;}
  assert.ok(G.pairRound(s,[{move:"shelter",target:0},{move:"shelter",target:1}],fixed));
  assert.deepEqual(s.battle.allies,[2,1]);
  assert.equal(s.battle.modA[1].guard,1);assert.equal(s.battle.modA[2].guard,0);
  assert.deepEqual(G.loadSave(structuredClone(s)).battle.allies,[2,1]);
});
test("末回合击倒双方、我方又因异常倒下时，场外候补不补位，不分摊经验和努力值",()=>{
  const bench=unit("tide",6),s=start(unit("moss",5,"bump"),unit("sail",16,"swell"),bench);
  s.party[0].hp=1;s.party[0].status="poison";
  for(const t of s.battle.rivals){t.hp=1;t.status="sleep";t.sleep=1;}
  const before=structuredClone(bench);
  assert.ok(G.pairRound(s,[{move:"bump",target:0},{move:"swell",target:1}],fixed));
  assert.equal(s.battle.result,"win");assert.deepEqual(bench,before);
  assert.deepEqual(s.battle.participants,[0,1]);assert.ok(!s.battle.lines.some(l=>l.includes("接替出战")));
  assert.ok(G.valid(s));
});
