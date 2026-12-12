"use strict";

const MistItinerary=(()=>{
  const T=typeof MistTrail!=="undefined"?MistTrail:require("./trail.js");
  const G=typeof MistGame!=="undefined"?MistGame:require("./game.js");
  const J=G.chapters;
  const invites=typeof MistInvitations!=="undefined"?MistInvitations:require("./invitations.js");
  const goal=(region,site,title,text,clue="")=>({region,site,title,text,clue});

  // Keep the evidence in the journal even if a crossing or encounter replaces s.notice.
  const errands={
    ridge:[
      ["lanternTown","拜访灯匠桑婆","到灯匠镇的灯纸作坊，问桑婆夜船的引灯为何熄灭。"],
      ["bambooRoad","寻找送灯旧签","去竹影驿道的送灯驿亭，查看旧签上记载的料色。"],
      ["kiln","挑选透雾灯片","在丹砂古窑的退火拣片台，对照旧签选一块灯片。"]
    ],
    marsh:[
      ["saltport","借来打捞索","到盐栈港的盐运船行，向船老大借打捞索。"],
      ["saltRoad","查阅巡堤簿","去潮田长堤的验潮工棚，查找钟舌沉没的记录。"],
      ["echoCave","打捞青铜钟舌","在洄声石窟的沉舟石龛听回声，决定往哪一处下索。"]
    ]
  };
  function errandGoal(s,id){
    const stage=s.expedition[id],job=J.errands[id];
    const [region,title,text]=errands[id][stage];
    return goal(region,job.sites[stage],title,text,stage?job.lines[stage-1]:"");
  }
  function current(s){
    if(!s.starter)return goal("coast","lab","择一同行","在雾岬研究站选择一位伙伴。");
    if(s.secondBadge){
      if(s.challengeWins?.length===invites.hosts.length){
        return goal("coast","beacon","十方印成","十场会武全部取胜。回望潮灯台复战，看看各席轮换了哪些伙伴。");
      }
      const next=invites.preview(s,invites.next(s));
      return goal("coast","beacon","远域擂台 · "+next.title,
        "望潮灯台已开擂。下一位是来自"+next.habitat+"的"+next.name+"，主将 Lv."+next.level+"。");
    }
    if(!s.badge){
      const ready=J.hasTool(s,"ridge");
      if(!s.camp&&(s.region==="coast"||ready)){
        return goal("coast","camp","与青禾切磋","在林间练习场战胜青禾，打开通往栖风岭的栈门。",
          ready&&!s.expedition.legacy.includes("ridge")?J.errands.ridge.lines[2]:"");
      }
      if(!ready)return errandGoal(s,"ridge");
      if(s.chapters.ridge===0)return goal("ridge","rack","辨认风向","到栖风岭的听风竹架，留意红枝飞向哪一边。");
      if(s.chapters.ridge===1)return goal("ridge","lantern","点亮引灯","在石龛引灯处，依风向选择灯窗。",J.chapters.ridge.clue);
      return goal("coast","beacon","挑战潮光徽章","夜船已到岸，去望潮灯台向岑川发起挑战。");
    }
    if(!J.hasTool(s,"marsh"))return errandGoal(s,"marsh");
    if(s.chapters.marsh===0)return goal("marsh","gauge","拓下潮尺刻纹","去鸣沙泽的双柱潮尺，拓下引航钟谱。");
    if(s.chapters.marsh===1){
      const beats=s.chapters.beats;
      const progress=beats?"已敲 "+beats+" 声短钟，继续敲响第 "+(beats+1)+" 声。":"依潮尺刻纹，在回澜钟架敲响引航钟。";
      return goal("marsh","gong","敲响引航钟",progress,J.chapters.marsh.clue);
    }
    if(!G.hasLocal(s))return goal("cove","pool","结缘湾畔灵兽","在潮声浅滩的芦荡寻找瓦当蟹或桂月蛾，削弱后投出结缘铃。");
    return goal("cove","dome","挑战镜潮徽章","带着本地灵兽的结缘记录，去盐镜观测台挑战汐弦。");
  }

  // Only portals are planned here. Each leg still uses the normal field action and its gates.
  function exits(s,region){
    const links=[];
    for(const site of Object.keys(T.siteList(region))){
      const gate=T.passage(region,site);
      if(!gate||gate.region==="ridge"&&!J.open(s,"ridge"))continue;
      if(T.areas[gate.region].chapter===2&&!s.badge)continue;
      links.push({region,site,action:"walkPassage",arg:"",to:gate.region});
    }
    for(const [id,c] of Object.entries(J.chapters)){
      if(!J.open(s,id))continue;
      if(region===c.origin)links.push({region,site:c.gate,action:"cross",arg:id,to:id});
      if(region===id)links.push({region,site:c.entrance,action:"cross",arg:id,to:c.origin});
    }
    if(s.badge&&region==="coast")links.push({region,site:"lab",action:"sail",arg:"",to:"cove"});
    if(s.badge&&region==="cove")links.push({region,site:"dock",action:"sail",arg:"",to:"coast"});
    return links;
  }
  function nearestPier(s,previous){
    // Arrival from the ridge is at camp. The other inbound routes land at the lab.
    const start=previous?T.toGrid(T.sites[previous.region==="ridge"?"camp":"lab"].at,"coast"):s.pos;
    const steps=site=>T.route(start,T.toGrid(T.sites[site].at,"coast"),"coast")?.length??Infinity;
    return steps("beacon")<steps("lab")?"beacon":"lab";
  }
  function route(s,region,site){
    if(!s.starter||s.battle||!Object.hasOwn(T.areas,region)||!Object.hasOwn(T.siteList(region),site))return [];
    const queue=[{from:s.region,legs:[]}],seen=new Set([s.region]);
    for(const {from,legs} of queue){
      if(from===region)return [...legs,{region,site,action:"arrive",arg:"",to:region}];
      for(const leg of exits(s,from)){
        if(seen.has(leg.to))continue;
        if(leg.action==="sail"&&from==="coast"&&T.areas[region].chapter===2){
          leg.site=nearestPier(s,legs.at(-1));
        }
        seen.add(leg.to);
        queue.push({from:leg.to,legs:[...legs,leg]});
      }
    }
    return [];
  }
  return {current,route};
})();
if(typeof module!=="undefined")module.exports=MistItinerary;
