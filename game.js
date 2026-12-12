"use strict";

const MistGame = (() => {
  const C=typeof MistCatalog!=="undefined"?MistCatalog:require("./catalog.js");
  const T=typeof MistTrail!=="undefined"?MistTrail:require("./trail.js");
  const F=typeof FieldRules!=="undefined"?FieldRules:require("./field-rules.js");
  const invites=typeof MistInvitations!=="undefined"?MistInvitations:require("./invitations.js");
  const chapters=typeof MistChapters!=="undefined"?MistChapters:require("./chapters.js");
  const {species,moves,matchup}=C;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const name=m=>species[m.kind].name;
  const threshold=level=>18+level*4;
  const stat=F.stat;
  function makeMon(kind,level,rng=Math.random) {
    const mon={kind,level,iv:Array.from({length:6},()=>Math.floor(rng()*32)),nature:Math.floor(rng()*25),xp:0,hp:0,status:"",skills:[]};
    F.ensureMon(mon);
    const available=F.levelPath(kind).filter(e=>e.level<=level).map(e=>e.id);
    const core=species[kind].moves.slice(0,2);
    const slots=level>=7?4:3,remaining=available.filter(id=>!core.includes(id));
    mon.skills=core.concat(remaining.slice(-(slots-core.length))).map(id=>({id,pp:moves[id][4]}));
    mon.hp=stat(mon,0);
    return mon;
  }
  function fresh() {
    return {version:2,starter:null,party:[],box:[],seen:[],caught:[],supply:{bells:6,salves:3,...F.restock()},coins:70,region:"coast",chapters:chapters.fresh(),expedition:chapters.expedition(),rod:false,secondBadge:false,pos:{...T.spawn},camp:false,badge:false,steps:0,battle:null,notice:"",sound:false,grace:4};
  }
  function record(list,kind) {if(!list.includes(kind)) list.push(kind);}
  function start(s,kind,rng=Math.random) {
    if(s.starter || !C.starters.includes(kind)) return false;
    s.starter=kind;s.party.push(makeMon(kind,5,rng));s.seen.push(kind);s.caught.push(kind);
    s.notice="北边练习场的青禾在等你。研究站外通往灯匠镇，桑婆的灯纸作坊正在找帮手。";
    return true;
  }
  function restore(s) {
    for(const mon of s.party) {mon.hp=stat(mon,0);mon.status="";for(const sk of mon.skills) sk.pp=moves[sk.id][4];}
    s.supply.bells=Math.max(s.supply.bells,6);s.supply.salves=Math.max(s.supply.salves,3);
  }
  function evolveReady(mon,lines,transitions){
    while(C.evolutions[mon.kind]&&mon.level>=C.evolutionLevels[mon.kind]){
      const from=mon.kind,oldMax=stat(mon,0);
      mon.kind=C.evolutions[from];
      if(mon.hp>0)mon.hp+=stat(mon,0)-oldMax;
      transitions.push(from);
      lines.push(species[from].name+"进化为"+name(mon)+"！");
    }
  }
  const naturalMoves=m=>F.levelPath(m.kind).filter(e=>e.level<=m.level).map(e=>e.id);
  function learnGrowth(mon,before,lines){
    for(const id of naturalMoves(mon)){
      if(before.has(id)||mon.skills.some(sk=>sk.id===id)||mon.offers?.includes(id))continue;
      if(mon.skills.length<4){F.equipSkill(mon,id,mon.skills.length);lines.push(name(mon)+"领悟了「"+moves[id][0]+"」。");}
      else{(mon.offers??=[]).push(id);lines.push(name(mon)+"可学习「"+moves[id][0]+"」，战后可选择替换。");}
    }
  }
  function resolveOffer(s,index,slot){
    const m=s.party[index],id=m?.offers?.[0];if(s.battle||!id)return false;
    if(slot!==-1&&!m.skills.some(sk=>sk.id===id)&&!F.equipSkill(m,id,slot))return false;
    m.offers.shift();if(!m.offers.length)delete m.offers;
    return true;
  }
  function gain(mon,amount,lines){
    const transitions=[];
    const before=new Set(naturalMoves(mon));evolveReady(mon,lines,transitions);learnGrowth(mon,before,lines);
    if(mon.level>=50)return transitions;
    mon.xp+=amount;
    lines.push(name(mon)+"获得 "+amount+" 点经验。");
    while(mon.xp>=threshold(mon.level)&&mon.level<50){
      const previous=new Set(naturalMoves(mon)),oldMax=stat(mon,0);
      mon.xp-=threshold(mon.level);mon.level++;
      if(mon.hp>0)mon.hp+=stat(mon,0)-oldMax;
      lines.push(name(mon)+"升至 Lv."+mon.level+"！");
      evolveReady(mon,lines,transitions);
      learnGrowth(mon,previous,lines);
    }
    if(mon.level===50)mon.xp=0;
    return transitions;
  }
  function recordGrowth(s,mon,transitions){
    for(const kind of [...transitions,mon.kind]){
      record(s.caught,kind);record(s.seen,kind);
    }
    if(transitions.length)(s.pendingEvolutions??=[]).push(...transitions);
  }
  function awardExperience(s,index,amount){
    const mon=s.party[index];
    const transitions=gain(mon,amount,s.battle.lines);
    recordGrowth(s,mon,transitions);
  }
  function evolvePartner(s,index){
    const mon=s.party[index];
    if(s.battle||!mon)return false;
    const transitions=[],lines=[];
    const before=new Set(naturalMoves(mon));evolveReady(mon,lines,transitions);learnGrowth(mon,before,lines);
    if(!transitions.length)return false;
    recordGrowth(s,mon,transitions);
    s.notice=lines.join(" ");return true;
  }
  const stages=()=>({attack:0,guard:0,speed:0,special:0});
  const localKinds=["crab","moth","snail","fry","kui","otter"];
  function sail(s){
    if(!s.badge||s.battle)return false;
    const site=T.near(s.pos,s.region);
    if(s.region==="cove"&&site==="dock"){s.region="coast";s.pos={...T.spawn};}
    else if(s.region==="coast"&&["lab","beacon"].includes(site)){s.region="cove";s.pos=T.toGrid(T.coveSites.dock.at);}
    else return false;
    s.grace=5;s.notice=s.region==="cove"?"盐镜湾到了。先去渔舍借一根钓竿，或到浅滩寻找本地伙伴。":"渡船回到了雾岬研究站。";return true;
  }
  function canBeacon(s){return s.badge||(s.camp&&s.chapters.ridge===2);}
  function hasLocal(s){return s.caught.some(k=>localKinds.includes(C.familyOf[k]?.[0]));}
  function canDuel(s){return s.badge&&s.region==="cove"&&(s.secondBadge||s.chapters.marsh===2&&hasLocal(s));}
  const trainers={
    courier:{name:"驿骑阿栩",region:"bambooRoad",team:[["wind",6],["twig",7]],reward:28},
    warden:{name:"巡堤人阿苇",region:"saltRoad",team:[["crab",10],["snail",11]],reward:46}
  };
  function trainerName(mode){return trainers[mode]?.name||({camp:"巡林员青禾",dome:"领航员汐弦",beacon:"守灯人岑川"}[mode]);}
  function wildHabitat(s,fish,track){
    if(T.areas[s.region].wild)return T.areas[s.region].wild;
    if(track==="nest")return ["twig","tuft","tuft"];
    if(track==="inlet")return ["fry","otter","otter"];
    if(s.region==="ridge")return s.pos.x>=34?["ape","ape","twig","tuft"]:["twig","twig","ape","tuft"];
    if(s.region==="marsh")return s.pos.x>=37?["kui","kui","fry","otter"]:["fry","fry","otter","kui"];
    if(s.region==="cove")return fish?["snail","snail","tide","crab"]:["crab","moth","moth","wind"];
    const coast=["wind","stone","spark"];return s.badge?[...coast,...C.starters]:coast;
  }
  function encounter(s,mode,rng=Math.random) {
    const track=mode==="nest"||mode==="inlet"?mode:null;
    if(track){if(T.near(s.pos,s.region)!==track)return false;mode="wild";}
    const trainer=Object.hasOwn(trainers,mode)?trainers[mode]:null;
    if(trainer&&(trainer.region!==s.region||T.near(s.pos,s.region)!==mode||s.expedition.trained.includes(mode)))return false;
    if(mode==="wild"&&!T.grassCells(s.region).length)return false;
    if(!s.starter||s.battle||(!trainer&&!["wild","fish","camp","beacon","dome"].includes(mode))||mode==="beacon"&&!canBeacon(s)||
      mode==="fish"&&(!s.rod||s.region!=="cove")||mode==="dome"&&!canDuel(s)) return false;
    const fish=mode==="fish";if(fish)mode="wild";
    const pool=wildHabitat(s,fish,track);
    const base=T.areas[s.region].level??{coast:3,ridge:5,cove:7,marsh:8}[s.region];
    const rivals=trainer?trainer.team.map(([kind,level])=>makeMon(kind,level,rng)):mode==="wild"?[makeMon(pool[Math.floor(rng()*pool.length)],base+Math.floor(rng()*(s.badge?5:3)),rng)]:
      mode==="camp"?[makeMon("spark",5,rng)]:mode==="dome"?[makeMon("crab",10,rng),makeMon("snail",12,rng),makeMon("glider",14,rng)]:[makeMon("twig",6,rng),makeMon("stone",7,rng)];
    if(mode==="dome")rivals[2].held="berry";
    const intro=mode==="wild"?(fish?"浮标沉了下去，钓起了":track?"沿着踪迹，你遇见了":"草叶一动，出现了")+name(rivals[0])+"！":trainerName(mode)+"派出了"+name(rivals[0])+"。";
    return beginSingle(s,mode,rivals,fish?"water":mode!=="wild"?"trainer":["cove","marsh","saltRoad"].includes(s.region)?"water":"grass",intro);
  }
  function startChallenge(s,index,rng=Math.random){
    if(!invites.ready(s))return false;
    const card=invites.preview(s,index);
    if(!card)return false;
    const rivals=card.team.map(({kind,level})=>makeMon(kind,level,rng));
    rivals[2].held="berry";
    if(!beginSingle(s,"challenge",rivals,"trainer",card.name+"派出了"+name(rivals[0])+"。"))return false;
    Object.assign(s.battle,{challenge:index,weather:card.weather,weatherTurns:card.weather==="clear"?0:5});
    return true;
  }
  function beginSingle(s,mode,rivals,entry,intro){
    const lead=s.party.findIndex(m=>m.hp>0);
    if(lead<0) return false;
    s.battle={entry,mode,rivals,foe:0,lead,round:1,playerStage:stages(),foeStage:stages(),participants:[lead],lines:[intro],history:[intro],result:null,...F.initialWeather(s)};
    record(s.seen,rivals[0].kind);return true;
  }
  const factor=n=>n>=0?(2+n)/2:2/(2-n);
  function speed(m,mods,b){
    const ability=F.ability(m);
    const bonus=ability==="swift"&&b.weather==="rain"?2:ability==="breeze"&&b.weather!=="rain"?1.25:1;
    return stat(m,5)*factor(mods.speed)*(m.status==="para"?.25:1)*bonus;
  }
  const absorbs=(t,id)=>moves[id][2]>0&&moves[id][1]==="volt"&&F.ability(t)==="coil";
  function damageBase(a,id,t,b,am,tm,spread,crit){
    const [,type,power,,,category,effect]=moves[id];
    const phys=category==="physical";
    const atkStage=(phys?am.attack:am.special)||0;
    const defStage=effect==="breach"?0:(phys?tm.guard:tm.resist)||0;
    const offense=stat(a,phys?1:3)*factor(crit?Math.max(0,atkStage):atkStage)*(phys&&a.status==="burn"?.5:1);
    const defense=stat(t,phys?2:4)*factor(crit?Math.min(0,defStage):defStage);
    const own=C.affinity(a.kind).includes(type);
    const surge=a.hp<=stat(a,0)/3&&({roots:"leaf",ember:"fire",tide:"water"}[F.ability(a)]===type);
    const empowered=(effect==="rainbound"&&b.weather==="rain")||(effect==="sunbound"&&b.weather==="sun")||
      (effect==="punish"&&t.status)||(effect==="comeback"&&a.hp<=stat(a,0)/2);
    return ((2+a.level*.4)*power*(empowered?1.5:1)*offense/(50*defense)+2)*
      (own?1.5:1)*(own&&a.held==="lens"?1.1:1)*(surge?1.5:1)*F.weatherPower(b,type)*
      C.effectiveness(type,t.kind)*spread*(crit?2:1);
  }
  const hitDamage=(base,roll)=>Math.max(1,Math.floor(base*roll));
  function previewMove(m,id,target,b,am={},tm={},spread=1){
    const absorbed=absorbs(target,id);
    if(!moves[id][2]||absorbed)return {min:0,max:0,absorbed};
    const base=damageBase(m,id,target,b,am,tm,spread,false);
    const strikes=moves[id][6]==="twice"?2:1;
    return {min:hitDamage(base,.85)*strikes,max:hitDamage(base,1)*strikes,absorbed};
  }
  function supportScore(m,effect,target,b,mods){
    const hp=stat(m,0);
    switch(effect){
      case "heal":return m.hp<hp*.55?Math.floor(hp/2):0;
      case "cleanse":return m.status?hp*.36:0;
      case "sleep":return target.status?0:hp*.24;
      case "rain":case "sun":return b.weather===effect?0:hp*.12;
      case "haste":case "ward":case "guard":case "focus":{
        const key={haste:"speed",ward:"resist",guard:"guard",focus:"special"}[effect];
        return (mods[key]||0)<2?hp*.10:0;
      }
      case "protect":return mods.protectChain?0:hp*.06;
      default:return hp*.05;
    }
  }
  function moveScore(m,id,target,b,mods={},defenders){
    const [,,power,accuracy,,,effect]=moves[id];
    if(!power)return supportScore(m,effect,target,b,mods);
    // Player-side recommendations use the rival seats. Trainers supply their
    // actual opposing seats, including any non-contiguous party indices.
    const side=defenders??(b.rivals||[target]).map((mon,i)=>({mon,mods:b.modF?.[i]??b.foeStage}));
    const hits=effect==="spread"&&b.mode==="pair"?side.filter(d=>d.mon.hp>0):
      [{mon:target,mods:side.find(d=>d.mon===target)?.mods}];
    const chance=accuracy/100;
    let score=0;
    for(const d of hits){
      const t=d.mon,range=previewMove(m,id,t,b,mods,d.mods,hits.length>1?.75:1);
      if(range.absorbed){
        score-=Math.max(1,Math.min(stat(t,0)-t.hp,Math.floor(stat(t,0)/4)));
        continue;
      }
      const average=(range.min+range.max)/2;
      const hit=effect==="twice"?average/2:average;
      score+=Math.min(t.hp,hit)*chance;
      if(effect==="twice")score+=Math.min(Math.max(0,t.hp-hit),hit)*chance*chance;
      // Removing an opponent's next turn is valuable even at just one HP.
      if(range.min>=t.hp)score+=stat(m,0)*.32*chance;
    }
    return effect==="recoil"?score*.85:score;
  }
  function chooseAI(m,rng,target,b,mods,defenders) {
    const usable=availableMoves(m);
    if(b.mode!=="wild"){
      const ranked=usable.map(id=>({id,score:moveScore(m,id,target,b,mods,defenders)*(.9+.2*rng())}));
      return ranked.sort((a,c)=>c.score-a.score)[0].id;
    }
    const options=usable.filter(id=>!absorbs(target,id));
    if(!options.length)return usable[0];
    const attacks=options.filter(id=>moves[id][1]!=="plain"&&moves[id][2]>0);
    const pool=attacks.length&&rng()<.64?attacks:options;
    return pool[Math.floor(rng()*pool.length)];
  }
  const priority=id=>moves[id][6]==="protect"?3:moves[id][6]==="quick"?1:0;
  function beforeMove(a,id,am,lines,rng) {
    if(id!=="veil")am.protectChain=0;
    if(a.status==="sleep"){
      if(a.sleep>0){a.sleep--;lines.push(name(a)+"正在熟睡。");return false;}
      a.status="";lines.push(name(a)+"醒来了。");
    }
    if(a.status==="para"&&rng()<.25) {lines.push(name(a)+"被麻痹打断了动作。");return false;}
    const sk=a.skills.find(k=>k.id===id);
    if(sk) sk.pp--;
    return true;
  }
  function resolveHit(a,t,id,am,tm,b,rng,spread=1) {
    const lines=b.lines;
    const [title,type,power,accuracy,,,effect]=moves[id];
    const prefix=name(a)+"使出「"+title+"」";
    if(tm.shield&&(power||effect==="sleep"||effect==="weaken")){lines.push(name(t)+"的护幕挡住了「"+title+"」。");return "blocked";}
    if(rng()*100>=accuracy) {lines.push(prefix+"，被躲开了。");return "miss";}
    if(!power) {
      if(effect==="protect"){
        const chain=am.protectChain||0;am.shield=chain===0||rng()<.5**chain;am.protectChain=am.shield?chain+1:0;
        lines.push(prefix+(am.shield?"，本回合获得保护。":"，连续展开护幕失败。"));
      }else if(effect==="rain"||effect==="sun"){b.weather=effect;b.weatherTurns=5;lines.push(prefix+"，场地转为"+F.weatherNames[effect]+"。");}
      else if(effect==="sleep"){if(t.status)lines.push(prefix+"，对手已有异常状态。");else{t.status="sleep";t.sleep=1+Math.floor(rng()*3);lines.push(prefix+"，"+name(t)+"睡着了。");F.triggerHeld(t,lines);}}
      else if(effect==="heal"){
        const old=a.hp;a.hp=Math.min(stat(a,0),a.hp+Math.floor(stat(a,0)/2));lines.push(prefix+"，恢复 "+(a.hp-old)+" 点体力。");
      }else if(effect==="cleanse"){a.status="";a.sleep=0;lines.push(prefix+"，洗去了身上的异常。");}
      else if(effect==="ward"||effect==="haste"){
        const key=effect==="ward"?"resist":"speed";am[key]=clamp((am[key]||0)+1,-6,6);
        lines.push(prefix+(effect==="ward"?"，特防":"，速度")+"升至 "+am[key]+" 级。");
      }else if(effect==="focus"){am.special=clamp((am.special||0)+1,-6,6);lines.push(prefix+"，特攻提高了。");}
      else if(effect==="guard") {
        const old=am.guard;am.guard=clamp(old+1,-6,6);
        lines.push(prefix+(old===am.guard?"，防御已经到顶。":"，防御提高了。"));
      } else {
        const old=tm.attack;tm.attack=clamp(old-1,-6,6);
        lines.push(prefix+(old===tm.attack?"，对手的攻击已到下限。":"，对手的攻击下降了。"));
      }
      return effect==="protect"&&!am.shield?"failed":"status";
    }
    if(absorbs(t,id)){
      t.hp=Math.min(stat(t,0),t.hp+Math.max(1,Math.floor(stat(t,0)/4)));
      lines.push(prefix+"，"+name(t)+"以蓄流吸收了电能。");return "absorb";
    }
    const mult=C.effectiveness(type,t.kind);
    const crit=rng()<(effect==="keen"?1/4:1/16)&&F.ability(t)!=="shell";
    const damage=hitDamage(damageBase(a,id,t,b,am,tm,spread,crit),.85+.15*rng());
    const lost=Math.min(t.hp,damage); t.hp-=lost;
    lines.push(prefix+"，造成 "+lost+" 点伤害。"+(mult>1?"属性克制！":mult<1?"效果较弱。":"")+(crit?"命中要害！":""));
    if(effect==="drain"){a.hp=Math.min(stat(a,0),a.hp+Math.max(1,Math.floor(lost/2)));lines.push(name(a)+"汲取露水恢复了体力。");}
    if(effect==="recoil"){
      const recoil=Math.min(a.hp,Math.max(1,Math.floor(stat(a,0)/6)));
      a.hp-=recoil;lines.push(name(a)+"受到 "+recoil+" 点反冲伤害。");
      F.triggerHeld(a,lines);
    }
    if(t.hp<=0) return "hit";
    if(effect==="slow"&&rng()<.4) {tm.speed=clamp(tm.speed-1,-6,6);lines.push(name(t)+"的速度下降了。");}
    if(!t.status && effect==="burn" && !C.affinity(t.kind).includes("fire") && rng()<.18){t.status="burn";lines.push(name(t)+"陷入灼伤。");}
    if(!t.status && effect==="para" && !C.affinity(t.kind).includes("volt") && rng()<.22){t.status="para";lines.push(name(t)+"陷入麻痹。");}
    if(!t.status&&effect==="poison"&&rng()<.35){t.status="poison";lines.push(name(t)+"中毒了。");}
    F.triggerHeld(t,lines);F.triggerHeld(a,lines);
    return "hit";
  }
  const seat=(key,mon,mods)=>({key,mon,mods});
  function snapshot({key,mon}){
    return {key,kind:mon.kind,hp:mon.hp,max:stat(mon,0),level:mon.level,status:mon.status};
  }
  function attack(source,targets,id,b,rng,events){
    if(!beforeMove(source.mon,id,source.mods,b.lines,rng))return;
    const repeats=moves[id][6]==="twice"?2:1;
    for(let strike=0;strike<repeats;strike++){
      const event=events&&{move:id,source:snapshot(source),hits:[]};
      let landed=false;
      for(const target of targets){
        if(!target.mon.hp)continue;
        const before=event&&snapshot(target);
        const outcome=resolveHit(source.mon,target.mon,id,source.mods,target.mods,b,rng,targets.length>1?.75:1);
        if(event)event.hits.push({before,after:snapshot(target),outcome});
        if(outcome==="hit")landed=true;
      }
      if(event&&event.hits.length){event.after=snapshot(source);events.push(event);}
      if(!landed||!source.mon.hp||targets.every(t=>!t.mon.hp))break;
    }
  }
  function exchange(s,index) {
    const b=s.battle;
    b.lead=index;b.playerStage=stages();record(b.participants,index);
    b.lines.push("Levi 派出了"+name(s.party[index])+"。");
  }
  function finishRound(s) {
    const b=s.battle,enemy=b.rivals[b.foe];
    if(enemy.hp<=0) {
      b.lines.push(name(enemy)+"失去了战斗能力。");
      const living=b.participants.filter(i=>s.party[i].hp>0);
      for(const i of living) {
        F.growth(s.party[i],enemy);
        awardExperience(s,i,Math.ceil((enemy.level*(b.mode==="wild"?7:11)+6)/living.length));
      }
    }
    if(!s.party.some(m=>m.hp>0)) {
      b.result="loss";b.lines.push("伙伴们需要休息。回补给点为全队恢复体力。");return;
    }
    if(enemy.hp<=0) {
      if(b.foe+1<b.rivals.length) {
        b.foe++;b.foeStage=stages();b.participants=[b.lead];record(s.seen,b.rivals[b.foe].kind);
        b.lines.push((b.mode==="challenge"?invites.hosts[b.challenge].name:trainerName(b.mode))+"派出了"+name(b.rivals[b.foe])+"！");
      } else {
        b.result="win";
        if(trainers[b.mode])record(s.expedition.trained,b.mode);
        const reward=b.mode==="challenge"?invites.reward(s,b.challenge,b.lines):trainers[b.mode]?.reward??{wild:6,camp:24,beacon:40,dome:75}[b.mode];s.coins+=reward;b.lines.push("获得 "+reward+" 枚潮币。");
        if(b.mode==="camp"&&!s.camp) {s.camp=true;s.supply.salves+=2;b.lines.push("青禾交给你两份药膏，解开练习场的栈门：「海上少了一点灯火。上栖风岭听听风，我在岸边接船。」");}
        if(b.mode==="beacon"&&!s.badge) {s.badge=true;b.lines.push("获得潮光徽章！灯台与研究站开通了前往盐镜湾的航线。");}
        if(b.mode==="dome"&&!s.secondBadge){s.secondBadge=true;b.lines.push("汐弦将镜潮徽章压在那张拓片上：「让船找到归路的人，也该在这张海图上留个名字。」");}
        return;
      }
    }
    if(!s.party[b.lead].hp) b.lines.push("请选择下一位出战伙伴。");
    b.round++;
  }
  function act(s,action,arg,rng=Math.random,events) {
    const b=s.battle;if(!b||b.result||b.mode==="pair") return false;
    let ally=s.party[b.lead];const foe=b.rivals[b.foe],forced=ally.hp<=0;
    if(forced && action!=="switch") return false;
    if(action==="switch"&&(!s.party[arg]?.hp||b.lead===arg)) return false;
    if(action==="move" && !(arg==="strain"?!ally.skills.some(sk=>sk.pp>0):ally.skills.some(sk=>sk.id===arg&&sk.pp>0))) return false;
    if(action==="salve" && (!s.supply.salves||ally.hp===stat(ally,0))) return false;
    if(action==="tonic"&&(!s.supply.tonic||!ally.status))return false;
    if(action==="bell" && (b.mode!=="wild"||!s.supply.bells)) return false;
    if(action==="run" && b.mode!=="wild") return false;
    if(!["move","switch","salve","tonic","bell","run"].includes(action)) return false;
    b.lines=[];
    b.playerStage.shield=false;b.foeStage.shield=false;
    if(action!=="move")b.playerStage.protectChain=0;
    if(action==="switch") {exchange(s,arg);ally=s.party[arg];}
    if(action==="salve") {s.supply.salves--;const old=ally.hp;ally.hp=Math.min(stat(ally,0),old+22);b.lines.push("使用药膏，"+name(ally)+"恢复 "+(ally.hp-old)+" 点体力。");}
    if(action==="tonic"){F.use(s,"tonic",b.lead);b.lines.push("清醒露解除了"+name(ally)+"的异常状态。");}
    if(action==="run"){
      b.attempts=(b.attempts||0)+1;
      const ours=speed(ally,b.playerStage,b),theirs=speed(foe,b.foeStage,b);
      if(ours>=theirs||ally.level>foe.level||rng()<ours/(2*theirs)+b.attempts*.16){b.result="run";b.lines.push("Levi 带着伙伴离开了草丛。");}
      else b.lines.push("野生伙伴拦住了去路，下次撤退会更容易。");
    }
    if(action==="bell") {
      s.supply.bells--;const statusBonus=foe.status ? .12 : 0;
      const chance=clamp(.25+.69*(1-foe.hp/stat(foe,0))+statusBonus,.2,.97);
      let shakes=0;while(shakes<3&&rng()<Math.cbrt(chance))shakes++;
      events?.push({type:"bell",target:snapshot(seat("foe0",foe,b.foeStage)),shakes});
      b.lines.push(["结缘铃晃了晃。","一声铃响。","两声铃响……","三声铃响！"][shakes]);
      if(shakes===3) {
        const full=s.party.length>=6;(full?s.box:s.party).push(foe);record(s.caught,foe.kind);
        b.result="caught";b.lines.push("结缘铃响了！"+name(foe)+(full?"已在研究站寄养。":"加入了队伍。"));
      } else b.lines.push("铃声消散了。削弱对手后再试一次。");
    }
    if(!b.result&&!forced) {
      const playerSeat=seat("ally0",ally,b.playerStage),foeSeat=seat("foe0",foe,b.foeStage);
      const ai=chooseAI(foe,rng,ally,b,b.foeStage,[playerSeat]),opponent=()=>attack(foeSeat,[playerSeat],ai,b,rng,events);
      if(action==="move") {
        const orderPriority=priority(arg)-priority(ai);
        const diff=speed(ally,b.playerStage,b)-speed(foe,b.foeStage,b);
        const first=orderPriority?orderPriority>0:(diff?diff>0:rng()<.5);
        const player=()=>attack(playerSeat,[foeSeat],arg,b,rng,events);
        const order=first?[player,opponent]:[opponent,player];
        for(const fn of order) if(ally.hp>0&&foe.hp>0) fn();
      } else opponent();
      for(const m of [ally,foe])F.residual(m,b.lines);
      F.endWeather(b);
      finishRound(s);
    }
    b.history=b.history.concat(b.lines).slice(-80);return true;
  }
  function startPair(s,rng=Math.random) {
    if(!s.badge||s.battle) return false;
    const allies=s.party.map((m,i)=>m.hp>0?i:-1).filter(i=>i>=0).slice(0,2);
    if(allies.length<2) return false;
    const rivals=[makeMon("spark",7,rng),makeMon("tide",8,rng)];
    const intro="青禾与岑川并肩迎战。为两位出战伙伴分别选择招式与目标。";
    s.battle={entry:"pair",mode:"pair",allies,rivals,round:1,modA:s.party.map(stages),modF:rivals.map(stages),
      participants:[...allies],lines:[intro],history:[intro],result:null,...F.initialWeather(s)};
    for(const m of rivals) record(s.seen,m.kind);
    return true;
  }
  function availableMoves(m) {
    const list=m.skills.filter(sk=>sk.pp>0).map(sk=>sk.id);
    return list.length?list:["strain"];
  }
  function pairRound(s,orders,rng=Math.random,events) {
    const b=s.battle;if(!b||b.mode!=="pair"||b.result||!Array.isArray(orders)) return false;
    if(orders.length!==b.allies.length)return false;
    const incoming=new Set(),cost={salves:0,tonic:0};
    for(const [j,o] of orders.entries()){
      if(!o)return false;
      const mon=s.party[b.allies[j]];
      if(o.action==="switch"){
        if(!Number.isInteger(o.to)||!s.party[o.to]?.hp||incoming.has(o.to)||b.allies.includes(o.to))return false;
        incoming.add(o.to);
      }else if(o.action==="salves"||o.action==="tonic"){
        if(++cost[o.action]>s.supply[o.action]||(o.action==="salves"?mon.hp===stat(mon,0):!mon.status))return false;
      }else if(o.action||!availableMoves(mon).includes(o.move)||!b.rivals[o.target]?.hp)return false;
    }
    b.lines=[];
    const turns=[],replacements=new Map();
    function schedule(isAlly,index,move,target) {
      const actor=isAlly?s.party[index]:b.rivals[index],mods=isAlly?b.modA[index]:b.modF[index];
      turns.push({isAlly,index,move,target,actor,mods,quick:priority(move),speed:speed(actor,mods,b),tie:rng()});
    }
    for(const mods of [...b.modA,...b.modF])mods.shield=false;
    orders.forEach((o,j)=>{if(!o.action)schedule(true,b.allies[j],o.move,o.target);else b.modA[b.allies[j]].protectChain=0;});
    const defenders=b.allies.map(i=>({mon:s.party[i],mods:b.modA[i]}));
    b.rivals.forEach((m,i)=>{
      if(!m.hp)return;
      let target=b.allies[Math.floor(rng()*b.allies.length)];
      const chosen=chooseAI(m,rng,s.party[target],b,b.modF[i],defenders);
      if(absorbs(s.party[target],chosen)&&moves[chosen][6]!=="spread"){
        const other=b.allies.find(j=>!absorbs(s.party[j],chosen));
        if(other!==undefined)target=other;
      }
      schedule(false,i,chosen,target);
    });
    orders.forEach((o,j)=>{
      const old=b.allies[j];
      if(o.action==="switch"){
        b.allies[j]=o.to;b.modA[old]=stages();b.modA[o.to]=stages();record(b.participants,o.to);replacements.set(old,o.to);
        b.lines.push(name(s.party[o.to])+"替换"+name(s.party[old])+"出战。");
      }else if(o.action){
        F.use(s,o.action,old);b.lines.push("为"+name(s.party[old])+"使用了"+F.stock[o.action].name+"。");
      }
    });
    turns.sort((a,c)=>c.quick-a.quick||c.speed-a.speed||c.tie-a.tie);
    for(const turn of turns) {
      if(!turn.actor.hp) continue;
      const targets=turn.isAlly?b.rivals:s.party;
      const eligible=turn.isAlly?b.rivals.map((_,i)=>i):b.allies;
      const intended=turn.isAlly?turn.target:(replacements.get(turn.target)??turn.target);
      const target=targets[intended].hp>0?intended:eligible.find(i=>targets[i].hp>0);
      if(target===undefined) continue;
      const hits=moves[turn.move][6]==="spread"?eligible.filter(i=>targets[i].hp>0):[target];
      const source=seat(turn.isAlly?"ally"+b.allies.indexOf(turn.index):"foe"+turn.index,turn.actor,turn.mods);
      const seats=hits.map(i=>turn.isAlly?seat("foe"+i,targets[i],b.modF[i]):seat("ally"+b.allies.indexOf(i),targets[i],b.modA[i]));
      attack(source,seats,turn.move,b,rng,events);
    }
    for(const mon of [...b.allies.map(i=>s.party[i]),...b.rivals]){
      F.residual(mon,b.lines);
    }
    F.endWeather(b);
    if(!s.party.some(m=>m.hp>0)){b.result="loss";b.lines.push("队伍已尽力，回研究站休整吧。");}
    else if(!b.rivals.some(m=>m.hp>0)){
      b.result="win";s.pairWon=true;s.coins+=50;b.lines.push("Levi 赢下了灯台双打交流赛，获得 50 枚潮币！");
      const living=b.participants.filter(i=>s.party[i].hp>0);
      for(const i of living){for(const foe of b.rivals)F.growth(s.party[i],foe);awardExperience(s,i,Math.ceil(160/living.length));}
    } else {
      for(let slot=0;slot<b.allies.length;slot++){
        if(s.party[b.allies[slot]].hp>0)continue;
        const next=s.party.findIndex((m,i)=>m.hp>0&&!b.allies.includes(i));
        if(next<0)break;
        b.allies[slot]=next;b.modA[next]=stages();record(b.participants,next);
        b.lines.push(name(s.party[next])+"接替出战。");
      }
      b.round++;
    }
    b.allies=b.allies.filter(i=>s.party[i].hp>0);
    b.history=b.history.concat(b.lines).slice(-80);return true;
  }
  function leaveBattle(s) {
    const b=s.battle;if(!b?.result) return false;
    s.notice=b.lines.join(" ");
    if(b.result==="loss"){
      restore(s);
      const oldField=["coast","ridge","cove","marsh"].includes(s.region),coastal=T.areas[s.region].chapter===1;
      s.region=oldField?(coastal?"coast":"cove"):(coastal?"lanternTown":"saltport");
      const home={coast:"lab",cove:"hut",lanternTown:"lampInn",saltport:"quayInn"}[s.region];
      s.pos=T.toGrid(T.siteList(s.region)[home].at,s.region);
      s.notice="全队已在"+T.siteList(s.region)[home].name+"恢复。准备好后可以再去挑战。";
    }
    s.grace=5;s.battle=null;return true;
  }
  function step(s,pos,rng=Math.random) {
    if(!s.starter||s.battle||!T.walkable(pos,s.region)||Math.abs(s.pos.x-pos.x)+Math.abs(s.pos.y-pos.y)!==1) return false;
    s.pos=pos;s.steps++;if(s.grace>0) s.grace--;
    else if(T.tallGrass(pos,s.region)&&rng()<.105) encounter(s,"wild",rng);
    return true;
  }
  function valid(s) {
    const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
    const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
    const known=(table,key)=>typeof key==="string"&&Object.hasOwn(table,key);
    const text=v=>typeof v==="string"&&!/[<>]/.test(v);
    const list=(a,check)=>Array.isArray(a)&&a.every(check);
    const unique=(a,check)=>list(a,check)&&new Set(a).size===a.length;
    const skill=k=>object(k)&&known(moves,k.id)&&integer(k.pp,0,moves[k.id][4]);
    const stats=(a,max)=>Array.isArray(a)&&a.length===6&&a.every(n=>integer(n,0,max));
    const mon=m=>object(m)&&known(species,m.kind)&&integer(m.level,1,50)&&
      stats(m.iv,31)&&stats(m.ev,255)&&m.ev.reduce((a,b)=>a+b,0)<=510&&
      integer(m.nature,0,24)&&integer(m.hp,0,stat(m,0))&&integer(m.xp)&&
      (m.status===""||known(F.statusNames,m.status))&&integer(m.sleep,0,3)&&
      (m.held===""||(known(F.stock,m.held)&&F.stock[m.held].hold))&&
      [m.offers,m.remembered].every(a=>a===undefined||unique(a,id=>known(moves,id)))&&
      list(m.skills,skill)&&integer(m.skills.length,1,4)&&new Set(m.skills.map(k=>k.id)).size===m.skills.length;
    if(!object(s)||s.version!==2||!known(T.areas,s.region)||!integer(s.coins)||!integer(s.steps)||!integer(s.grace))return false;
    if(!list(s.party,mon)||s.party.length>6||!list(s.box,mon))return false;
    if(s.starter===null?s.party.length||s.battle:!C.starters.includes(s.starter)||!s.party.length)return false;
    if(!object(s.pos)||!integer(s.pos.x)||!integer(s.pos.y)||!T.walkable(s.pos,s.region))return false;
    if(![s.seen,s.caught].every(a=>list(a,k=>known(species,k))))return false;
    if(!object(s.supply)||!Object.keys(F.stock).every(id=>integer(s.supply[id])))return false;
    if(![s.badge,s.secondBadge,s.camp,s.rod,s.sound].every(flag=>typeof flag==="boolean"))return false;
    if(![s.follow,s.pairWon].every(flag=>flag===undefined||typeof flag==="boolean"))return false;
    if(!text(s.notice)||!chapters.valid(s.chapters)||!chapters.validExpedition(s.expedition))return false;
    if(s.pendingEvolutions!==undefined&&!list(s.pendingEvolutions,k=>known(C.evolutions,k)))return false;
    const invitation=i=>integer(i,0,invites.hosts.length-1);
    if(s.challengeWins!==undefined&&!unique(s.challengeWins,invitation))return false;
    if(s.battle===null)return true;

    const b=s.battle,member=i=>integer(i,0,s.party.length-1);
    const stage=v=>object(v)&&["attack","guard","speed"].every(k=>integer(v[k],-6,6))&&
      ["special","resist"].every(k=>v[k]===undefined||integer(v[k],-6,6))&&
      (v.shield===undefined||typeof v.shield==="boolean")&&(v.protectChain===undefined||integer(v.protectChain));
    if(!object(b)||!integer(b.round,1)||!list(b.lines,text)||!list(b.history,text))return false;
    if(!known(F.weatherNames,b.weather)||!integer(b.weatherTurns,0,5))return false;
    if(b.entry!==undefined&&!["grass","water","trainer","pair"].includes(b.entry))return false;
    if(![null,"win","loss","caught","run"].includes(b.result))return false;
    if((b.result==="caught"||b.result==="run")&&b.mode!=="wild")return false;
    if(!list(b.rivals,mon)||!b.rivals.length||!unique(b.participants,member)||!b.participants.length)return false;
    if(!b.result&&(!b.rivals.some(m=>m.hp)||!s.party.some(m=>m.hp)))return false;
    if(b.mode==="pair"){
      // Terminal rounds can have zero active allies even when a reserve survived.
      return b.rivals.length===2&&unique(b.allies,member)&&integer(b.allies.length,b.result?0:1,2)&&
        b.allies.every(i=>s.party[i].hp>0&&b.participants.includes(i))&&
        list(b.modA,stage)&&b.modA.length===s.party.length&&list(b.modF,stage)&&b.modF.length===2;
    }
    if(b.mode==="challenge"){
      if(!invitation(b.challenge)||b.rivals.length!==3)return false;
    }else if(!known(trainers,b.mode)&&!["camp","beacon","wild","dome"].includes(b.mode))return false;
    return integer(b.foe,0,b.rivals.length-1)&&(!!b.result||b.rivals[b.foe].hp>0)&&
      member(b.lead)&&b.participants.includes(b.lead)&&stage(b.playerStage)&&stage(b.foeStage)&&
      (b.attempts===undefined||integer(b.attempts));
  }
  function loadSave(previous){
    if(!previous||![1,2].includes(previous.version))return null;
    if(previous.battle!=null&&(typeof previous.battle!=="object"||Array.isArray(previous.battle)))return null;
    const s=F.upgrade(previous);
    if(typeof s.region!=="string"||!Object.hasOwn(T.areas,s.region)||!s.pos||
      !Number.isInteger(s.pos.x)||!Number.isInteger(s.pos.y))return null;
    if(s.chapters===undefined)s.chapters=chapters.fresh();
    if(!chapters.valid(s.chapters))return null;
    if(s.expedition===undefined){
      s.expedition=chapters.expedition();
      s.expedition.legacy=Object.keys(chapters.errands).filter(id=>s.chapters[id]>0||s.region===id||(id==="ridge"?s.badge:s.secondBadge));
    }
    if(!T.walkable(s.pos,s.region)){
      const ground=T.nearestGround(s.pos,s.region);
      if(!ground)return null;
      s.pos=ground;
    }
    return valid(s)?s:null;
  }
  return {trainers,stat,moveScore,previewMove,resolveOffer,threshold,makeMon,fresh,start,restore,gain,evolvePartner,encounter,startChallenge,act,leaveBattle,step,valid,loadSave,startPair,pairRound,availableMoves,sail,chapters,canBeacon,hasLocal,canDuel};
})();
if(typeof module!=="undefined") module.exports=MistGame;
