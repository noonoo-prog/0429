(function(){
"use strict";
const SUPABASE="https://ibqpjcedzcllacbamrnu.supabase.co";
const API_KEY="sb_publishable_s-EiUNh66D17Xd3JFGUyvA_aNEDNMKq";
const API_ROOT=SUPABASE+"/functions/v1/";
const TABS={rates:"배율 관리",plan:"파티 계획",recruit:"직접 편성"};
const STORE_TAB="boss-party-workspace-tab-v1";
const THEME_KEY="boss-board-theme-v1";
const BOSSES=[
  {name:"발드릭스",diff:["익스트림","데스티니","하드","노말"]},
  {name:"림보",diff:["익스트림","데스티니","하드","노말"]},
  {name:"유피테르",diff:["하드","노말"]},
  {name:"카링",diff:["익스트림","데스티니","하드","노말","이지"]},
  {name:"대적자",diff:["익스트림","데스티니","하드","노말","이지"]},
  {name:"칼로스",diff:["익스트림","데스티니","카오스","챔피언","노말","이지"]},
  {name:"벨로나",diff:["하드","노말","이지"]},
  {name:"흉성",diff:["하드","노말"]},
  {name:"세렌",diff:["익스트림","데스티니","챔피언","하드","노말"]},
  {name:"검은 마법사",diff:["익스트림","챔피언","하드"]},
  {name:"스우",diff:["익스트림"]}
];
/* Manual copy/paste template, checked against the 2026-11-05 boss-cut screenshots.
   Order is row-major, from Extreme Baldrix through Normal Seren. */
const IMPORT_ORDER=[
  ["발드릭스","익스트림"],["림보","익스트림"],["유피테르","하드"],["카링","익스트림"],
  ["대적자","익스트림"],["칼로스","익스트림"],["발드릭스","데스티니"],["발드릭스","하드"],
  ["벨로나","하드"],["림보","데스티니"],["림보","하드"],["흉성","하드"],
  ["유피테르","노말"],["대적자","데스티니"],["대적자","하드"],["발드릭스","노말"],
  ["카링","하드"],["세렌","익스트림"],["검은 마법사","익스트림"],["카링","데스티니"],
  ["림보","노말"],["칼로스","데스티니"],["칼로스","카오스"],["벨로나","노말"],
  ["세렌","데스티니"],["카링","노말"],["흉성","노말"],["스우","익스트림"],
  ["칼로스","챔피언"],["대적자","노말"],["칼로스","노말"],["벨로나","이지"],
  ["세렌","챔피언"],["카링","이지"],["세렌","하드"],["대적자","이지"],
  ["검은 마법사","챔피언"],["칼로스","이지"],["검은 마법사","하드"],["세렌","노말"]
];

let currentTab="rates",characters=[],selected="",rates={};
let initialLoaded=false,fetching=false,saving=false,lastLoaded=0,loadError="";
let edits=new Map();
let editingRates=false;
let rateView="all",importOpen=false;
const lastCharacterByOwner=new Map();
const RATE_SELECTION_KEY="boss-party-rate-character-v2";
let pasteText="",pasteMessage="",pasteIsError=false,pasteParsedCount=0;
function parseBossCutCopy(text){
  let source=String(text||"").replace(/[％﹪]/g,"%");
  // Full-page copy includes many unrelated percentages; isolate the actual boss-cut list.
  const marker=source.lastIndexOf("보스컷 관련 공지");
  if(marker>=0)source=source.slice(marker+"보스컷 관련 공지".length);
  const beforeTime=source.search(/보스 시간\s*(?:\(|\n|$)/);
  if(beforeTime>=0)source=source.slice(0,beforeTime);
  const matches=Array.from(source.matchAll(/(?:\[파티\]\s*)?(\d[\d,]*(?:\.\d+)?)\s*%/g));
  const numbers=matches.map(m=>Number(m[1].replace(/,/g,"")));
  const valid=numbers.every(x=>Number.isFinite(x)&&x>=0&&x<=100000);
  return {numbers,valid,expected:IMPORT_ORDER.length};
}
function importBossCutText(text){
  if(!editingRates||saving){notify("먼저 배율 수정을 눌러 주세요.");return}
  importOpen=true;pasteText=String(text||"").slice(0,30000);
  if(!selected){pasteMessage="캐릭터를 먼저 선택해 주세요.";pasteIsError=true;renderRates();return}
  const match=pasteText.match(/Lv\.\s*\d+\s+([^\/\n\r]+)\s*\//);
  if(match){
    const pastedName=match[1].trim();
    const matches=characters.filter(c=>c.name===pastedName);
    if(matches.length===1){
      if(matches[0].key!==selected){
        if(edits.size&&!window.confirm("저장하지 않은 배율 수정 "+edits.size+"개가 있어요. 다른 캐릭터로 바꾸면 변경사항이 사라집니다. 계속할까요?")){
          pasteMessage="먼저 현재 캐릭터의 배율을 저장하거나 편집을 취소해 주세요.";
          pasteIsError=true;renderRates();return;
        }
        if(!window.confirm("붙여넣은 내용은 "+pastedName+"의 배율이에요. 해당 캐릭터로 바꿀까요?")){pasteMessage="캐릭터가 달라 입력하지 않았어요.";pasteIsError=true;renderRates();return;}
        edits.clear();selected=matches[0].key;rateView="all";
        lastCharacterByOwner.set(matches[0].owner,selected);try{localStorage.setItem(RATE_SELECTION_KEY,selected)}catch(e){}
      }
    }else if(matches.length===0){
      pasteMessage="붙여넣은 캐릭터("+pastedName+")가 보스 현황판에 등록되어 있지 않아요.";
      pasteIsError=true;pasteParsedCount=0;renderRates();return;
    }else if(!matches.some(c=>c.key===selected)){
      pasteMessage="캐릭터명 "+pastedName+"이(가) 중복돼요. 소속을 확인해 캐릭터를 직접 선택해 주세요.";
      pasteIsError=true;pasteParsedCount=0;renderRates();return;
    }
  }
  const parsed=parseBossCutCopy(pasteText);
  if(!parsed.valid||parsed.numbers.length!==parsed.expected){
    pasteMessage="배율 "+parsed.numbers.length+"개가 감지됐어요. 기준 순서 40개(익스트림 발드릭스 ~ 노말 세렌)가 모두 있어야 자동 입력해요. 기존 입력값은 변경하지 않았어요.";
    pasteIsError=true;pasteParsedCount=parsed.numbers.length;renderRates();return;
  }
  IMPORT_ORDER.forEach(([boss,difficulty],i)=>{
    const ref=makeKey(selected,boss,difficulty);
    const value=String(parsed.numbers[i]),stored=readRate(selected,boss,difficulty);
    if(value===stored)edits.delete(ref);
    else edits.set(ref,value);
  });
  pasteMessage="40개 배율을 입력칸에 채웠어요. 첫 항목 "+parsed.numbers[0]+"% · 마지막 항목 "+parsed.numbers[39]+"%. 아직 저장되지 않았어요. 값을 확인한 뒤 ‘변경 저장’을 눌러 주세요.";
  pasteIsError=false;pasteParsedCount=parsed.numbers.length;
  renderRates();
}
const htmlEscape=x=>String(x==null?"":x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const panel=()=>document.getElementById("rateManagerPanel");
function notify(message){
  const toast=document.getElementById("toast");
  if(!toast)return;
  toast.textContent=message;toast.classList.add("show");
  setTimeout(()=>toast.classList.remove("show"),2300);
}
async function api(slug,action,params={}){
  const res=await fetch(API_ROOT+slug,{
    method:"POST",cache:"no-store",mode:"cors",
    headers:{"Content-Type":"application/json","apikey":API_KEY},
    body:JSON.stringify({action,...params})
  });
  let data={};try{data=await res.json()}catch(e){}
  if(!res.ok||data.ok===false){const err=new Error(data.error||"서버 연결 오류");err.status=res.status;throw err}
  return data;
}
function toggleTheme(){
  const dark=document.documentElement.getAttribute("data-theme")==="dark";
  if(dark){document.documentElement.removeAttribute("data-theme");localStorage.setItem(THEME_KEY,"light")}
  else{document.documentElement.setAttribute("data-theme","dark");localStorage.setItem(THEME_KEY,"dark")}
  applyThemeUI();
}
function applyThemeUI(){
  const dark=document.documentElement.getAttribute("data-theme")==="dark";
  const button=document.getElementById("partyThemeToggle");
  if(button){
    const icon=button.querySelector(".theme-toggle-icon");
    const label=button.querySelector(".theme-toggle-text");
    if(icon)icon.textContent=dark?"☀":"☾";
    if(label)label.textContent=dark?"라이트":"다크";
    button.setAttribute("aria-label",dark?"라이트모드 켜기":"다크모드 켜기");
  }
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",dark?"#22272e":"#f4f5f7");
}
function activateTab(tab,writeHash=true){
  if(!TABS[tab])tab="rates";
  if(tab!==currentTab&&currentTab==="plan"&&window.canLeavePartyPlan&&!window.canLeavePartyPlan()){
    history.replaceState(null,"","#plan");return;
  }
  if(tab!==currentTab&&saving){notify("저장 중에는 이동할 수 없어요.");if(location.hash!=="#"+currentTab)history.replaceState(null,"","#"+currentTab);return;}
  if(tab!==currentTab&&edits.size){
    if(!window.confirm("저장하지 않은 배율 "+edits.size+"개가 있어요. 이동하면 수정 내용이 사라집니다. 계속할까요?")){
      if(location.hash!=="#"+currentTab)history.replaceState(null,"","#"+currentTab);
      return;
    }
    edits.clear();editingRates=false;resetRatePaste();
  }
  currentTab=tab;localStorage.setItem(STORE_TAB,tab);
  document.querySelectorAll("[data-party-tab]").forEach(b=>{
    const active=b.dataset.partyTab===tab;
    b.classList.toggle("active",active);
    b.setAttribute("aria-selected",String(active));
  });
  panel().hidden=tab!=="rates";
  document.getElementById("partyBossPanel").hidden=tab!=="plan";
  document.getElementById("routePanel").hidden=tab!=="recruit";
  const description=document.getElementById("partyDescription");
  if(description)description.textContent={
    rates:"캐릭터 · 보스 · 난이도별 배율을 한 번에 관리합니다.",
    plan:"편집에서 캐릭터 배율을 수정하고 파티를 편성할 수 있어요.",
    recruit:"캐릭터 배율을 보며 보스 파티를 직접 편성하고 저장합니다."
  }[tab];
  document.title=TABS[tab]+" | 파티";
  if(writeHash&&location.hash!=="#"+tab)history.replaceState(null,"","#"+tab);
  if(tab==="rates"){
    if(!initialLoaded&&!fetching)loadAll();
    else if(initialLoaded&&!edits.size&&!fetching&&Date.now()-lastLoaded>3000)refreshRates();
    else renderRates();
  }
  if(tab==="plan"&&typeof window.renderPartyBossPage==="function")window.renderPartyBossPage();
  if(tab==="recruit"){
    if(typeof window.renderPartyRecruitPage==="function")window.renderPartyRecruitPage();
    if(typeof window.refreshPartyRecruitRates==="function")window.refreshPartyRecruitRates();
  }
}
function ownerThemeFor(name){
  return ({
    "오똑":"ottok",
    "츠죠":"tsujyo",
    "피콕":"peacock",
    "꿈품은":"dream",
    "달하늘의별을":"sky",
    "띵스":"ochre"
  })[String(name||"").trim()]||"default";
}
function chooseCharacters(owners,guests,manuals){
  const chars=[],seen=new Set();
  function add(row){
    if(!row||!row.key||seen.has(row.key))return;
    seen.add(row.key);chars.push(row);
  }
  (owners||[]).forEach(o=>{
    const list=Array.isArray(o.board&&o.board.players)?o.board.players:[];
    list.forEach(name=>{
      const n=String(name||"").trim();
      if(n)add({key:String(o.id)+"|"+n,name:n,owner:String(o.name||""),category:"등록 캐릭터"});
    });
  });
  (guests||[]).forEach(g=>{
    if(g&&g.id&&g.name)add({key:"guest|"+g.id,name:String(g.name),owner:String(g.owner||"외부"),category:"계획 용병"});
  });
  (manuals||[]).forEach(person=>{
    if(person&&person.id&&person.name)add({key:"manual|"+person.id,name:String(person.name),owner:String(person.owner||"외부"),category:"모집 외부인"});
  });
  return chars;
}
async function loadAll(){
  if(fetching)return;
  fetching=true;loadError="";renderRates();
  try{
    const [bootstrap,plan,recruit,rateData]=await Promise.all([
      api("boss-board-api","bootstrap"),
      api("boss-board-api","party_boss_state_get"),
      api("boss-party-recruit","load"),
      api("boss-party-recruit","rate_get")
    ]);
    characters=chooseCharacters(bootstrap.owners,(plan.state||{}).guests,((recruit.state||{}).people)||[]);
    rates=rateData.rates||{};
    let previous=selected;
    if(!previous)try{previous=localStorage.getItem(RATE_SELECTION_KEY)||""}catch(e){}
    selected=characters.some(c=>c.key===previous)?previous:(characters[0]&&characters[0].key)||"";
    const current=characters.find(c=>c.key===selected);if(current)lastCharacterByOwner.set(current.owner,current.key);
    initialLoaded=true;lastLoaded=Date.now();loadError="";
  }catch(e){loadError=e.message||"정보를 불러오지 못했어요."}
  finally{fetching=false;renderRates()}
}
async function refreshRates(){
  if(fetching||saving||editingRates||edits.size)return;
  fetching=true;
  try{
    const [p,rateData]=await Promise.all([
      api("boss-board-api","party_boss_state_get"),
      api("boss-party-recruit","rate_get")
    ]);
    if(!editingRates&&!saving&&!edits.size){rates=rateData.rates||{};lastLoaded=Date.now();loadError="";}
  }catch(e){loadError=e.message||"배율을 새로고침하지 못했어요."}
  finally{fetching=false;if(!editingRates&&!saving)renderRates()}
}
window.addEventListener("party-rates-saved",e=>{
  for(const {boss,difficulty,key,value} of e.detail){
    rates[boss]??={};
    rates[boss][difficulty]??={};
    rates[boss][difficulty][key]=value;
  }
  lastLoaded=0;
  if(initialLoaded)renderRates();
});
function makeKey(character,boss,difficulty){return JSON.stringify([character,boss,difficulty])}
function readRate(character,boss,difficulty){
  const byDiff=rates[boss]&&rates[boss][difficulty];
  return byDiff&&Object.prototype.hasOwnProperty.call(byDiff,character)?String(byDiff[character]):"";
}
function resetRatePaste(){
  pasteText="";pasteMessage="";pasteIsError=false;pasteParsedCount=0;importOpen=false;
}
function toggleRateEditor(){
  if(saving)return;
  if(editingRates){
    if(edits.size&&!window.confirm("미저장 배율 "+edits.size+"개를 버리고 수정을 취소할까요?"))return;
    edits.clear();editingRates=false;resetRatePaste();
  }else{
    editingRates=true;loadError="";
  }
  renderRates();
}
function switchRateCharacter(nextKey){
  if(nextKey===selected)return true;
  if(saving){notify("저장 중에는 캐릭터를 변경할 수 없어요.");return false}
  if(edits.size&&!window.confirm("미저장 배율 "+edits.size+"개가 있어요. 다른 캐릭터로 이동하면 수정 내용이 사라집니다. 계속할까요?"))return false;
  if(!characters.some(c=>c.key===nextKey))return false;
  edits.clear();selected=nextKey;editingRates=false;rateView="all";resetRatePaste();
  const chosen=characters.find(c=>c.key===selected);if(chosen)lastCharacterByOwner.set(chosen.owner,chosen.key);
  try{localStorage.setItem(RATE_SELECTION_KEY,selected)}catch(e){}
  renderRates();
  return true;
}
function effectiveRate(b,d){
  const k=makeKey(selected,b,d);
  return edits.has(k)?edits.get(k):readRate(selected,b,d);
}
function renderRates(){
  const root=panel();if(!root)return;
  if(!initialLoaded){
    root.innerHTML='<div class="rate-loading">'+htmlEscape(fetching?"캐릭터와 배율을 불러오는 중…":loadError||"배율 관리 준비 중…")+(fetching?'':'<div><button type="button" class="rate-reload" id="rateRetry">다시 불러오기</button></div>')+'</div>';
    return;
  }
  const chosen=characters.find(x=>x.key===selected),dirty=edits.size;
  const owners=[...new Set(characters.map(c=>c.owner))];
  const theme=ownerThemeFor(chosen&&chosen.owner);
  const disable=saving?' disabled':'';
  let code='<div class="rate-remaster">';
  code+='<section class="rate-pick-section"><div class="rate-step-title"><strong>1. 주인 선택</strong></div><div class="rate-owner-grid">';
  owners.forEach(name=>{
    const active=chosen&&chosen.owner===name;
    code+='<button type="button" class="rate-choice owner-themed" data-theme="'+ownerThemeFor(name)+'" data-rate-owner="'+htmlEscape(name)+'" aria-pressed="'+String(!!active)+'"'+disable+'>'+htmlEscape(name||"미등록")+'</button>';
  });
  code+='</div></section>';
  if(!chosen){
    root.innerHTML=code+'<div class="rate-empty">등록된 캐릭터가 없어요. 보스 현황판에서 캐릭터를 추가해 주세요.</div></div>';return;
  }
  code+='<section class="rate-pick-section owner-themed" data-theme="'+theme+'"><div class="rate-step-title"><strong>2. 캐릭터 선택</strong><span>'+htmlEscape(chosen.owner)+'</span></div><div class="rate-character-grid">';
  characters.filter(c=>c.owner===chosen.owner).forEach(c=>{
    const active=c.key===selected;
    const count=BOSSES.reduce((n,b)=>n+b.diff.filter(d=>readRate(c.key,b.name,d)!=="").length,0);
    code+='<button type="button" class="rate-choice rate-character-choice" data-rate-character="'+htmlEscape(c.key)+'" aria-pressed="'+String(active)+'"'+disable+'><strong>'+htmlEscape(c.name)+'</strong><small>'+count+'/40</small></button>';
  });
  const filled=BOSSES.reduce((n,b)=>n+b.diff.filter(d=>effectiveRate(b.name,d)!=="").length,0);
  code+='</div></section>';
  code+='<section class="rate-selected owner-themed" data-theme="'+theme+'"><div class="rate-selected-info"><small>선택한 캐릭터</small><h2>'+htmlEscape(chosen.name)+'</h2><span>'+filled+' / 40개 배율 입력됨</span></div>';
  if(!editingRates)code+='<button type="button" class="rate-save rate-start-edit" id="rateEditToggle"'+disable+'>배율 입력·수정</button>';
  else code+='<span class="rate-edit-mode">입력 중</span>';
  code+='</section>';
  if(editingRates){
    code+='<details class="rate-import rate-import-simple" id="rateImportDetails"'+(importOpen?' open':'')+'><summary>환산주스탯 배율 한 번에 입력 <span>40개 자동 입력</span></summary><p>환산주스탯에서 전체 보기를 복사한 뒤 아래에 붙여넣으세요. 익스트림 발드릭스부터 노말 세렌까지의 40개 배율을 채웁니다.</p>';
    code+='<textarea id="ratePaste" rows="3" maxlength="30000" placeholder="복사한 내용을 여기에 붙여넣기" aria-label="환산주스탯 보스컷 텍스트 붙여넣기"'+disable+'>'+htmlEscape(pasteText)+'</textarea>';
    code+='<div class="rate-import-bottom"><span class="rate-import-note'+(pasteIsError?' error':'')+'">'+htmlEscape(pasteMessage||"붙여넣으면 자동 입력돼요. 값을 확인하고 저장하세요.")+'</span><button type="button" class="rate-reload" id="rateAnalyze"'+disable+'>자동 채우기</button></div></details>';
  }
  code+='<div class="rate-step-title rate-results-title"><strong>3. 보스 배율</strong><span>'+(editingRates?'숫자만 입력 · 빈칸은 기존 값 유지':'저장된 배율')+'</span></div>';
  code+='<div class="rate-view-switch" aria-label="보스 배율 필터">'+["all","filled","empty"].map(v=>'<button type="button" data-rate-view="'+v+'" aria-pressed="'+String(rateView===v)+'"'+disable+'>'+({all:"전체",filled:"입력 완료",empty:"미입력"})[v]+'</button>').join("")+'</div>';
  const renderBossCard=b=>{
    const diffs=b.diff.filter(d=>rateView==="all"||(rateView==="filled"?effectiveRate(b.name,d)!=="":effectiveRate(b.name,d)===""));
    if(!diffs.length)return;
    const count=b.diff.filter(d=>effectiveRate(b.name,d)!=="").length;
    code+='<section class="rate-group"><h3>'+htmlEscape(b.name)+'<small>'+count+'/'+b.diff.length+'</small></h3>';
    diffs.forEach(difficulty=>{
      const ref=makeKey(selected,b.name,difficulty),value=effectiveRate(b.name,difficulty);
      code+='<div class="rate-line"><span class="rate-label" data-difficulty="'+htmlEscape(difficulty)+'">'+htmlEscape(difficulty)+'</span>';
      if(editingRates){
        code+='<div class="rate-edit-value"><input class="rate-input'+(edits.has(ref)?' is-dirty':'')+'" type="number" step="0.01" min="0" max="100000" inputmode="decimal" data-rate-boss="'+htmlEscape(b.name)+'" data-rate-difficulty="'+htmlEscape(difficulty)+'" aria-label="'+htmlEscape(b.name+" "+difficulty+" 배율")+'" placeholder="미입력" value="'+htmlEscape(value)+'"'+disable+'><span class="rate-unit">%</span></div>';
      }else{
        code+='<span class="rate-read-value'+(value===""?' is-empty':'')+'">'+(value===""?'미입력':htmlEscape(value)+'<small>%</small>')+'</span>';
      }
      code+='</div>';
    });
    code+='</section>';
  };
  code+='<div class="rate-section-title"><strong>주간 보스</strong></div><div class="rate-grid'+(editingRates?' is-editing':' is-readonly')+'">';
  BOSSES.filter(b=>b.name!=="검은 마법사").forEach(renderBossCard);
  code+='</div>';
  const monthlyBoss=BOSSES.find(b=>b.name==="검은 마법사");
  if(monthlyBoss&&monthlyBoss.diff.some(d=>rateView==="all"||(rateView==="filled"?effectiveRate(monthlyBoss.name,d)!=="":effectiveRate(monthlyBoss.name,d)===""))){
    code+='<section class="rate-monthly-section"><div class="rate-section-title"><strong>월간 보스</strong><span>검은 마법사 · 매월 1회</span></div><div class="rate-grid rate-monthly-grid'+(editingRates?' is-editing':' is-readonly')+'">';
    renderBossCard(monthlyBoss);code+='</div></section>';
  }
  if((rateView==="empty"&&filled===40)||(rateView==="filled"&&filled===0))code+='<p class="rate-empty">표시할 배율이 없어요.</p>';
  if(loadError)code+='<p class="rate-error" role="alert">'+htmlEscape(loadError)+'</p>';
  if(editingRates){
    code+='<div class="rate-bottom-save"><div><strong>'+htmlEscape(chosen.name)+'</strong><span id="rateSaveStatus" class="rate-editor-status'+(dirty?' is-pending':'')+'">'+(saving?"저장 중…":dirty?"변경 "+dirty+"개 · 미저장":"변경사항 없음")+'</span></div><button type="button" class="rate-edit-toggle" id="rateEditToggle"'+disable+'>취소</button><button type="button" class="rate-save" id="rateSave"'+(!dirty||saving?' disabled':'')+'>'+(saving?'저장 중…':'저장')+'</button></div>';
  }
  root.innerHTML=code+'</div>';
}
function fieldChanged(input){
  if(!selected||saving||!editingRates)return;
  const boss=input.dataset.rateBoss,difficulty=input.dataset.rateDifficulty;
  const key=makeKey(selected,boss,difficulty);
  const value=String(input.value||"").trim();
  const stored=readRate(selected,boss,difficulty);
  if(value===""||value===stored){edits.delete(key);input.classList.remove("is-dirty")}
  else{edits.set(key,value);input.classList.add("is-dirty")}
  const info=document.getElementById("rateSaveStatus");
  if(info){info.textContent=edits.size?"변경 "+edits.size+"개 · 미저장":"변경사항 없음";info.classList.toggle("is-pending",edits.size>0)}
  const save=document.getElementById("rateSave");
  if(save)save.disabled=!edits.size;
  const reload=document.getElementById("rateRefresh");
  if(reload)reload.disabled=!!edits.size;
}
async function saveChanges(){
  if(!editingRates||saving||!edits.size)return;
  const all=[];
  for(const [key,value] of edits){
    const [char,boss,difficulty]=JSON.parse(key),number=Number(value);
    if(value===""||!Number.isFinite(number)||number<0||number>100000){
      notify(boss+" "+difficulty+" 배율을 확인해 주세요.");return;
    }
    all.push({key:char,boss,difficulty,value:number});
  }
  saving=true;renderRates();
  let done=0;
  try{
    for(let i=0;i<all.length;i+=150){
      const batch=all.slice(i,i+150);
      await api("boss-party-recruit","rate_bulk_set",{items:batch});
      batch.forEach(row=>{
        const ref=makeKey(row.key,row.boss,row.difficulty);
        edits.delete(ref);
        if(!rates[row.boss])rates[row.boss]={};
        if(!rates[row.boss][row.difficulty])rates[row.boss][row.difficulty]={};
        rates[row.boss][row.difficulty][row.key]=row.value;
      });
      done+=batch.length;
    }
    lastLoaded=Date.now();
    if(!edits.size){editingRates=false;resetRatePaste()}
    notify("공용 배율 "+done+"개를 저장했어요.");
  }catch(e){loadError=e.message||"공용 저장에 실패했어요.";notify("저장 실패: "+loadError)}
  finally{saving=false;renderRates()}
}
document.addEventListener("DOMContentLoaded",()=>{
  applyThemeUI();
  document.getElementById("partyThemeToggle").addEventListener("click",toggleTheme);
  document.querySelectorAll("[data-party-tab]").forEach(b=>b.addEventListener("click",()=>activateTab(b.dataset.partyTab)));
  const root=panel();
  root.addEventListener("toggle",e=>{if(e.target.id==="rateImportDetails")importOpen=e.target.open},true);
  root.addEventListener("focusout",e=>{
    if(!editingRates||saving||!e.target.matches("[data-rate-boss]")||e.target.value!=="")return;
    const stored=readRate(selected,e.target.dataset.rateBoss,e.target.dataset.rateDifficulty);
    if(stored!==""){e.target.value=stored;fieldChanged(e.target);}
  });
  root.addEventListener("input",e=>{
    if(e.target.id==="ratePaste"){
      pasteText=e.target.value;
      // Pasted text is parsed on the paste event below. Manual edits use the analyze button.
    }else if(e.target.matches("[data-rate-boss]"))fieldChanged(e.target);
  });
  root.addEventListener("paste",e=>{
    if(e.target.id!=="ratePaste"||saving||!editingRates)return;
    const raw=e.clipboardData&&e.clipboardData.getData("text/plain");
    if(typeof raw==="string"&&raw){
      e.preventDefault();
      importBossCutText(raw);
    }
  });
  root.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b||b.disabled)return;
    if(b.id==="rateSave")saveChanges();
    else if(b.id==="rateEditToggle")toggleRateEditor();
    else if(b.id==="rateRetry")loadAll();
    else if(b.id==="rateAnalyze"&&editingRates)importBossCutText(pasteText);
    else if(b.hasAttribute("data-rate-owner")){
      const name=b.dataset.rateOwner;
      const preferred=lastCharacterByOwner.get(name);
      const next=characters.find(c=>c.owner===name&&c.key===preferred)||characters.find(c=>c.owner===name);
      if(next&&characters.find(c=>c.key===selected)?.owner!==name)switchRateCharacter(next.key);
    }else if(b.hasAttribute("data-rate-character"))switchRateCharacter(b.dataset.rateCharacter);
    else if(b.hasAttribute("data-rate-view")&&!saving){rateView=b.dataset.rateView;renderRates();}
  });
  const tabFromHash=location.hash.replace("#","");
  const preferred=TABS[tabFromHash]?tabFromHash:localStorage.getItem(STORE_TAB);
  activateTab(preferred||"rates",!TABS[tabFromHash]);
  window.addEventListener("hashchange",()=>{
    const tab=location.hash.replace("#","");
    if(TABS[tab]&&tab!==currentTab)activateTab(tab,false);
  });
  window.addEventListener("beforeunload",e=>{
    if(!edits.size)return;
    e.preventDefault();e.returnValue="";
  });
});
})();