"use strict";

// Views share the menu's original icon set, typography and companion portraits.
function voyageViews({icon,btn,art,elType}){
  const T=MistTrail,R=MistItinerary,I=MistInvitations,C=MistCatalog;
  const siteName=leg=>T.siteList(leg.region)[leg.site].name;
  const seals=s=>s.challengeWins?.length||0;
  const progress=s=>s.secondBadge?`会武印记 ${seals(s)} / ${I.hosts.length}`:`第${s.badge?"二":"一"}章 · ${s.badge?"镜潮":"潮光"}`;

  function shortcut(s){
    if(!s.starter||s.battle)return "";
    const goal=R.current(s);
    return `<button class="goal-shortcut" data-do="tab" data-arg="journal">${icon("compass")}<span>下一站 · ${siteName(goal)}</span><small>手记 J</small>${icon("chevron")}</button>`;
  }
  function journal(s){
    const goal=R.current(s),legs=R.route(s,goal.region,goal.site);
    const local=goal.region===s.region&&T.near(s.pos,s.region)===goal.site;
    const road=legs.map(leg=>`<li>${T.areas[leg.region].name}${leg.action==="sail"?" · 搭船":""}</li>`).join("");
    const hint=goal.clue?`<aside class="voyage-clue">${icon("book")}<span>${goal.clue}</span></aside>`:"";
    return `<article class="journey-card">
      <div class="journey-print" style="background-image:linear-gradient(90deg,#0b302ef5,#12332f77 60%,transparent),url('assets/color/${goal.region}.webp')">
        <small>${progress(s)}</small><h3>${goal.title}</h3></div>
      <div class="journey-copy"><p>${goal.text}</p>${hint}
        ${road?`<ol class="journey-path">${road}<li>${siteName(goal)}</li></ol>`:""}
        ${s.battle?'<p class="note">结束对战后可继续赶路。</p>':btn(icon("compass")+(local?"调查":"带路至")+siteName(goal),"guide","","primary",!legs.length)}
        ${!s.battle&&!local?'<small>沿途尽量避开高草，手动移动可中断带路。</small>':""}
      </div></article>`;
  }
  function travel(leg){
    return `<button class="route-stop" data-do="stopGuide" title="停止带路">${icon("compass")}<span>${leg.action==="sail"?"搭船":"前往"} · ${siteName(leg)}</span><small>停止</small>${icon("close")}</button>`;
  }
  function destinations(s,id){
    const area=T.areas[id];
    const sites=Object.entries(T.siteList(id));
    const legs=R.route(s,id,sites[0][0]);
    const road=legs.map(leg=>T.areas[leg.region].name+(leg.action==="sail"?"（搭船）":"")).join(" › ");
    return `<div class="journey-print" style="background-image:linear-gradient(90deg,#0b302ee0,transparent),url('assets/color/${id}.webp')">
      <small>${area.type}</small><h3>${area.name}</h3></div>
      <p class="waypoint-road">${road||"先在林间练习场战胜青禾，再去栖风岭。"}</p>
      <div class="waypoint-list">${sites.map(([site,d])=>`<button data-do="guideTo" data-arg="${id},${site}" ${legs.length?"":"disabled"}>
        ${icon(d.icon)}<span>${d.name}<small>${d.action}</small></span>${icon("chevron")}</button>`).join("")}</div>
      <small class="note">沿路步行，抵达后可调查。进入高草仍可能遇敌。</small>`;
  }
  function sightings(s,index){
    const area=C.reserve[index],host=I.hosts[index];
    const total=area.families.filter(f=>C.familyOf[f.id].some(k=>s.seen.includes(k))).length;
    const sealed=s.challengeWins?.includes(index);
    return `<div class="folio-host"><b>第 ${index+1} 席 · ${host.name}</b><span>${sealed?"已获印 · ":""}目击 ${total} / ${area.families.length} 族</span></div>
      <p class="note">${s.secondBadge?"望潮灯台可挑战此席，复战时两位先发轮换。":"集齐两枚徽章，可在望潮灯台与远域灵兽对战。"}远域灵兽仅在会武出场，暂不可结缘。</p>`;
  }
  function invitation(s,index){
    const card=I.preview(s,index);
    const stamps=I.hosts.map((a,i)=>{
      const won=s.challengeWins?.includes(i);
      return `<button data-do="challengeList" data-arg="${i}" aria-label="${C.reserve[i].habitat} · ${won?"已获印":"待挑战"}" aria-pressed="${index===i}" class="${won?"sealed":""}">${won?"印":String(i+1).padStart(2,"0")}</button>`;
    }).join("");
    const team=card.team.map(({kind,level})=>`<div>${art(kind)}<b>${C.species[kind].name}</b><small>Lv.${level}</small><span>${elType(kind)}</span></div>`).join("");
    return `<section class="invitation">
      <div class="invite-index"><span>选择对手</span><b>会武印记　${seals(s)} / ${I.hosts.length}</b></div>
      <div class="seal-strip">${stamps}</div>
      <div class="invite-banner"><small>第 ${index+1} 席　·　${card.habitat}</small><h3>${card.title}</h3><span>${FieldRules.weatherNames[card.weather]}${card.weather==="clear"?"":" · 5 回合"}</span></div>
      <p class="host-quote"><b>${card.name}</b>「${card.line}」</p>
      <div class="invite-team">${team}</div>
      <p class="invite-rule">对方主将至少 ${I.hosts[index].level} 级，随队中最高等级提升。${card.cleared?"复战两位先发已轮换。":"首胜获印，复战将轮换两位先发。"}对战中无法结缘或逃跑。</p>
      <div class="invite-reward"><strong>${card.cleared?"复战":"首胜"} · ${card.reward} 潮币</strong>${btn(card.cleared?"再度切磋":"应邀上场","challengeStart",index,"primary",!I.ready(s))}</div>
    </section>`;
  }

  function summary(s){
    if(!s.starter)return '<p class="note">尚未选定初始伙伴</p>';
    const lead=s.party[0];
    return `<div class="save-summary">${art(lead.kind)}<div><b>${T.areas[s.region].name} · ${s.battle?"战斗中":s.steps+" 步"}</b>
      <span>${C.species[lead.kind].name} Lv.${lead.level}　·　队伍 ${s.party.length} 位</span>
      <span>徽章 ${Number(s.badge)+Number(s.secondBadge)}　·　结缘 ${s.caught.length}　·　会武印记 ${seals(s)}</span></div></div>`;
  }
  const messages={empty:"本地自动存档",ok:"进度已保存",recovered:"已从备份恢复进度",invalid:"存档异常，原档已保留",unavailable:"本地存储不可用，请导出进度",conflict:"其他窗口已更新，已暂停写入"};
  function storage(s,status,hasBackup){
    const conflict=status==="conflict";
    return `<section class="save-manager"><h3>${icon("save")} 存档与迁移</h3>
      ${summary(s)}
      <p class="${["empty","ok"].includes(status)?"":"warning"}">${messages[status]}${conflict?"。可先导出本页进度，再重新载入。":""}</p>
      <div class="tools">${btn("导出存档","exportSave","","",!s.starter)}${conflict?btn("重新载入","reloadSave","","primary"):btn("导入存档","pickSave","","primary")+btn("恢复备份","backupSave","","",!hasBackup)}</div>
      <input type="file" accept=".json,application/json" id="saveFile" hidden>
      <small>网页与离线版各自保存。用 JSON 文件转移进度，导入或重开前会备份当前存档。</small>
      </section>`;
  }
  return {shortcut,journal,travel,destinations,sightings,invitation,storage,summary,messages};
}
