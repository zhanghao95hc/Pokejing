"use strict";

const MistInvitations = (() => {
  const C = typeof MistCatalog !== "undefined" ? MistCatalog : require("./catalog.js");
  const T = typeof MistTrail !== "undefined" ? MistTrail : require("./trail.js");
  // The last family on each team is the host's signature partner.
  const hosts = [
    {name:"牧歌人阿野", title:"三拍归山", level:15, weather:"clear", order:[1,2,0],
      line:"听见蹄声里的第三拍了吗？那是它们等落单的同伴归队。"},
    {name:"守火人赤翎", title:"丹崖试火", level:17, weather:"sun", order:[3,1,0],
      line:"日头正好。我把山口的枯草扫干净了，尽管放开手脚。"},
    {name:"渡海客北溟", title:"鳍下千里", level:19, weather:"rain", order:[2,1,0],
      line:"一尾小鱼也要量过海的深浅，才知道翅膀能伸到哪里。"},
    {name:"花匠晚棠", title:"花市留香", level:21, weather:"sun", order:[1,2,0],
      line:"别只顾着看花。等你闻到香气，花丛里的客人就先出手了。"},
    {name:"听虫人小满", title:"瓮里秋雷", level:23, weather:"rain", order:[2,1,0],
      line:"这场细雨刚好。巷子里最小的那位，敲得响最远的雷。"},
    {name:"壁画师砚青", title:"青山出壁", level:25, weather:"clear", order:[1,3,0],
      line:"画上的山只差最后一笔。它要是跑了，就请你替我拦一拦。"},
    {name:"掌扇人绛罗", title:"一扇过关", level:27, weather:"sun", order:[3,0,1],
      line:"过关的人都来借扇子。你带来的伙伴，能不能自己扇起风？"},
    {name:"琉璃匠阿衡", title:"五色补天", level:29, weather:"clear", order:[2,1,0],
      line:"搭这座桥，石头要咬得紧，缝里也得留一线天光。"},
    {name:"采药人月白", title:"桂影入药", level:31, weather:"rain", order:[1,3,0],
      line:"一杵桂露，半盏清泉。来看看我们能陪你打到第几回合。"},
    {name:"说书人如意", title:"槐下重逢", level:34, weather:"clear", order:[4,1,0],
      line:"说到这一回，满堂都笑了。你来替我把最后一句讲完吧。"}
  ];

  function ready(s) {
    return !!(s.starter && s.badge && s.secondBadge && !s.battle &&
      s.region === "coast" && T.near(s.pos,s.region) === "beacon" && s.party.some(m => m.hp > 0));
  }

  function next(s) {
    const i = hosts.findIndex((_,index) => !s.challengeWins?.includes(index));
    return i < 0 ? 0 : i;
  }

  function preview(s,index) {
    if (!Number.isInteger(index) || !hosts[index]) return null;
    const host = hosts[index], area = C.reserve[index];
    const cleared = !!s.challengeWins?.includes(index);
    const level = Math.max(host.level,...s.party.map(m => m.level));
    const order = cleared ? [0,1,2,3,4].filter(i => !host.order.includes(i)).concat(host.order[2]) : host.order;
    const team = order.map((slot,position) => {
      const family = area.families[slot];
      const lv = level - 2 + position;
      const line = C.familyOf[family.id];
      const kind = line[family.levels.filter(gate => lv >= gate).length];
      return {kind,level:lv};
    });
    return {...host,level,habitat:area.habitat,cleared,team,reward:cleared ? 35 : 100 + index * 10};
  }

  function reward(s,index,lines) {
    const offer = preview(s,index);
    if (!offer.cleared) {
      (s.challengeWins ??= []).push(index);
      lines.push("收下"+offer.habitat+"的会武印记。已集齐 "+s.challengeWins.length+" / "+hosts.length+" 枚。");
      if (s.challengeWins.length === hosts.length) lines.push("十方印成。岑川把你的名字刻在灯台的会武录首页。");
    }
    return offer.reward;
  }

  return {hosts,ready,next,preview,reward};
})();
if (typeof module !== "undefined") module.exports = MistInvitations;
