"use strict";

const MistFieldArt = (() => {
  // These decorations have no collision cells and never receive pointer events.
  const ink=(view,paths,cls="")=>`<svg class="${cls}" aria-hidden="true" viewBox="${view}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const medallion=ink("0 0 32 32",`
    <circle cx="16" cy="16" r="12.4" stroke-width=".8"/>
    <path d="M16 1v5m0 20v5M1 16h5m20 0h5M6.4 6.4l2 2m15.2 15.2 2 2m-19.2 0 2-2M23.6 8.4l2-2" stroke-width="1.4"/>
    <path d="M7 12q5 0 9 5 4-5 9-5-1 7-9 10-8-3-9-10Z" fill="#9cd6ae" fill-opacity=".18"/>
    <path d="M16 7q-7 8 0 14 7-6 0-14Z" fill="#e9bd68"/>
    <path d="M8 20q8 6 16 0"/>`,"field-crest");
  const arrow=ink("0 0 32 32",`
    <path d="M16 4Q13 11 3 18q6 1 13-5 7 6 13 5Q19 11 16 4Z" fill="currentColor" stroke-width=".8"/>
    <path d="M7 23q6 0 9-5 3 5 9 5m-12 3 3-3 3 3" stroke-width="1.45"/>`);
  const trail=ink("0 0 24 24",`
    <path d="M3 21h18M9 5h12l2 3-2 3H9zm6 8H4l-2 3 2 3h11z" stroke-width="1.5"/>
    <path d="M11 2h2v3m-2 6v2m2-2v2m-2 6v2m2-2v2" stroke-width="1.5"/>`);
  const cloud=ink("0 0 110 36",`
    <path d="M1 31h63c6 0 5-6 1-6h-2a6 6 0 1 1 6-8 9 9 0 0 1 17-2 6 6 0 1 1 6 10H76m-58 3h39m30 0h20M40 34h37" stroke-width=".9"/>
    <path d="M50 19h-8a5 5 0 1 0 0 10M34 21c-2-8 7-11 12-8C49 3 63 2 67 9M8 25h20m51-10c-4 0-6 4-4 6h15" stroke-width="1.1"/>`,"field-cloud");
  const leaf=ink("0 0 26 12",`
    <path d="M2 9C7 6 10-2 25 2 18 3 14 14 2 9Z" fill="#9bba38" stroke="#5a7e36" stroke-width=".7"/>
    <path d="M2 9C8 6 10-2 25 2 15 1 11 8 2 9Z" fill="#e6d670" stroke="none"/>
    <path d="M1 10Q9 8 15 4" stroke="#775020" stroke-width=".7"/>`);

  let lastRegion;
  function arrival(region,area){
    const entering=lastRegion!==region;
    lastRegion=region;
    if(!entering)return "";
    const chapter=area.chapter===1?"第一章 · 潮光":"第二章 · 镜潮";
    return `<div class="field-title" aria-hidden="true">
      ${cloud}<span>山海</span><div><small>${chapter}</small><strong>${area.name}</strong></div>
    </div>`;
  }

  function atmosphere(region){
    const woodland=["coast","bambooRoad","ridge","lanternTown"].includes(region);
    const tone=woodland?"woodland":region==="kiln"?"embers":"tide";
    const motes=[[8,48],[23,16],[37,89],[55,37],[71,72],[89,22],[92,81]];
    return `<div class="field-air ${tone}" aria-hidden="true">
      ${motes.map(([x,y],i)=>`<i style="left:${x}%;top:${y}%;animation-delay:-${i*1.7}s"></i>`).join("")}
      ${woodland?`<b>${leaf}</b><b>${leaf}</b><b>${leaf}</b>`:""}
    </div>`;
  }
  function controls(region,area){
    const directions=[["up","↑"],["left","←"],["down","↓"],["right","→"]];
    return `<div class="field-hud">
      ${arrival(region,area)}
      <div class="touch-pad" aria-label="移动方向">${directions.map(([k,n])=>`<button data-do="step" data-arg="${k}" aria-label="移动 ${n}">${arrow}</button>`).join("")}</div>
      <button class="world-action" data-do="inspect" hidden>${medallion}<span class="inspect-label">调查</span><kbd>E</kbd></button>
    </div>`;
  }
  return {atmosphere,controls,trail};
})();
