"use strict";

// Illustration and ornament share the same coordinates as their interactive controls.
const MistCeladon=(()=>{
  const C=MistCatalog;
  const stroke=(box,body,cls="")=>`<svg class="${cls}" aria-hidden="true" viewBox="${box}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  const knot=stroke("0 0 86 86",`<path d="M85 1H22q0 10-9 10H1v73M1 19h27V1M11 1v7H5V1h6M32 9h22m-45 23v22M32 5h38M5 32v38"/>
    <path d="M3 26h12c7 0 10-4 10-9s-6-7-9-4-1 8 3 6M26 3v8M36 14q-8 19-22 22m-2-5q15-3 20-18M8 64l-3 5-3-5m62-56 5-3-5-3"/>
    <path fill="currentColor" stroke="none" d="M25 26c11-4 15-7 23-7-4 5-11 6-23 7m2 1c10 0 13 2 17 6-8 0-13-2-17-6m-1 1q4 15 0 20-4-7 0-20"/>`,"gilt-corner");
  const flourish=stroke("0 0 104 18",`<path d="M2 9h65c11 0 8-8 2-6-5 2-1 8 5 8h18m-28 3c11 0 15-2 17-6 3-6 10-5 10-2 0 3-6 2-4-1"/><path fill="currentColor" d="m103 9-5 3-5-3 5-3z"/>`,"gold-rule");
  const lock=stroke("0 0 54 46",`<path d="M52 1H14C14 8 8 12 1 12v22c7 0 13 4 13 11h38M52 5H18C18 10 12 16 6 16v14c6 0 12 6 12 11h34"/><path d="M46 23H21c-5 0-6-7-1-8s6 6 2 5m4 7c-3 0-3 4 1 4s8-8 12-8M9 23l4-4 4 4-4 4zM33 17c-4 1-6 3-6 6"/><path d="M42 23l6-3 4 3-4 3z" fill="currentColor"/>`,"gilt-lock");
  const leaves=stroke("0 0 160 160",`<circle cx="80" cy="80" r="74"/><circle cx="80" cy="80" r="70" stroke-width="2"/>
    <path d="M26 37A69 69 0 0 1 64 13M96 13a69 69 0 0 1 38 24M12 78a69 69 0 0 0 34 61M148 78a69 69 0 0 1-34 61"/>
    <g fill="currentColor"><path d="M63 8 73 6 80 1l7 5 10 2-11 3-6 6-6-6zM4 80l5-7 5 7-5 7zm142 0 5-7 5 7-5 7z"/>
    <path d="M1 70Q12 45 34 35 18 53 1 70M5 49Q20 35 28 37 20 44 5 49M10 65Q9 43 15 37 16 54 10 65M159 70Q148 45 126 35 142 53 159 70M155 49Q140 35 132 37 140 44 155 49M150 65Q151 43 145 37 144 54 150 65"/></g>`,"spirit-halo");
  const petals=stroke("0 0 44 36",`<path fill="currentColor" d="M3 25C7 14 13 4 39 6 33 17 18 27 3 25Z"/><path stroke="#fff1b2" d="M2 28Q16 13 38 6M22 14l2-5m-9 9 9-1"/>`);
  const motes=Array.from({length:14},(_,i)=>`<i style="--x:${5+(i*37)%94}%;--y:${8+(i*29)%86}%;--t:${9+i%6}s;--d:-${(i*7)%13}s">${i%4===0?petals:""}</i>`).join("");
  function selection(k,icon){
    const d=C.species[k],[name,key]=C.types[d.type];
    return `<div class="spirit-meta"><span>${icon(key)}${name}</span><b>${d.trait}</b><i></i><b>${d.role}</b></div><p>${d.desc}</p>`;
  }
  function opening(selected,icon){
    const spirits=C.starters.map(k=>`<img class="hero-animal ${k}" src="assets/color/${k}.webp" draggable="false" alt="" width="${k==="moss"?302:k==="ember"?483:439}" height="${k==="ember"?422:489}">`).join("");
    const choices=C.starters.map(k=>{
      const d=C.species[k],on=selected===k;
      return `<button type="button" data-do="select" data-arg="${k}" class="specimen ${k}${on?" selected":""}" aria-pressed="${on}">
        <span class="portrait-mount"><span class="silk-portrait"><img src="assets/color/${k}.webp" alt="" draggable="false"></span>${leaves}
          <span class="pick-emblem">${icon("check")}</span></span><strong>${d.name}</strong></button>`;
    }).join("");
    return `<section class="first-light" data-spirit="${selected}">
      <div class="dawn-painting"></div>
      <div class="summon" aria-hidden="true"><div class="spirit-shadow"></div>${spirits}</div>
      <div class="windfall" aria-hidden="true">${motes}</div>
      <div class="frontispiece">
        <h1><img src="assets/celadon/wordmark.png" alt="雾岬物语" draggable="false"><span aria-hidden="true" class="brand-seal">山海</span></h1>
        <div class="front-motto">${flourish}<span>择一灵兽，同行山海</span>${flourish}</div>
        <div class="spirit-choices" role="group" aria-label="选择初始伙伴">${choices}</div>
        <div class="spirit-notes" aria-live="polite" aria-atomic="true">${selection(selected,icon)}</div>
        <button type="button" class="begin-voyage" data-do="depart">${lock}<span>带上伙伴出发</span>${lock}</button>
      </div>
      <div class="folio-edges" aria-hidden="true">${knot.repeat(4)}</div>
    </section>`;
  }
  function select(k,icon){
    const scene=document.querySelector(".first-light");
    if(!scene)return;
    scene.dataset.spirit=k;
    for(const button of scene.querySelectorAll(".specimen")){
      const chosen=button.dataset.arg===k;
      button.classList.toggle("selected",chosen);
      button.setAttribute("aria-pressed",String(chosen));
    }
    scene.querySelector(".spirit-notes").innerHTML=selection(k,icon);
  }
  const badges=[
    stroke("0 0 44 44",`<path d="M10 34h24M12 30h20l-5-9H17Zm3-13h14L22 8zM22 4v5M8 9l5 4m18 0 5-4M5 19h6m22 0h6M22 19v4M8 38q6-4 14-1t14-1"/>`),
    stroke("0 0 44 44",`<path d="M6 22a16 16 0 0 1 32 1M9 31q7 8 15 7t13-8M4 25c6 0 10 4 16 1s8-7 19-2M8 29q6 5 13 1t14-2M16 13a9 9 0 0 0 12 6 8 8 0 1 1-12-6Z"/>`)
  ];
  function banner(s,region){
    return `<div class="menu-vista travel-cover"><div class="folio-hostname"><small>Levi <i></i> ${s.starter?`第${MistTrail.areas[s.region].chapter===1?"一":"二"}章`:"初遇"}</small>
      <strong>${region}</strong></div>
      <div class="chapter-badges" role="img" aria-label="已获得 ${Number(s.badge)+Number(s.secondBadge)} 枚徽章">${badges.map((b,i)=>`<span title="${i?"镜潮":"潮光"}徽章" class="${(i?s.secondBadge:s.badge)?"earned":""}">${b}</span>`).join("")}</div></div>`;
  }
  function venue(region,site){
    if(["camp","beacon","dome","gong"].includes(site))return "court";
    if(["dock","shipGuild","hut"].includes(site))return "harbour";
    if(["lab","lampMaker"].includes(site)||MistTrail.siteList(region)[site]?.service)return "study";
    return "land";
  }
  // Start decoding the large sheets after the first view has rendered.
  const sheets=[];
  function warmBook(){
    for(const key of ["treasures","venues"]){
      const img=new Image();
      img.fetchPriority="low";
      img.src="assets/celadon/"+key+".png";
      sheets.push(img);
      img.decode?.().catch(()=>{});
    }
  }
  if("requestIdleCallback" in window)window.requestIdleCallback(warmBook,{timeout:1800});
  else window.addEventListener("load",warmBook,{once:true});
  return {opening,select,banner,venue};
})();
