(function(){
"use strict";

const SUPABASE_URL="https://ibqpjcedzcllacbamrnu.supabase.co";
const SUPABASE_KEY="sb_publishable_s-EiUNh66D17Xd3JFGUyvA_aNEDNMKq";
const API_URL=SUPABASE_URL+"/functions/v1/boss-board-api";
const BOSSES=["스우","데미안","가엔슬","루시드","윌","더스크","진힐라","듄켈","세렌","칼로스","대적자","카링","흉성","벨로나","림보","발드릭스","유피테르","검은 마법사"];
const BOSS_DIFFICULTIES={
  "스우":["노말","하드","익스트림"],
  "데미안":["노말","하드"],
  "가엔슬":["노말","카오스"],
  "루시드":["이지","노말","하드"],
  "윌":["이지","노말","하드"],
  "더스크":["노말","카오스"],
  "진힐라":["노말","하드"],
  "듄켈":["노말","하드"],
  "세렌":["노말","하드","익스트림"],
  "칼로스":["이지","노말","카오스","익스트림"],
  "카링":["이지","노말","하드","익스트림"],
  "림보":["노말","하드"],
  "발드릭스":["노말","하드"],
  "유피테르":["노말","하드"],
  "대적자":["이지","노말","하드","익스트림"],
  "흉성":["노말","하드"],
  "벨로나":["이지","노말","하드"],
  "검은 마법사":["하드","익스트림"]
};
const BOSS_CRYSTAL_PRICES={
  "스우":{"노말":8350000,"하드":48900000,"익스트림":545000000},
  "데미안":{"노말":8750000,"하드":46400000},
  "가엔슬":{"노말":12700000,"카오스":71300000},
  "루시드":{"이지":14900000,"노말":17800000,"하드":59700000},
  "윌":{"이지":16100000,"노말":20500000,"하드":73200000},
  "더스크":{"노말":22000000,"카오스":66300000},
  "듄켈":{"노말":23700000,"하드":89600000},
  "진힐라":{"노말":67600000,"하드":100000000},
  "세렌":{"노말":167000000,"하드":302000000,"익스트림":1840000000},
  "칼로스":{"이지":238000000,"노말":479000000,"카오스":1230000000,"익스트림":4140000000},
  "대적자":{"이지":261000000,"노말":532000000,"하드":1390000000,"익스트림":4712000000},
  "카링":{"이지":320000000,"노말":593000000,"하드":1560000000,"익스트림":5387000000},
  "흉성":{"노말":576000000,"하드":2678000000},
  "벨로나":{"이지":396000000,"노말":824000000,"하드":2950000000},
  "림보":{"노말":995000000,"하드":2385000000},
  "발드릭스":{"노말":1320000000,"하드":3078000000},
  "유피테르":{"노말":1560000000,"하드":4845000000},
  "검은 마법사":{"하드":465000000,"익스트림":5680000000}
};
const MONTHLY=new Set(["검은 마법사"]);
const SOLO=new Set(["데미안","루시드","윌","더스크","진힐라","듄켈"]);
const LIMIT=12,DIFFS=["","x","이지","노말","하드","카오스","익스트림"];
const ACTIVE_KEY="boss-board-active-owner-v6",PIN_PREFIX="boss-board-pin-",CHAR_PREFIX="boss-board-active-char-";
const THEME_KEY="boss-board-theme-v1",PARTY_FILTER_KEY="boss-board-party-filter-v2";
const FIXED_OWNER_ORDER=["오똑","츠죠","피콕","꿈품은","달하늘의별을","띵스"];

let APP={owners:[]};
let BASE_BOARDS={};
let activeOwnerId=localStorage.getItem(ACTIVE_KEY)||"";
let activeCharByOwner={};
let saveTimer=null,dirty=false,saving=false,pollTimer=null;
let EDIT_VERSION=0,SELECT_ACTIVE=false,PENDING_RENDER=false;
let ADMIN_UNLOCKED=false,ADMIN_CODE="";
let PICKER=null;
let PARTY_FILTER=(function(){
  var saved=localStorage.getItem(PARTY_FILTER_KEY);
  if(saved==="all"||saved==="solo"||saved==="multi")return saved;
  return localStorage.getItem("boss-board-party-only-v1")==="1"?"multi":"all";
})();
let THEME_MODE=localStorage.getItem(THEME_KEY)==="dark"?"dark":"light";
const CHECKLIST_START="2026-09-24";
const PAGE_VIEW_KEY="boss-board-page-view-v1",ROUTE_SELECTION_PREFIX="boss-board-route-selection-v1-";
const ROUTE_SAVED_SLOTS_KEY="boss-board-route-saved-slots-v1";
let PAGE_VIEW=(function(){var v=localStorage.getItem(PAGE_VIEW_KEY);return v==="checklist"?"checklist":"board"})();
let CHECKLIST_MONTH=(function(){
  var d=new Date(),y=d.getFullYear(),m=d.getMonth()+1;
  if(y<2026||(y===2026&&m<9))return "2026-09";
  return y+"-"+String(m).padStart(2,"0");
})();
let BOSS_RUN_CHECKS={};
let BOSS_MONTHLY_CHECKS={};
let CHECKLIST_SELECTED_DATE="";
let CHECKLIST_LOADED=false;
let CHECKLIST_LOADING=false;
let CHECKLIST_LOAD_QUEUED=false;
let CHECKLIST_ERROR="";
let BOARD_VERSION="",CHECKLIST_VERSION="",POLL_STATUS_LOADING=false;
let CHECKLIST_REVISION=0;
let CHECKLIST_SAVING="";
let BOARD_SAVE_STATE={};
let CHECKLIST_DRAFTS={};
let LAST_KST_MONTH="";
let ROUTE_RESULT_READY=false;
let ROUTE_LOADED_RUNS=null;
let ROUTE_LOADED_SLOT=0;
let REMAINING_ONLY=localStorage.getItem("boss-board-remaining-only-v1")==="1";
let ROUTE_SLOT_ROWS=[],ROUTE_SLOTS_LOADED=false,ROUTE_SLOTS_LOADING=false,ROUTE_SLOTS_ERROR="",ROUTE_SLOT_BUSY=0,ROUTE_NAME_DRAFTS={};

function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(m){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]})}
function applyTheme(mode){
  THEME_MODE=mode==="dark"?"dark":"light";
  if(THEME_MODE==="dark")document.documentElement.setAttribute("data-theme","dark");
  else document.documentElement.removeAttribute("data-theme");
  localStorage.setItem(THEME_KEY,THEME_MODE);

  var meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute("content",THEME_MODE==="dark"?"#1c201c":"#f4f5f7");

  var btn=document.getElementById("themeToggle");
  if(btn){
    var dark=THEME_MODE==="dark";
    var icon=btn.querySelector(".theme-toggle-icon");
    var label=btn.querySelector(".theme-toggle-text");
    if(icon)icon.textContent=dark?"☀":"☾";
    if(label)label.textContent=dark?"라이트":"다크";
    btn.setAttribute("aria-label",dark?"라이트모드 켜기":"다크모드 켜기");
    btn.classList.toggle("is-dark",dark);
  }
}
function toggleTheme(){applyTheme(THEME_MODE==="dark"?"light":"dark")}
function toast(m){var e=document.getElementById("toast");e.textContent=m;e.classList.add("show");setTimeout(function(){e.classList.remove("show")},1900)}
function beginSelectInteraction(){SELECT_ACTIVE=true}
function endSelectInteraction(){
  SELECT_ACTIVE=false;
  if(PENDING_RENDER){
    PENDING_RENDER=false;
    setTimeout(function(){if(!SELECT_ACTIVE)render()},0);
  }
}
function guardedRender(){
  if(SELECT_ACTIVE){PENDING_RENDER=true;return}
  render();
}
function updateSaveUI(){
  var btn=document.getElementById("saveBoardBtn");
  var text=document.getElementById("saveText");
  var o=owner(),unlocked=!!(o&&isUnlocked(o.id)),board=PAGE_VIEW==="board";
  var actionGroup=document.getElementById("boardActionGroup");
  if(actionGroup)actionGroup.dataset.theme=o?ownerTheme(o.name):"default";
  if(btn){
    btn.hidden=!(unlocked&&(board||dirty||saving));
    btn.disabled=!unlocked||!dirty||saving;
    btn.classList.toggle("needs-save",!!(unlocked&&dirty&&!saving));
    btn.textContent=saving?"저장 중…":dirty?"저장":"저장 완료";
  }
  var edit=document.getElementById("unlockOwner");
  if(edit){
    edit.hidden=!board&&!dirty&&!saving;
    edit.disabled=!o||saving;
    edit.textContent=ADMIN_UNLOCKED?"관리자 종료":unlocked?"수정 종료":"수정";
    edit.setAttribute("aria-pressed",String(unlocked));
  }
  var ownerSection=document.getElementById("manageOwnerSection");
  if(ownerSection)ownerSection.hidden=!board||!unlocked;
  var hint=document.getElementById("manageEditHint");
  if(hint)hint.hidden=!board||unlocked;
  var dirtyHint=document.getElementById("manageDirtyHint");
  if(dirtyHint)dirtyHint.hidden=!dirty&&!saving;
  var label=document.getElementById("manageOwnerLabel");
  if(label)label.textContent=(o?o.name+" · ":"")+(ADMIN_UNLOCKED?"관리자 수정 중":unlocked?"수정 중":"보기 전용");
  var remove=document.getElementById("removeOwner");
  if(remove)remove.hidden=!board||!unlocked;
  ["renameOwner","changePinOwner","removeOwner"].forEach(function(id){var el=document.getElementById(id);if(el)el.disabled=!unlocked||dirty||saving});
  ["adminUnlock","addOwner"].forEach(function(id){var el=document.getElementById(id);if(el)el.disabled=!o||dirty||saving});
  var add=document.getElementById("addPlayer");if(add)add.disabled=!unlocked||saving;
  var manage=document.getElementById("manageOpen");if(manage)manage.disabled=!o;
  if(text){
    if(saving)text.textContent="저장 중…";
    else if(dirty)text.textContent="저장 필요";
    else text.textContent="공용 DB 저장됨";
    if(text.parentElement)text.parentElement.dataset.state=saving?"saving":dirty?"dirty":"saved";
  }
}
function pinKey(id){return PIN_PREFIX+id}
function getPin(id){return sessionStorage.getItem(pinKey(id))||""}
function setPin(id,pin){sessionStorage.setItem(pinKey(id),pin)}
function clearPin(id){sessionStorage.removeItem(pinKey(id))}
function isUnlocked(id){return ADMIN_UNLOCKED||!!getPin(id)}
function owner(){return APP.owners.find(function(o){return o.id===activeOwnerId})||APP.owners[0]||null}
function state(){var o=owner();return o?o.board:null}
function planned(c){return !!c&&c.difficulty!==""&&c.difficulty!=="x"}
function isMultiPartyCell(c){
  return planned(c)&&Number(c.count)>=2;
}
function matchesPartyFilter(c,mode){
  if(mode==="solo")return planned(c)&&Number(c.count)===1;
  if(mode==="multi")return isMultiPartyCell(c);
  return true;
}
function filteredPartyCount(mode){
  var st=state(),n=0;
  if(!st)return 0;
  st.players.forEach(function(_,pi){
    BOSSES.forEach(function(b){
      if(matchesPartyFilter(st.cells[b][pi]||emptyCell(),mode))n++;
    });
  });
  return n;
}
function updatePartyFilterUI(){
  var row=document.getElementById("partyFilterRow");
  if(!row)return;
  row.hidden=PAGE_VIEW!=="board";
  var remainingButton=document.getElementById("remainingBossFilter");
  if(remainingButton){remainingButton.classList.toggle("active",REMAINING_ONLY);remainingButton.setAttribute("aria-pressed",String(REMAINING_ONLY));}
  var o=owner();
  row.classList.add("owner-themed");
  if(o)row.setAttribute("data-theme",ownerTheme(o.name));
  Array.prototype.forEach.call(row.querySelectorAll("[data-party-filter]"),function(btn){
    var active=btn.dataset.partyFilter===PARTY_FILTER;
    btn.classList.toggle("active",active);
    btn.setAttribute("aria-pressed",active?"true":"false");
  });
}
function setPartyFilterMode(mode){
  if(mode!=="all"&&mode!=="solo"&&mode!=="multi")return;
  PARTY_FILTER=mode;
  localStorage.setItem(PARTY_FILTER_KEY,mode);
  renderDesktop();
  renderMobile();
  updatePartyFilterUI();
}

function pad2(n){return String(n).padStart(2,"0")}
function dateKeyUTC(d){return d.getUTCFullYear()+"-"+pad2(d.getUTCMonth()+1)+"-"+pad2(d.getUTCDate())}
function parseDateUTC(s){var p=String(s).split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]))}
function addDaysUTC(d,n){var x=new Date(d.getTime());x.setUTCDate(x.getUTCDate()+n);return x}
function formatShortDate(d){return (d.getUTCMonth()+1)+"."+pad2(d.getUTCDate())}
function changeChecklistMonth(delta){
  var p=CHECKLIST_MONTH.split("-").map(Number);
  var d=new Date(Date.UTC(p[0],p[1]-1+delta,1));
  var next=d.getUTCFullYear()+"-"+pad2(d.getUTCMonth()+1);
  if(next<"2026-09")return;
  CHECKLIST_MONTH=next;
  CHECKLIST_SELECTED_DATE="";
  renderChecklist();
}
function weekStartForDate(dateKey){
  var d=parseDateUTC(dateKey);
  var delta=(d.getUTCDay()-4+7)%7;
  return dateKeyUTC(addDaysUTC(d,-delta));
}
function koreaDateKey(){
  try{
    var parts=new Intl.DateTimeFormat("en-US",{
      timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"
    }).formatToParts(new Date());
    var values={};
    parts.forEach(function(p){if(p.type!=="literal")values[p.type]=p.value});
    return values.year+"-"+values.month+"-"+values.day;
  }catch(e){
    var now=new Date(Date.now()+9*60*60*1000);
    return now.getUTCFullYear()+"-"+pad2(now.getUTCMonth()+1)+"-"+pad2(now.getUTCDate());
  }
}
function currentBossWeekStart(){
  return weekStartForDate(koreaDateKey());
}
function currentKstMonthStart(){
  return monthStartForDate(koreaDateKey());
}
function handleKstMonthRollover(){
  var currentMonth=currentKstMonthStart();
  if(!LAST_KST_MONTH){LAST_KST_MONTH=currentMonth;return false}
  if(currentMonth===LAST_KST_MONTH)return false;
  LAST_KST_MONTH=currentMonth;
  Object.keys(CHECKLIST_DRAFTS).forEach(function(key){
    var draft=CHECKLIST_DRAFTS[key];
    if(draft&&draft.type==="monthly")delete CHECKLIST_DRAFTS[key];
  });
  CHECKLIST_MONTH=currentMonth.slice(0,7);
  CHECKLIST_SELECTED_DATE="";
  return true;
}
function monthGridDates(monthKey){
  var p=monthKey.split("-").map(Number),y=p[0],m=p[1]-1;
  var first=new Date(Date.UTC(y,m,1));
  var last=new Date(Date.UTC(y,m+1,0));
  var start=addDaysUTC(first,-first.getUTCDay());
  var endDelta=(6-last.getUTCDay()+7)%7;
  var end=addDaysUTC(last,endDelta);
  var out=[];
  for(var d=new Date(start.getTime());d<=end;d=addDaysUTC(d,1))out.push(dateKeyUTC(d));
  return out;
}
function defaultSelectedDateForMonth(monthKey){
  if(monthKey==="2026-09")return CHECKLIST_START;
  return monthKey+"-01";
}
function selectedCalendarDate(){
  if(!CHECKLIST_SELECTED_DATE || CHECKLIST_SELECTED_DATE.slice(0,7)!==CHECKLIST_MONTH){
    CHECKLIST_SELECTED_DATE=defaultSelectedDateForMonth(CHECKLIST_MONTH);
  }
  if(CHECKLIST_SELECTED_DATE<CHECKLIST_START)CHECKLIST_SELECTED_DATE=CHECKLIST_START;
  return CHECKLIST_SELECTED_DATE;
}
function setSelectedCalendarDate(dateKey){
  if(dateKey<CHECKLIST_START)return;
  CHECKLIST_SELECTED_DATE=dateKey;
  renderChecklist();
}
function monthRunStats(ownerId,monthKey){
  var total=0,count=0;
  var ownerRuns=BOSS_RUN_CHECKS[ownerId]||{};
  Object.keys(ownerRuns).forEach(function(weekStart){
    var week=ownerRuns[weekStart]||{};
    Object.keys(week).forEach(function(characterName){
      var bosses=week[characterName]||{};
      Object.keys(bosses).forEach(function(bossName){
        var x=bosses[bossName];
        var runDate=x&&String(x.runDate||weekStart);
        if(x&&x.completed&&runDate.slice(0,7)===monthKey){
          count++;
          total+=Math.max(0,Number(x.meso)||0);
        }
      });
    });
  });
  var monthStart=monthKey+"-01";
  var monthlyOwner=BOSS_MONTHLY_CHECKS[ownerId]||{};
  var month=monthlyOwner[monthStart]||{};
  Object.keys(month).forEach(function(characterName){
    var bosses=month[characterName]||{};
    Object.keys(bosses).forEach(function(bossName){
      var x=bosses[bossName];
      if(x&&x.completed){
        count++;
        total+=Math.max(0,Number(x.meso)||0);
      }
    });
  });
  return{count:count,total:total};
}
function bossRunItem(ownerId,weekStart,characterName,bossName){
  var o=BOSS_RUN_CHECKS[ownerId];
  var w=o&&o[weekStart];
  var c=w&&w[characterName];
  var item=c&&c[bossName];
  return item&&typeof item==="object"?item:{completed:false,meso:0,runDate:weekStart};
}
function setBossRunItem(ownerId,weekStart,characterName,bossName,item){
  if(!BOSS_RUN_CHECKS[ownerId])BOSS_RUN_CHECKS[ownerId]={};
  if(!BOSS_RUN_CHECKS[ownerId][weekStart])BOSS_RUN_CHECKS[ownerId][weekStart]={};
  if(!BOSS_RUN_CHECKS[ownerId][weekStart][characterName])BOSS_RUN_CHECKS[ownerId][weekStart][characterName]={};
  BOSS_RUN_CHECKS[ownerId][weekStart][characterName][bossName]=item;
}
function monthStartForDate(dateKey){
  return String(dateKey||koreaDateKey()).slice(0,7)+"-01";
}
function monthlyBossRunItem(ownerId,monthStart,characterName,bossName){
  var o=BOSS_MONTHLY_CHECKS[ownerId];
  var m=o&&o[monthStart];
  var c=m&&m[characterName];
  var item=c&&c[bossName];
  return item&&typeof item==="object"?item:{completed:false,meso:0,runDate:""};
}
function setMonthlyBossRunItem(ownerId,monthStart,characterName,bossName,item){
  if(!BOSS_MONTHLY_CHECKS[ownerId])BOSS_MONTHLY_CHECKS[ownerId]={};
  if(!BOSS_MONTHLY_CHECKS[ownerId][monthStart])BOSS_MONTHLY_CHECKS[ownerId][monthStart]={};
  if(!BOSS_MONTHLY_CHECKS[ownerId][monthStart][characterName])BOSS_MONTHLY_CHECKS[ownerId][monthStart][characterName]={};
  BOSS_MONTHLY_CHECKS[ownerId][monthStart][characterName][bossName]=item;
}
function sumBossRunMeso(ownerId,weekStart,characterName){
  var week=BOSS_RUN_CHECKS[ownerId]&&BOSS_RUN_CHECKS[ownerId][weekStart];
  if(!week)return 0;
  if(characterName){
    var bosses=week[characterName]||{};
    return Object.keys(bosses).reduce(function(sum,b){
      var x=bosses[b];return sum+(x&&x.completed?Math.max(0,Number(x.meso)||0):0);
    },0);
  }
  return Object.keys(week).reduce(function(sum,name){
    var bosses=week[name]||{};
    return sum+Object.keys(bosses).reduce(function(s,b){
      var x=bosses[b];return s+(x&&x.completed?Math.max(0,Number(x.meso)||0):0);
    },0);
  },0);
}
function dayRunData(ownerId,weekStart,runDate){
  var entries=[],total=0,pending=0;
  function collect(type,period,saved){
    var combined={};
    Object.keys(saved||{}).forEach(function(characterName){
      combined[characterName]=Object.assign({},saved[characterName]||{});
    });
    // Include staged manual changes so date highlights update immediately;
    // do not change persisted completion records until Save is pressed.
    Object.keys(CHECKLIST_DRAFTS).forEach(function(key){
      var draft=CHECKLIST_DRAFTS[key];
      if(!draft||draft.type!==type||String(draft.ownerId)!==String(ownerId))return;
      if(String(type==="monthly"?draft.monthStart:draft.weekStart)!==String(period))return;
      var characterName=String(draft.characterName||"");
      if(!combined[characterName])combined[characterName]={};
      combined[characterName][String(draft.bossName||"")]={
        completed:!!draft.completed,meso:Math.max(0,Number(draft.meso)||0),
        runDate:String(draft.runDate||""),pending:true
      };
    });
    Object.keys(combined).forEach(function(characterName){
      Object.keys(combined[characterName]).forEach(function(bossName){
        var item=combined[characterName][bossName];
        var itemDate=item&&String(item.runDate||(type==="weekly"?weekStart:""));
        if(!item||!item.completed||itemDate!==runDate)return;
        var meso=Math.max(0,Number(item.meso)||0);
        total+=meso;
        if(item.pending)pending++;
        entries.push({
          character:characterName,boss:bossName,meso:meso,
          pending:!!item.pending
        });
      });
    });
  }
  collect("weekly",weekStart,BOSS_RUN_CHECKS[ownerId]&&BOSS_RUN_CHECKS[ownerId][weekStart]);
  var monthStart=monthStartForDate(runDate);
  collect("monthly",monthStart,BOSS_MONTHLY_CHECKS[ownerId]&&BOSS_MONTHLY_CHECKS[ownerId][monthStart]);
  return{entries:entries,total:total,pending:pending};
}
function loadChecklist(show){
  if(CHECKLIST_LOADING){CHECKLIST_LOAD_QUEUED=true;return Promise.resolve();}
  CHECKLIST_LOADING=true;
  CHECKLIST_LOAD_QUEUED=false;
  CHECKLIST_ERROR="";
  var requestRevision=CHECKLIST_REVISION;
  if(show!==false)renderChecklist();
  return callApi("checklist_bootstrap").then(function(data){
    if(!data||data.ok!==true||!Array.isArray(data.bossRunChecklists)||!Array.isArray(data.monthlyBossRunChecklists)){
      throw new Error("서버 체크 기록이 올바르게 도착하지 않았어요.");
    }
    // Discard stale data, then fetch again so a busy reload cannot be lost.
    if(requestRevision!==CHECKLIST_REVISION||CHECKLIST_SAVING){
      CHECKLIST_LOAD_QUEUED=true;
      return;
    }
    var previousWeekly=BOSS_RUN_CHECKS,previousMonthly=BOSS_MONTHLY_CHECKS;
    var wasLoaded=CHECKLIST_LOADED;
    BOSS_RUN_CHECKS={};
    BOSS_MONTHLY_CHECKS={};
    (data.bossRunChecklists||[]).forEach(function(x){
      setBossRunItem(
        x.owner_id,
        x.week_start,
        String(x.character_name||""),
        String(x.boss_name||""),
        {
          completed:!!x.completed,
          meso:Math.max(0,Number(x.meso_earned)||0),
          runDate:String(x.run_date||x.week_start||"")
        }
      );
    });
    (data.monthlyBossRunChecklists||[]).forEach(function(x){
      setMonthlyBossRunItem(
        x.owner_id,
        String(x.month_start||""),
        String(x.character_name||""),
        String(x.boss_name||""),
        {
          completed:!!x.completed,
          meso:Math.max(0,Number(x.meso_earned)||0),
          runDate:String(x.run_date||"")
        }
      );
    });
    CHECKLIST_LOADED=true;
    if(typeof data.checklistVersion==="string")CHECKLIST_VERSION=data.checklistVersion;
    if(wasLoaded&&PAGE_VIEW==="board"){
      var currentOwner=owner(),changed=0;
      if(currentOwner){
        var id=currentOwner.id,week=currentBossWeekStart(),month=currentKstMonthStart();
        var oldWeekly=previousWeekly[id]&&previousWeekly[id][week]||{};
        var newWeekly=BOSS_RUN_CHECKS[id]&&BOSS_RUN_CHECKS[id][week]||{};
        var oldMonthly=previousMonthly[id]&&previousMonthly[id][month]||{};
        var newMonthly=BOSS_MONTHLY_CHECKS[id]&&BOSS_MONTHLY_CHECKS[id][month]||{};
        function trackChanges(oldGroup,newGroup,period){
          Object.keys(oldGroup).forEach(function(characterName){
            Object.keys(oldGroup[characterName]||{}).forEach(function(bossName){
              var before=oldGroup[characterName][bossName];
              var after=newGroup[characterName]&&newGroup[characterName][bossName];
              if(!after||!!before.completed===!!after.completed)return;
              var key=boardSaveKey(id,period,characterName,bossName);
              var status=BOARD_SAVE_STATE[key];
              if(status&&status.status==="pending")return;
              BOARD_SAVE_STATE[key]={status:"changed",message:"다른 기기에서 체크 상태가 변경됐어요."};
              changed++;
            });
          });
        }
        trackChanges(oldWeekly,newWeekly,week);
        trackChanges(oldMonthly,newMonthly,month);
      }
      if(changed)toast("다른 기기에서 "+changed+"개 보스 체크가 변경됐어요.");
    }
    if(PAGE_VIEW==="checklist")renderChecklist();
    else if(PAGE_VIEW==="board"){updateBoardTitle();renderDesktop();renderMobile()}
  }).catch(function(e){
    CHECKLIST_ERROR=e.message||"체크리스트를 불러오지 못했습니다.";
    if(show!==false)toast(CHECKLIST_ERROR);
    if(REMAINING_ONLY&&PAGE_VIEW==="board"&&!CHECKLIST_LOADED)renderBossCheckState();
  }).finally(function(){
    CHECKLIST_LOADING=false;
    if(CHECKLIST_LOAD_QUEUED&&!CHECKLIST_SAVING){
      CHECKLIST_LOAD_QUEUED=false;
      loadChecklist(false);
    }
  });
}
function renderBossCheckState(){
  if(PAGE_VIEW==="checklist")renderChecklist();
  else if(PAGE_VIEW==="board"){updateBoardTitle();renderDesktop();renderMobile()}
}
function checklistDraftKey(type,ownerId,period,characterName,bossName){
  return [type,ownerId,period,characterName,bossName].join("|");
}
function checklistDraftCount(){return Object.keys(CHECKLIST_DRAFTS).length}
function checklistHasDrafts(){return checklistDraftCount()>0}
function effectiveBossRunItem(ownerId,weekStart,characterName,bossName){
  var key=checklistDraftKey("weekly",ownerId,weekStart,characterName,bossName);
  return CHECKLIST_DRAFTS[key]||bossRunItem(ownerId,weekStart,characterName,bossName);
}
function effectiveMonthlyBossRunItem(ownerId,monthStart,characterName,bossName){
  var key=checklistDraftKey("monthly",ownerId,monthStart,characterName,bossName);
  return CHECKLIST_DRAFTS[key]||monthlyBossRunItem(ownerId,monthStart,characterName,bossName);
}
function stageChecklistBossRun(weekStart,runDate,characterName,bossName,pi,completed){
  var o=owner(),st=state();if(!o||!st||CHECKLIST_SAVING)return;
  CHECKLIST_REVISION++;
  var c=st.cells[bossName]&&st.cells[bossName][pi];
  if(!planned(c))return;

  var targets;
  try{targets=sharedPartyBossTargets(bossName,pi)}catch(e){toast(e.message);return}
  if(targets.length<=1){
    targets=[{
      ownerId:o.id,
      characterName:characterName,
      pi:pi,
      cell:c,
      payout:Math.round(bossWeeklyIncome(bossName,c))
    }];
  }
  var partyGroup=targets.length>1
    ?"weeklyparty|"+weekStart+"|"+bossName+"|"+targets.map(function(t){return t.ownerId+":"+t.characterName}).sort().join(",")
    :"";

  var alreadySaved=targets.every(function(t){
    var base=bossRunItem(t.ownerId,weekStart,t.characterName,bossName);
    return !!base.completed===!!completed && (!completed || String(base.runDate||"")===runDate);
  });
  targets.forEach(function(t){
    var base=bossRunItem(t.ownerId,weekStart,t.characterName,bossName);
    var key=checklistDraftKey("weekly",t.ownerId,weekStart,t.characterName,bossName);
    if(alreadySaved){
      delete CHECKLIST_DRAFTS[key];
    }else{
      CHECKLIST_DRAFTS[key]={
        type:"weekly",
        ownerId:t.ownerId,
        weekStart:weekStart,
        runDate:runDate,
        characterName:t.characterName,
        bossName:bossName,
        completed:!!completed,
        meso:completed?(base.completed?base.meso:t.payout):0,
        partyGroup:partyGroup,
        sourceOwnerId:o.id,
        sourceCharacterName:characterName
      };
    }
  });
  if(targets.length>1)toast(bossName+" · 공용 파티 "+targets.length+"명 같이 선택했어요.");
  renderChecklist();
}
function stageChecklistMonthlyBossRun(runDate,characterName,bossName,pi,completed){
  var o=owner(),st=state();if(!o||!st||CHECKLIST_SAVING)return;
  CHECKLIST_REVISION++;
  var c=st.cells[bossName]&&st.cells[bossName][pi];
  if(!planned(c))return;
  var monthStart=monthStartForDate(runDate);
  var targets;
  try{targets=sharedPartyBossTargets(bossName,pi)}catch(e){toast(e.message);return}
  if(targets.length<=1){
    targets=[{
      ownerId:o.id,
      characterName:characterName,
      pi:pi,
      cell:c,
      payout:Math.round(bossWeeklyIncome(bossName,c))
    }];
  }
  var partyGroup=targets.length>1
    ?"monthlyparty|"+monthStart+"|"+bossName+"|"+targets.map(function(t){return t.ownerId+":"+t.characterName}).sort().join(",")
    :"";

  var alreadySaved=targets.every(function(t){
    var base=monthlyBossRunItem(t.ownerId,monthStart,t.characterName,bossName);
    return !!base.completed===!!completed && (!completed || String(base.runDate||"")===String(runDate));
  });
  targets.forEach(function(t){
    var base=monthlyBossRunItem(t.ownerId,monthStart,t.characterName,bossName);
    var key=checklistDraftKey("monthly",t.ownerId,monthStart,t.characterName,bossName);
    if(alreadySaved){
      delete CHECKLIST_DRAFTS[key];
    }else{
      CHECKLIST_DRAFTS[key]={
        type:"monthly",
        ownerId:t.ownerId,
        monthStart:monthStart,
        runDate:runDate,
        characterName:t.characterName,
        bossName:bossName,
        completed:!!completed,
        meso:completed?t.payout:0,
        partyGroup:partyGroup,
        sourceOwnerId:o.id,
        sourceCharacterName:characterName
      };
    }
  });
  if(targets.length>1)toast(bossName+" · 공용 파티 "+targets.length+"명 같이 선택했어요.");
  renderChecklist();
}
function saveChecklistDrafts(){
  if(CHECKLIST_SAVING||!checklistHasDrafts())return;
  var drafts=Object.keys(CHECKLIST_DRAFTS).map(function(key){
    return {key:key,item:CHECKLIST_DRAFTS[key]};
  });
  var groups={};

  drafts.forEach(function(x){
    var d=x.item;
    var groupKey=d.partyGroup
      ?d.partyGroup+"|"+d.runDate
      :d.type+"|"+d.ownerId+"|"+(d.type==="monthly"?d.monthStart:d.weekStart)+"|"+d.runDate;
    if(!groups[groupKey]){
      groups[groupKey]={
        type:d.type,
        ownerId:d.ownerId,
        period:d.type==="monthly"?d.monthStart:d.weekStart,
        runDate:d.runDate,
        partyGroup:d.partyGroup||"",
        sourceOwnerId:d.sourceOwnerId||d.ownerId,
        sourceCharacterName:d.sourceCharacterName||d.characterName,
        items:[],
        keys:[]
      };
    }
    groups[groupKey].items.push({
      ownerId:d.ownerId,
      characterName:d.characterName,
      bossName:d.bossName,
      completed:d.completed,
      mesoEarned:d.meso
    });
    groups[groupKey].keys.push(x.key);
  });

  CHECKLIST_REVISION++;
  CHECKLIST_SAVING="manual";
  renderChecklist();

  var jobs=Object.keys(groups).map(function(groupKey){
    var g=groups[groupKey],action,payload;
    if(g.partyGroup){
      action=g.type==="monthly"?"save_monthly_party_run_atomic":"save_party_run_atomic";
      payload=g.type==="monthly"
        ?{
          monthStart:g.period,
          runDate:g.runDate,
          sourceOwnerId:g.sourceOwnerId,
          sourceCharacterName:g.sourceCharacterName,
          items:g.items
        }
        :{
          weekStart:g.period,
          runDate:g.runDate,
          sourceOwnerId:g.sourceOwnerId,
          sourceCharacterName:g.sourceCharacterName,
          items:g.items
        };
    }else{
      action=g.type==="monthly"?"save_monthly_boss_run_bulk":"save_boss_run_bulk";
      var ownerItems=g.items.map(function(item){
        return {
          characterName:item.characterName,
          bossName:item.bossName,
          completed:item.completed,
          mesoEarned:item.mesoEarned
        };
      });
      payload=g.type==="monthly"
        ?{ownerId:g.ownerId,monthStart:g.period,runDate:g.runDate,items:ownerItems}
        :{ownerId:g.ownerId,weekStart:g.period,runDate:g.runDate,items:ownerItems};
    }
    return callApi(action,payload).then(function(data){
      return {ok:true,group:g,data:data};
    }).catch(function(error){
      return {ok:false,group:g,error:error};
    });
  });

  Promise.all(jobs).then(function(results){
    var saved=0,failed=0,locked=0,lockMessage="";
    results.forEach(function(result){
      if(!result.ok){failed+=result.group.keys.length;return}
      var g=result.group;
      if(result.data.locked || (result.data.joinedExistingParty && result.data.lockedRunDate!==g.runDate)){
        locked+=result.group.keys.length;
        lockMessage=(result.data.lockedByCharacterName||"먼저 체크한 파티원")+"가 "+
          (result.data.lockedRunDate?formatShortDate(parseDateUTC(result.data.lockedRunDate)):"먼저")+"에 체크한 기록이 고정돼 있어요.";
      }
      if(g.partyGroup&&!result.data.locked&&!checkPartyResponse({items:result.data.items||[]},g.items,g.items[0].completed)){
        failed+=g.keys.length;
        return;
      }
      if(g.type==="monthly"){
        (result.data.items||[]).forEach(function(item){
          setMonthlyBossRunItem(
            item.owner_id,String(item.month_start||g.period),
            String(item.character_name||""),String(item.boss_name||""),
            {completed:!!item.completed,meso:Math.max(0,Number(item.meso_earned)||0),runDate:String(item.run_date||"")}
          );
        });
      }else{
        (result.data.items||[]).forEach(function(item){
          setBossRunItem(
            item.owner_id,String(item.week_start||g.period),
            String(item.character_name||""),String(item.boss_name||""),
            {completed:!!item.completed,meso:Math.max(0,Number(item.meso_earned)||0),runDate:String(item.run_date||g.runDate)}
          );
        });
      }
      result.group.keys.forEach(function(key){delete CHECKLIST_DRAFTS[key];saved++});
    });
    if(locked)toast(lockMessage||"먼저 체크한 파티원의 기록을 유지했어요.");
    else if(failed)toast(saved+"개 저장 · "+failed+"개 저장 실패");
    else toast(saved+"개 체크리스트 저장 완료");
  }).finally(function(){
    CHECKLIST_SAVING="";
    CHECKLIST_REVISION++;
    renderChecklist();
    loadChecklist(false);
  });
}

function boardSaveKey(ownerId,period,characterName,bossName){
  return [ownerId,period,characterName,bossName].join("|");
}
function markBoardSave(targets,period,bossName,status,message){
  targets.forEach(function(t){
    BOARD_SAVE_STATE[boardSaveKey(t.ownerId,period,t.characterName,bossName)]={
      status:status,message:message||""
    };
  });
}
function boardSaveBadge(bossName,pi){
  var o=owner(),st=state();
  if(!o||!st)return "";
  var period=MONTHLY.has(bossName)?currentKstMonthStart():currentBossWeekStart();
  var key=boardSaveKey(o.id,period,String(st.players[pi]||""),bossName);
  var record=BOARD_SAVE_STATE[key];
  if(!record)return "";
  var labels={pending:"저장 중…",saved:"✓ 저장 완료",failed:"⚠ 저장 실패",locked:"🔒 파티 기록 유지",changed:"↔ 다른 기기에서 변경됨"};
  return '<span class="board-check-save-status status-'+record.status+'" role="status" title="'+esc(record.message||labels[record.status])+'">'+labels[record.status]+'</span>';
}
function checkPartyResponse(data,targets,completed){
  if(!Array.isArray(data.items))throw new Error("서버에서 저장 결과를 받지 못했어요.");
  var keys=new Set(data.items.filter(function(row){
    return !!row.completed===!!completed;
  }).map(function(row){return String(row.owner_id)+"|"+String(row.character_name)}));
  return targets.every(function(t){return keys.has(t.ownerId+"|"+t.characterName)});
}

function saveBossRunCheck(weekStart,runDate,characterName,bossName,pi,completed){
  var o=owner(),st=state();if(!o||!st||CHECKLIST_SAVING)return;
  var c=st.cells[bossName]&&st.cells[bossName][pi];
  var payout=completed?Math.round(bossWeeklyIncome(bossName,c)):0;
  var target={ownerId:o.id,characterName:characterName};
  CHECKLIST_REVISION++;
  CHECKLIST_SAVING="single|"+o.id+"|"+weekStart+"|"+characterName+"|"+bossName;
  markBoardSave([target],weekStart,bossName,"pending");
  renderBossCheckState();
  callApi("save_boss_run_check",{
    ownerId:o.id,pin:getPin(o.id),adminCode:ADMIN_UNLOCKED?ADMIN_CODE:"",
    weekStart:weekStart,runDate:runDate,characterName:characterName,
    bossName:bossName,completed:completed,mesoEarned:payout
  }).then(function(data){
    var item=data.item;
    if(!item||!!item.completed!==!!completed)throw new Error("저장된 체크 상태가 요청과 달라요.");
    setBossRunItem(o.id,weekStart,characterName,bossName,{
      completed:!!item.completed,meso:Math.max(0,Number(item.meso_earned)||0),
      runDate:String(item.run_date||runDate)
    });
    markBoardSave([target],weekStart,bossName,"saved");
    toast(bossName+" · ✓ 저장 완료");
  }).catch(function(e){
    markBoardSave([target],weekStart,bossName,"failed",e.message);
    toast(bossName+" · 저장 실패: "+(e.message||"다시 눌러 주세요."));
  }).finally(function(){
    CHECKLIST_SAVING="";
    CHECKLIST_REVISION++;
    renderBossCheckState();
    loadChecklist(false);
  });
}
function saveMonthlyBossRunCheck(runDate,characterName,bossName,pi,completed){
  var o=owner(),st=state();if(!o||!st||CHECKLIST_SAVING)return;
  var c=st.cells[bossName]&&st.cells[bossName][pi];
  var payout=completed?Math.round(bossWeeklyIncome(bossName,c)):0;
  var monthStart=monthStartForDate(runDate);
  var target={ownerId:o.id,characterName:characterName};
  CHECKLIST_REVISION++;
  CHECKLIST_SAVING="monthly|"+o.id+"|"+monthStart+"|"+characterName+"|"+bossName;
  markBoardSave([target],monthStart,bossName,"pending");
  renderBossCheckState();
  callApi("save_monthly_boss_run_check",{
    ownerId:o.id,monthStart:monthStart,runDate:runDate,characterName:characterName,
    bossName:bossName,completed:completed,mesoEarned:payout
  }).then(function(data){
    var item=data.item;
    if(!item||!!item.completed!==!!completed)throw new Error("월간 보스 저장 상태가 요청과 달라요.");
    setMonthlyBossRunItem(o.id,String(item.month_start||monthStart),characterName,bossName,{
      completed:!!item.completed,meso:Math.max(0,Number(item.meso_earned)||0),
      runDate:String(item.run_date||"")
    });
    markBoardSave([target],monthStart,bossName,"saved");
    toast(bossName+" · ✓ 저장 완료");
  }).catch(function(e){
    markBoardSave([target],monthStart,bossName,"failed",e.message);
    toast(bossName+" · 저장 실패: "+(e.message||"다시 눌러 주세요."));
  }).finally(function(){
    CHECKLIST_SAVING="";
    CHECKLIST_REVISION++;
    renderBossCheckState();
    loadChecklist(false);
  });
}
function plannedWeeklyBossesForCharacter(pi){
  var st=state();if(!st)return[];
  return BOSSES.filter(function(b){
    if(MONTHLY.has(b))return false;
    return planned(st.cells[b]&&st.cells[b][pi]);
  });
}
function weekRunProgress(ownerId,weekStart){
  var st=state();if(!st)return{done:0,total:0};
  var done=0,total=0;
  st.players.forEach(function(name,pi){
    plannedWeeklyBossesForCharacter(pi).forEach(function(b){
      total++;
      if(bossRunItem(ownerId,weekStart,name,b).completed)done++;
    });
  });
  return{done:done,total:total};
}
function characterBossRunsChecked(ownerId,weekStart,characterName,pi){
  var bosses=plannedWeeklyBossesForCharacter(pi);
  return bosses.length>0&&bosses.every(function(b){
    return !!bossRunItem(ownerId,weekStart,characterName,b).completed;
  });
}
function toggleCharacterBossRuns(weekStart,runDate,characterName,pi){
  var o=owner(),st=state();if(!o||!st||CHECKLIST_SAVING)return;
  var bosses=plannedWeeklyBossesForCharacter(pi);
  if(!bosses.length){toast("이 캐릭터에 등록된 주간 보스가 없어요.");return}
  var allChecked=bosses.every(function(b){
    return !!effectiveBossRunItem(o.id,weekStart,characterName,b).completed;
  });
  bosses.forEach(function(b){
    stageChecklistBossRun(weekStart,runDate,characterName,b,pi,!allChecked);
  });
  renderChecklist();
}
function renderChecklist(){
  var panel=document.getElementById("checklistPanel");
  if(!panel)return;
  var o=owner(),st=state();
  if(!o||!st){panel.innerHTML='<div class="checklist-loading">주인이 없습니다.</div>';return}
  if(!CHECKLIST_LOADED){
    panel.innerHTML='<div class="checklist-loading">'+(CHECKLIST_LOADING?"체크리스트를 불러오는 중…":"체크리스트를 불러와 주세요.")+'</div>';
    return;
  }

  var p=CHECKLIST_MONTH.split("-"),monthNum=Number(p[1]),title=Number(p[0])+"년 "+monthNum+"월";
  var theme=ownerTheme(o.name);
  var gridDates=monthGridDates(CHECKLIST_MONTH);
  var pickedDate=selectedCalendarDate();
  var pickedWeek=weekStartForDate(pickedDate);
  var pickedWeekEnd=dateKeyUTC(addDaysUTC(parseDateUTC(pickedWeek),6));
  var progress=weekRunProgress(o.id,pickedWeek);
  var pickedDayData=dayRunData(o.id,pickedWeek,pickedDate);
  var weekMeso=sumBossRunMeso(o.id,pickedWeek);
  var weekEstimate=Math.round(ownerWeeklyIncome());
  var monthStats=monthRunStats(o.id,CHECKLIST_MONTH);

  var h='<div class="checklist-card monthly-calendar owner-themed" data-theme="'+theme+'">'+
    '<div class="checklist-toolbar">'+
      '<button class="checklist-month-btn" data-month-move="-1" '+(CHECKLIST_MONTH==="2026-09"?"disabled":"")+' aria-label="이전 달">‹</button>'+
      '<div class="checklist-month-title"><strong>'+title+'</strong>'+
        '<span>'+esc(o.name)+' · '+monthStats.count+'개 보스 완료</span>'+
        '<b class="checklist-month-meso">월 누적 획득 '+formatEok(monthStats.total)+'</b>'+
      '</div>'+
      '<button class="checklist-month-btn" data-month-move="1" aria-label="다음 달">›</button>'+
    '</div>'+
    '<div class="calendar-weekdays month-weekdays">'+
      '<span class="weekday-sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="weekday-sat">토</span>'+
    '</div>'+
    '<div class="month-calendar-grid">';

  gridDates.forEach(function(dateKey,index){
    var d=parseDateUTC(dateKey);
    var weekStart=weekStartForDate(dateKey);
    var dayData=dayRunData(o.id,weekStart,dateKey);
    var outside=dateKey.slice(0,7)!==CHECKLIST_MONTH;
    var disabled=dateKey<CHECKLIST_START;
    var day=d.getUTCDay();
    var weekendClass=day===6?" saturday":(day===0?" sunday":"");
    var selected=dateKey===pickedDate;
    var hasRuns=dayData.entries.length>0;

    h+='<button type="button" class="month-day'+weekendClass+(hasRuns?" has-runs":"")+
      (outside?" outside":"")+(disabled?" disabled":"")+(selected?" selected":"")+
      '" data-month-date="'+dateKey+'" aria-label="'+esc(dateKey+" · "+dayData.entries.length+"건"+
      (dayData.total>0?" · "+formatEok(dayData.total):""))+'" aria-pressed="'+(selected?"true":"false")+'" '+
      (disabled?"disabled":"")+'>'+
      '<span class="month-day-top">'+
        '<span class="month-day-date">'+d.getUTCDate()+'</span>'+
        (hasRuns?'<span class="month-day-complete-count'+(dayData.pending?" is-pending":"")+'">'+dayData.entries.length+'건</span>':"")+
      '</span><span class="month-day-runs">';

    dayData.entries.slice(0,2).forEach(function(entry){
      h+='<em class="month-day-entry'+(entry.pending?" is-pending":"")+'" title="'+esc(entry.character+" · "+entry.boss+(entry.pending?" · 저장 전":""))+'">'+
        '<i>'+esc(entry.character)+'</i><span>'+esc(entry.boss)+'</span></em>';
    });
    if(dayData.entries.length>2)h+='<em class="more">외 '+(dayData.entries.length-2)+'건</em>';

    h+='</span>'+(dayData.total>0?'<span class="month-day-total">'+formatEok(dayData.total)+'</span>':"")+
    '</button>';
  });

  h+='</div>'+
    '<section class="selected-day-panel">'+
      '<div class="week-run-head selected-day-head">'+
        '<div><strong>'+formatShortDate(parseDateUTC(pickedDate))+'에 잡은 보스 체크</strong>'+
        '<span>'+formatShortDate(parseDateUTC(pickedWeek))+' 목 ~ '+formatShortDate(parseDateUTC(pickedWeekEnd))+' 수 · 주간 '+progress.done+'/'+progress.total+' · <b class="picked-day-count">선택일 '+pickedDayData.entries.length+'개 체크</b>'+(pickedDayData.pending?' · <b class="picked-day-pending">저장 전 '+pickedDayData.pending+'개</b>':"")+'</span></div>'+
        '<div class="selected-day-actions">'+
          '<button type="button" class="checklist-save-btn '+(checklistHasDrafts()?"has-changes":"")+'" data-checklist-save="1" '+((CHECKLIST_SAVING||!checklistHasDrafts())?"disabled":"")+'>'+(CHECKLIST_SAVING==="manual"?"저장 중…":(checklistHasDrafts()?"변경사항 저장 ("+checklistDraftCount()+")":"저장됨"))+'</button>'+
          '<div class="week-run-money"><small>주간 획득</small><b>'+formatEok(weekMeso)+'</b><em>예상 '+formatEok(weekEstimate)+'</em></div>'+
        '</div>'+
      '</div>'+
      '<div class="character-run-grid">';

  st.players.forEach(function(characterName,pi){
    var bosses=plannedWeeklyBossesForCharacter(pi);
    var charEarned=sumBossRunMeso(o.id,pickedWeek,characterName);
    var charEstimate=Math.round(characterWeeklyIncome(pi));
    var charDone=bosses.filter(function(b){return effectiveBossRunItem(o.id,pickedWeek,characterName,b).completed}).length;

    var charAllChecked=bosses.length>0&&bosses.every(function(b){return !!effectiveBossRunItem(o.id,pickedWeek,characterName,b).completed});
    var charBulkSaving=CHECKLIST_SAVING==="manual";
    h+='<section class="character-run-card">'+
      '<header class="character-run-head">'+
        '<div class="character-run-title"><strong>'+esc(characterName)+'</strong><span>'+charDone+'/'+bosses.length+' 완료</span></div>'+
        '<div class="character-run-tools">'+
          '<button type="button" class="character-toggle-all '+(charAllChecked?"all-checked":"")+'" data-char-toggle="1" data-week="'+pickedWeek+'" data-run-date="'+pickedDate+'" data-character="'+esc(characterName)+'" data-pi="'+pi+'" '+((CHECKLIST_SAVING||!bosses.length)?"disabled":"")+'>'+(charBulkSaving?"저장 중…":(charAllChecked?"전체 해제":"전체 체크"))+'</button>'+
          '<div class="character-run-income"><small>획득</small><b>'+formatEok(charEarned)+'</b><em>/ '+formatEok(charEstimate)+'</em></div>'+
        '</div>'+
      '</header>'+
      '<div class="boss-run-list">';

    if(!bosses.length){
      h+='<div class="boss-run-empty">등록된 주간 보스 없음</div>';
    }else{
      bosses.forEach(function(b){
        var c=st.cells[b][pi]||emptyCell();
        var item=effectiveBossRunItem(o.id,pickedWeek,characterName,b);
        var checked=!!item.completed;
        var doneOnPickedDay=checked&&String(item.runDate||pickedWeek)===pickedDate;
        var pendingDayCheck=!!CHECKLIST_DRAFTS[checklistDraftKey("weekly",o.id,pickedWeek,characterName,b)];
        var payout=checked?Math.max(0,Number(item.meso)||0):Math.round(bossWeeklyIncome(b,c));
        var saveKey=o.id+"|"+pickedWeek+"|"+characterName+"|"+b;
        var saving=!!CHECKLIST_SAVING;
        var runLabel=checked&&item.runDate?formatShortDate(parseDateUTC(item.runDate))+(doneOnPickedDay?" · 선택일 완료":" 완료 · "+formatShortDate(parseDateUTC(pickedDate))+"로 이동"):formatShortDate(parseDateUTC(pickedDate))+"에 체크";

        h+='<label class="boss-run-row '+(checked?(doneOnPickedDay?"done done-on-picked-date":"done done-other-date"):"")+(pendingDayCheck?" pending-day-check":"")+'">'+
          '<input class="boss-run-checkbox" type="checkbox" data-week="'+pickedWeek+'" data-run-date="'+pickedDate+'" data-character="'+esc(characterName)+'" data-pi="'+pi+'" data-boss="'+esc(b)+'" '+(doneOnPickedDay?"checked":"")+' '+(saving?"disabled":"")+'>'+
          '<span class="boss-run-check">'+(doneOnPickedDay?"✓":"")+'</span>'+
          '<span class="boss-run-name"><strong>'+esc(b)+'</strong><small>'+esc(c.difficulty||"")+' · '+runLabel+'</small></span>'+
          '<span class="boss-run-meso"><small>'+(checked?"획득":"예상")+'</small><b>'+formatEok(payout)+'</b></span>'+
        '</label>';
      });
    }

    var monthlyBosses=BOSSES.filter(function(b){
      return MONTHLY.has(b)&&planned(st.cells[b]&&st.cells[b][pi]);
    });
    if(monthlyBosses.length){
      h+='<div class="boss-run-section-label">월간</div>';
      monthlyBosses.forEach(function(b){
        var c=st.cells[b][pi]||emptyCell();
        var monthStart=monthStartForDate(pickedDate);
        var item=effectiveMonthlyBossRunItem(o.id,monthStart,characterName,b);
        var checked=!!item.completed;
        var doneOnPickedDay=checked&&String(item.runDate||"")===pickedDate;
        var pendingDayCheck=!!CHECKLIST_DRAFTS[checklistDraftKey("monthly",o.id,monthStart,characterName,b)];
        var payout=checked?Math.max(0,Number(item.meso)||0):Math.round(bossWeeklyIncome(b,c));
        var saving=!!CHECKLIST_SAVING;
        var runLabel=checked&&item.runDate?formatShortDate(parseDateUTC(item.runDate))+(doneOnPickedDay?" · 선택일 완료":" · 다른 날짜 완료"):formatShortDate(parseDateUTC(pickedDate))+"에 체크";
        h+='<label class="boss-run-row monthly-run '+(checked?(doneOnPickedDay?"done done-on-picked-date":"done done-other-date"):"")+(pendingDayCheck?" pending-day-check":"")+'">'+
          '<input class="boss-run-checkbox" type="checkbox" data-monthly="1" data-month-start="'+monthStart+'" data-run-date="'+pickedDate+'" data-character="'+esc(characterName)+'" data-pi="'+pi+'" data-boss="'+esc(b)+'" '+(checked?"checked":"")+' '+(saving?"disabled":"")+'>'+
          '<span class="boss-run-check">'+(checked?"✓":"")+'</span>'+
          '<span class="boss-run-name"><strong>'+esc(b)+'</strong><small>'+esc(c.difficulty||"")+' · 월 1회 · '+runLabel+'</small></span>'+
          '<span class="boss-run-meso"><small>'+(checked?"획득":"예상")+'</small><b>'+formatEok(payout)+'</b></span>'+
        '</label>';
      });
    }

    h+='</div></section>';
  });

  h+='</div></section></div>';
  panel.innerHTML=h;

  Array.prototype.forEach.call(panel.querySelectorAll("[data-month-move]"),function(btn){
    btn.onclick=function(){changeChecklistMonth(Number(btn.dataset.monthMove)||0)};
  });
  Array.prototype.forEach.call(panel.querySelectorAll(".month-day[data-month-date]"),function(btn){
    btn.onclick=function(){setSelectedCalendarDate(btn.dataset.monthDate)};
  });
  Array.prototype.forEach.call(panel.querySelectorAll("[data-char-toggle]"),function(btn){
    btn.onclick=function(){
      toggleCharacterBossRuns(
        btn.dataset.week,
        btn.dataset.runDate,
        btn.dataset.character,
        Number(btn.dataset.pi)
      );
    };
  });
  Array.prototype.forEach.call(panel.querySelectorAll("[data-checklist-save]"),function(btn){
    btn.onclick=saveChecklistDrafts;
  });
  Array.prototype.forEach.call(panel.querySelectorAll(".boss-run-checkbox"),function(input){
    input.onchange=function(){
      var desired=!!input.checked,o=owner();
      if(!o)return;
      if(input.dataset.monthly==="1"){
        var monthStart=input.dataset.monthStart||monthStartForDate(input.dataset.runDate);
        stageChecklistMonthlyBossRun(
          input.dataset.runDate,
          input.dataset.character,
          input.dataset.boss,
          Number(input.dataset.pi),
          desired
        );
      }else{
        stageChecklistBossRun(
          input.dataset.week,
          input.dataset.runDate,
          input.dataset.character,
          input.dataset.boss,
          Number(input.dataset.pi),
          desired
        );
      }
    };
  });
}

function routeOwnerRank(name){
  var i=FIXED_OWNER_ORDER.indexOf(name);
  return i<0?999:i;
}
function routeParticipantSort(a,b){
  var ar=routeOwnerRank(a.owner),br=routeOwnerRank(b.owner);
  if(ar!==br)return ar-br;
  if(a.owner!==b.owner)return String(a.owner||"").localeCompare(String(b.owner||""),"ko");
  return String(a.character||"").localeCompare(String(b.character||""),"ko");
}
function routeParticipantsForCell(sourceOwner,sourceCharacter,c){
  var people=[{owner:sourceOwner.name,character:String(sourceCharacter||"").trim()}];
  var need=Math.max(0,Number(c.count||0)-1);
  for(var i=0;i<need;i++){
    var character=String((c.names&&c.names[i])||"").trim()||"미정";
    var owned=character!=="미정"?characterOwner(character):null;
    people.push({owner:owned?owned.name:"",character:character});
  }
  return people.sort(routeParticipantSort);
}
function routeRunKey(boss,difficulty,participants){
  return boss+"|"+difficulty+"|"+participants.map(function(p){return(p.owner||"?")+":"+p.character}).join("|");
}
function partyRouteSignature(run){
  return run.participants.map(function(p){return(p.owner||"?")+"::"+p.character}).join("|");
}
function collectPartyRouteRuns(focusOwner,includeAll){
  var runs=[],seen={};
  if(!focusOwner)return runs;
  APP.owners.forEach(function(sourceOwner){
    var st=sourceOwner.board;
    if(!st)return;
    st.players.forEach(function(sourceCharacter,pi){
      BOSSES.forEach(function(boss){
        if(MONTHLY.has(boss))return;
        var c=st.cells[boss]&&st.cells[boss][pi];
        if(!isMultiPartyCell(c)||c._sync)return;

        var participants=routeParticipantsForCell(sourceOwner,sourceCharacter,c);
        var focus=participants.find(function(p){return p.owner===focusOwner.name});

        /* Personal mode only: current owner must participate.
           Party-wide mode: every original 2+ party from every board is included. */
        if(!includeAll&&!focus)return;

        var key=routeRunKey(boss,c.difficulty,participants);
        if(seen[key])return;
        seen[key]=1;
        runs.push({
          id:key,
          boss:boss,
          difficulty:c.difficulty,
          partyCount:Math.max(2,Number(c.count)||participants.length),
          participants:participants,
          focusCharacter:focus?focus.character:"",
          sourceOwner:sourceOwner.name,
          sourceCharacter:String(sourceCharacter||"").trim()
        });
      });
    });
  });

  runs.sort(function(a,b){
    if(!includeAll){
      var ac=(focusOwner.board&&focusOwner.board.players||[]).indexOf(a.focusCharacter);
      var bc=(focusOwner.board&&focusOwner.board.players||[]).indexOf(b.focusCharacter);
      if(ac<0)ac=999;if(bc<0)bc=999;
      return ac-bc||BOSSES.indexOf(a.boss)-BOSSES.indexOf(b.boss)||a.id.localeCompare(b.id,"ko");
    }
    var ai=BOSSES.indexOf(a.boss),bi=BOSSES.indexOf(b.boss);
    return ai-bi||partyRouteSignature(a).localeCompare(partyRouteSignature(b),"ko")||a.id.localeCompare(b.id,"ko");
  });
  return runs;
}
function routeQuickStateKey(){
  return ROUTE_SELECTION_PREFIX+"simple-state-v5";
}
function routeCharacterSelectorKey(ownerName,characterName){
  return String(ownerName||"")+"\u0001"+String(characterName||"");
}
function emptyRouteQuickState(){
  return{characters:[],excludedCharacters:[],excludedRuns:[]};
}
function routeQuickState(){
  try{
    var storageKey=routeQuickStateKey();
    var raw=localStorage.getItem(storageKey);
    if(raw===null){
      var legacy=localStorage.getItem(ROUTE_SELECTION_PREFIX+"simple-state-v4");
      if(legacy!==null){
        var old=JSON.parse(legacy);
        var migrated={
          characters:Array.isArray(old.characters)?old.characters.filter(Boolean):[],
          excludedCharacters:[],
          excludedRuns:Array.isArray(old.excludedRuns)?old.excludedRuns.filter(Boolean):[]
        };
        localStorage.setItem(storageKey,JSON.stringify(migrated));
        return migrated;
      }
    }
    var parsed=JSON.parse(raw||"{}");
    return{
      characters:Array.isArray(parsed.characters)?parsed.characters.filter(Boolean):[],
      excludedCharacters:Array.isArray(parsed.excludedCharacters)?parsed.excludedCharacters.filter(Boolean):[],
      excludedRuns:Array.isArray(parsed.excludedRuns)?parsed.excludedRuns.filter(Boolean):[]
    };
  }catch(e){
    return emptyRouteQuickState();
  }
}
function saveRouteQuickState(state){
  localStorage.setItem(routeQuickStateKey(),JSON.stringify({
    characters:(state.characters||[]).slice(),
    excludedCharacters:(state.excludedCharacters||[]).slice(),
    excludedRuns:(state.excludedRuns||[]).slice()
  }));
}
function routeSelectedFromState(runs,state){
  state=state||emptyRouteQuickState();
  var characterSet=new Set(state.characters||[]);
  var excludedCharacterSet=new Set(state.excludedCharacters||[]);
  var excludedRunSet=new Set(state.excludedRuns||[]);
  var valid=new Set((runs||[]).map(function(run){return run.id}));
  return new Set((runs||[]).filter(function(run){
    if(excludedRunSet.has(run.id))return false;
    if(run.participants.some(function(p){
      return excludedCharacterSet.has(routeCharacterSelectorKey(p.owner,p.character));
    }))return false;
    return run.participants.some(function(p){
      return characterSet.has(routeCharacterSelectorKey(p.owner,p.character));
    });
  }).map(function(run){return run.id}).filter(function(id){return valid.has(id)}));
}
function selectedRouteIds(focusOwner,runs){
  return routeSelectedFromState(runs,routeQuickState());
}
function groupPartyRouteRuns(runs){
  var map={},order=[];
  runs.forEach(function(run){
    var sig=partyRouteSignature(run);
    if(!map[sig]){
      map[sig]={signature:sig,participants:run.participants,bosses:[]};
      order.push(sig);
    }
    map[sig].bosses.push({name:run.boss,difficulty:run.difficulty,id:run.id});
  });
  return order.map(function(sig){
    var g=map[sig];
    g.bosses.sort(function(a,b){
      var ai=BOSSES.indexOf(a.name),bi=BOSSES.indexOf(b.name);
      return ai-bi||String(a.difficulty).localeCompare(String(b.difficulty),"ko");
    });
    return g;
  });
}
function overallGroupMetrics(group,lastByOwner,seenByOwner){
  var changed=[],same=[],revisited=[];
  group.participants.forEach(function(p){
    if(!p.owner||!p.character||p.character==="미정")return;
    var last=lastByOwner[p.owner];
    if(last){
      if(last===p.character)same.push(p.owner);
      else{
        changed.push(p.owner);
        if(seenByOwner[p.owner]&&seenByOwner[p.owner][p.character])revisited.push(p.owner);
      }
    }
  });
  return{
    changed:changed,
    same:same,
    revisited:revisited,
    score:changed.length*100+revisited.length*260-same.length*12-group.bosses.length
  };
}
function applyOverallGroupState(group,lastByOwner,seenByOwner){
  group.participants.forEach(function(p){
    if(!p.owner||!p.character||p.character==="미정")return;
    lastByOwner[p.owner]=p.character;
    if(!seenByOwner[p.owner])seenByOwner[p.owner]={};
    seenByOwner[p.owner][p.character]=true;
  });
}
function routeSavedSlots(){
  return [1,2,3].map(function(no){
    var row=ROUTE_SLOT_ROWS.find(function(x){return x.slot===no});
    return row&&row.runs&&row.runs.length?{name:row.name,runs:row.runs,savedAt:row.updated_at}:null;
  });
}
function legacyRouteSlot(no){
  try{var item=JSON.parse(localStorage.getItem(ROUTE_SAVED_SLOTS_KEY)||"[]")[no-1];return item&&Array.isArray(item.runs)&&item.runs.length?item:null}catch(e){return null}
}
async function loadRouteSlots(refresh){
  if(ROUTE_SLOTS_LOADING||ROUTE_SLOT_BUSY)return;
  ROUTE_SLOTS_LOADING=true;
  try{
    var data=await callApi("route_slots");
    var changed=JSON.stringify(ROUTE_SLOT_ROWS)!==JSON.stringify(data.slots);
    ROUTE_SLOT_ROWS=data.slots||[];
    ROUTE_SLOTS_LOADED=true;ROUTE_SLOTS_ERROR="";
    if(changed||refresh){if(PAGE_VIEW==="route")guardedRender();}
  }catch(e){ROUTE_SLOTS_ERROR=e.message;if(refresh&&PAGE_VIEW==="route")renderPartyRoute();}
  finally{ROUTE_SLOTS_LOADING=false;}
}
async function writeRouteSlot(action,no,runs,name){
  if(ROUTE_SLOT_BUSY||!ROUTE_SLOTS_LOADED)return;
  var row=ROUTE_SLOT_ROWS.find(function(x){return x.slot===no});
  if(!row)return;
  ROUTE_SLOT_BUSY=no;renderPartyRoute();
  try{
    var data=await callApi(action,{slot:no,revision:row.revision,name:name,runs:runs});
    ROUTE_SLOT_ROWS=ROUTE_SLOT_ROWS.map(function(x){return x.slot===no?data.item:x});
    delete ROUTE_NAME_DRAFTS[no];
    if(action==="save_route_slot")ROUTE_LOADED_SLOT=no;
    if(action==="delete_route_slot"&&ROUTE_LOADED_SLOT===no)invalidateRouteResult();
    toast(action==="delete_route_slot"?"저장한 루트를 삭제했어요.":action==="rename_route_slot"?"루트 이름을 변경했어요.":"홈페이지에 루트를 저장했어요.");
  }catch(e){
    toast(e.message);
    if(e.status===409){
      ROUTE_SLOTS_LOADED=false;
      ROUTE_SLOT_BUSY=0;
      await loadRouteSlots(false);
    }
  }finally{ROUTE_SLOT_BUSY=0;renderPartyRoute();}
}
function cloneRouteRuns(runs){
  return JSON.parse(JSON.stringify(runs||[]));
}
function routeSavedAtLabel(value){
  if(!value)return "";
  try{
    return new Date(value).toLocaleString("ko-KR",{
      month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"
    });
  }catch(e){
    return "";
  }
}
function invalidateRouteResult(){
  ROUTE_RESULT_READY=false;
  ROUTE_LOADED_RUNS=null;
  ROUTE_LOADED_SLOT=0;
}
function routeSaveSlotsHtml(displayRuns){
  var slots=routeSavedSlots(),locked=!!ROUTE_SLOT_BUSY||!ROUTE_SLOTS_LOADED;
  return '<section class="route-save-section">'+
    '<div class="route-save-head"><div><strong>루트 저장</strong><span>이 홈페이지에 최대 3개까지 저장됩니다. PC와 모바일에서 함께 불러올 수 있어요.</span></div></div>'+
    (ROUTE_SLOTS_ERROR?'<p class="route-save-error" role="alert">저장 목록을 불러오지 못했어요. <button type="button" data-route-retry>다시 불러오기</button></p>':'')+
    '<div class="route-save-grid">'+slots.map(function(slot,index){
      var no=index+1,name=Object.prototype.hasOwnProperty.call(ROUTE_NAME_DRAFTS,no)?ROUTE_NAME_DRAFTS[no]:(slot?slot.name:"");
      var disabled=locked?' disabled':'';
      return '<article class="route-save-slot '+(slot?'filled':'empty')+' '+(ROUTE_LOADED_SLOT===no?'active':'')+'">'+
        '<div><label class="route-name-label" for="route-name-'+no+'">루트 '+no+'</label>'+
        '<input class="route-name-input" id="route-name-'+no+'" data-route-name="'+no+'" value="'+esc(name)+'" maxlength="40" placeholder="루트 이름 입력"'+disabled+'>'+
        '<span>'+(ROUTE_SLOT_BUSY===no?'저장 중…':!ROUTE_SLOTS_LOADED?'저장 목록 확인 중…':slot?slot.runs.length+'개 파티 · '+esc(routeSavedAtLabel(slot.savedAt)):'비어 있음')+'</span></div>'+
        '<div class="route-save-actions">'+
          (slot?'<button type="button" class="primary" data-route-load-slot="'+no+'"'+disabled+'>불러오기</button><button type="button" data-route-rename-slot="'+no+'"'+disabled+'>이름 저장</button>':'')+
          '<button type="button" data-route-save-slot="'+no+'"'+(locked||!displayRuns||!displayRuns.length?' disabled':'')+'>'+(slot?'덮어쓰기':'현재 루트 저장')+'</button>'+
          (!slot&&legacyRouteSlot(no)?'<button type="button" data-route-import-slot="'+no+'"'+disabled+'>이 기기 루트 가져오기</button>':'')+
          (slot?'<button type="button" class="danger" data-route-delete-slot="'+no+'"'+disabled+'>삭제</button>':'')+
        '</div></article>';
    }).join("")+'</div></section>';
}
function routeParticipantKey(p){
  return String(p&&p.owner||"")+"\u0001"+String(p&&p.character||"");
}
function routeGroupOverlap(a,b){
  if(!a||!b)return 0;
  var prev=new Set((a.participants||[]).map(routeParticipantKey));
  return (b.participants||[]).reduce(function(n,p){
    return n+(prev.has(routeParticipantKey(p))?1:0);
  },0);
}
function buildOverallPartyRoute(runs){
  var left=groupPartyRouteRuns(runs||[]),groups=[];
  var lastByOwner={},seenByOwner={},totalChanges=0,totalRevisits=0;
  var previous=null;

  while(left.length){
    left.sort(function(a,b){
      var d;
      if(!previous){
        /* 시작은 가장 많은 인원. 같은 인원이면 보스를 많이 묶은 파티 우선. */
        d=b.participants.length-a.participants.length;
        if(d)return d;
        d=b.bosses.length-a.bosses.length;
        if(d)return d;
      }else{
        /* 이후는 직전 파티와 같은 캐릭터가 많이 남는 순. */
        d=routeGroupOverlap(previous,b)-routeGroupOverlap(previous,a);
        if(d)return d;
        /* 겹치는 수가 같을 때만 인원 많은 파티 우선. */
        d=b.participants.length-a.participants.length;
        if(d)return d;
        d=b.bosses.length-a.bosses.length;
        if(d)return d;
      }
      return a.signature.localeCompare(b.signature,"ko");
    });

    var group=left.shift();
    var metrics=overallGroupMetrics(group,lastByOwner,seenByOwner);
    group.routeTransition={
      changed:metrics.changed.slice(),
      same:metrics.same.slice(),
      revisited:metrics.revisited.slice(),
      overlap:previous?routeGroupOverlap(previous,group):0
    };
    totalChanges+=metrics.changed.length;
    totalRevisits+=metrics.revisited.length;
    groups.push(group);
    applyOverallGroupState(group,lastByOwner,seenByOwner);
    previous=group;
  }

  return{
    runs:runs||[],
    groups:groups,
    bossCount:(runs||[]).length,
    groupCount:groups.length,
    totalChanges:totalChanges,
    totalRevisits:totalRevisits
  };
}
function routeTransitionHtml(transition,isFirst){
  if(isFirst)return '<div class="route-transition start"><span>시작</span></div>';
  var changed=(transition&&transition.changed)||[];
  if(!changed.length)return '<div class="route-transition keep"><span>↓</span><b>모두 현재 캐릭터 유지</b></div>';
  return '<div class="route-transition change"><span>↓</span><b>'+changed.map(esc).join(' · ')+' 교체</b></div>';
}
function routeParticipantHtml(p,focusOwnerName){
  var theme=ownerTheme(p.owner);
  return '<span class="route-member owner-themed '+(p.owner===focusOwnerName?'focus':'')+'" data-theme="'+theme+'">'+
    (p.owner?'<i>'+esc(p.owner)+'</i>':'')+'<b>'+esc(p.character)+'</b></span>';
}
function routeSelectedPartyHtml(run,focusOwnerName){
  return '<article class="route-selected-party">'+
    '<div class="route-selected-party-main">'+
      '<div class="route-choice-main"><b>'+esc(run.boss)+'</b><i>'+esc(run.difficulty)+'</i></div>'+
      '<div class="route-choice-members">'+run.participants.map(function(p){return routeParticipantHtml(p,focusOwnerName)}).join('<span class="route-plus">+</span>')+'</div>'+
    '</div>'+
    '<button type="button" class="route-party-exclude" data-route-exclude="'+esc(run.id)+'" aria-label="'+esc(run.boss)+' 파티 제외">× 제외</button>'+
  '</article>';
}
function bindRouteSelection(panel,focus,runs,selectedIds){
  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-select-character]"),function(btn){
    btn.onclick=function(){
      var key=routeCharacterSelectorKey(btn.dataset.routeOwner,btn.dataset.routeSelectCharacter);
      var state=routeQuickState();
      var excludedIndex=state.excludedCharacters.indexOf(key);
      if(excludedIndex>=0)state.excludedCharacters.splice(excludedIndex,1);
      var i=state.characters.indexOf(key);
      if(i>=0)state.characters.splice(i,1);
      else state.characters.push(key);
      saveRouteQuickState(state);
      invalidateRouteResult();
      renderPartyRoute();
    };
  });

  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-exclude-character]"),function(btn){
    btn.onclick=function(e){
      if(e&&e.stopPropagation)e.stopPropagation();
      var key=routeCharacterSelectorKey(btn.dataset.routeOwner,btn.dataset.routeExcludeCharacter);
      var state=routeQuickState();
      var i=state.excludedCharacters.indexOf(key);
      if(i>=0){
        state.excludedCharacters.splice(i,1);
      }else{
        state.characters=state.characters.filter(function(x){return x!==key});
        state.excludedCharacters.push(key);
      }
      saveRouteQuickState(state);
      invalidateRouteResult();
      renderPartyRoute();
    };
  });

  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-owner-all]"),function(btn){
    btn.onclick=function(){
      var ownerName=btn.dataset.routeOwnerAll;
      var keys=[];
      runs.forEach(function(run){
        run.participants.forEach(function(p){
          if(p.owner!==ownerName||!p.character||p.character==="미정")return;
          var key=routeCharacterSelectorKey(p.owner,p.character);
          if(keys.indexOf(key)<0)keys.push(key);
        });
      });
      var state=routeQuickState();
      var allOn=keys.length>0&&keys.every(function(key){
        return state.characters.indexOf(key)>=0&&state.excludedCharacters.indexOf(key)<0;
      });
      if(allOn){
        state.characters=state.characters.filter(function(key){return keys.indexOf(key)<0});
      }else{
        state.excludedCharacters=state.excludedCharacters.filter(function(key){return keys.indexOf(key)<0});
        keys.forEach(function(key){if(state.characters.indexOf(key)<0)state.characters.push(key)});
      }
      saveRouteQuickState(state);
      invalidateRouteResult();
      renderPartyRoute();
    };
  });

  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-owner-exclude-all]"),function(btn){
    btn.onclick=function(){
      var ownerName=btn.dataset.routeOwnerExcludeAll;
      var keys=[];
      runs.forEach(function(run){
        run.participants.forEach(function(p){
          if(p.owner!==ownerName||!p.character||p.character==="미정")return;
          var key=routeCharacterSelectorKey(p.owner,p.character);
          if(keys.indexOf(key)<0)keys.push(key);
        });
      });

      var state=routeQuickState();
      var allExcluded=keys.length>0&&keys.every(function(key){
        return state.excludedCharacters.indexOf(key)>=0;
      });

      if(allExcluded){
        state.excludedCharacters=state.excludedCharacters.filter(function(key){
          return keys.indexOf(key)<0;
        });
      }else{
        state.characters=state.characters.filter(function(key){
          return keys.indexOf(key)<0;
        });
        keys.forEach(function(key){
          if(state.excludedCharacters.indexOf(key)<0)state.excludedCharacters.push(key);
        });
      }

      saveRouteQuickState(state);
      invalidateRouteResult();
      renderPartyRoute();
    };
  });

  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-exclude]"),function(btn){
    btn.onclick=function(){
      var id=btn.dataset.routeExclude;
      var state=routeQuickState();
      if(state.excludedRuns.indexOf(id)<0)state.excludedRuns.push(id);
      saveRouteQuickState(state);
      invalidateRouteResult();
      renderPartyRoute();
    };
  });

  var restore=panel.querySelector("[data-route-restore-excluded]");
  if(restore)restore.onclick=function(){
    var state=routeQuickState();
    state.excludedRuns=[];
    saveRouteQuickState(state);
    invalidateRouteResult();
    renderPartyRoute();
  };

  var clear=panel.querySelector("[data-route-clear-characters]");
  if(clear)clear.onclick=function(){
    saveRouteQuickState(emptyRouteQuickState());
    invalidateRouteResult();
    renderPartyRoute();
  };

  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-name]"),function(input){
    input.oninput=function(){ROUTE_NAME_DRAFTS[Number(input.dataset.routeName)]=input.value};
    input.onfocus=beginSelectInteraction;
    input.onblur=endSelectInteraction;
  });
  var retry=panel.querySelector("[data-route-retry]");
  if(retry)retry.onclick=function(){loadRouteSlots(true)};
  function slotName(no){
    var input=panel.querySelector('[data-route-name="'+no+'"]');
    var name=input?input.value.trim():"";
    if(!name){toast("루트 이름을 입력해 주세요.");if(input)input.focus();return null}
    return name;
  }
  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-save-slot],[data-route-import-slot]"),function(btn){
    btn.onclick=function(){
      var importing=!!btn.dataset.routeImportSlot;
      var no=Number(btn.dataset.routeSaveSlot||btn.dataset.routeImportSlot);
      var name=slotName(no);if(!name)return;
      var legacy=importing?legacyRouteSlot(no):null;
      var displayRuns=legacy?legacy.runs:(ROUTE_LOADED_RUNS&&ROUTE_LOADED_RUNS.length?ROUTE_LOADED_RUNS:runs.filter(function(run){return selectedIds.has(run.id)}));
      if(!displayRuns.length)return;
      var slot=routeSavedSlots()[no-1];
      if(slot&&!confirm('“'+slot.name+'” 루트를 현재 루트로 덮어쓸까요?'))return;
      writeRouteSlot("save_route_slot",no,cloneRouteRuns(displayRuns),name);
    };
  });
  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-rename-slot]"),function(btn){
    btn.onclick=function(){var no=Number(btn.dataset.routeRenameSlot),name=slotName(no);if(name)writeRouteSlot("rename_route_slot",no,null,name)};
  });
  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-load-slot]"),function(btn){
    btn.onclick=function(){
      var no=Number(btn.dataset.routeLoadSlot),slot=routeSavedSlots()[no-1];
      if(!slot)return;
      ROUTE_LOADED_RUNS=cloneRouteRuns(slot.runs);ROUTE_LOADED_SLOT=no;ROUTE_RESULT_READY=true;
      renderPartyRoute();
      var result=document.querySelector(".route-simple-result");
      if(result)result.scrollIntoView({behavior:"smooth",block:"start"});
    };
  });
  Array.prototype.forEach.call(panel.querySelectorAll("[data-route-delete-slot]"),function(btn){
    btn.onclick=function(){
      var no=Number(btn.dataset.routeDeleteSlot),slot=routeSavedSlots()[no-1];
      if(slot&&confirm('“'+slot.name+'” 루트를 홈페이지에서 삭제할까요?'))writeRouteSlot("delete_route_slot",no);
    };
  });

  var make=panel.querySelector("[data-route-build]");
  if(make)make.onclick=function(){
    if(!selectedIds.size)return;
    ROUTE_LOADED_RUNS=null;
    ROUTE_LOADED_SLOT=0;
    ROUTE_RESULT_READY=true;
    renderPartyRoute();
    setTimeout(function(){
      var result=document.querySelector(".route-simple-result");
      if(result&&result.scrollIntoView)result.scrollIntoView({behavior:"smooth",block:"start"});
    },0);
  };
}
function routeCharacterQuickSelectHtml(runs,selectedIds){
  var state=routeQuickState();
  var selectedSet=new Set(state.characters||[]);
  var excludedSet=new Set(state.excludedCharacters||[]);
  var groups=[];

  APP.owners.slice().sort(function(a,b){
    var ar=routeOwnerRank(a.name),br=routeOwnerRank(b.name);
    if(ar!==br)return ar-br;
    return String(a.name||"").localeCompare(String(b.name||""),"ko");
  }).forEach(function(o){
    var seen={},items=[];
    runs.forEach(function(run){
      run.participants.forEach(function(p){
        if(p.owner!==o.name||!p.character||p.character==="미정"||seen[p.character])return;
        seen[p.character]=1;
        var count=runs.filter(function(r){
          return r.participants.some(function(x){return x.owner===o.name&&x.character===p.character});
        }).length;
        var key=routeCharacterSelectorKey(o.name,p.character);
        items.push({
          character:p.character,
          count:count,
          active:selectedSet.has(key),
          excluded:excludedSet.has(key)
        });
      });
    });
    if(items.length){
      items.sort(function(a,b){
        var ai=(o.board&&o.board.players||[]).indexOf(a.character);
        var bi=(o.board&&o.board.players||[]).indexOf(b.character);
        if(ai<0)ai=999;if(bi<0)bi=999;
        return ai-bi||a.character.localeCompare(b.character,"ko");
      });
      var selectable=items.filter(function(item){return !item.excluded});
      groups.push({
        owner:o.name,
        items:items,
        allOn:selectable.length>0&&selectable.length===items.length&&selectable.every(function(item){return item.active}),
        allExcluded:items.length>0&&items.every(function(item){return item.excluded})
      });
    }
  });

  if(!groups.length)return '<div class="route-character-empty">선택한 인원 조건에 해당하는 등록 캐릭터가 없어요.</div>';

  return '<div class="route-character-quick">'+
    '<div class="route-character-simple-head">'+
      '<div><span>1</span><strong>갈 캐릭터 선택</strong><p>이름을 누르면 선택 · ×를 누르면 그 캐릭터 파티 전체 제외</p></div>'+
      '<button type="button" data-route-clear-characters>선택 초기화</button>'+
    '</div>'+
    '<div class="route-character-quick-groups">'+
      groups.map(function(group){
        return '<section class="route-character-quick-group owner-themed" data-theme="'+ownerTheme(group.owner)+'">'+
          '<div class="route-character-owner-head">'+
            '<strong>'+esc(group.owner)+'</strong>'+
            '<div class="route-character-owner-actions">'+
              '<button type="button" class="route-owner-select-all" data-route-owner-all="'+esc(group.owner)+'">'+(group.allOn?'전체 해제':'전체 선택')+'</button>'+
              '<button type="button" class="route-owner-exclude-all '+(group.allExcluded?'active':'')+'" data-route-owner-exclude-all="'+esc(group.owner)+'">'+(group.allExcluded?'제외 취소':'전체 제외')+'</button>'+
            '</div>'+
          '</div>'+
          '<div class="route-character-buttons">'+
            group.items.map(function(item){
              return '<span class="route-character-chip '+(item.excluded?'excluded ':'')+(item.active?'active ':'')+'">'+
                '<button type="button" class="route-character-quick-btn '+(item.active?'active':'')+'" '+
                  'data-route-owner="'+esc(group.owner)+'" data-route-select-character="'+esc(item.character)+'" '+
                  'aria-pressed="'+(item.active?'true':'false')+'">'+
                  '<b>'+esc(item.character)+'</b>'+
                  (item.excluded?'<em>제외</em>':'<small>'+item.count+'</small>')+
                '</button>'+
                '<button type="button" class="route-character-exclude-btn '+(item.excluded?'is-excluded':'')+'" '+
                  'data-route-owner="'+esc(group.owner)+'" data-route-exclude-character="'+esc(item.character)+'" '+
                  'aria-label="'+esc(item.character)+(item.excluded?' 제외 취소':' 포함 파티 전부 제외')+'" '+
                  'title="'+esc(item.character)+(item.excluded?' 제외 취소':' 포함 파티 전부 제외')+'">'+
                  (item.excluded?'↶':'×')+
                '</button>'+
              '</span>';
            }).join("")+
          '</div>'+
        '</section>';
      }).join("")+
    '</div>'+
  '</div>';
}
function renderPartyRoute(){
  if(!ROUTE_SLOTS_LOADED&&!ROUTE_SLOTS_LOADING&&!ROUTE_SLOTS_ERROR)loadRouteSlots(false);
  var panel=document.getElementById("routePanel");
  if(!panel)return;
  var focus=owner();
  if(!focus){
    panel.innerHTML='<div class="route-empty">주인이 없습니다.</div>';
    return;
  }

  var allRuns=collectPartyRouteRuns(focus,true),theme=ownerTheme(focus.name);
  var selectedIds=selectedRouteIds(focus,allRuns);
  var selectedRuns=allRuns.filter(function(run){return selectedIds.has(run.id)});
  var displayRuns=ROUTE_LOADED_RUNS&&ROUTE_LOADED_RUNS.length?ROUTE_LOADED_RUNS:selectedRuns;
  var route=ROUTE_RESULT_READY&&displayRuns.length?buildOverallPartyRoute(displayRuns):null;
  var state=routeQuickState();
  var excludedVisible=(state.excludedRuns||[]).filter(function(id){
    return allRuns.some(function(run){return run.id===id});
  }).length;
  var excludedCharacterCount=(state.excludedCharacters||[]).length;

  var h='<div class="route-simple-head">'+
      '<div><span>도핑 최소 루트</span><strong>갈 파티만 빠르게 고르세요.</strong><p>캐릭터 선택 → 파티 확인 → 루트 만들기</p></div>'+
    '</div>';

  h+=routeCharacterQuickSelectHtml(allRuns,selectedIds);

  h+='<section class="route-step route-step-parties">'+
    '<div class="route-step-title route-step-title-row">'+
      '<div><span>2</span><div><strong>갈 파티 확인</strong><p>필요 없는 파티만 × 제외하세요.</p></div></div>'+
      ((excludedVisible||excludedCharacterCount)?'<span class="route-exclude-summary">'+
        (excludedCharacterCount?'<b>캐릭터 '+excludedCharacterCount+'명 제외</b>':'')+
        (excludedVisible?'<button type="button" class="route-restore-excluded" data-route-restore-excluded>파티 '+excludedVisible+'개 복구</button>':'')+
      '</span>':'')+
    '</div>';

  if(selectedRuns.length){
    h+='<div class="route-selected-list">'+
      selectedRuns.map(function(run){return routeSelectedPartyHtml(run,focus.name)}).join("")+
    '</div>'+
    '<div class="route-simple-footer">'+
      '<div class="route-selection-summary"><b>'+selectedRuns.length+'</b>개 파티로 이동</div>'+
      '<button type="button" class="route-build-btn" data-route-build>이 파티들로 루트 만들기</button>'+
    '</div>';
  }else{
    var hasCharacters=(state.characters||[]).length>0;
    h+='<div class="route-selection-empty"><strong>'+(hasCharacters?'선택한 캐릭터의 파티를 모두 제외했어요.':'먼저 갈 캐릭터를 선택하세요.')+'</strong>'+
      '<span>'+(hasCharacters?'제외한 파티를 복구하거나 다른 캐릭터를 선택해 보세요.':'캐릭터를 누르면 해당 파티가 자동으로 여기에 모입니다.')+'</span></div>';
  }
  h+='</section>';

  if(ROUTE_RESULT_READY&&route){
    h+='<section class="route-simple-result owner-themed" data-theme="'+theme+'">'+
      '<header><span>'+(ROUTE_LOADED_SLOT?esc((routeSavedSlots()[ROUTE_LOADED_SLOT-1]||{}).name||("저장 루트 "+ROUTE_LOADED_SLOT)):"추천 루트")+'</span><strong>이 순서대로 돌면 됩니다.</strong></header>'+
      '<div class="route-flow route-party-flow">';

    route.groups.forEach(function(group,index){
      h+=routeTransitionHtml(group.routeTransition,index===0);
      h+='<section class="route-group route-party-group owner-themed" data-theme="'+theme+'">'+
        '<div class="route-group-top">'+
          '<span class="route-order">'+(index+1)+'</span>'+
          '<div class="route-members">'+group.participants.map(function(p){return routeParticipantHtml(p,focus.name)}).join('<span class="route-plus">+</span>')+'</div>'+
        '</div>'+
        '<div class="route-bosses">';
      group.bosses.forEach(function(b){
        h+='<span class="route-boss"><b>'+esc(b.name)+'</b><i>'+esc(b.difficulty)+'</i></span>';
      });
      h+='</div></section>';
    });

    h+='</div><p class="route-note">첫 파티는 인원이 많은 파티로 시작하고, 이후에는 직전 파티와 같은 캐릭터가 가장 많이 남는 순서로 이어집니다. 같은 파티 구성의 보스는 한 번에 묶습니다.</p></section>';
  }

  h+=routeSaveSlotsHtml(ROUTE_RESULT_READY&&displayRuns.length?displayRuns:[]);
  panel.innerHTML=h;
  bindRouteSelection(panel,focus,allRuns,selectedIds);
}
function updatePageView(){
  var checklist=PAGE_VIEW==="checklist",route=PAGE_VIEW==="route",party=PAGE_VIEW==="party",board=PAGE_VIEW==="board";
  var desktop=document.querySelector(".desktop-board");
  var mobile=document.getElementById("mobileBoard");
  var hint=document.getElementById("boardHint");
  var panel=document.getElementById("checklistPanel");
  var routePanel=document.getElementById("routePanel");
  var partyBossPanel=document.getElementById("partyBossPanel");
  var partyFilter=document.getElementById("partyFilterRow");
  var ownerbar=document.querySelector(".ownerbar");
  var save=document.querySelector(".save-controls");
  if(desktop)desktop.hidden=!board;
  if(mobile)mobile.hidden=!board;
  if(hint)hint.hidden=!board;
  if(panel)panel.hidden=!checklist;
  if(routePanel)routePanel.hidden=!route;
  if(partyBossPanel)partyBossPanel.hidden=!party;
  if(save)save.hidden=!board;
  if(partyFilter)partyFilter.hidden=!board;
  nexonRefreshUI();
  if(ownerbar)ownerbar.hidden=route||party;

  var pageTitle=document.getElementById("pageTitle"),pageSub=document.getElementById("pageSub");
  if(pageTitle)pageTitle.textContent=checklist?"보스 체크리스트":(route?"파티보스 모집":(party?"파티보스 계획":"보스 현황판"));
  if(pageSub)pageSub.textContent=checklist?"달력은 일~토 · 보스 초기화는 목요일~수요일":(route?"같은 파티원으로 여러 보스 모집 · 계획 배율 자동 불러오기":(party?"총 배율을 비슷하게 맞춰 자동 파티 편성":"검은 마법사는 월간 보스"));

  Array.prototype.forEach.call(document.querySelectorAll("[data-page-view]"),function(btn){
    btn.classList.toggle("active",btn.dataset.pageView===PAGE_VIEW);
  });

  updateSaveUI();
}
function setPageView(view){
  PAGE_VIEW=view==="checklist"?"checklist":"board";
  localStorage.setItem(PAGE_VIEW_KEY,PAGE_VIEW);
  updatePageView();
  render();
  if((PAGE_VIEW==="checklist"||PAGE_VIEW==="board")&&!CHECKLIST_LOADED)loadChecklist(PAGE_VIEW==="checklist");
}

function ownerTheme(name){
  if(name==="오똑")return"ottok";
  if(name==="츠죠")return"tsujyo";
  if(name==="피콕")return"peacock";
  if(name==="꿈품은")return"dream";
  if(name==="달하늘의별을")return"sky";
  if(name==="띵스")return"ochre";
  return"default";
}

function emptyCell(){return{difficulty:"",count:0,names:[]}}
function isMobile(){return window.matchMedia&&window.matchMedia("(max-width:959px)").matches}
function activeChar(){var o=owner(),st=state();if(!o||!st)return 0;var k=CHAR_PREFIX+o.id;if(activeCharByOwner[o.id]==null){var stored=Number(localStorage.getItem(k));activeCharByOwner[o.id]=Number.isInteger(stored)&&stored>=0&&stored<st.players.length?stored:0}if(activeCharByOwner[o.id]>=st.players.length)activeCharByOwner[o.id]=0;return activeCharByOwner[o.id]}
function setActiveChar(i){var o=owner();if(!o)return;activeCharByOwner[o.id]=i;localStorage.setItem(CHAR_PREFIX+o.id,String(i));renderMobile()}

function normalizeBoard(board,name){
  var players=Array.isArray(board&&board.players)&&board.players.length?board.players.map(function(p,i){return String(p||("캐릭터 "+(i+1)))}):[name];
  var cells={};
  BOSSES.forEach(function(b){
    var src=Array.isArray(board&&board.cells&&board.cells[b])?board.cells[b]:[];
    cells[b]=players.map(function(_,i){
      var v=src[i]||emptyCell(),d=typeof v.difficulty==="string"?v.difficulty:"";
      var count=Math.max(0,Math.min(6,Number(v.count)||0));
      if(!d||d==="x")count=0;if(SOLO.has(b)&&d&&d!=="x")count=1;
      var names=Array.isArray(v.names)?v.names.map(function(x){return String(x).trim()}).filter(Boolean).slice(0,Math.max(0,count-1)):[];
      var out={difficulty:d,count:count,names:names};
      if(v._sync)out._sync=v._sync;
      if(v._originAt&&typeof v._originAt==="string")out._originAt=v._originAt;
      return out;
    });
  });
  return{players:players,cells:cells};
}

function callApi(action,payload){
  payload=payload||{};
  var body=JSON.stringify(Object.assign({action:action},payload));
  var readOnly=action==="bootstrap"||action==="checklist_bootstrap"||action==="poll_status"||action==="route_slots"||action==="character_profiles_get";
  function attempt(n){
    return fetch(API_URL,{
      method:"POST",
      mode:"cors",
      cache:"no-store",
      headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY},
      body:body
    }).then(function(res){
      return res.text().then(function(t){
        var data={};try{data=JSON.parse(t)}catch(e){}
        if(!res.ok){var err=new Error(data.error||("요청 실패 ("+res.status+")"));err.status=res.status;throw err}
        return data;
      });
    }).catch(function(err){
      var transient=!err.status||err.status===500||err.status===502||err.status===503||err.status===504;
      if(readOnly&&transient&&n<2){
        return new Promise(function(resolve){setTimeout(resolve,n===0?350:900)}).then(function(){return attempt(n+1)});
      }
      throw err;
    });
  }
  return attempt(0);
}

function applyPayload(data){
  if(typeof data.boardVersion==="string")BOARD_VERSION=data.boardVersion;
  APP.owners=(data.owners||[]).map(function(o){return Object.assign({},o,{board:normalizeBoard(o.board,o.name)})});
  BASE_BOARDS={};
  APP.owners.forEach(function(o){BASE_BOARDS[o.id]=JSON.parse(JSON.stringify(o.board))});
  APP.owners.sort(function(a,b){
    var ai=FIXED_OWNER_ORDER.indexOf(a.name),bi=FIXED_OWNER_ORDER.indexOf(b.name);
    if(ai<0)ai=999;if(bi<0)bi=999;
    if(ai!==bi)return ai-bi;
    return String(a.created_at||"").localeCompare(String(b.created_at||""));
  });
  if(!APP.owners.some(function(o){return o.id===activeOwnerId})){activeOwnerId=APP.owners[0]?APP.owners[0].id:"";if(activeOwnerId)localStorage.setItem(ACTIVE_KEY,activeOwnerId)}
}

function loadRemote(show){
  if(show===false&&SELECT_ACTIVE)return Promise.resolve();
  if(show!==false){document.getElementById("saveText").textContent="공용 DB 불러오는 중…";document.getElementById("mobileBoard").innerHTML='<div class="mobile-loading">보스판을 불러오는 중…</div>';document.getElementById("desktopBoard").innerHTML=document.getElementById("mobileBoard").innerHTML}
  return callApi("bootstrap").then(function(data){
    if(SELECT_ACTIVE||dirty||saving)return;
    applyPayload(data);dirty=false;render();document.getElementById("saveText").textContent="공용 DB 연결됨";
    return loadNexonSharedProfiles(true);
  }).catch(function(e){
    if(show===false&&APP.owners.length){
      document.getElementById("saveText").textContent="공용 DB 재연결 중…";
      return;
    }
    document.getElementById("saveText").textContent="DB 연결 실패";
    document.getElementById("mobileBoard").innerHTML='<div class="mobile-loading">연결하지 못했어요.<br><button class="btn" style="margin-top:10px" onclick="location.reload()">다시 시도</button></div>';
    document.getElementById("desktopBoard").innerHTML=document.getElementById("mobileBoard").innerHTML;
    toast(e.message||"보스판을 불러오지 못했습니다.");
  });
}

async function verifyBoardEntry(o,value){
  try{
    await callApi("verify",{ownerId:o.id,pin:value});
    return "owner";
  }catch(e){
    if(e.status!==401 && e.status!==403)throw e;
  }
  await callApi("verify_admin",{adminCode:value});
  if(owner()?.id!==o.id)return "";
  ADMIN_CODE=value;
  ADMIN_UNLOCKED=true;
  render();
  toast("관리자 인증 완료 · 전체 보스판을 수정할 수 있어요.");
  return "admin";
}
async function ensureUnlocked(){
  const o=owner();if(!o)return false;
  if(isUnlocked(o.id))return true;
  const value=prompt(o.name+" 보스판 비밀번호 또는 관리자 번호를 입력해 주세요.");
  if(!value)return false;
  try{
    const role=await verifyBoardEntry(o,value);
    if(!role||owner()?.id!==o.id)return false;
    if(role==="owner"){setPin(o.id,value);render();toast(o.name+" 보스판 수정 잠금을 해제했어요.")}
    return true;
  }catch(e){toast(e.message||"번호를 확인해 주세요.");return false}
}
function weekly(pi,except){var st=state();if(!st)return 0;return BOSSES.reduce(function(n,b){return b===except||MONTHLY.has(b)?n:n+(planned(st.cells[b]&&st.cells[b][pi])?1:0)},0)}
function monthly(pi){var st=state();if(!st)return 0;return BOSSES.reduce(function(n,b){return n+(MONTHLY.has(b)&&planned(st.cells[b]&&st.cells[b][pi])?1:0)},0)}
function crystalBasePrice(boss,difficulty){
  return Number((BOSS_CRYSTAL_PRICES[boss]||{})[difficulty]||0);
}
function effectivePartyCount(boss,c){
  if(!planned(c))return 0;
  if(SOLO.has(boss))return 1;
  return Math.max(1,Number(c.count)||1);
}
function bossWeeklyIncome(boss,c){
  var base=crystalBasePrice(boss,c&&c.difficulty);
  if(!base)return 0;
  return base/effectivePartyCount(boss,c);
}
function formatEok(value){
  return (Math.max(0,Number(value)||0)/100000000).toFixed(1)+"억";
}
function characterWeeklyIncome(pi){
  var st=state();if(!st)return 0;
  return BOSSES.reduce(function(sum,b){
    if(MONTHLY.has(b))return sum;
    var c=st.cells[b]&&st.cells[b][pi];
    return sum+(planned(c)?bossWeeklyIncome(b,c):0);
  },0);
}
function characterMissingPriceCount(pi){
  var st=state();if(!st)return 0;
  return BOSSES.reduce(function(n,b){
    if(MONTHLY.has(b))return n;
    var c=st.cells[b]&&st.cells[b][pi];
    return n+(planned(c)&&!crystalBasePrice(b,c.difficulty)?1:0);
  },0);
}
function ownerWeeklyIncome(){
  var st=state();if(!st)return 0;
  return st.players.reduce(function(sum,_,pi){return sum+characterWeeklyIncome(pi)},0);
}
function ownerMissingPriceCount(){
  var st=state();if(!st)return 0;
  return st.players.reduce(function(sum,_,pi){return sum+characterMissingPriceCount(pi)},0);
}

function queueSave(){
  var o=owner();if(!o||!isUnlocked(o.id))return;
  EDIT_VERSION++;
  dirty=true;
  clearTimeout(saveTimer);
  updateSaveUI();
}
function saveBoardNow(){
  var o=owner(),st=state();
  if(!o||!st||saving)return Promise.resolve();
  if(!dirty){toast("저장할 변경사항이 없어요.");updateSaveUI();return Promise.resolve();}
  var over=st.players.findIndex(function(_,pi){return weekly(pi)>LIMIT});
  if(over>=0){toast(st.players[over]+" · 주간 보스는 12개 이하로 설정해 주세요.");return Promise.resolve();}
  var pin=getPin(o.id);
  if(!pin&&!ADMIN_UNLOCKED)return Promise.resolve();
  var saveVersion=EDIT_VERSION;
  var snapshot=JSON.parse(JSON.stringify(st));
  saving=true;
  updateSaveUI();
  var baseSnapshot=BASE_BOARDS[o.id]?JSON.parse(JSON.stringify(BASE_BOARDS[o.id])):JSON.parse(JSON.stringify(snapshot));
  return callApi("save_board",{ownerId:o.id,pin:pin,adminCode:ADMIN_UNLOCKED?ADMIN_CODE:"",baseBoard:baseSnapshot,board:snapshot}).then(function(data){
    if(saveVersion===EDIT_VERSION){
      dirty=false;
      applyPayload(data);
      toast("저장했어요.");
      render();
    }else{
      dirty=true;
      toast("저장 중 새 수정이 생겼어요. 저장 버튼을 한 번 더 눌러 주세요.");
    }
  }).catch(function(e){
    if(e.status===401){
      if(ADMIN_UNLOCKED){ADMIN_UNLOCKED=false;ADMIN_CODE="";}
      else clearPin(o.id);
      toast("수정 권한이 풀렸어요. 다시 인증해 주세요.");
      render();
      return loadRemote(false);
    }
    toast(e.message||"저장하지 못했습니다.");
  }).finally(function(){
    saving=false;
    updateSaveUI();
  });
}

function updateBoardTitle(){
  var o=owner(),unlocked=o&&isUnlocked(o.id),title=document.getElementById("boardTitle");
  if(!title)return;
  title.className="board-title owner-themed";
  if(o)title.setAttribute("data-theme",ownerTheme(o.name)); else title.removeAttribute("data-theme");

  if(PAGE_VIEW==="route"){
    title.innerHTML='전체 2인 이상 파티 <span class="lock-state open">루트 선택</span>';
    return;
  }
  if(!o){title.innerHTML="";return}

  if(PAGE_VIEW==="checklist"){
    title.innerHTML=esc(o.name)+'의 보스 체크리스트 <span class="lock-state open">비밀번호 없이 체크</span>';
    return;
  }

  var progress=weekRunProgress(o.id,currentBossWeekStart());
  var done=CHECKLIST_LOADED?String(progress.done):"–";
  title.innerHTML=esc(o.name)+'의 보스 현황 '+
    '<span class="boss-progress-summary">잡은 보스 <strong>'+done+'</strong> / 총 <strong>'+progress.total+'</strong></span> '+
    '<span class="lock-state '+(unlocked?"open":"")+'">'+(unlocked?"수정 가능":"보기 전용")+'</span>';
}

function renderOwners(){
  var el=document.getElementById("ownerTabs");
  el.innerHTML=APP.owners.map(function(o){return'<button class="owner-tab '+(o.id===activeOwnerId?"active ":"")+(isUnlocked(o.id)?"unlocked":"locked")+'" data-theme="'+ownerTheme(o.name)+'" data-owner="'+esc(o.id)+'">'+esc(o.name)+'</button>'}).join("");
  Array.prototype.forEach.call(el.querySelectorAll("[data-owner]"),function(b){b.onclick=function(){
    if(dirty){toast("저장 버튼을 눌러 변경사항을 먼저 저장해 주세요.");return}
    activeOwnerId=b.dataset.owner;localStorage.setItem(ACTIVE_KEY,activeOwnerId);render();
    if((PAGE_VIEW==="checklist"||PAGE_VIEW==="board")&&!CHECKLIST_LOADED)loadChecklist(false);
    document.documentElement.scrollLeft=0;document.body.scrollLeft=0;
    var mb=document.getElementById("mobileBoard");if(mb)mb.scrollLeft=0;
  }});
  var o=owner(),unlocked=o&&isUnlocked(o.id);
  updateBoardTitle();
  var adminBtn=document.getElementById("adminUnlock");
  adminBtn.textContent=ADMIN_UNLOCKED?"관리자 수정 종료":"관리자 전체 수정";
  adminBtn.classList.toggle("active",ADMIN_UNLOCKED);
  updateSaveUI();
}

function characterOwner(charName){
  var target=String(charName||"").trim();
  if(!target)return null;
  for(var oi=0;oi<APP.owners.length;oi++){
    var o=APP.owners[oi],players=(o.board&&o.board.players)||[];
    for(var pi=0;pi<players.length;pi++){
      if(String(players[pi]||"").trim()===target)return o;
    }
  }
  return null;
}
function openPartyPicker(bi,pi,mi){
  var st=state();if(!st)return;
  PICKER={bi:bi,pi:pi,mi:mi};
  var boss=BOSSES[bi],source=st.players[pi]||"캐릭터";
  document.getElementById("partyPickerTitle").textContent=boss+" · 파티원 "+(mi+1)+" 선택";
  document.getElementById("partyPickerSub").textContent=source+"의 파티";
  var q=document.getElementById("partyPickerSearch");q.value="";
  document.getElementById("partyPicker").hidden=false;
  document.body.classList.add("picker-open");
  renderPartyPicker("");
  setTimeout(function(){q.focus()},80);
}
function closePartyPicker(){
  PICKER=null;
  document.getElementById("partyPicker").hidden=true;
  document.body.classList.remove("picker-open");
}
function renderPartyPicker(query){
  if(!PICKER)return;
  var st=state(),c=st.cells[BOSSES[PICKER.bi]][PICKER.pi];
  var current=(c.names&&c.names[PICKER.mi])||"";
  var source=String(st.players[PICKER.pi]||"").trim();
  var used=(c.names||[]).filter(function(_,i){return i!==PICKER.mi}).map(function(x){return String(x||"").trim()}).filter(Boolean);
  var needle=String(query||"").trim().toLowerCase();
  var html="";
  if(!needle||"미정".indexOf(needle)>=0){
    html+='<section class="picker-owner-group picker-tbd-group">'+
      '<div class="picker-owner-title picker-tbd-title">파티원 미정</div>'+
      '<div class="picker-grid">'+
        '<button class="picker-character picker-tbd-character '+(current==="미정"?"selected":"")+'" data-pick-tbd="1">미정</button>'+
      '</div>'+
    '</section>';
  }
  APP.owners.forEach(function(o){
    var theme=ownerTheme(o.name);
    var chars=((o.board&&o.board.players)||[]).filter(function(name){
      return !needle||String(name).toLowerCase().indexOf(needle)>=0||String(o.name).toLowerCase().indexOf(needle)>=0;
    });
    if(!chars.length)return;
    html+='<section class="picker-owner-group owner-themed" data-theme="'+theme+'">'+
      '<div class="picker-owner-title owner-themed" data-theme="'+theme+'">'+esc(o.name)+' <span class="picker-owner-count">'+chars.length+'명</span></div>'+
      '<div class="picker-grid">';
    chars.forEach(function(name){
      var clean=String(name||"").trim();
      var disabled=clean===source||used.indexOf(clean)>=0;
      html+='<button class="picker-character owner-themed '+(clean===current?"selected":"")+'" data-theme="'+theme+'" data-pick-character="'+esc(clean)+'" '+(disabled?"disabled":"")+'>'+esc(clean)+'</button>';
    });
    html+='</div></section>';
  });
  if(!html)html='<div class="picker-empty">검색 결과가 없습니다.</div>';
  var root=document.getElementById("partyPickerContent");root.innerHTML=html;
  Array.prototype.forEach.call(root.querySelectorAll("[data-pick-tbd]"),function(btn){
    btn.onclick=function(){
      if(!PICKER)return;
      var st2=state(),cell=st2.cells[BOSSES[PICKER.bi]][PICKER.pi];
      cell.names[PICKER.mi]="미정";
      queueSave();
      closePartyPicker();
      render();
    };
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-pick-character]:not(:disabled)"),function(btn){
    btn.onclick=function(){
      if(!PICKER)return;
      var st2=state(),cell=st2.cells[BOSSES[PICKER.bi]][PICKER.pi];
      cell.names[PICKER.mi]=btn.dataset.pickCharacter;
      queueSave(100);
      closePartyPicker();
      render();
    };
  });
}
function compactDifficultySelect(c,editable,bi,pi){
  var boss=BOSSES[bi];
  var current=(c.difficulty==="x"?"":c.difficulty);
  var allowed=[""].concat(BOSS_DIFFICULTIES[boss]||["이지","노말","하드","카오스","익스트림"]);
  return '<select class="difficulty compact-difficulty" data-b="'+bi+'" data-p="'+pi+'" data-v="'+esc(current)+'" '+(editable?"":"disabled")+'>'+
    allowed.map(function(x){
      var label=x==="이지"?"EASY":x==="노말"?"NORMAL":x==="하드"?"HARD":x==="카오스"?"CHAOS":x==="익스트림"?"EXTREME":"미설정";
      return '<option value="'+esc(x)+'" '+(x===current?"selected":"")+'>'+label+'</option>';
    }).join("")+
  '</select>';
}
function compactCountSelect(c,editable,bi,pi){
  if(!planned(c)||SOLO.has(BOSSES[bi]))return "";
  if(!editable){
    return c.count>1?'<span class="compact-party-count">· '+c.count+'인</span>':"";
  }
  return '<span class="compact-party-count-edit"><span class="compact-party-dot">·</span>'+
    '<select class="compact-count compact-count-inline-select" aria-label="파티 인원" data-mobile-count="1" data-b="'+bi+'" data-p="'+pi+'">'+
      '<option value="0" '+(!c.count?"selected":"")+'>인원</option>'+
      [1,2,3,4,5,6].map(function(n){return '<option value="'+n+'" '+(c.count===n?"selected":"")+'>'+n+'인</option>'}).join("")+
    '</select></span>';
}
const PARTY_CHARACTER_ALIASES=Object.freeze({"꿈품은":"꿈품","꿈쉐릴":"꿈쉐","꿈꿈꿈":"꿈꿈","꿈이넹":"꿈이","꿈토링":"꿈토","꿈오몽":"꿈오","달하늘의별을":"달별","렌별달":"렌달","달하늘의치킨":"달치","키네달별":"키달","달하늘의제논":"달제","탄산수목금":"탄산","옥수수목금":"옥수","콩국수목금":"콩국","띵s나워":"띵워","띵s렌":"띵렌","띵s카이저":"띵카","띵s일리움":"띵일","띵s썬콜":"띵썬","띵s칼리":"띵칼","띵s메르":"띵메","써니힐":"써니","라라쟝":"라라","황광석":"황광","아리수목금":"아리"});
function shortPartyCharacterName(name){
  var full=String(name||"").trim();
  if(!full)return "미정";
  if(Object.prototype.hasOwnProperty.call(PARTY_CHARACTER_ALIASES,full))return PARTY_CHARACTER_ALIASES[full];
  return Array.from(full).slice(0,2).join("");
}
function boardPartyMemberInfo(raw){
  var name=String(raw||"").trim();
  var owned=name&&name!=="미정"?characterOwner(name):null;
  return {name:name,owner:owned?owned.name:"",theme:owned?ownerTheme(owned.name):"default",
    label:shortPartyCharacterName(name),
    kind:name==="미정"?"tbd":(name?"":"empty")};
}
function openBoardPartyDetails(bi,pi){
  var st=state(),o=owner(),boss=BOSSES[bi];
  var c=st&&st.cells[boss]&&st.cells[boss][pi];
  if(!c||!o||!planned(c)||c.count<=1)return;
  var dlg=document.getElementById("boardPartyDetails");
  if(!dlg)return;
  document.getElementById("boardPartyDetailsTitle").textContent=boss+" · "+c.count+"인 파티";
  var rows=[{owner:o.name,name:st.players[pi]||"",theme:ownerTheme(o.name),self:true}];
  for(var i=0;i<c.count-1;i++)rows.push(boardPartyMemberInfo((c.names||[])[i]));
  document.getElementById("boardPartyDetailsList").innerHTML=rows.map(function(m){
    return '<li><strong class="owner-themed" data-theme="'+esc(m.theme)+'">'+esc(m.owner||(m.name&&m.name!=="미정"?"직접 입력":"미정"))+'</strong><span>'+esc(m.name||"미정")+(m.self?" (현재 캐릭터)":"")+'</span></li>';
  }).join("");
  if(!dlg.open)dlg.showModal();
}
function compactPartyMembers(c,bi,pi,editable){
  if(!planned(c)||!c.count||c.count<=1)return "";
  var st=state(),o=owner(),selfName=st&&st.players[pi]||"";
  var self={name:selfName,owner:o?o.name:"",theme:o?ownerTheme(o.name):"default",label:shortPartyCharacterName(selfName),kind:"is-self"};
  var members=[];
  for(var i=0;i<c.count-1;i++)members.push(boardPartyMemberInfo((c.names||[])[i]));
  var showRates=boardRatesVisible&&!!boardRates;
  var h='<div class="compact-party-members board-party-members'+(showRates?" board-party-with-rates":"")+'">';
  function memberContent(m){
    var own=m.kind==="is-self"?o:characterOwner(m.name),rate=showRates?boardMemberRate(BOSSES[bi],c,own,m.name):null;
    return esc(BOSSES[bi]==="검은 마법사"?(m.name||"미정"):m.label)+(rate===null?"":'<span class="board-member-rate">'+Math.round(rate)+'%</span>');
  }
  function memberSpan(m){return '<span class="compact-member owner-themed '+m.kind+'" data-theme="'+esc(m.theme)+'" title="'+esc((m.owner?m.owner+" · ":"")+(m.name||"미정")+(m.kind==="is-self"?" (본인)":""))+'">'+memberContent(m)+'</span>';}
  if(editable){
    h+=memberSpan(self);
    members.forEach(function(m,i){
      h+='<button type="button" class="compact-member party-picker-trigger owner-themed '+m.kind+'" data-theme="'+esc(m.theme)+'" data-b="'+bi+'" data-p="'+pi+'" data-m="'+i+'" title="'+esc((m.owner?m.owner+" · ":"")+(m.name||"파티원 선택"))+'" aria-label="'+esc("파티원 "+(i+1)+" 수정: "+(m.name||"미정"))+'">'+memberContent(m)+'</button>';
    });
    h+='<button type="button" class="board-party-details-link" data-party-detail-b="'+bi+'" data-party-detail-p="'+pi+'" aria-label="전체 파티 명단 보기">명단</button>';
  }else{
    var shown=BOSSES[bi]!=="검은 마법사"&&!showRates&&members.length>3?members.slice(0,2):members;
    h+='<button type="button" class="board-party-summary" data-party-detail-b="'+bi+'" data-party-detail-p="'+pi+'" aria-label="전체 파티 명단 보기">';
    h+=memberSpan(self);
    shown.forEach(function(m){h+=memberSpan(m);});
    if(shown.length<members.length)h+='<span class="compact-member board-party-more">외 '+(members.length-shown.length)+'명</span>';
    h+='</button>';
  }
  return h+'</div>';
}
function boardBossChecked(bossName,pi){
  var o=owner(),st=state();
  if(!o||!st||!CHECKLIST_LOADED||!st.players[pi])return false;
  var characterName=String(st.players[pi]);
  if(MONTHLY.has(bossName)){
    return !!monthlyBossRunItem(o.id,monthStartForDate(koreaDateKey()),characterName,bossName).completed;
  }
  return !!bossRunItem(o.id,currentBossWeekStart(),characterName,bossName).completed;
}
function sharedPartyBossTargets(bossName,pi){
  const st=state(),self=st?.players[pi],selected=st?.cells[bossName]?.[pi];
  if(!self||!planned(selected)||Number(selected.count)===1)return [];
  const members=new Map(),links=new Map();
  for(const o of APP.owners){
    (o.board?.players||[]).forEach((name,index)=>{
      const cell=o.board.cells[bossName]?.[index];
      if(!planned(cell)||cell.difficulty!==selected.difficulty||Number(cell.count)===1)return;
      members.set(name,{ownerId:o.id,ownerName:o.name,characterName:name,pi:index,cell});
      links.set(name,new Set());
    });
  }
  for(const [name,{cell}] of members){
    if(!isMultiPartyCell(cell))continue;
    const names=(cell.names||[]).slice(0,cell.count-1);
    if(cell._sync?.sourcePlayer)names.push(cell._sync.sourcePlayer);
    for(const other of names){
      if(!members.has(other)||other===name)continue;
      links.get(name).add(other);
      links.get(other).add(name);
    }
  }
  const group=new Set([self]);
  for(const name of group)for(const peer of links.get(name)||[])group.add(peer);
  if(group.size<2)return [];
  const targets=Array.from(group,name=>members.get(name));
  const sizes=new Set(targets.map(t=>Number(t.cell.count)).filter(Boolean));
  const [count]=sizes;
  if(sizes.size!==1||group.size>count){
    throw Error("파티 인원과 명단이 일치하지 않아요. "+bossName+" 파티 설정을 확인해 주세요.");
  }
  return targets.map(t=>({...t,payout:Math.round(bossWeeklyIncome(bossName,{...t.cell,count}))}));
}
function saveSharedPartyMonthlyBossCheck(bossName,pi,completed){
  var runDate=koreaDateKey(),monthStart=monthStartForDate(runDate);
  var targets=sharedPartyBossTargets(bossName,pi);
  if(targets.length<=1){
    var o=owner(),st=state();
    if(!o||!st)return;
    saveMonthlyBossRunCheck(runDate,String(st.players[pi]||""),bossName,pi,completed);
    return;
  }
  if(CHECKLIST_SAVING)return;
  var items=targets.map(function(t){
    return {ownerId:t.ownerId,characterName:t.characterName,bossName:bossName,
      completed:completed,mesoEarned:completed?t.payout:0};
  });
  var currentOwner=owner(),currentState=state(),sourceCharacterName=String(currentState&&currentState.players[pi]||"");
  CHECKLIST_REVISION++;
  CHECKLIST_SAVING="monthlyparty|"+monthStart+"|"+bossName;
  markBoardSave(targets,monthStart,bossName,"pending");
  renderBossCheckState();
  callApi("save_monthly_party_run_atomic",{
    monthStart:monthStart,runDate:runDate,
    sourceOwnerId:currentOwner?currentOwner.id:"",
    sourceCharacterName:sourceCharacterName,items:items
  }).then(function(data){
    (data.items||[]).forEach(function(item){
      setMonthlyBossRunItem(item.owner_id,String(item.month_start||monthStart),
        String(item.character_name||""),String(item.boss_name||""),{
          completed:!!item.completed,meso:Math.max(0,Number(item.meso_earned)||0),
          runDate:String(item.run_date||"")
        });
    });
    if(!checkPartyResponse(data,targets,completed)){
      var reason=data.locked?"기존 파티원의 체크 기록이 우선이에요.":"서버에서 일부 파티원의 체크 상태를 확인하지 못했어요.";
      markBoardSave(targets,monthStart,bossName,data.locked?"locked":"failed",reason);
      toast(bossName+" · "+reason);
      return;
    }
    markBoardSave(targets,monthStart,bossName,"saved");
    toast(bossName+" · 공용 파티 "+targets.length+"명 ✓ 저장 완료");
  }).catch(function(e){
    markBoardSave(targets,monthStart,bossName,"failed",e.message);
    toast(bossName+" · 저장 실패: "+(e.message||"다시 눌러 주세요."));
  }).finally(function(){
    CHECKLIST_SAVING="";
    CHECKLIST_REVISION++;
    renderBossCheckState();
    loadChecklist(false);
  });
}
function saveSharedPartyBossCheck(bossName,pi,completed){
  if(MONTHLY.has(bossName)){
    saveSharedPartyMonthlyBossCheck(bossName,pi,completed);
    return;
  }
  var weekStart=currentBossWeekStart(),runDate=koreaDateKey();
  var targets=sharedPartyBossTargets(bossName,pi);
  if(targets.length<=1){
    var o=owner(),st=state();
    if(!o||!st)return;
    saveBossRunCheck(weekStart,runDate,String(st.players[pi]||""),bossName,pi,completed);
    return;
  }
  if(CHECKLIST_SAVING)return;
  var items=targets.map(function(t){
    return {ownerId:t.ownerId,characterName:t.characterName,bossName:bossName,
      completed:completed,mesoEarned:completed?t.payout:0};
  });
  var currentOwner=owner(),currentState=state(),sourceCharacterName=String(currentState&&currentState.players[pi]||"");
  CHECKLIST_REVISION++;
  CHECKLIST_SAVING="party|"+weekStart+"|"+bossName;
  markBoardSave(targets,weekStart,bossName,"pending");
  renderBossCheckState();
  callApi("save_party_run_atomic",{
    weekStart:weekStart,runDate:runDate,
    sourceOwnerId:currentOwner?currentOwner.id:"",
    sourceCharacterName:sourceCharacterName,items:items
  }).then(function(data){
    (data.items||[]).forEach(function(item){
      setBossRunItem(item.owner_id,String(item.week_start||weekStart),
        String(item.character_name||""),String(item.boss_name||""),{
          completed:!!item.completed,meso:Math.max(0,Number(item.meso_earned)||0),
          runDate:String(item.run_date||runDate)
        });
    });
    if(!checkPartyResponse(data,targets,completed)){
      var reason=data.locked?"기존 파티원의 체크 기록이 우선이에요.":"서버에서 일부 파티원의 체크 상태를 확인하지 못했어요.";
      markBoardSave(targets,weekStart,bossName,data.locked?"locked":"failed",reason);
      toast(bossName+" · "+reason);
      return;
    }
    markBoardSave(targets,weekStart,bossName,"saved");
    toast(bossName+" · 공용 파티 "+targets.length+"명 ✓ 저장 완료");
  }).catch(function(e){
    markBoardSave(targets,weekStart,bossName,"failed",e.message);
    toast(bossName+" · 저장 실패: "+(e.message||"다시 눌러 주세요."));
  }).finally(function(){
    CHECKLIST_SAVING="";
    CHECKLIST_REVISION++;
    renderBossCheckState();
    loadChecklist(false);
  });
}
function toggleBoardBossCheck(bi,pi){
  var o=owner(),st=state();
  if(!o||!st||isUnlocked(o.id)||CHECKLIST_SAVING)return;
  var boss=BOSSES[bi],cell=st.cells[boss]&&st.cells[boss][pi];
  if(!boss||!planned(cell))return;
  if(!CHECKLIST_LOADED){
    toast("보스 체크 상태를 불러오는 중이에요.");
    loadChecklist(false);
    return;
  }
  var characterName=String(st.players[pi]||"");
  if(!characterName)return;
  var weekStart=currentBossWeekStart(),runDate=koreaDateKey();
  var completed=boardBossChecked(boss,pi);
  try{saveSharedPartyBossCheck(boss,pi,!completed)}catch(e){toast(e.message)}
}
function remainingBossesHtml(pi){
  var st=state();
  if(!CHECKLIST_LOADED)return '<div class="character-remaining">남은 보스 확인 중…</div>';
  var count=BOSSES.filter(function(b){
    return !MONTHLY.has(b)&&planned(st.cells[b]&&st.cells[b][pi])&&!boardBossChecked(b,pi);
  }).length;
  return '<div class="character-remaining" title="이번 주에 설정한 주간 보스 중 아직 잡지 않은 수 · 월간 보스 제외">남은 보스 <strong>'+count+'</strong></div>';
}
var boardRatesVisible=false,boardRates=null,boardRatesLoading=false;
function boardMemberRate(b,c,memberOwner,name){
  if(!boardRates||!memberOwner||!name||name==="미정")return null;
  var rates=(boardRates[b]||{})[c.difficulty]||{};
  var raw=rates[memberOwner.id+"|"+String(name).trim()];
  return raw!=null&&String(raw).trim()!==""&&Number.isFinite(Number(raw))?Number(raw):null;
}
function boardRateHtml(b,c,pi){
  if(!boardRatesVisible||!boardRates||!planned(c))return "";
  var o=owner(),st=state();if(!o||!st)return "";
  var self=String(st.players[pi]||"").trim();
  var ownRate=boardMemberRate(b,c,o,self);
  var count=effectivePartyCount(b,c);
  if(count<=1)return ownRate===null?"":'<small class="board-character-rate"><span class="owner-themed" data-theme="'+esc(ownerTheme(o.name))+'" style="color:var(--owner-accent)" title="개인 배율">'+Math.round(ownRate)+'%</span></small>';
  var names=new Set([self]),total=ownRate||0,registered=ownRate===null?0:1;
  (c.names||[]).slice(0,count-1).forEach(function(raw){
    var name=String(raw||"").trim();
    if(!name||name==="미정"||names.has(name))return;
    names.add(name);
    var rate=boardMemberRate(b,c,characterOwner(name),name);
    if(rate!==null){total+=rate;registered++;}
  });
  return registered===count?'<small class="board-character-rate board-party-total-rate" title="파티 총배율">합 '+Math.round(total)+'%</small>':"";
}
async function toggleBoardRates(){
  var button=document.getElementById("boardRateToggle");
  boardRatesVisible=!boardRatesVisible;
  button.classList.toggle("active",boardRatesVisible);
  button.setAttribute("aria-pressed",String(boardRatesVisible));
  function update(){
    button.textContent=boardRatesVisible?(boardRatesLoading?"배율 불러오는 중…":"배율 숨기기"):"배율 보기";
    renderDesktop();
    renderMobile();
  }
  if(!boardRatesVisible||boardRatesLoading){update();return}
  boardRatesLoading=true;
  boardRates=null;
  update();
  try{
    var response=await fetch(SUPABASE_URL+"/functions/v1/boss-party-recruit",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY},body:JSON.stringify({action:"rate_get"})});
    if(!response.ok)throw Error();
    var data=await response.json();
    if(!data.rates||data.ok===false)throw Error();
    boardRates=data.rates;
  }catch(e){
    if(boardRatesVisible)toast("배율을 불러오지 못했어요. 배율 보기를 다시 눌러 주세요.");
    boardRatesVisible=false;
    button.classList.remove("active");
    button.setAttribute("aria-pressed","false");
  }finally{boardRatesLoading=false;update()}
}
function compactBossCard(b,bi,c,pi,unlocked){
  var auto=!!c._sync,editable=unlocked,mon=MONTHLY.has(b);
  var checkable=!unlocked&&planned(c),checked=planned(c)&&boardBossChecked(b,pi);
  var saveBadge=checkable?boardSaveBadge(b,pi):"";
  var sync="";
  if(auto&&unlocked){
    var so=c._sync.sourceOwnerName||"";
    var sp=c._sync.sourcePlayer||"";
    sync='<span class="compact-sync">↔ 자동 연동'+(so?' · '+esc(so):'')+(sp?' · '+esc(sp):'')+'</span>';
  }
  var income='<span class="compact-income-slot"></span>';
  if(planned(c)){
    var price=crystalBasePrice(b,c.difficulty);
    income=price
      ?'<span class="compact-income-slot"><span class="compact-income">'+formatEok(bossWeeklyIncome(b,c))+'</span></span>'
      :'<span class="compact-income-slot"><span class="compact-income missing">미등록</span></span>';
  }
  return '<article class="compact-boss-card '+(planned(c)?"is-set ":"is-empty ")+(auto?"is-sync ":"")+(mon?"is-monthly ":"")+(checkable?"is-checkable ":"")+(checked?"is-cleared":"")+'" '+(checkable?'data-board-check-bi="'+bi+'" data-board-check-pi="'+pi+'" aria-pressed="'+(checked?"true":"false")+'" title="클릭해서 이번 주 보스 체크"':"")+'>'+
    '<div class="compact-main">'+
      compactDifficultySelect(c,editable,bi,pi)+
      '<div class="compact-name-wrap"><div class="compact-title-line"><strong class="compact-boss-name">'+esc(b)+'</strong>'+compactCountSelect(c,editable,bi,pi)+'</div>'+boardRateHtml(b,c,pi)+sync+saveBadge+'</div>'+
      income+
    '</div>'+
    compactPartyMembers(c,bi,pi,editable)+
  '</article>';
}
function reorderCharacter(fromIndex,toIndex){
  var st=state(),o=owner();
  if(!st||!o||!isUnlocked(o.id))return;
  fromIndex=Number(fromIndex);toIndex=Number(toIndex);
  if(!Number.isInteger(fromIndex)||!Number.isInteger(toIndex))return;
  if(fromIndex<0||toIndex<0||fromIndex>=st.players.length||toIndex>=st.players.length||fromIndex===toIndex)return;

  var movedPlayer=st.players.splice(fromIndex,1)[0];
  st.players.splice(toIndex,0,movedPlayer);
  BOSSES.forEach(function(b){
    var arr=st.cells[b]||[];
    var movedCell=arr.splice(fromIndex,1)[0]||emptyCell();
    arr.splice(toIndex,0,movedCell);
    st.cells[b]=arr;
  });

  var active=activeChar();
  if(active===fromIndex)active=toIndex;
  else if(fromIndex<toIndex&&active>fromIndex&&active<=toIndex)active--;
  else if(toIndex<fromIndex&&active>=toIndex&&active<fromIndex)active++;
  activeCharByOwner[o.id]=active;
  localStorage.setItem(CHAR_PREFIX+o.id,String(active));

  queueSave();
  render();
}
function bindCharacterReorder(root,enabled){
  if(!enabled)return;
  var dragFrom=null;
  Array.prototype.forEach.call(root.querySelectorAll("[data-drag-character]"),function(handle){
    handle.ondragstart=function(e){
      dragFrom=+handle.dataset.dragCharacter;
      var column=handle.closest(".character-column");
      if(column)column.classList.add("is-dragging");
      if(e.dataTransfer){
        e.dataTransfer.effectAllowed="move";
        try{e.dataTransfer.setData("text/plain",String(dragFrom))}catch(_){}
      }
    };
    handle.ondragend=function(){
      dragFrom=null;
      Array.prototype.forEach.call(root.querySelectorAll(".character-column"),function(col){col.classList.remove("is-dragging","drag-over")});
    };
  });
  Array.prototype.forEach.call(root.querySelectorAll(".character-column[data-character-index]"),function(column){
    column.ondragover=function(e){
      if(dragFrom==null)return;
      e.preventDefault();
      column.classList.add("drag-over");
      if(e.dataTransfer)e.dataTransfer.dropEffect="move";
    };
    column.ondragleave=function(){column.classList.remove("drag-over")};
    column.ondrop=function(e){
      e.preventDefault();
      column.classList.remove("drag-over");
      if(dragFrom==null)return;
      var to=+column.dataset.characterIndex,from=dragFrom;
      dragFrom=null;
      reorderCharacter(from,to);
    };
  });
}

function desktopRowColumns(total){
  // Reserve six equal character tracks on desktop even for one or two characters.
  // Grid auto-placement keeps additional characters on the next six-column row.
  return 6;
}

function renderDesktop(){
  var st=state(),root=document.getElementById("desktopBoard");
  if(!st){root.innerHTML="";return}
  if(REMAINING_ONLY&&!CHECKLIST_LOADED){
    root.innerHTML='<div class="remaining-empty">'+(CHECKLIST_ERROR?"체크 기록 연결 실패 · 다시 시도 중…":"남은 보스 확인 중…")+'</div>';
    return;
  }
  var o=owner(),unlocked=isUnlocked(o.id),theme=ownerTheme(o.name),filterMode=PARTY_FILTER;
  var visible=[];
  st.players.forEach(function(p,pi){
    var full=weekly(pi)>=LIMIT;
    var bosses=BOSSES.filter(function(b){
      var c=st.cells[b][pi]||emptyCell();
      if(REMAINING_ONLY&&(MONTHLY.has(b)||!planned(c)||boardBossChecked(b,pi)))return false;
      if(filterMode!=="all")return matchesPartyFilter(c,filterMode);
      if(full && !MONTHLY.has(b) && !planned(c))return false;
      return true;
    });
    if(REMAINING_ONLY||filterMode==="all"||bosses.length)visible.push({p:p,pi:pi,bosses:bosses});
  });

  var ownerIncome=ownerWeeklyIncome(),ownerMissing=ownerMissingPriceCount();
  var modeText=filterMode==="solo"?"1인 보스 "+filteredPartyCount("solo")+"건":filterMode==="multi"?"2인 이상 파티 "+filteredPartyCount("multi")+"건":"검은 마법사 월간";
  var h='<div class="desktop-board-meta"><div><strong>'+esc(o.name)+' 캐릭터 보드</strong><span>'+st.players.length+'명</span><b class="owner-weekly-total">총 주간 '+formatEok(ownerIncome)+(ownerMissing?' · 미등록 '+ownerMissing+'건':'')+'</b></div><div>'+modeText+'</div></div>';
  if(filterMode!=="all"&&!visible.length){
    root.innerHTML=h+'<div class="party-filter-empty"><strong>'+(filterMode==="solo"?"등록된 1인 보스가 없어요.":"2인 이상 파티가 없어요.")+'</strong><span>전체 보기를 선택하면 모든 보스를 볼 수 있어요.</span></div>';
    return;
  }
  var cols=visible.length,rowCols=desktopRowColumns(cols);
  h+='<div class="character-columns '+(filterMode!=="all"?"is-party-filtered":"")+'" style="--cols:'+cols+';--row-cols:'+rowCols+'">';
  visible.forEach(function(item){
    var p=item.p,pi=item.pi,w=weekly(pi),m=monthly(pi);
    var charIncome=characterWeeklyIncome(pi),missingPrices=characterMissingPriceCount(pi);
    h+='<section class="character-column owner-themed" data-theme="'+theme+'" data-character-index="'+pi+'">'+
      '<header class="character-column-head">'+
        '<div class="character-title-row">'+
          '<span class="drag-dots '+(unlocked&&filterMode==="all"?"order-enabled":"")+'" '+(unlocked&&filterMode==="all"?'draggable="true" data-drag-character="'+pi+'" title="드래그해서 캐릭터 순서 변경"':'aria-hidden="true"')+'>⠿</span>'+
          '<input class="column-player-name player-input" data-player="'+pi+'" value="'+esc(p)+'" title="'+esc(p)+'" '+(unlocked?"":"disabled")+'>'+
          (pi===0?'<span class="representative-badge">대표</span>':'')+
          '<button class="remove-player column-remove" data-remove="'+pi+'" '+(unlocked?"":"disabled")+' aria-label="캐릭터 삭제">×</button>'+
        '</div>'+
        remainingBossesHtml(pi)+
        '<div class="column-sub"><span>주간 수익 '+formatEok(charIncome)+(missingPrices?' · 미등록 '+missingPrices+'건':'')+'</span></div>'+
      '</header>'+
      '<div class="character-boss-list">';
    var weeklyBosses=item.bosses.filter(function(b){return !MONTHLY.has(b)});
    var monthlyBosses=item.bosses.filter(function(b){return MONTHLY.has(b)});

    if(weeklyBosses.length){
      h+='<div class="boss-section-label boss-section-weekly"><strong>주간 보스</strong></div>';
      weeklyBosses.forEach(function(b){
        var bi=BOSSES.indexOf(b),c=st.cells[b][pi]||emptyCell();
        h+=compactBossCard(b,bi,c,pi,unlocked);
      });
    }
    if(monthlyBosses.length){
      h+='<div class="boss-section-label boss-section-monthly"><strong>월간 보스</strong><span>'+m+'/1</span></div>';
      monthlyBosses.forEach(function(b){
        var bi=BOSSES.indexOf(b),c=st.cells[b][pi]||emptyCell();
        h+=compactBossCard(b,bi,c,pi,unlocked);
      });
    }
    if(REMAINING_ONLY&&!item.bosses.length)h+='<div class="remaining-empty">조건에 맞는 남은 보스가 없어요.</div>';
    h+='</div></section>';
  });
  if(unlocked)h+='<button class="add-character-column" data-add-character="1"><strong>＋ 캐릭터 추가</strong><span>새 캐릭터 열 만들기</span></button>';
  h+='</div>';
  root.innerHTML=h;
  bindCommon(root);
  bindCharacterReorder(root,unlocked&&filterMode==="all");
}
// Trim transparent pixels only; keep the original sprite and its colors.
// Use the same original Nexon sprite canvas and zoom for every character.
function fitIndividualAvatar(img){
  img.onerror=function(){this.hidden=true;this.parentElement.classList.add("avatar-unavailable")};
  if(img.complete&&!img.naturalWidth)img.onerror();
}
function individualProfile(id,name){
  var profiles=nexonCharacterProfiles(id);
  return profiles.find(function(p){return p.name===name})||null;
}
const bundledBossFaces={
  "스우": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAM+SURBVEhLfZYBkSQhDEWx0BbaAhawgAUsxAIWsIAFLGAhFrDwr366wzGze0fV3+lthrwkhDChKDQPRSwV1x0RO0oIAZQotkrJJp/7l3IpKLWhDDVxBP4ZulAmVpnQWOSH4dP4nuv6IX8fpSH3ibnMvoECARx8ycliBqZ5c933Nn53yH0F/Kr7QkwJiRHMx5YDaDPQewf58En37r4uM7Z0bs3ZTaM3tFZR+4DMZVkxGxNIbVhkIU9UepAG5MnjXyBBnOujQ3UCa5k+YQNjzm2cICpJtejCdRmkcB8S0zSWGc79iYSjKtAVUBr/AlCEjznQ50SbijYmau9PdFIsA+GOCfndZGkdUap5QW8I4GjKPC8z+J2yE2Sw/qSwVzFVyS9EXmqMFmKMEUMVzFydCrL4v0No5Pw8oXznclBgBbG2GcWdCkop5g0zTDVu7BiYL+QbcO6RFwMNc55RPJDrQs4ZRQR3yhYNN5ODC1uTbfyUgwjxtDnoB+S73m3hO3whv+jPXmEO8Of/RRO44X4GznEudJAvPAE+59H4s0exIUwZQR9GvqI5353e87PkuKP1KE6QQdg2Uoob9D24mAvc6DegSbFPj4bf/YCIyG6AhJxpcoP88mmcolFKctp6QMMKhV1Cqtih/AHxjXNjHoGLntHYaPKrDKSKPtXOmPSOwMO3ISntEqY3Z/iUe09jOpopp4IUqYxMpYwsgvcqeVp9amrn44rR2kmSZr2HLcKjIMyMv3twAiRNsDBHgz2z6HLJqHNZz+MIBJBc+thNkY2OnZXReARLx47EITrVjNK4A3QM5JysYTJdpXWEKybIcVU2NkZ20lYtbb7JTBFBWPqhNRd0LLDAlY6m+22YTzcutSIwPWcE1n3bc38wCi7qVsYPQEdHe0vzhBGy5twQRiJ9mMMht6dP8dIhoOtCfQ+WH86SbtN3FC5Jt4kAK/05DMDBfQn2y8IuqolGQGvWhc2bF8LFrD6HfYsVSXmR0EleXnTaNj5PZN6Ody52ZzBVrHMeIgL8XOxfK7yqc37uHf54yNn0lH5Hq8X2kpfcsycNoSjXBjPMKCxEXqUvxI3zIrvve8vfU4yUAP//af+ssgiRgj+bbt0il5D9HgAAAABJRU5ErkJggg==",
  "데미안": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAMJSURBVEhLfVVtse0gDMQCFmIBC7GAhVrAQi1goRZqoRaOhWshd3aTtPS8O+8HE8rHbnYDtJzbsKMPQ9yaWm9qUzu/1/Gh3Wqp1qQxYt36rYi1Whf1vduwLo39AsBdO4G1KQHxjckc3yJKdVC07COq6GssEwQe9pWtOUCSIJOVOMcRaxUHqshaGBMYKkhWnYT7pAWJPqCwIGVP3Wz2GBelGthSSvlvA2GqRx8iqCTtQMaZHcZyromwj3ERYaM9ad0dfRyWp4UQUTBwk8RiZAQ1SQIlvqHHnIOpiO0iNqpHFBpJ8pCEjQNK0goAriTIGvZhIyI2I3JOhGv36sA9CPCd9Ukc4BdtWOREmACYkwhjHgasuzeVYlsQteaJ3fE+cb6e+xIgLbntgvdB9D1+JwLLmtqJYkNFi1NHK5ekMIBOz0xuAC/wi+hrLpWiHrAKfdYy6kUSWIyNzuy3HScJk9mQbQImGceruCoSuiK0EbVhApE8lbSQmJY5mL7AV1XZWOgAxzyLD1VxQPKgUAk2u+9Y6BPwF+Pf4Fi3Yy7iKXLXZNZqu76TQ41KEjxE3mr4DZV3fZbNvXfr2m103DG8GsqxvEusUSQeJJ7tTYS3qRQ7q/CosvFO4GS9yXhZe6caXMIkJ2HzWr3tCiIWFQCt2U+pZqWw/dRqRxUbQYr1STZUbQuCjEnIwqfXadtKBN+TZG0X/ynI1N+820ZVUxDAPkbaVzi4EqUizuEeVHkRnCgwbjzevT5s7tN2tDHfNoIQCSSB9iBaDgK/cUmjNm6Tv1W4AwC+zsuu62Of6+P980PSJFO8wiDRnhLfih4i3B/1yJfhISA4CT52kuSy83TCuR9ORhIUi5fRW2aR9Tr2w+a22YB1+7Q5HgUAdwVJ8BWPywpsAvCMv+La0j7O74ftvb8y/hd0nXv6pddmh/pzkn8zxPxfQyHeIycKBX+AMh5/EV9WoOBR4eB5JEnQmh2xJhWtAACG3ec8ebrQ8E0bD1/nJDjTXzY5iZIEtUgi/iGhsI9FydvCVxLnx34Bk45vMFsYIl8AAAAASUVORK5CYII=",
  "가엔슬": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAHESURBVEhLlZQB0YMwDIXR8lvAAhawMAtYqAUsYGEWaqEWsND/XsorSdNuLHfvgLTJ16TZpuk3yznNGc92obGcjr8n+5w9BcA+QoYLAslbb73r60HEMUhCG61rP9dc1eII6zAJzQVWf95KvF033wYC6ySitW2Q/R2IBWlADMX5DUSJpbnEedC931QBgECGbcv7uYoKxMYMICUQLdCg3ib4Yn4JYE2biO1gF3oTpc20S7eEagEawnap/UMzlSAQKv5Q29SDEKBjRrBuJRoAbenlIDox2j5qXb00PcZICGGN71Q5QBlfVkJwPWD7g+Tl37ACKgMR5GkSXADG+DX/MxAHQOwrQASI8fsaWe5ja+4u9Afg4gZzGoqJ29N+0nFuouubhCAjui6z6TsvGAA9VaJl9r6E5O/r0PE+OF+OsMiToPe5VrWXzj0mzkEMqCQ+4yJPfuux1dIAF+dAFwQnwUYYnvhGkja5/p1AvTjfOgzCoJI2catRJfl9iI64VxBsyima3rIKtky3Tr+3d0IApSsSCIQLNqfdywl50fK+L64qAnuQOsoApHN3gU/Ef2Z5j5tpF+9D7kRXoIO+CXv5+6JPj7mG/AOyAKih5Are4QAAAABJRU5ErkJggg==",
  "루시드": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAL3SURBVEhLfZYN0fQqDIVroRawgAUsYAELsYAFLGAhFrCABSzkm5MApXv73t05A8tPHk6Adi+RIVCMUfQzhql36bXK6P2l+74lUxbvvYQQxDkvxQeJzou/712HWkjadn0C/geyQAuCuSdEuOlvckEhaL9SShrQDD2Q0Zq1f0B+QQh2gpaT1TYhCPwBmY4+Ycw7dRAceR9UkusGQ9cb8IA2BG0HSPu4vRydsKUFRN+ELMAB4QNyOhpDemUF2GK6Cqk7dV2XquUi15kiW7XVW6lv8AyqgQ/IBjELJdI6AgPE8xS+IXuiKETdLKcoZx2QmvLT1h9HAAVNlTnC2DekGYRzkd5Yyw1B36z3XP+EABBDVDcAmJNzhROCAAqhb4j2c5US6IFUtpK7cMo7E9h8haDjLBFkLMhKFSDN6jVmqUSScREnqFPdZYvZTiA3vUcK6YUVgBKDMJmmUN+rnWnJgaTVIlzyayxUUjJQmKDCco3aLHg2ZZ8sFZRMIekCRsPRxaOmS/IGwTgbS5JTkhyiOkbwDeFmN74gxwQXBlkBRselawYuTVpuUhNviAzs4SOkGCAIEKRXIejAJpeYNQ3LyZqIeqUkwSVhalKiKbokNdNrLKRpzGROAKlwEuOGjNoVgqC6qclcYSGtZA0MWI5Ny+UG5Uov9iUELzH4B8KxSgzBnBCJ9+5TXCyFgAEA/Y75VULaSpOrxioQBRLOTfONAdEFKS5KclHrSA0cnflnbhLvKOmOu4S4Taela4qvEqtwsuCcsQdDTwvOeuemkOTCf3K/xIGkl6qQ7KLQbS9A3cMFqQknpik1epqbSrovNCdVPF4+ABDFIAM3PJL0lPX3Oig52AG5KnWBEBzkmrt45/SEQOMPB6ezdTAgXNAFQOkuJ9d66SxY8nW/C849WMEQBPrtO2FrPhTuZH8koLMD6qPv+m+wXy34XhwetnhaT11D7Ltg+p2DVB8L+EuveW9Il4HVfAEmZIGwD/rGY3tPkN4rL1yzSkEfMf4BzSEgZT5gXTIAAAAASUVORK5CYII=",
  "윌": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAIYSURBVEhLhZQBkcQgDEWxsBZqYS1gAQtYqAUsrIVaqIVawMJayM3P9jOfLHfXmT+0kOQlgZIs1WSpPizVzVLNKSU7jtPwYGztZdd5+buOvfdJmFfBb9+b6wuQcxmQFQBzKsxFmK5hJORpqRZAYAg6IQRQ+jBb2imQAIyAjCq4SAi+WQ3eOacBFRTXtJJRBQEUs2UFsS0Mpj5MSKEOiZsNY+wNs6cDA6kt57kPCtN2eavUiY48BNoWJrGCRxhAGCeItgEAioG0nRFynYdLq6DtgCgAC/26vmTv7mK76EMIbBRUS53bxbYQpEGjsEZQhETQVAnbUXP+ExAhWg39fL3t3xAaAhKDrrSqJkJYzTjCWkkMGKXBPPi9+doBtIyg6WdkJZ7hIvi7f4KMTb6lIPqyGmi6VlgJzzoPAQIxOECcg/Cux5XCvCdy1O8LcuzL1YYYSEFMRO2iAHjVPF/1lupOAIAUvs9WptYhQLRToU0AsF2jZQRgvHq3V7msbKeLmVH+3bs9H9WD4p36DeItU0jJ2d5vs7x9rpDYCoechy/BBgnhgd95vH6FoJpC0PRD3lUcLU+VuO6TRPkddtvqEZ6qsVQr90GDQ3FPJpgItqgGWkG8GofgWfwrKyFjvqMaBG/l6QCMK4ifsv9A/KNbnU8dgkLagSXETwt+ogBCQIoPq9Dg9B0SCLQRsG2bK4JYBUWAGS7Lc/ip/w9+Jdrx6C9tFwAAAABJRU5ErkJggg==",
  "더스크": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAOySURBVEhLtVYBsewgDIyFWIiFWMACFrCABSxgAQtYqIVaqIX9swm9uyfg30ymlNIsu1nSExHBN/Rn/J1rdWDODRWHqsO9QaWgWIdrRdEWoaJQMRTOeYv3a+m8/l+A3ibHTP7/AGoNJo4M+wNgWuFWI6lZQfESYFznUs/6fIdrMoeeZ5mnWIuN/oBwYT5sZcCN9wozh6mh60CR3OU3uIZJqQSfJbD95DrjvzK5NIyxYJoLzQgwUSV2dJKMWOfSYdKh0tDk+VFDUWI+2X1ALGRwzL7R+whNqTXn+EKyragyMQURJgsi3MCNEffvRhKox3OFRFHFT7IaLBgsGue+1AuabFS5ImEXoAlQBKhxfaCfWiUQ8zaZECZhNOuhee8zgnXhLrKolLHD5cJWABXYAtzC6xPsCMTnuT7rmUAGWeNCxNpwL2hthiNeK1ImC813MEADMAHcJ3gvwJA7WGlIRkZflwnPAaM3Jq4B0GqPcS7KFwgQu/dkEr8LwHPGAUQ2N6rwbHGTZGOQVlvYlVFLCzCCuLLQL5MZ+ne58BQA/bBZJ/jrKR9rlXJ9JZM1bxCIAMGkpbN4eqln1qyFFAS57ABsAOML9jiwNNmWcBWZHCCXgjWvcFMpNa7JhCCK5h3dJ7rduMK6N26/kw2B+JvAQzktiz/kCTu/phGe5nBXmce6IwHZVpTzHaMudFufuixd2HJl0VkfBx4FhpIFa7LisOZhFAh3TyDe9Jbngz2H7up0mTVUm2HvchxGoAh9sISRhzPOjl6nf701FYibh0ypv2OOHTWplKnNAKJkeU7YTtYxQSYmaNRLHwy/0Os+TTFBug2CGAiUbBRzXJ+2Eu26ZrClm3AzlIGsFpomGMdFF3qZR+7sbQQKQCYn0MuGtdnrDiAuYL165ctkxVpxrqE6pWRwboakBOF8tY6qI7oG3Sqq/HYYzPOs8PBcG1gzaVO20ReufeNaF/a4MNtGLyzugCvbEfvcQFW6cIVZqEh0D35+vRQQiMG2QtsWn7jvBJp9YvSJORbWWHkfL58dR51oV0rusdFgTQN5Sya1VCSQwd0/J734wPMgkrP4e13BiHLwylbEXdLmlJSH+f3k0jxZ/Pwsx/eEQKxJguQpJaPRdjAiEA8oC1qpc6UcK8Di0/AynVfE3llTliEaLSUiEKmSDW2cdk63rZUdcPT8IFEOJn0bKceM+tOamJNXyrrGDiYBlGDZ0AiUYShWcbPbskWFGdpZS1eWAOI/krfBMjktT3kpNxn9AzJdvdDlY8giAAAAAElFTkSuQmCC",
  "진힐라": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAMFSURBVEhLlZZdtewgDIVjAQtYwAIWsIAFLGABC1jAQi2MhWMhd+2dhqEz83If9mqnpfnyRxiZKyl0XUnXjLqurHNEvV6BEkk6U9GrNL1y1RqShhCoGpP+lcb30EiZzyDci2QdQ1TWirpeSa9X1jnjBohECh+/aqNWrtpy0Biilph4xXsHwfjC+lK1JQclFQMgkqpzvQHuHYxr6RvSa9AoBkkhakuZEAJysbW5MmpACLq06LqQshsQhN5gkQMcMnPR0QwCAEExcr2nDmkUkQ3ugLAG8wSYcQfAe14RWc6EJLEomLIYaey6QTEEzTFuCNYIio66OMQ9dwBShnsv7OxREyIRISiIWKpi1gRAiBuCbDRCvNA/ADSaCnO9AVEIyRIIiTckiaUJUEAQOUBM1y+Iew0BgN89GgQG5hi61vp57b0bpFhDIJovyAlwCK4n5LouXbc+7zekWjsD9ICM+AYgzM9U4eMxhhle66fwjtH2yJQDJGfrAgLjLWb2v6fqAZnTPP8E3JGcEN9rDwhSYhAbJR7FCZkn5DLPIcBLrVTvbYNY+D2jgtC4zZ034KxFa+3LaxovhUI98B4pdQjsCYwb4LsO+M1nN6TfXQTjiAiGIzZgSppSYhSMdK0NgV0ZMB6REsuf1wDGzzSljMkw725a9BrPMlPUeA8gwFjnENgQGtreW+G9Ng7AJoM2ZC2mzp9DGC82t4LmUvjeQYTstr2NOwAf5xy1NtGUgo7xhvQ+NGOWTdE/NY2RtZZKyFkXCRjrLZnQdrcwLuAVD7SXaGtlF93blmnJmbMPgmHAseYBQfXx41OYQYgEiyEv+Nf+YOo69Xq9KIfAUU5hPy5deMhCB0sXP/ph+Jd2W98APw42pGUcMHbI/A9k751bjPoq2wbt9JK0F+zMNwBXW2Dj+wR5+ipat9x1+gCwYe56EFJ54Fvr4gW6jOfD7cUTZN31rA3GDI5wMw7xvHmMlWJ/EHCieSs/Ie/UQW7w1GncBYiuzD8VcpW6i+0A1wmBEycM7e06N+Yv0D/UvWlEyNXtYQAAAABJRU5ErkJggg==",
  "듄켈": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAJOSURBVEhLfZUBsewgDEWxgAUs1EItYAELtVALa+FZWAvPE39Osjeb0r7PTIaWJjlJILTse5+S0Y9ZSjE5xjn73k141nqtdb5fY57HPre2mejbOV7mA5uLPxZGH+6su7NWWxghPOMMQwByLmmtmawB4q/WMotozBliHz9GfwHkHKlm4yIQYn7kmHmFCMQ78gQB/oXUEOxex4/7UDmYVXtz8HEcpTt2ExwIIoCAGeK6Eeh1DwSRQgYxY0xGSAQUJbsDbpDX8b5BMsy+bW323U/UfV+8TATwCJETyRMIAZLLwl7kPeE7kEu58wuSy7ACEO2LAFepliU6N4jKkSFPIKJkPUMc6j4EyJlEueSERZQ4NSuEd+0FAK+774+yY4331jyjsNWx1YIr+bHMoC/ASyPHrdTZC8f6a4OMvgXIrpUMkrPYm3SaFG3cW6XOAdB651pKntVbhdKsl6AUUGbOEDUigKPU+YsOGX0coxs6ykw3cO/DrgEWddlt2xYZCWDf6anqgB/WS419VGDoWhaCKBOcv9/ekIgMM9gc8Y19+Ah6BKQyoWvHWDYZoOFZeBTqagGyxCncPp2fGlq3gAXNFZ8BDABElTN5cp6vE+Z99+hzRha0IJIM0TyG74tm1pWdZiJGlDnPGkUbnrOJHlkyihIC0c1sV/4etk/DmnEtlzafeYUo8vx8nufNPg+7Vv43niDW4QmyOuU9B36BrBlprBAaj6ML7ClIQQQ3iBafIJe+KTV6xGdfX4f0BfKf1nK6NFDo/XqMAUi0lvUZWR+f/wAIClPlctPG5gAAAABJRU5ErkJggg==",
  "세렌": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAIwSURBVEhLfZQBtYYgDIWtYAUrWMEKVLCCFaxgBSpYgQpUsALv3MEdG/q/nbOjk3E/xsCpOIvV89nev6yNa84YjxbL9B5oE1/f2xjEUnPmMX6Bav7Uk619QQwANkLcNzMnAaJJo2hLorsK/oG4aur45MVoNQ5hce7sC8Lvw7Y1iLUuHq9D/Tr2F7SCf1RpQAOkAtJ9qjje6YTBOf4JcyAH8QArPMaA2DHCPkEV0pu0ty2yq7fQJ9/iI4iVbev6A2IaSIhdvRVm/FWRA70gppJ1nUs893IeoZx7kEmEUGyMmcde/YB0AMUhYBvs+nHW1dORY0GuGt/42nQk7GGTbeMWIbbbh5gLsdVwUa6aDumnCqu0EHzL9/UJshUR7CB6T9oPkhAkh20tT4ra1PJkBdFthdwyC9Ita3+Dyd4NQvAOcQsCGLC+pVWUIIhKhSMElQBi918quXGcN60IDhDFAYNDyEKOs1asW8bfim0yfJomdUl8cvWcJLbj6zLrIRDY8wiIFRLkINxnCBxhlichGEOcI5q6CQB3CkKExJRl5QA5CG86Gw+HQClBxLQSHIB41W8YK0ViC0ElNIA+Ib0vi/RFGn5fJbWDYB39Qp6FQDjlrI5YIQTZkyOgVEGjE7Bsq0J4uiBMN5XAfDWYfKcsQr8c4zCeMEJwso699naAVBDvzLxgsJTziiKGGE/EMMRcCCFhP+T7+57oX7j/iQHCEcSEcNSJUtXehQDD01YB44JGyB+UlzOnsLVBSgAAAABJRU5ErkJggg==",
  "칼로스": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAIkSURBVEhLdZVrtYQwDISxUAtrAQvXQi2sBSxgAQtYwEItYAELuWdCJzsE+DGnbJvO16SPHVotQ6tlbrXYMBQzO1x1/LjaVMy279naYdu2eT/6KIxFfCkuerXWDIAbhCZsMyCLMTBn3xMkQBnwBNF+rjxn9AT5ZQKDno2bdADanEk25u/572PW1gvEAQohgPvzBHrKAN/Ht9j6AHFziCsKQM9KIWjnabqt3seWrx1zPSEd4BCYY3VcddTcDtuX0fUG4RzX9Hdq6ZXomQYEQQDFxkoWFAGIASRioA7Ya89OFnwpFwcUlDMJQDdHHIwpXWzsnUK8ZHLBcjkI4F5kAEuupY9y5YsII0oNVWeJfgD0KYTfmsmlZJeV7ruLqRPgpwflmQScstCSvUJgRgCPqEIc9FDWnJVComS11t+kfgdiEwWUAYwhiH3nYzkUP8Z6wgjKpdLSqLQ0j5mo+TJXa0t/u2o9RfP+jXHEcc48FhcNCdBFBWT8FJenCJAcZy/bcopxAEEZcMm2z71sOiYzTZqpNCZi+zulewLh6OIi4/t248MwZQLRWGMJeQPcb7ycqstv3oH+nnGMkDdAQJgFQWp2ySTBl3WNrPWViBe7P/PrutpAIiGYjJOU94NijJYOZmGMi9sBNtUTogG8LxBOUnz3f06IMBrpfLTMhmPuoQFYIYLQJvPby5Az1NIB4hl0jyjXCwCmN4Dti224kNLu6+TfAKUKtH8X7GCwGzxDhgAAAABJRU5ErkJggg==",
  "대적자": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAALWSURBVEhLdZUB0ewgDIRr4SzUAhawgAUsYAELsYAFLGABC7WQNxtYSvv6Z2anXK/Nlw1pe4QQ1eTnMUQtUhRRpKrHeR8156J6qbbW7b9Wu6YkGkIylVLXPfgdYzZhfbwBONnqgNTSDBJjsjVCpGhv1wOE/5Hc7qndCvqGTMUY7WJCRKolGwmappg1Z1kgHHEdRJdSppuQNEnRYyQPC3Bdo6Le6rqJyZAcVRP0jt4HWOqApCyaS51ObB/yDeh3ArjYnaAFbB2KGA5GckbtfQFK63rAkkjW1sY+7NFqs4pzkgXa90PQe1ScspbatE0nCAIQBhkA9phVI/nYPIjT45w3hRAMDqGFOMKBFXBdC2AQuLiuaX+2odasKWI046g0Zv39Tv39fpYIui5dIEyY7ZOUR3JE6V2P1kb/bwBuGIDjOJaSyEM7CO1CW78AUpsedULqnHM4Y2IkiCn9KYKyiCXcAy0DwCA7AK6YHNqdeO9NO4SOoDeELlCEQdgqAs7zHGvvbe2dWyACUD2eh9LGve8AgNP2CXHuhkDYcJ4jyDYZz8N8zyHwm452ZwbB2CKBc86SoXK2y9xMCN4IIUZNeUwSAhAm37WHQbRfDxcpJav47QYQ/Cflrp4QxPvI9Rrh4eS06QIAe4GkOAJCJz6EB4QJpTUTo+m1XL0gbo0wWraDADFH5/loFwMD8DUEBsHDx9GttS4AxUlj67zHvrkHxFrWmtYJee+LvVZYPSCo+C1UDhGGlnEAEDFlDSmNdc7qgzetdn0B+DC+k8c4Jg4Qh33y3lzgGFNcypKtA+aqNT3yTELIX8kpayM+cgRh7Hl07j8IWnhgJAl5J5eMb7ss4TdASIqR3kVIiMEgWC/I+OgMEIQbmByfYDrAGufWvsx3GfWGMm4IPjp5gHDBlwsC6BbtoBYsYiDgJFmehmdHZEDebmB1B1L7mxmgUTU+ZrcwVdwXe0ukrP8Axflx9KGq8GgAAAAASUVORK5CYII=",
  "카링": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAALVSURBVEhLlZUBDeUgEESxUAu1gAUsYAELWMACFtZCLWABC1iYyyzQQvvvkvvJpLSl+5hd2G/EBRQJQHUo2SKFLn3WIlrxqCmg+KgCMlqOaCGgen/rck61PpsyN6R5hUQXFkhQyBWTaoW8Ae/AG2QGmwCqO9sBlAIiHe1B3q7e+kD0HunjggCkqKqB6fM6JmCFFPcPCMBUDA0AoW8AAypAssI+gBCAlF6Qe/UPZAKoDTBSRcDbBQEtcN4O6BCboZIOo6LtEAUU+QA4Vhe8Li4UcDt7HD4QmyHOdcAKGYAPhAUf1y1NG4SpDTCJK0BAuyLEBsiZFNJd9IBbmhbITE13wQUR0l32dwuEAIpjQgibEF1VCLgYaEBwyTPmxphjbgYuIEYgZwW0lDtklZwZYseOyk8RJ0RXuTjiijeHwwV1Q6rLmGIg1XSSE4pzmio+7/nuQXQrMwsjnROgi4lJ7znmjjMzVdQDsh9ItvY+hLMmyX7bSQ/c5+nCWBMWfYqg6aYGN3YXV+duyGyEFCHr/fsZx1r46eINaXHsMELGhwS9A9ZM93+HXI6QkH5CJqCGpY3n/J8SiDp5QZhLPROj4zI4D2k6LeJxIpoDF9+X66dCSLAhqpyPSCH9higgRS06UyTWISjgRD4OFGdRuH1bBVD7tdUbcIqoXMoKemrScheeHBNAN4TI6SCHRXWnChfnEtJuCFpDbQ2+VhXfylVgUPu/HQHcejP41A2hDosWuEX9A2k7hL/Zz/XXGkwVr4A1sOaXreOSDWTMgSZetQXXNVc0EXVWhnROUSf8gFxO4GTOqwpYU8YxIcKWMQO0poFZn16j8XymsBSI9TAtsb9MsRdl5NCDbrVJEd6cCrphM+hbtQenkIT/JzxsvV9xTMnp72BUPkd9BmiFrbLWIrDJjuAUO7IR51FiP/6XjQPGJufBVPJjPSuWjrqzCaJELhhjxrw9OMVnfwCKDqrdDEVtcAAAAABJRU5ErkJggg==",
  "흉성": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAMsSURBVEhLfZXPS9VREMXvP1AEUhEoGdGipLQC8YGBSQslLaSwXg8sA4nQEFctUgqE2kQURJG6iCyK2miFlNmqCCFqE0oSRCBB7VpY0i9ufOZ5LvPU1+K8+2PmnjMzd773hczG6thU2Ryfdmfi95nWOJBrtjHGTtv79nKvrQX28MHu15ozHq1qMU64QWDBppw4zNofZk9QINjPNWTNVwGBP7/nE5fEAov52ZNmJGoJSRwiRc7IGpvAWZ2BQ2AtW9AEgw5CpmiLQT6CxMWDD0HDb5moXDhiUGl8ZIvhSyiovCqTxIKi8OQ+OjC0r68Arw49NjBXOf15caQ78Q7TlyoScbaiK3UH896W8jjUvmFZeL/FgqwLRK61bjKBtroaAwcf3R1I+PxpZgkQ6evKJiGJwSXe4EulEiFA3SGG4H9ACD/8OWfZLZSUysAdLu+fMGJtIKRMIKE7iuHn1IEkhIjNx3aZkDhvn+mMoaf+VryRe2bKGNp35iOERHUVqdaQexv+qaQLIgSMAJyhsfR8RIgUmZMBEfgPyncNNuD3fEaMqoSaKDSXvY3bVw7GzSuOxdo1p80Isf8eNIeMSIF8vIhvDuZwwR34ObzlqokANcFyIpB/nZ6Mv37M2Sjb4mwgZ5zrL4l/X9TFADF3omy8iK+7RMauXIjDvd2GN/eHC0Qgt47syJkA+4wm8rx/PNavHTcRX29IJaL1+4mHlgn4Mvkk+TBaR3bkUsnU5klEd4OISEfO1iwRokzdB3fHytLVBjKSjwTU/robuxPKhYgX4tCRuppYtqrEnhS9qJBma8vjyMVMHBy8GRu3rYsnmjIpE92H7zQTOVX1OmVD2SQEAeQfhnYUlIgA2Oc+EEVcdp8JWdg/I4TKJrf1nokAjDirm4oBUYT8K8E4M1xvHFQiiZCNLxtGOgYCEb4bfbBEAEL5eiDCM28iRO+Fevfk10SBM2XDETJIfeTsC3pqvEhb9fG8CMTLCfGB6hCO1Jf11PTHBPaKiRCcAglcOMQN668nIQRYcwgn6xb3PegF0DOCjzpSYmQioTB7Z9Q6i2z0tGDQARFB6t809nU3zIuJgH+GQ5MkDhhE5wAAAABJRU5ErkJggg==",
  "벨로나": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAJxSURBVEhLrZW/S1VhGMfPf3CnriWlQ1GrgyBCU4SJaZRg4NiFRKJFKPAOjqKDKDg0GEhLLk4Xh/6AuygOiZtCIA0SLoJES9Ebn8f7PT7ve885LQ5fnve8557v5/nxnnOzNyNbwWv9eQitpZ8hy7JwcnAYwp+/kdgbHBgs1IO79yPhgWd2XYAqUA75H+D89IdJsNaHj12AUlARpAjgq6kClEI8AIMUEn53t+vJo5EopqqE+Ky9ygBSJQRA2iqBLHaq4MGXk1NmqFgFiiCY+4FHgKQKzMtA3jwFZXbEOrPwp0pr4s7qcmElxLRNaRUGkZGfhwfMvJgIzVevc4gyT6vwFXhYb++tq0qmnz6LIKzX3jWtCsmbls0BU+TXNhO1C2MBqMADfMtkWgRKYXklGFOJQKzv3bl9+UnoSFAMaJ/aQ/QnTADFm/WekAHQW4w5ok2jw0MGWpifD8PjmzmIexgoCuSz195xa9uU8R4AwIQH2SRjDAExo43tX+FwrGlQfrP7+ZNlqFjULvYbjx+Glbm3l5WQ/d7Ol7w1GKk9gFgjTL9/3TddnJ3ma36HqSoCxDUAQDYTQcjaw3jYG599OzJzifuCaTaqhucB2UzSzwkQolqIkTJHQHXafEX81r8zgnTWV/8fAmgtEMLcVyGpXR7CWnOxa33aAS3Ovc8BOnGKgqH6jXqYbTTCyvKSxVqt1tWqCKIqdIS1FlgA92KZuVrFWlVo6Fxr+BGE7P0BSLP3ELKnfUTdL4Lk13rLBaJlgPv7+kO73TYpW1+J2uX3y0BWiQcBEYBeS6mhvy6C6IRFELUNAFkS1XedHrVHpgKUgbT3D2WRfe7Ak+B0AAAAAElFTkSuQmCC",
  "림보": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAJjSURBVEhLpZVtsa0wDEVroRZqoRawgIVawAIWagELWMACFrCQNyuwewvn68fLTCYt5WQ1O6UnhBCshMG2MHk8Pbf5EKLtcTTeG1Mxm1aPzHnOegrB8hX1uz6GV8DfnEQ9ZEnVIcQeUkKyNY0e30K+ATzxNWb3R97M6u5R1bBeqTxPPv4JYVzDuetnFQ1idoNscWyQNRXbQ7HpF4RIcnYlwDxU21K9QZY4Ncl4FwCgI022hvE7ZL6ST+PcKgJCL3rIESd/HkNwpyLccrU9TbZ/g2j3MmQhGUkB0RMHXpBE1XFwEFUAOfLssr2FsNAD6ly9IkDLdO5eAOYlFqtxsM37NbsKlufPEMlE4t62dWuNF4jI3L8nmj3MzcnzEaKj+s4A9yCiZOoBeInZZQMC8AahaSQ69qPLvp/+AAGQTLZs7oIMIdkRR+8RynyHXMn7sXrEbhtAdoGA6PB4vlhe5fofCM9UAbnaZ/DX+NwWb6ALwAEAgiPZUy4BnhC/GfpKWIwh+sIvpy+cLmBcK1yOACSTADeIemLbWcXzKMvGPFiM8eb8jjhf91lLLugLpO5NGoxx70DkT4ifpAvi1cTxVa4ewqJ6oD58c/L0u0/p/G+5QfrGC/CswmFv5MLfAYg3iF7gZOFPwO0jpWe1voBISg4BeGZlsSCZWMAxEg7D8AIoY3HPOb8F0QOXvCwNcFV4ArAW1+0GcalqdRdseMgmABUIoopcrh7gO7zuqV4iAcaxePSddms6WeqH4P68lwlj17ysQ8BciagAUxWYtBfkCfJK1Gi5qtB3I7kEohL1hASfIAIh4z8/eH4vFUn8WAAAAABJRU5ErkJggg==",
  "발드릭스": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAALCSURBVEhLjZYBkewgEESxgAUsYAELWMACFrAQC1jAAhZiIRb6/x4YFrJ3VZeqrk0IzKMHmKyJ8UaKD0LAUowP/DVk7wfARw2Ao7xfCjEihDx0j/d5qgIwITQM0AeioJAfGGMRSjlgvt9fAAEzoLGHFkRBlAJiIuSWjr41+bWlwLQmv7sTBrfWrQmxTe7TGGdcrnCpwceGGLqkzvpLZJwTKUQG13YA+I4AevTAAYn1HiCXG/zVIbBcFyDELvIhwbuIWKoMZsCfAArRd0fabLpgYoIJUaQQm8pooxv7ScMOkFTO4AJwnwlQHDMh5YDIfUwCWSBqy/eevl/lPEIusMbAMFXUgk2x4wGaG+AvEO6o+kAArQFGBk3Q7oIpUkhnxw20XMV4BGebArxnAgFnLUx4xmLZUpf4TIi6afeETJDqvU4K4WZQQPIcOyEqQghQyA5SZyuNr5TJoZ0ApomQXgFDsi/X0VkhfCcQbtNn5nkDvJ3sLg4IG+hGQHPBFST5neIlQUpFbP2AvNPEyZTGZ4vWJ0Rm/ALskB1AXfenpr0BvDIdW4fGpXCsEtPJG7CDeHGQpIpOYkKfgd5SoEzcjfMiC69r8gbsbgjg9pVSkvIC7Sp1lBkqTRe8N/uia+B9BxHANu3jWeo3EBUCy/04M3nWs8g6OIFyGBWwgqt93mvt4jdjB+EZZ+p1IH2MMlZdsKoLZAGsQ8gZhvXGmNXmWaG3QFQo/XB1wGQtqkggO4AXByqElkt5huVtnQTCMiTVuX9AqcDJZ7gtCCVVWGY7U+BY7p0TDcD3Zkh1AD6QjtA6fOb3Z3xpd9BKlwthBGSarEUp7Sv4G7LDYr6Rr0eCfkE0Nbt+mv0b8HWfH9QGlDKkIOpHCMUF4zefci5KIM8q/AJwQqqcRs1SkMIGZKZJgieIcgZKhgyUjpsbhe2A30D+/x+Sf/7C/ZAmPuSfAAAAAElFTkSuQmCC",
  "유피테르": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAM8SURBVEhLjZXLT1NREMZvoiExLlABeYRXwqMPKqG05SKFtjxaKLQgRUCkhhgTlcTEDUoMENCVj7Bypxt2RhIXroxx4z+gbDUxJoaVMW4NK8d8Y+d07i0Ym3yZc+ac+X5nzm17rbWDHaugrbWDHYIsy2L1DcQpNZ5hYdzi8TiEPV25UR6frqgwknrjpwGyKMaHCTAN1CCMD4M5ANostDhJ9oV0iaHu8rA8zN3dAuIA2AtTDNAmOGnPtVkjzFEj1+TuwBO3KZyfKoI0JDo57jAPZZLmKiB9Vci7AQIVBS+mpZu/J3I/3MjoMOfE3L1+GED2apiv3y5C3N8e/aA1QN+/fg7aR4MKNc6HKBpcmnd8EQSAiGeGqxSA1MhYQOZgeiLCPH4zX9KFANwn9fR0O3KR+awTcj4RJ1Frh48VW86b+UhmwuRD2aTJHys7boR5IBXjtYqas6yeqzP85fDHesnqHU4QNDQ5QV25FEWvX+J5a1eHyWNc1VRH3dkkj8vKT9DLZ4+NMEcepqjBXkh8rERunOyxBCG22Z1GkkOEqr2NHLF2svYU7T5/QnvvX7MAQo5/wIW92Cc11sBsmtpjQUKMZBMlKm+r5lgXbOV9EHIaAiEXvpzldb0XYys8PUieZJjVtzBGMpdxZVejibXRdvKtjlFD1MdzDZJ9gLWvJHmP+Foo9GZtIzs/ymaI3XODnMMcwrXAxHdrhJpHOulMoN7RCfYiYs2zmiL/9jRHqyEVYIPg4hD5ZvpYfOIbQxRZSjlygIghtP3wvvlB6hxiSzZkIneC/y8kApsZ8i/0syq7m8i/McGnkZwGiTlMBXzkIQovFv67xwJMz91Nm41VoWYKbGXIvzJK9cMdbIRCmMGkrramRAIwh1EQA9KSIj7AlQFjIIb+e3OsV2/fsJCTAwAgb0aYl7whUbC8/4KI9rgQc4HBRK8jftr/5jx98fW7JeZaBvTjy0fa/bnOJhhDgMgYeawDQL++G4C826UBx0eBDATF/yPsRY3H6y3t5AiIoxsxerBxh68O0W0Orf/+QLmna/T18zvafHS7+Ez+BdCncnelzWEKcwEgolbVOyAOgJYYaiEvpuhCA9CJdPQHTU6B3U0y27cAAAAASUVORK5CYII=",
  "검은 마법사": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABkAAAAZCAYAAADE6YVjAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAL6SURBVEhLhVZRsWshDIwFLGABC7GABSwcC8dCLdRCLTwttZA7u2GB9t6Z90GhQLLZTYBjXls0tsq+Y1xKtFI5NithxcLMdm8Ww0falBqllOjN49GcNvJZa+XYNMnWWlQY0SGASlQ48E6n3nwZYx5gAEAPP/cM0qvTF3wyUPzAcRomgDM6RFxi9HTungBq2g92xTIYn+DZcp0gGW1OZEupKMkE6I7IOp0LrB5ABCiV7QQQIEFAWYtOg4NB6xHvZ0oFCZrH3Z0AyiUAm6W8CJCKTJ+Ys0qqiQramOxi0NLZ+3XF1VOmewAkmaDvyCOBajwoN/zYUoQ5ww/ZWIk+cwIQRlQbARA59qEfra3xNRIYc2R1RJ95miCgeZUar9IWCAwgkRiQpdgeTaCSDrYva3HDF8q3oMRLGPR/Vo9HaTEsq0pav183JZG+u68BmQk0dlmzMFCRpbIRiGeN+tW4UduTnpgIAE5F/xOsxGAhZH4INqVC8Cptglwl9cQkQWcu6GxGvKTi/10oDLC3GCxtlD7WbVUa5YKOdE6jPOkBgOksAXafpf6Zm8xPMsGBpBoHGzLJjdlD48ViRf453vKdIL7KXGtpw8CTiaRCT5APmZSLMyf7wBUWTLKBbFQH540F0CBXicc0hPP38+Ll9tvRH4yOOTTdBDpLWIdkmZMZhRKOW1QyKPHfLL6Z0eGqNF8XZ160yonZOnzYvKL+D5tkUfNqnyCSHes46JQLk0gYWcxbV8n7i81Zber3bZ0X6PAJpnMCSpDqdfe5ubNJsl9yfTECi946b27YLTZznTnJa9zj32PMzZ29A2hulsPvXORz4LTh8+ApGfzhcBJEbwSqAot4PwiCJ7cns63/zs+ZhwTZLLSGueE9LD8G5uODK2I0bj5lW3fSF4D2IXrtzSrNy1KH0zQQiO6iqydtrCs/kgzsdcJVshrrSZYt86NPIUWLDecYJ1hviuTiyZ5fNstm9ppT4FDJlIvzo0DvtsajpXMdLvz/Zq9gYbMlSz8/VpWrsq27sywAAAAASUVORK5CYII="
};
function individualBossTile(b,bi,c,pi){
  var checked=planned(c)&&boardBossChecked(b,pi);
  var d=compactDifficultySelect(c,false,bi,pi);
  var count=compactCountSelect(c,false,bi,pi);
  var title='<div class="individual-boss-title"><strong>'+esc(b)+'</strong></div>';
  var face=bundledBossFaces[b];
  var icon='<img class="boss-face" alt="" width="50" height="50" src="'+face+'">';
  return '<article class="compact-boss-card individual-boss-tile '+(planned(c)?"is-set ":"is-empty ")+(checked?"is-cleared ":"")+(MONTHLY.has(b)?"is-monthly ":"")+(planned(c)?"is-checkable":"")+'" '+(planned(c)?'data-board-check-bi="'+bi+'" data-board-check-pi="'+pi+'" aria-pressed="'+String(checked)+'"':"")+'>'+
    '<div class="individual-difficulty">'+d+'</div>'+title+icon+
    '<div class="individual-party-count">'+count.replace("· ","")+'</div>'+compactPartyMembers(c,bi,pi,false)+boardRateHtml(b,c,pi)+boardSaveBadge(b,pi)+'</article>';
}
function individualMeso(n){
  n=Math.max(0,Math.floor(Number(n)||0));
  var e=Math.floor(n/100000000),m=Math.floor(n%100000000/10000);
  return (e?e.toLocaleString("ko-KR")+"억 ":"")+(m?m.toLocaleString("ko-KR")+"만":e?"":"0메소");
}
function renderMobile(){
  var box=document.getElementById("mobileBoard"),st=state(),o=owner();
  if(!st||!o){box.innerHTML='<div class="mobile-loading">보스판이 없습니다.</div>';return}
  if(REMAINING_ONLY&&!CHECKLIST_LOADED){
    box.innerHTML='<div class="mobile-loading">'+(CHECKLIST_ERROR?"체크 기록 연결 실패 · 다시 시도 중…":"남은 보스 확인 중…")+'</div>';
    return;
  }
  var unlocked=isUnlocked(o.id),theme=ownerTheme(o.name),filterMode=PARTY_FILTER;

  var pi=activeChar(),w=weekly(pi),m=monthly(pi);
  var strip='<div class="character-strip">'+st.players.map(function(p,i){
    return '<button class="char-tab owner-themed '+(i===pi?"active":"")+'" data-theme="'+theme+'" data-char="'+i+'">'+
      esc(p)+'</button>';
  }).join("")+(unlocked?'<button class="char-tab add-char-tab" data-add-character="1">＋ 캐릭터</button>':'')+'</div>';

  var charIncome=characterWeeklyIncome(pi),missingPrices=characterMissingPriceCount(pi);
  var profile=individualProfile(o.id,st.players[pi]);
  var weeklyDone=0,monthlyDone=0,remainingIncome=0;
  BOSSES.forEach(function(b){
    var c=st.cells[b]&&st.cells[b][pi];if(!planned(c))return;
    var checked=boardBossChecked(b,pi);
    if(MONTHLY.has(b)){if(checked)monthlyDone++;return}
    if(checked)weeklyDone++;else remainingIncome+=bossWeeklyIncome(b,c);
  });
  var avatar=profile&&profile.image?'<img class="individual-avatar-img" src="'+esc(profile.image)+'" alt="'+esc(st.players[pi])+' 외형" loading="lazy" referrerpolicy="no-referrer">':'<span class="individual-avatar-placeholder" aria-hidden="true">◇</span>';
  var summary='<div class="individual-character-card owner-themed" data-theme="'+theme+'">'+
    '<div class="individual-character-top"><div class="individual-avatar">'+avatar+'</div><div class="individual-character-info">'+
    '<div class="mobile-character-name-line"><strong>'+esc(st.players[pi])+'</strong>'+(pi===0?'<span class="representative-badge">대표</span>':'')+'</div>'+
    (profile?'<small class="individual-class">'+esc((profile.job||"")+(profile.level?" · Lv."+profile.level:""))+'</small>':'<small class="individual-class">넥슨 갱신 시 외형 표시</small>')+
    '<small>주간 예상 수익</small><b class="individual-income">'+individualMeso(charIncome)+'</b>'+
    '<small>남은 수익 <b>'+(CHECKLIST_LOADED?individualMeso(remainingIncome):"확인 중")+'</b>'+(missingPrices?' · 가격 미등록 '+missingPrices+'건':'')+'</small>'+
    '<small>주간 '+(CHECKLIST_LOADED?weeklyDone:"–")+'/'+w+' · 월간 '+(CHECKLIST_LOADED?monthlyDone:"–")+'/'+m+'</small>'+
    '</div>'+(unlocked?'<div class="individual-actions"><button type="button" class="mobile-rename-character" data-rename-character="'+pi+'">닉네임 수정</button><button class="mobile-remove-character" data-remove="'+pi+'">삭제</button></div>':'')+'</div>'+
    '<div class="individual-progress" role="progressbar" aria-label="주간 클리어 진행률" aria-valuemin="0" aria-valuemax="'+Math.max(1,w)+'" aria-valuenow="'+weeklyDone+'"><span style="width:'+Math.min(100,w?weeklyDone/w*100:0)+'%"></span></div>'+
    (unlocked?'<div class="mobile-order-actions"><button class="mobile-order-btn" data-move-character="-1" '+(pi===0?'disabled':'')+'>← 순서</button><button class="mobile-order-btn" data-move-character="1" '+(pi===st.players.length-1?'disabled':'')+'>순서 →</button></div>':'')+
    '</div>';
  var list='<div class="'+(unlocked?'mobile-compact-list individual-edit-list':'individual-boss-grid owner-themed')+'" data-theme="'+theme+'">';
  var weeklyList=BOSSES.filter(function(b){
    if(MONTHLY.has(b))return false;
    var c=st.cells[b][pi]||emptyCell();
    if(REMAINING_ONLY&&(!planned(c)||boardBossChecked(b,pi)))return false;
    if(filterMode!=="all")return matchesPartyFilter(c,filterMode);
    if((!unlocked||w>=LIMIT)&&!planned(c))return false;
    return true;
  });
  var monthlyList=BOSSES.filter(function(b){
    if(!MONTHLY.has(b)||REMAINING_ONLY)return false;
    if(filterMode==="all")return unlocked||planned(st.cells[b][pi]);
    return matchesPartyFilter(st.cells[b][pi]||emptyCell(),filterMode);
  });

  if(weeklyList.length){
    list+='<div class="boss-section-label boss-section-weekly"><strong>주간 보스</strong></div>';
    weeklyList.forEach(function(b){
      var bi=BOSSES.indexOf(b),c=st.cells[b][pi]||emptyCell();
      list+=unlocked?compactBossCard(b,bi,c,pi,unlocked):individualBossTile(b,bi,c,pi);
    });
  }
  if(monthlyList.length){
    list+='<div class="boss-section-label boss-section-monthly"><strong>월간 보스</strong><span>'+m+'/1</span></div>';
    monthlyList.forEach(function(b){
      var bi=BOSSES.indexOf(b),c=st.cells[b][pi]||emptyCell();
      list+=unlocked?compactBossCard(b,bi,c,pi,unlocked):individualBossTile(b,bi,c,pi);
    });
  }
  if(REMAINING_ONLY&&!weeklyList.length&&!monthlyList.length){
    list+='<div class="remaining-empty">조건에 맞는 남은 보스가 없어요.</div>';
  }else if(filterMode!=="all"&&!weeklyList.length&&!monthlyList.length){
    list+='<div class="party-filter-empty compact"><strong>'+(filterMode==="solo"?"등록된 1인 보스가 없어요.":"2인 이상 파티가 없어요.")+'</strong><span>다른 캐릭터를 선택하거나 전체 보기를 눌러 주세요.</span></div>';
  }
  if(!unlocked&&filterMode==="all"&&!REMAINING_ONLY&&!weeklyList.length&&!monthlyList.length)list+='<div class="remaining-empty">등록한 보스가 없어요. 상단의 수정 버튼을 눌러 시작하세요.</div>';
  list+='</div>';

  box.innerHTML=strip+summary+list;
  Array.prototype.forEach.call(box.querySelectorAll("[data-char]"),function(btn){
    btn.onclick=function(){setActiveChar(+btn.dataset.char)};
  });
  bindCommon(box);
  var avatarImg=box.querySelector(".individual-avatar-img");if(avatarImg)fitIndividualAvatar(avatarImg);
}
function render(){
  renderOwners();
  updatePageView();
  if(PAGE_VIEW==="checklist"){
    renderChecklist();
  }else if(PAGE_VIEW==="route"){
    if(window.renderPartyRecruitPage)window.renderPartyRecruitPage();
  }else if(PAGE_VIEW==="party"){
    if(window.renderPartyBossPage)window.renderPartyBossPage();
  }else{
    renderDesktop();renderMobile();updatePartyFilterUI();
  }
}

function renameCharacter(pi){
  var st=state(),o=owner();
  if(!st||!o||!isUnlocked(o.id)||pi<0||pi>=st.players.length)return;
  var current=String(st.players[pi]||"").trim();
  var next=prompt("캐릭터 닉네임을 입력해 주세요.",current);
  if(next===null)return;
  next=String(next).trim();
  if(!next){toast("닉네임을 입력해 주세요.");return}
  if(st.players.some(function(name,i){return i!==pi&&String(name||"").trim()===next})){
    toast("같은 보스판에 이미 같은 닉네임이 있어요.");
    return;
  }
  if(next===current)return;
  st.players[pi]=next;
  queueSave(120);
  render();
  toast("닉네임을 변경했어요.");
}
function bindCommon(root){
  var st=state();if(!st)return;
  Array.prototype.forEach.call(root.querySelectorAll("select:not(:disabled)"),function(e){
    e.onfocus=beginSelectInteraction;
    e.onpointerdown=beginSelectInteraction;
    e.onblur=function(){setTimeout(endSelectInteraction,0)};
  });
  Array.prototype.forEach.call(root.querySelectorAll(".player-input:not(:disabled)"),function(e){e.oninput=function(){st.players[+e.dataset.player]=e.value;queueSave()}});
  Array.prototype.forEach.call(root.querySelectorAll(".difficulty:not(:disabled)"),function(e){e.onchange=function(){
    var b=BOSSES[+e.dataset.b],pi=+e.dataset.p,c=st.cells[b][pi],n=e.value;
    var exceeds=!MONTHLY.has(b)&&n&&n!=="x"&&!planned(c)&&weekly(pi,b)>=LIMIT;
    if(exceeds)toast("주간 보스는 12개 이하로 설정해 주세요.");
    c.difficulty=n;if(!n||n==="x"){c.count=0;c.names=[]}else if(SOLO.has(b)){c.count=1;c.names=[]}
    SELECT_ACTIVE=false;PENDING_RENDER=false;
    queueSave(180);render();
  }});
  Array.prototype.forEach.call(root.querySelectorAll("[data-count]:not(:disabled)"),function(e){e.onchange=function(){if(!e.checked)return;SELECT_ACTIVE=false;PENDING_RENDER=false;changeCount(+e.dataset.b,+e.dataset.p,+e.dataset.count)}});
  Array.prototype.forEach.call(root.querySelectorAll("[data-mobile-count]:not(:disabled)"),function(e){e.onchange=function(){SELECT_ACTIVE=false;PENDING_RENDER=false;changeCount(+e.dataset.b,+e.dataset.p,+e.value)}});
  Array.prototype.forEach.call(root.querySelectorAll(".party-picker-trigger:not(:disabled)"),function(e){e.onclick=function(){openPartyPicker(+e.dataset.b,+e.dataset.p,+e.dataset.m)}});
  Array.prototype.forEach.call(root.querySelectorAll("[data-party-detail-b]"),function(btn){
    btn.onclick=function(e){e.stopPropagation();openBoardPartyDetails(+btn.dataset.partyDetailB,+btn.dataset.partyDetailP)};
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-board-check-bi]"),function(card){
    card.onclick=function(e){
      if(e.target&&e.target.closest&&e.target.closest("button,select,input,.board-party-members"))return;
      toggleBoardBossCheck(+card.dataset.boardCheckBi,+card.dataset.boardCheckPi);
    };
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-rename-character]"),function(e){
    e.onclick=function(){renameCharacter(+e.dataset.renameCharacter)};
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-move-character]:not(:disabled)"),function(e){
    e.onclick=function(){
      var from=activeChar(),delta=Number(e.dataset.moveCharacter)||0;
      reorderCharacter(from,from+delta);
    };
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-add-character]"),function(e){e.onclick=addCharacter});
  Array.prototype.forEach.call(root.querySelectorAll("[data-remove]:not(:disabled)"),function(e){e.onclick=function(){
    var i=+e.dataset.remove;if(st.players.length<=1){toast("캐릭터는 1명 이상 있어야 해요.");return}
    if(!confirm("“"+(st.players[i]||"캐릭터")+"” 열을 삭제할까요?"))return;
    st.players.splice(i,1);BOSSES.forEach(function(b){st.cells[b].splice(i,1)});queueSave(120);render();
  }});
}
function changeCount(bi,pi,n){
  var st=state(),b=BOSSES[bi],c=st.cells[b][pi];c.count=n;c.names=(c.names||[]).slice(0,Math.max(0,n-1));while(c.names.length<n-1)c.names.push("");queueSave(120);render();
}

document.getElementById("partyPickerClose").onclick=closePartyPicker;
document.getElementById("partyPicker").onclick=function(e){if(e.target===this)closePartyPicker()};
document.getElementById("partyPickerSearch").oninput=function(){renderPartyPicker(this.value)};
document.getElementById("partyPickerManual").onclick=function(){
  if(!PICKER)return;
  var st=state(),cell=st.cells[BOSSES[PICKER.bi]][PICKER.pi];
  var current=(cell.names&&cell.names[PICKER.mi])||"";
  var name=(prompt("등록되지 않은 파티원 닉네임을 입력해 주세요.",current)||"").trim();
  if(!name)return;
  cell.names[PICKER.mi]=name;queueSave(100);closePartyPicker();render();
};
document.getElementById("partyPickerClear").onclick=function(){
  if(!PICKER)return;
  var st=state(),cell=st.cells[BOSSES[PICKER.bi]][PICKER.pi];
  cell.names[PICKER.mi]="";queueSave(100);closePartyPicker();render();
};
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&PICKER)closePartyPicker()});

var manageDialog=document.getElementById("manageDialog");
document.getElementById("manageOpen").onclick=function(){
  if(!owner()||!manageDialog)return;
  updateSaveUI();
  document.getElementById("manageAdminSection").open=ADMIN_UNLOCKED;
  if(!manageDialog.open)manageDialog.showModal();
};
document.getElementById("manageClose").onclick=function(){if(manageDialog.open)manageDialog.close()};
manageDialog.addEventListener("click",function(e){
  if(e.target.closest&&e.target.closest("[data-manage-action]:not(:disabled)")){manageDialog.close();return}
  if(e.target===manageDialog){var r=manageDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)manageDialog.close()}
},true);
document.getElementById("unlockOwner").onclick=function(){
  var o=owner();if(!o)return;
  if(ADMIN_UNLOCKED){document.getElementById("adminUnlock").click();if(dirty)toast("먼저 저장해 주세요.");return}
  if(isUnlocked(o.id)){
    if(dirty){toast("저장 버튼을 눌러 변경사항을 먼저 저장해 주세요.");return}
    clearPin(o.id);render();toast("수정을 잠갔어요.");
  }else ensureUnlocked();
};

document.getElementById("adminUnlock").onclick=function(){
  if(ADMIN_UNLOCKED){
    if(dirty){toast("저장 버튼을 눌러 변경사항을 먼저 저장해 주세요.");return}
    ADMIN_UNLOCKED=false;ADMIN_CODE="";
    render();
    toast("관리자 전체 수정을 종료했어요.");
    return;
  }
  var code=(prompt("관리자 번호를 입력해 주세요.")||"").trim();
  if(!code)return;
  callApi("verify_admin",{adminCode:code}).then(function(){
    ADMIN_CODE=code;
    ADMIN_UNLOCKED=true;
    render();
    toast("전체 보스판 관리자 수정을 시작했어요.");
  }).catch(function(e){
    ADMIN_CODE="";ADMIN_UNLOCKED=false;
    toast(e.message||"관리자 번호가 맞지 않습니다.");
  });
};
document.getElementById("addOwner").onclick=function(){
  var current=owner();if(!current)return;
  var adminCode=ADMIN_UNLOCKED?ADMIN_CODE:(prompt("새 주인을 추가하려면 관리자 번호를 입력해 주세요.")||"").trim();
  if(!adminCode)return;
  var name=(prompt("새 보스판의 주인 이름을 입력해 주세요. 예: 웃토")||"").trim();
  if(!name)return;
  var newPin=(prompt("“"+name+"”의 수정 비밀번호를 숫자 4~12자리로 입력해 주세요.")||"").trim();
  if(!/^\d{4,12}$/.test(newPin)){toast("비밀번호는 숫자 4~12자리로 입력해 주세요.");return}
  callApi("create_owner",{adminCode:adminCode,name:name,newPin:newPin}).then(function(data){
    applyPayload(data);activeOwnerId=data.newOwnerId;localStorage.setItem(ACTIVE_KEY,activeOwnerId);
    if(!ADMIN_UNLOCKED)setPin(activeOwnerId,newPin);
    render();toast(name+" 보스판을 만들었어요.");
  }).catch(function(e){toast(e.message||"새 보스판을 만들지 못했습니다.")});
};
document.getElementById("renameOwner").onclick=function(){var o=owner();if(!o||!isUnlocked(o.id))return;var n=(prompt("주인 이름을 수정해 주세요.",o.name)||"").trim();if(!n||n===o.name)return;callApi("rename_owner",{ownerId:o.id,pin:getPin(o.id),adminCode:ADMIN_UNLOCKED?ADMIN_CODE:"",newName:n}).then(function(data){applyPayload(data);render();toast("주인 이름을 변경했어요.")}).catch(function(e){toast(e.message||"이름을 변경하지 못했습니다.")})};
document.getElementById("changePinOwner").onclick=function(){
  var o=owner();if(!o||!isUnlocked(o.id))return;
  var first=(prompt("새 수정 비밀번호를 숫자 4~12자리로 입력해 주세요.")||"").trim();
  if(!first)return;
  if(!/^\d{4,12}$/.test(first)){toast("비밀번호는 숫자 4~12자리로 입력해 주세요.");return}
  var second=(prompt("새 비밀번호를 한 번 더 입력해 주세요.")||"").trim();
  if(first!==second){toast("새 비밀번호가 서로 다릅니다.");return}
  callApi("change_pin",{ownerId:o.id,currentPin:getPin(o.id),adminCode:ADMIN_UNLOCKED?ADMIN_CODE:"",newPin:first}).then(function(){
    if(!ADMIN_UNLOCKED)setPin(o.id,first);
    render();
    toast("비밀번호를 변경했어요.");
  }).catch(function(e){toast(e.message||"비밀번호를 변경하지 못했습니다.")});
};

document.getElementById("removeOwner").onclick=function(){
  var o=owner();if(!o||!isUnlocked(o.id))return;
  var adminCode=ADMIN_UNLOCKED?ADMIN_CODE:(prompt("현재 주인을 삭제하려면 관리자 번호를 입력해 주세요.")||"").trim();
  if(!adminCode)return;
  if(!confirm("“"+o.name+"” 보스판 전체를 삭제할까요?\n삭제 후 되돌릴 수 없습니다."))return;
  callApi("delete_owner",{ownerId:o.id,pin:getPin(o.id),adminCode:adminCode}).then(function(data){
    clearPin(o.id);
    applyPayload(data);
    activeOwnerId=APP.owners[0]?APP.owners[0].id:"";
    if(activeOwnerId)localStorage.setItem(ACTIVE_KEY,activeOwnerId);
    render();
    toast("보스판을 삭제했어요.");
  }).catch(function(e){
    toast(e.message||"보스판을 삭제하지 못했습니다.");
  });
};
function addCharacter(){
  var o=owner();if(!o||!isUnlocked(o.id))return;
  var st=state();
  var name="새 닉네임";
  if(isMobile()){
    var entered=prompt("새 캐릭터 닉네임을 입력해 주세요.");
    if(entered===null)return;
    name=String(entered).trim();
    if(!name){toast("닉네임을 입력해 주세요.");return}
    if(st.players.some(function(player){return String(player||"").trim()===name})){
      toast("같은 보스판에 이미 같은 닉네임이 있어요.");
      return;
    }
  }
  st.players.push(name);
  BOSSES.forEach(function(b){st.cells[b].push(emptyCell())});
  activeCharByOwner[o.id]=st.players.length-1;
  render();queueSave(120);
  if(isMobile())toast(name+" 캐릭터를 추가했어요.");
}
document.getElementById("addPlayer").onclick=addCharacter;
document.getElementById("saveBoardBtn").onclick=function(){
  if(saving)return;
  saveBoardNow();
};

Array.prototype.forEach.call(document.querySelectorAll("[data-party-filter]"),function(btn){
  btn.onclick=function(){setPartyFilterMode(btn.dataset.partyFilter)};
});

Array.prototype.forEach.call(document.querySelectorAll("[data-page-view]"),function(btn){
  btn.onclick=function(){setPageView(btn.dataset.pageView)};
});

document.getElementById("boardRateToggle").onclick=toggleBoardRates;
document.getElementById("remainingBossFilter").onclick=function(){
  REMAINING_ONLY=!REMAINING_ONLY;
  localStorage.setItem("boss-board-remaining-only-v1",String(REMAINING_ONLY?1:0));
  renderDesktop();renderMobile();updatePartyFilterUI();
};

window.addEventListener("resize",function(){clearTimeout(window.__bossResize);window.__bossResize=setTimeout(guardedRender,120)});
window.addEventListener("pageshow",function(e){
  if(handleKstMonthRollover()){
    loadChecklist(false).then(function(){renderBossCheckState();if(PAGE_VIEW==="checklist")renderChecklist()});
    return;
  }
  if(e.persisted)pollStatus();
});
document.addEventListener("visibilitychange",function(){
  if(!document.hidden)pollStatus();
});
window.addEventListener("beforeunload",function(e){
  if(!dirty&&!checklistHasDrafts())return;
  e.preventDefault();
  e.returnValue="";
});

var themeToggle=document.getElementById("themeToggle");
if(themeToggle)themeToggle.onclick=toggleTheme;
applyTheme(THEME_MODE);

function pollStatus(){
  if(POLL_STATUS_LOADING||document.hidden||!APP.owners.length||
     dirty||saving||SELECT_ACTIVE||CHECKLIST_SAVING)return Promise.resolve();
  POLL_STATUS_LOADING=true;
  var includeChecklist=PAGE_VIEW==="checklist"||PAGE_VIEW==="board";
  return callApi("poll_status",{includeChecklist:includeChecklist}).then(function(data){
    if(!data||data.ok!==true)throw new Error("동기화 상태 응답 오류");
    if(dirty||saving||SELECT_ACTIVE||CHECKLIST_SAVING)return;
    var tasks=[loadNexonSharedProfiles()];
    if(!BOARD_VERSION||String(data.boardVersion)!==BOARD_VERSION){
      tasks.push(loadRemote(false));
    }
    if(includeChecklist&&!checklistHasDrafts()&&
       (!CHECKLIST_LOADED||!CHECKLIST_VERSION||
        String(data.checklistVersion)!==CHECKLIST_VERSION)){
      tasks.push(loadChecklist(false));
    }
    return Promise.all(tasks);
  }).catch(function(){
    // Keep the last confirmed state. Retry automatically next interval.
  }).finally(function(){POLL_STATUS_LOADING=false});
}
function startPolling(){
  clearInterval(pollTimer);
  pollTimer=setInterval(function(){
    if(document.hidden||dirty||saving||SELECT_ACTIVE||CHECKLIST_SAVING)return;
    if(handleKstMonthRollover()){
      loadChecklist(false).then(function(){
        renderBossCheckState();
        if(PAGE_VIEW==="checklist")renderChecklist();
        toast("새 달이 시작되어 검은 마법사 체크가 초기화됐어요.");
      });
      return;
    }
    if(PAGE_VIEW==="checklist"){
      if(!checklistHasDrafts())pollStatus();
    }else if(PAGE_VIEW==="board"){
      pollStatus();
    }else if(PAGE_VIEW==="route"){
      pollStatus();
      loadRouteSlots(false);
    }else if(PAGE_VIEW==="party"){
      pollStatus();
      if(window.refreshPartyBossShared)window.refreshPartyBossShared();
    }else{
      pollStatus();
    }
  },12000+Math.floor(Math.random()*3000));
}
const nexonDialog=document.getElementById("nexonDialog");
const nexonInput=document.getElementById("nexonInput");
const nexonStatus=document.getElementById("nexonStatus");
const nexonSessions=new Map(),nexonPins=new Map(),nexonReports=new Map();
let nexonBusy=false,nexonAuthBusy=false,nexonBusyOwner="",nexonProgress="";
const nexonNames={"가디언엔젤슬라임":"가엔슬","친위대장듄켈":"듄켈","선택받은세렌":"세렌","감시자칼로스":"칼로스","최초의대적자":"대적자","흉성의피날레":"흉성","찬란한흉성":"흉성","진힐라":"진힐라","검은마법사":"검은 마법사"};
const nexonDifficulties={easy:"이지",normal:"노말",hard:"하드",chaos:"카오스",extreme:"익스트림"};
function hasStoredNexon(id){
  return !!(nexonLocalGet(nexonStorage(id,false))||nexonLocalGet(nexonStorage(id,true)));
}
function nexonStorage(id,admin=ADMIN_UNLOCKED){return (admin?"boss-board-nexon-admin-v1-":"boss-board-nexon-v1-")+id}
async function nexonCipher(pin,salt){
  const source=await crypto.subtle.importKey("raw",new TextEncoder().encode(pin),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},source,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function rememberNexon(id,pin,key,admin=ADMIN_UNLOCKED){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},await nexonCipher(pin,salt),new TextEncoder().encode(key));
  localStorage.setItem(nexonStorage(id,admin),JSON.stringify([Array.from(salt),Array.from(iv),Array.from(new Uint8Array(data))]));
}
async function readNexon(id,pin,automatic=false){
  const admin=ADMIN_UNLOCKED;
  const current=nexonStorage(id,admin);
  const slot=nexonLocalGet(current)?current:nexonStorage(id,!admin);
  if(slot!==current){
    if(automatic)throw Error("저장 당시 인증이 필요해요.");
    pin=prompt(admin?"이 키를 저장할 때 쓴 주인 비밀번호를 입력해 주세요.":"이 키를 저장할 때 쓴 관리자 번호를 입력해 주세요.");
    if(!pin)throw Error("저장된 키 잠금 해제 취소");
  }
  try{
    const [salt,iv,data]=JSON.parse(localStorage.getItem(slot)).map(a=>new Uint8Array(a));
    return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},await nexonCipher(pin,salt),data));
  }catch{throw new Error("저장할 때 사용한 번호로 다시 인증해 주세요.")}
}
async function nexonGet(path,key){
  const r=await fetch("https://open.api.nexon.com/maplestory/v1/"+path,{headers:{"x-nxopen-api-key":key},credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
  if(!r.ok){
    const body=await r.json().catch(()=>null);
    const code=String(body?.error?.name||"");
    const error=new Error("넥슨 조회 실패 ("+r.status+")");
    error.status=r.status;
    error.code=/^OPENAPI\d+$/.test(code)?code:"";
    throw error;
  }
  return r.json();
}

const nexonProfileCache=new Map(),nexonSharedProfiles=new Map();
let nexonSharedLoading=null,nexonSharedLoadedAt=0,nexonSharedRevision=0;
function nexonSharedRow(row){
  if(!row||typeof row.owner_id!=="string"||typeof row.character_name!=="string")return null;
  const image=nexonImageUrl(row.image_url);
  if(!image)return null;
  return {name:row.character_name,image,job:String(row.job||""),level:Number(row.level)||0,updatedAt:String(row.updated_at||"")};
}
function nexonMergeSharedRows(rows,replaceAll){
  const next=replaceAll?new Map():new Map([...nexonSharedProfiles].map(([id,profiles])=>[id,new Map(profiles)]));
  for(const row of rows){
    const profile=nexonSharedRow(row);if(!profile)continue;
    if(!next.has(row.owner_id))next.set(row.owner_id,new Map());
    next.get(row.owner_id).set(profile.name,profile);
  }
  const signature=map=>JSON.stringify([...map].map(([id,profiles])=>[id,[...profiles].sort(([a],[b])=>a.localeCompare(b))]).sort(([a],[b])=>a.localeCompare(b)));
  const changed=signature(next)!==signature(nexonSharedProfiles);
  if(changed){nexonSharedProfiles.clear();next.forEach((v,k)=>nexonSharedProfiles.set(k,v))}
  return changed;
}
function loadNexonSharedProfiles(force=false){
  if(nexonSharedLoading)return nexonSharedLoading;
  if(!force&&Date.now()-nexonSharedLoadedAt<30000)return Promise.resolve();
  const revision=nexonSharedRevision;
  nexonSharedLoading=callApi("character_profiles_get").then(data=>{
    if(!data?.ok||!Array.isArray(data.profiles))throw Error("공용 외형 조회 실패");
    if(revision!==nexonSharedRevision)return;
    nexonSharedLoadedAt=Date.now();
    if(nexonMergeSharedRows(data.profiles,true)){
      nexonRefreshUI();
      if(PAGE_VIEW==="board"&&!dirty&&!saving&&!SELECT_ACTIVE)renderMobile();
    }
  }).catch(()=>{}).finally(()=>{nexonSharedLoading=null});
  return nexonSharedLoading;
}
async function saveNexonSharedProfiles(id,auth,profiles){
  if(!profiles.length)return 0;
  const items=profiles.map(({name,image,job,level})=>({name,image,job,level}));
  const result=await callApi("character_profiles_save",{ownerId:id,...auth,items});
  if(!result?.ok||!Array.isArray(result.profiles)||result.profiles.length!==items.length)throw Error("외형 저장 결과를 확인하지 못했어요.");
  nexonSharedRevision++;nexonMergeSharedRows(result.profiles,false);
  return result.profiles.length;
}
function nexonProfileKey(id){return "boss-board-nexon-profiles-v1-"+id}
function nexonImageUrl(value){
  try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="open.api.nexon.com"&&u.pathname.startsWith("/static/maplestory/character/look/")?u.href:""}catch{return ""}
}
function nexonCharacterProfiles(id){
  if(!nexonProfileCache.has(id)){
    let list=[];try{const raw=JSON.parse(nexonLocalGet(nexonProfileKey(id)));if(Array.isArray(raw))list=raw.filter(p=>p&&typeof p.name==="string").map(p=>({name:p.name,image:nexonImageUrl(p.image),job:String(p.job||""),level:Number(p.level)||0}))}catch{}
    nexonProfileCache.set(id,list);
  }
  const profiles=new Map(nexonProfileCache.get(id).filter(p=>p.image).map(p=>[p.name,p]));
  for(const [name,p] of nexonSharedProfiles.get(id)||[])profiles.set(name,p);
  return [...profiles.values()];
}
function nexonStoreProfiles(id,list){
  nexonProfileCache.set(id,list);
  if(nexonLocalGet(nexonStorage(id)))try{localStorage.setItem(nexonProfileKey(id),JSON.stringify(list))}catch{}
  else nexonLocalRemove(nexonProfileKey(id));
}
async function nexonRefreshProfiles(id,matched,key,progress){
  const previous=nexonCharacterProfiles(id),list=[],fresh=[];
  let failed=0;
  for(let i=0;i<matched.length;i+=3){
    progress("캐릭터 외형 "+Math.min(i+3,matched.length)+"/"+matched.length+" 확인 중…");
    const group=await Promise.all(matched.slice(i,i+3).map(async c=>{
      try{
        const basic=await nexonGet("character/basic?ocid="+encodeURIComponent(c.ocid),key);
        const image=nexonImageUrl(basic.character_image);
        if(!image)throw Error("외형 없음");
        const profile={name:c.name,image,job:String(basic.character_class||""),level:Number(basic.character_level)||0};fresh.push(profile);return profile;
      }catch{failed++;return previous.find(p=>p.name===c.name)||null}
    }));
    list.push(...group.filter(Boolean));
  }
  nexonStoreProfiles(id,list);
  return {count:list.filter(p=>p.image).length,failed,fresh};
}
function nexonLocalGet(k){try{return localStorage.getItem(k)}catch{return null}}
function nexonLocalRemove(k){try{localStorage.removeItem(k)}catch{}}
function nexonHasKey(id){return !!(nexonSessions.has(id)||hasStoredNexon(id))}
function nexonReportKey(id){return "boss-board-nexon-result-v1-"+id}
function nexonLastReport(id){
  if(nexonReports.has(id))return nexonReports.get(id);
  try{return JSON.parse(nexonLocalGet(nexonReportKey(id)))||null}catch{return null}
}
function nexonPutReport(id,report){
  nexonReports.set(id,report);
  if(nexonLocalGet(nexonStorage(id)))try{localStorage.setItem(nexonReportKey(id),JSON.stringify(report))}catch{}
}
function nexonTime(value){
  if(!value)return "";
  try{return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(value))}catch{return ""}
}
function nexonText(id,value){var el=document.getElementById(id);if(el)el.textContent=value}
function nexonRefreshUI(){
  const o=owner(),bar=document.getElementById("nexonBar");
  if(!o){if(bar)bar.hidden=true;return}
  const id=o.id,has=nexonHasKey(id),r=nexonLastReport(id),working=nexonBusy&&nexonBusyOwner===id;
  const stored=hasStoredNexon(id);
  const shared=[...(nexonSharedProfiles.get(id)||new Map()).values()],sharedTime=shared.map(p=>p.updatedAt).sort().pop();
  if(bar){bar.hidden=PAGE_VIEW!=="board"&&PAGE_VIEW!=="checklist";bar.dataset.state=working?"busy":r?.state==="error"?"error":has?"connected":"disconnected"}
  nexonText("nexonBarState",has?(stored?"넥슨 키 저장됨":"넥슨 임시 연결"):"넥슨 미연결");
  let message=working?nexonProgress:r?(r.state==="success"&&!r.historyFailed?"최근 "+nexonTime(r.lastSuccess)+" · "+r.saved.length+"개 신규 저장"+(r.wedCount!=null?" · 지난 수요일 "+r.wedCount+"건 추가":"")+(r.profileSaved!=null?" · 외형 "+r.profileSaved+"명 공유"+(r.profileSaveFailed?" · 외형 저장 미확인":""):r.profileCount!=null?" · 외형 "+r.profileCount+"명":""):r.message+(r.lastSuccess?" · 최근 성공 "+nexonTime(r.lastSuccess):"")):has?"갱신 버튼을 눌러 조회":shared.length?"공유 외형 "+shared.length+"명 · "+nexonTime(sharedTime):"개인 API 키로 연결";
  nexonText("nexonBarResult",message);
  const quick=document.getElementById("nexonQuick");
  if(quick){quick.textContent=working?"갱신 중…":has?"↻ 갱신":"연결";quick.disabled=nexonBusy||nexonAuthBusy}
  const manage=document.getElementById("nexonDetails");if(manage)manage.disabled=nexonAuthBusy;
  const sync=document.getElementById("nexonSync");if(sync){sync.disabled=nexonBusy||nexonAuthBusy;sync.textContent=working?"갱신 중…":has?"갱신":"연결 · 갱신"}
  const forget=document.getElementById("nexonForget");if(forget)forget.disabled=nexonBusy||!has;
  const scheduler=document.getElementById("nexonScheduler");if(scheduler)scheduler.disabled=nexonBusy||nexonAuthBusy||!has;
  const schedulerApply=document.getElementById("nexonSchedulerApply");if(schedulerApply&&nexonBusy)schedulerApply.disabled=true;
  if(nexonDialog.open){
    const savedOwners=APP.owners.filter(entry=>hasStoredNexon(entry.id)).map(entry=>entry.name);
    nexonStatus.textContent=message+(savedOwners.length?" · 기기 저장 "+savedOwners.length+"명 ("+savedOwners.join(", ")+")":"");
    nexonText("nexonLastSuccess",r?.lastSuccess?"마지막 성공 · "+nexonTime(r.lastSuccess):"아직 성공한 갱신 없음");
    nexonText("nexonResultCharacters",r?r.scanned+" / "+r.total:"—");
    nexonText("nexonResultSaved",r?String(r.saved.length):"—");
    nexonText("nexonResultPending",r?String(r.pending):"—");
    const results=document.getElementById("nexonResultList");
    if(results){
      results.replaceChildren();
      for(const item of r?.saved||[]){
        const li=document.createElement("li"),name=document.createElement("strong"),boss=document.createElement("span");
        name.textContent=item.characterName;boss.textContent=item.difficulty+" "+item.bossName;
        li.append(name,boss);results.append(li);
      }
      results.hidden=!r?.saved?.length;
    }
    const note=document.getElementById("nexonResultNote");
    if(note){note.textContent=working?nexonProgress:r?((r.profileSaved!=null?"외형 공용 저장 "+r.profileSaved+"명"+(r.profileSaveFailed?" · 저장 미확인 "+r.profileSaveFailed+"명"+(r.profileSaveError?" ("+r.profileSaveError+")":""):"")+(r.profileFailed?" · 조회 실패 "+r.profileFailed+"명":"")+" · ":"")+(r.unmatched.length?"미일치 캐릭터 "+r.unmatched.length+"명: "+r.unmatched.join(", "):r.saved.length?"신규 저장 기록은 조회 날짜로 표시됩니다.":r.state==="success"?"추가할 새 클리어 기록이 없어요.":"기존 기록은 지우지 않았습니다.")):shared.length?"공유 외형 "+shared.length+"명 · "+nexonTime(sharedTime):"갱신 결과가 여기에 표시됩니다."}
  }
}
async function nexonAuthorize(o){
  if(nexonAuthBusy)return "";
  if(ADMIN_UNLOCKED)return ADMIN_CODE;
  const current=getPin(o.id)||nexonPins.get(o.id);
  if(current)return current;
  const pin=prompt(o.name+" 보스판 비밀번호 또는 관리자 번호를 입력해 주세요.");
  if(!pin)return "";
  nexonAuthBusy=true;nexonRefreshUI();
  try{
    const role=await verifyBoardEntry(o,pin);
    if(role==="admin")return ADMIN_CODE;
    if(owner()?.id!==o.id)return "";
    nexonPins.set(o.id,pin);
    return pin;
  }catch(e){toast(e.message||"비밀번호 확인에 실패했어요.");return ""}
  finally{nexonAuthBusy=false;nexonRefreshUI()}
}
function openNexonSettings(){
  const o=owner();if(!o)return;
  const has=nexonHasKey(o.id);
  document.getElementById("nexonTitle").textContent=o.name+" · 넥슨 보스 기록";
  nexonInput.value="";
  const settings=document.getElementById("nexonKeySettings");if(settings)settings.open=!has;
  const remember=document.getElementById("nexonRemember");if(remember)remember.checked=true;
  if(!nexonDialog.open)nexonDialog.showModal();
  nexonRefreshUI();
}
function schedulerHistory(ocid,key){
  const cache=new Map();
  async function load(day){
    const path="scheduler/character-state?ocid="+encodeURIComponent(ocid)+"&date="+day;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const data=await nexonGet(path,key);
        let date=String(data.date||"");
        if(/(Z|[+-]\d\d:\d\d)$/.test(date)&&Number.isFinite(Date.parse(date))){
          date=new Date(Date.parse(date)+9*3600000).toISOString();
        }
        if(date&&date.slice(0,10)!==day)throw Error("응답 날짜 불일치");
        if(!Array.isArray(data.boss_contents))throw Error("보스 정보 없음");
        return data.boss_contents;
      }catch(e){
        const transient=e.status===429||e.status>=500||e.name==="TimeoutError"||e.name==="TypeError";
        if(transient&&attempt<2){
          await new Promise(resolve=>setTimeout(resolve,1200*(attempt+1)));
          continue;
        }
        const reason=e.status?[e.status,e.code].filter(Boolean).join(" "):transient?"연결 지연":e.message;
        throw Error(day+" "+reason);
      }
    }
  }
  return day=>{
    if(!cache.has(day))cache.set(day,load(day));
    return cache.get(day);
  };
}
function nexonClearDateLookup(ocid,key,today,history=schedulerHistory(ocid,key)){
  return async function(boss,difficulty,cycle){
    const start=cycle==="bossMonthly"?currentKstMonthStart():currentBossWeekStart();
    let day=today;
    for(let offset=1;day>start;offset++){
      if(offset>14)return "";
      const previous=new Date(Date.parse(day+"T00:00:00Z")-86400000).toISOString().slice(0,10);
      const row=(await history(previous)).find(r=>r.cycle===cycle&&schedulerBossName(r.content_name)===boss&&(nexonDifficulties[String(r.difficulty).toLowerCase()]||r.difficulty)===difficulty);
      if(!row)return "";
      if(String(row.complete_flag)==="false")return day;
      if(String(row.complete_flag)!=="true")return "";
      day=previous;
    }
    return day;
  };
}
function storedNexonRun(id,name,boss){
  return MONTHLY.has(boss)?monthlyBossRunItem(id,currentKstMonthStart(),name,boss):bossRunItem(id,currentBossWeekStart(),name,boss);
}
async function collectYesterdayRuns(o,pi,name,history,today,batches,report,weeklyOnly=false){
  const yesterday=dateKeyUTC(addDaysUTC(parseDateUTC(today),-1));
  const before=dateKeyUTC(addDaysUTC(parseDateUTC(today),-2));
  const week=weekStartForDate(yesterday),month=monthStartForDate(yesterday);
  let earlier;
  const rows=await history(yesterday);
  if(!rows.length)throw Error(yesterday+" 스케줄러 데이터 대기 중");
  for(const row of rows){
    if(weeklyOnly&&row.cycle!=="bossWeekly")continue;
    if(String(row.complete_flag)!=="true"||!Object.hasOwn(batches,row.cycle))continue;
    const monthly=row.cycle==="bossMonthly",boss=schedulerBossName(row.content_name);
    const difficulty=nexonDifficulties[String(row.difficulty).toLowerCase()]||row.difficulty;
    const cell=o.board.cells[boss]?.[pi];
    if(!planned(cell)||cell.difficulty!==difficulty||MONTHLY.has(boss)!==monthly)continue;
    const reset=monthly?month!==monthStartForDate(today):week!==weekStartForDate(today);
    const group=reset?report.previous[row.cycle]:batches[row.cycle];
    if(group.some(x=>x.characterName===name&&x.bossName===boss))continue;
    const old=monthly?monthlyBossRunItem(o.id,month,name,boss):bossRunItem(o.id,week,name,boss);
    if(old.completed&&(reset||old.runDate===yesterday))continue;
    if(yesterday!==(monthly?month:week)){
      earlier??=await history(before);
      const prior=earlier.find(x=>x.cycle===row.cycle&&schedulerBossName(x.content_name)===boss&&(nexonDifficulties[String(x.difficulty).toLowerCase()]||x.difficulty)===difficulty);
      if(String(prior?.complete_flag)!=="false")continue;
    }
    group.push({characterName:name,bossName:boss,difficulty,runDate:yesterday,completed:true,
      mesoEarned:old.completed?old.meso:Math.round(bossWeeklyIncome(boss,cell))});
  }
}
async function syncNexon(inputKey,rememberKey=true,automatic=false){
  const o=owner();if(!o||nexonBusy||nexonAuthBusy)return;
  if(!inputKey&&!nexonHasKey(o.id)){openNexonSettings();return}
  const pin=await nexonAuthorize(o);
  if(!pin||owner()?.id!==o.id||nexonBusy)return;
  nexonBusy=true;nexonBusyOwner=o.id;
  const id=o.id,today=koreaDateKey(),week=currentBossWeekStart(),month=currentKstMonthStart();
  const admin=ADMIN_UNLOCKED;
  const auth=admin?{adminCode:pin}:{pin};
  const active=()=>owner()?.id===id&&admin===ADMIN_UNLOCKED&&(admin?ADMIN_CODE:(getPin(id)||nexonPins.get(id)))===pin&&today===koreaDateKey()&&!dirty&&!saving&&!checklistHasDrafts()&&!CHECKLIST_SAVING;
  const prior=nexonLastReport(id);
  const report={state:"running",lastSuccess:prior?.lastSuccess||null,attemptAt:Date.now(),total:o.board.players.length,scanned:0,matched:0,unmatched:[],saved:[],pending:0,message:""};
  let stage="prepare",keyNotice="";
  const progress=msg=>{nexonProgress=msg;report.message=msg;nexonRefreshUI()};
  const ensureActive=()=>{if(!active())throw new Error("보스판 또는 날짜가 바뀌었어요. 저장 후 다시 갱신해 주세요.")};
  try{
    if(!active()||!CHECKLIST_LOADED)throw new Error("보스판을 저장하고 체크 기록이 로드된 뒤 다시 갱신해 주세요.");
    progress("넥슨 계정 확인 중…");
    stage="auth";
    const verified=await callApi(admin?"verify_admin":"verify",{ownerId:id,...auth});
    if(verified?.ok===false)throw new Error("비밀번호를 확인해 주세요.");
    ensureActive();
    stage="key";
    const key=inputKey||nexonSessions.get(id)||await readNexon(id,pin,automatic);
    stage="query";
    const list=await nexonGet("character/list",key);
    const chars=(list.account_list||[]).flatMap(a=>a.character_list||[]);
    const matched=[];
    for(const [pi,name] of o.board.players.entries()){
      const found=chars.filter(c=>c.character_name===name&&c.ocid);
      if(found.length===1)matched.push({pi,name,ocid:found[0].ocid});
      else report.unmatched.push(name);
    }
    report.matched=matched.length;
    if(!matched.length)throw new Error("이 주인의 보스판과 일치하는 캐릭터가 없어요.");
    ensureActive();
    if(inputKey){
      if(rememberKey){
        try{await rememberNexon(id,pin,key,admin);nexonSessions.delete(id)}
        catch{nexonSessions.set(id,key);keyNotice=" · 키는 이번 접속에만 보관"}
      }else{
        nexonLocalRemove(nexonStorage(id));nexonLocalRemove(nexonReportKey(id));nexonSessions.set(id,key);
      }
    }
    stage="profile";
    const avatarResult=await nexonRefreshProfiles(id,matched,key,progress);
    report.profileCount=avatarResult.count;report.profileFailed=avatarResult.failed;
    ensureActive();
    report.profileSaved=0;report.profileSaveFailed=0;
    if(avatarResult.fresh.length){
      progress("캐릭터 외형 공용 서버 저장 중…");
      try{report.profileSaved=await saveNexonSharedProfiles(id,auth,avatarResult.fresh)}
      catch(e){report.profileSaveFailed=avatarResult.fresh.length;report.profileSaveError=String(e?.message||"외형 저장에 실패했어요.").slice(0,180)}
    }
    ensureActive();stage="query";
    const batches={bossWeekly:[],bossMonthly:[]};
    report.previous={bossWeekly:[],bossMonthly:[]};
    const wednesday=dateKeyUTC(addDaysUTC(parseDateUTC(week),-1));
    const retryWednesday=today!==week&&(!automatic||prior?.checkedWednesday!==wednesday);
    let wedOK=matched.length>0;
    for(const {pi,name,ocid} of matched){
      ensureActive();
      progress("캐릭터 "+(report.scanned+1)+"/"+matched.length+" 확인 중…");
      const history=schedulerHistory(ocid,key);
      const collect=async (day,weeklyOnly)=>{
        try{await collectYesterdayRuns(o,pi,name,history,day,batches,report,weeklyOnly)}
        catch(e){
          if(day===week)wedOK=false;
          report.historyFailed=(report.historyFailed||0)+1;
          report.historyReason??=name+" · "+e.message;
        }
      };
      if(retryWednesday)await collect(week,true);
      await collect(today,false);
      report.scanned++;
      let data;
      try{
        data=await nexonGet("scheduler/character-state?ocid="+encodeURIComponent(ocid),key);
        if(!Array.isArray(data.boss_contents))throw Error();
      }catch{
        report.currentFailed=(report.currentFailed||0)+1;
        continue;
      }
      ensureActive();

      const clearDate=nexonClearDateLookup(ocid,key,today,history);
      for(const row of data.boss_contents){
        if(String(row.complete_flag)!=="true"||!Object.hasOwn(batches,row.cycle))continue;
        const short=String(row.content_name).replace(/\s/g,""),boss=nexonNames[short]||short;
        const cell=o.board.cells[boss]?.[pi];
        if(!planned(cell)||cell.difficulty!==(nexonDifficulties[String(row.difficulty).toLowerCase()]||row.difficulty))continue;
        if(MONTHLY.has(boss)!==(row.cycle==="bossMonthly"))continue;
        const runDate=await clearDate(boss,cell.difficulty,row.cycle).catch(()=>"");
        if(!runDate){report.unknownDates=(report.unknownDates||0)+1;continue;}
        const old=storedNexonRun(id,name,boss);
        if(old.completed&&old.runDate===runDate&&partyRunComplete(boss,pi))continue;
        if(batches[row.cycle].some(x=>x.characterName===name&&x.bossName===boss))continue;
        batches[row.cycle].push({runDate,characterName:name,bossName:boss,difficulty:cell.difficulty,completed:true,mesoEarned:Math.round(bossWeeklyIncome(boss,cell))});
      }

    }
    report.pending=Object.values(batches).reduce((n,items)=>n+items.length,0);
    stage="save";
    const yesterday=dateKeyUTC(addDaysUTC(parseDateUTC(today),-1));
    for(const [cycle,items] of Object.entries(report.previous)){
      if(!items.length)continue;
      ensureActive();
      const date=cycle==="bossWeekly"?wednesday:yesterday;
      const result=await callApi(cycle==="bossMonthly"?"save_monthly_boss_run_bulk":"save_boss_run_bulk",{
        ownerId:id,...auth,weekStart:weekStartForDate(date),monthStart:monthStartForDate(date),runDate:date,items
      });
      if(!result?.ok||!items.every(x=>result.items?.some(v=>v.character_name===x.characterName&&v.boss_name===x.bossName&&v.completed&&v.run_date===date)))throw Error("전날 기록 저장 미확인");
      report.saved.push(...items);
    }
    if(wedOK&&(retryWednesday||today===week||prior?.checkedWednesday===wednesday))report.checkedWednesday=wednesday;
    const wedCount=report.previous.bossWeekly.length;
    if(retryWednesday||today===week)report.wedCount=wedCount;
    for(const [cycle,items] of Object.entries(batches)){
      if(!items.length)continue;
      ensureActive();
      progress("기록 "+report.pending+"개 서버 저장 중…");
      const payload=items.map(({difficulty,...item})=>item);
      await saveImportedBossRuns(cycle,payload,{ownerId:id,weekStart:week,monthStart:month,runDate:today},auth);
      report.saved.push(...items.map(({characterName,bossName,difficulty})=>({characterName,bossName,difficulty})));
      report.pending-=items.length;
    }
    delete report.previous;
    report.state=report.historyFailed||report.currentFailed?"error":"success";if(report.state==="success")report.lastSuccess=Date.now();
    report.message="캐릭터 "+report.scanned+"명 조회 · 기록 "+report.saved.length+"개 저장 완료 · 외형 "+report.profileSaved+"명 공유 저장"+(report.profileFailed?" · 외형 조회 실패 "+report.profileFailed+"명":"")+(report.profileSaveFailed?" · 외형 저장 미확인 "+report.profileSaveFailed+"명"+(report.profileSaveError?" ("+report.profileSaveError+")":""):"")+(wedCount?" · 지난 수요일 "+wedCount+"건 반영":"")+(report.currentFailed?" · 오늘 조회 실패 "+report.currentFailed+"명":"")+(report.historyFailed?" · 과거 기록 조회 실패 "+report.historyFailed+"명 ("+report.historyReason+")":"")+(report.unknownDates?" · 날짜 미확인 "+report.unknownDates+"건":"")+keyNotice;
  }catch(e){
    report.state="error";
    if(stage==="auth")nexonPins.delete(id);
    const msg=e.message||"다시 시도해 주세요.";
    report.message=(stage==="save"?"저장 미확인":stage==="query"?"넥슨 조회 실패":stage==="key"?"API 키 확인":stage==="auth"?"인증 실패":"갱신 중단")+" · "+msg;
  }finally{
    delete report.previous;
    nexonPutReport(id,report);
    if(report.saved.length){CHECKLIST_REVISION++;await loadChecklist(false)}
    nexonBusy=false;nexonBusyOwner="";nexonProgress="";
    nexonRefreshUI();if(owner()?.id===id&&PAGE_VIEW==="board")renderMobile();
    if(owner()?.id===id&&!nexonDialog.open)toast(report.message);
  }
}


let schedulerPreview=null;
function schedulerBossName(raw){
  const short=String(raw||"").replace(/\s/g,"");
  return nexonNames[short]||short;
}
function schedulerPlanCharacter(base,pi,data,checked){
  const name=base.players[pi],changes=[],optional=[],warnings=[],completed=[],registered=[];
  if(!Array.isArray(data?.boss_contents)||!data.boss_contents.length||data.character_name!==name)throw new Error("스케줄러 응답을 확인할 수 없어요.");
  const rows=new Map(),unsupported=new Set();
  for(const row of data.boss_contents){
    if(!["bossWeekly","bossMonthly"].includes(row.cycle))continue;
    const boss=schedulerBossName(row.content_name),diff=nexonDifficulties[String(row.difficulty).toLowerCase()]||row.difficulty;
    const flag=String(row.registration_flag);
    if(!["true","false"].includes(flag))throw new Error("등록 여부를 확인할 수 없어요.");
    if(!BOSSES.includes(boss)||MONTHLY.has(boss)!==(row.cycle==="bossMonthly")||!(BOSS_DIFFICULTIES[boss]||[]).includes(diff)){
      if(flag==="true"){warnings.push(name+" · "+String(row.content_name)+" "+String(row.difficulty)+" (현황판 미지원)");unsupported.add(boss);}
      continue;
    }
    if(!rows.has(boss))rows.set(boss,[]);
    rows.get(boss).push({diff,registered:flag==="true",done:String(row.complete_flag)==="true"});
  }
  if(!rows.size)throw new Error("지원되는 보스 정보가 없어요.");
  for(const boss of BOSSES){
    const old=base.cells[boss]?.[pi]||emptyCell(),group=rows.get(boss)||[];
    if(unsupported.has(boss)||!group.length)continue;
    const selected=[...new Set(group.filter(x=>x.registered).map(x=>x.diff))];
    if(selected.length>1){warnings.push(name+" · "+boss+" (난이도 중복 등록)");continue;}
    let next=selected[0]||"";
    if(next)registered.push(boss+" "+next+(group.some(x=>x.diff===next&&x.done)?" ✓":""));
    if(planned(old)&&group.some(x=>x.diff===old.difficulty&&x.done))completed.push({pi,name,boss,difficulty:old.difficulty});
    // Never infer removal from missing or incomplete API rows.
    if(!next&&(!planned(old)||!group.some(x=>x.diff===old.difficulty&&!x.registered)))continue;
    if(next!==old.difficulty&&!(next===""&&!planned(old))){
      const label=name+" · "+boss+" ("+(planned(old)?old.difficulty:"미등록")+" → "+(next||"등록 해제")+")";
      if(old._sync){warnings.push(label+" · 원본 파티: "+(old._sync.sourceOwnerName||"다른 보스판")+" / "+(old._sync.sourcePlayer||"")+"에서 수정");continue;}
      if(checked(boss,pi)||group.some(x=>x.diff===old.difficulty&&x.done)){warnings.push(label+" · 완료 기록 보호");continue;}
      const cell=next?{difficulty:next,count:SOLO.has(boss)?1:planned(old)?Number(old.count)||0:0,names:next&&planned(old)?(old.names||[]).slice():[]}:emptyCell();
      const change={pi,name,boss,from:planned(old)?old.difficulty:"",to:next,cell};
      if(Number(old.count)>1||(old.names||[]).length)optional.push({...change,members:(old.names||[]).slice(),count:old.count});
      else changes.push(change);
    }
    if(next&&group.some(x=>x.diff===next&&x.registered&&x.done)&&!completed.some(x=>x.boss===boss&&x.difficulty===next))completed.push({pi,name,boss,difficulty:next});
  }
  const count=BOSSES.filter(b=>!MONTHLY.has(b)&&planned(changes.find(x=>x.boss===b)?.cell||base.cells[b]?.[pi])).length;
  if(count>LIMIT){
    warnings.push(name+" · 주간 "+count+"개 (12개 초과, 설정 변경 제외)");
    return {changes:[],optional:[],registered,warnings,completed:completed.filter(x=>base.cells[x.boss]?.[pi]?.difficulty===x.difficulty)};
  }
  return {changes,optional,registered,warnings,completed};
}
function clearSchedulerPreview(){
  schedulerPreview=null;
  const el=document.getElementById("nexonSchedulerPreview");if(el){el.hidden=true;el.replaceChildren();}
}
function schedulerIdle(){
  return !dirty&&!saving&&!checklistHasDrafts()&&!CHECKLIST_SAVING&&CHECKLIST_LOADED;
}
function schedulerSelectedChanges(p){
  return p.changes.concat(p.optional.filter((_,i)=>p.selected.has(i)));
}
function partyRunComplete(boss,pi){
  if(!boardBossChecked(boss,pi))return false;
  const monthly=MONTHLY.has(boss);
  const period=monthly?currentKstMonthStart():currentBossWeekStart();
  const getItem=monthly?monthlyBossRunItem:bossRunItem;
  return sharedPartyBossTargets(boss,pi).every(t=>getItem(t.ownerId,period,t.characterName,boss).completed);
}
async function saveImportedBossRuns(cycle,items,context,auth){
  const monthly=cycle==="bossMonthly",solo=new Map();
  for(const item of items){
    if(owner()?.id!==context.ownerId||koreaDateKey()!==context.runDate)throw Error("보스판 또는 날짜가 바뀌었어요.");
    const pi=state().players.indexOf(item.characterName);
    const targets=sharedPartyBossTargets(item.bossName,pi);
    const old=storedNexonRun(context.ownerId,item.characterName,item.bossName);
    if(!item.runDate)throw Error("클리어 날짜 미확인");
    if(targets.length<2||old.completed&&partyRunComplete(item.bossName,pi)){
      if(!solo.has(item.runDate))solo.set(item.runDate,[]);
      solo.get(item.runDate).push({...item,mesoEarned:old.completed?old.meso:item.mesoEarned});
      continue;
    }
    const result=await callApi(monthly?"save_monthly_party_run_atomic":"save_party_run_atomic",{
      ...context,runDate:item.runDate,...auth,sourceOwnerId:context.ownerId,sourceCharacterName:item.characterName,
      items:targets.map(t=>({ownerId:t.ownerId,characterName:t.characterName,bossName:item.bossName,completed:true,mesoEarned:t.payout}))
    });
    if(!checkPartyResponse(result,targets,true))throw Error(item.bossName+" 파티원 전체 저장을 확인하지 못했어요.");
  }
  for(const [runDate,items] of solo){
    const result=await callApi(monthly?"save_monthly_boss_run_bulk":"save_boss_run_bulk",{...context,...auth,runDate,items});
    if(!result?.ok)throw Error("클리어 저장을 확인하지 못했어요.");
  }
}
function schedulerSelectedCompletions(p){
  const changes=schedulerSelectedChanges(p);
  return p.completed.filter(x=>{
    const cell=changes.find(c=>c.pi===x.pi&&c.boss===x.boss)?.cell||p.base.cells[x.boss]?.[x.pi];
    return planned(cell)&&cell.difficulty===x.difficulty&&x.runDate&&(!partyRunComplete(x.boss,x.pi)||storedNexonRun(p.id,x.name,x.boss).runDate!==x.runDate);
  });
}
function schedulerPreviewUpdate(p){
  const changes=schedulerSelectedChanges(p),completed=schedulerSelectedCompletions(p);
  const info=document.getElementById("nexonSchedulerSummary");
  if(info)info.textContent=p.ownerName+" · "+p.scanned+"명 조회 · 설정 "+changes.length+"개 변경 · 신규 클리어 "+completed.length+"개";
  const apply=document.getElementById("nexonSchedulerApply");
  if(apply){apply.textContent=changes.length||completed.length?"확인 · 적용":"확인 · 닫기";apply.disabled=nexonBusy||nexonAuthBusy;}
}
function schedulerPreviewUI(p){
  const el=document.getElementById("nexonSchedulerPreview");
  el.hidden=false;
  const line=x=>'<b>'+esc(x.name)+'</b> '+esc(x.boss)+' · '+esc(x.from||"미등록")+' → '+esc(x.to||"등록 해제");
  el.innerHTML='<strong>스케줄러 조회 결과</strong><p id="nexonSchedulerSummary"></p>'+
    '<details><summary>인게임 등록 보스 목록 · '+p.scanned+'명</summary>'+p.registered.map(x=>'<div style="margin:8px 0"><b>'+esc(x.name)+'</b><p>'+esc(x.list.join(" · ")||"등록된 지원 보스 없음")+'</p></div>').join("")+'</details>'+
    (p.changes.length?'<ul>'+p.changes.map(x=>'<li>'+line(x)+'</li>').join("")+'</ul>':'<p>자동 변경할 보스 설정이 없어요.</p>')+
    (p.optional.length?'<details open><summary>기존 원본 파티 변경 · '+p.optional.length+'건</summary><p>변경할 항목만 선택하세요. 난이도 변경은 파티원에게도 반영될 수 있고, 등록 해제는 기존 파티를 해제할 수 있습니다.</p><div class="scheduler-options">'+p.optional.map((x,i)=>'<label style="display:flex;align-items:flex-start;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-scheduler-option="'+i+'" style="width:20px;height:20px;flex:none;margin:0"><span>'+line(x)+'<br><small>'+esc(x.count+"인 · "+(x.members.join(", ")||"파티원 미정"))+'</small></span></label>').join("")+'</div></details>':'')+
    (p.warnings.length?'<details><summary>자동 연동·완료 기록 등 변경 제외 · '+p.warnings.length+'건</summary><ul>'+p.warnings.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul></details>':'')+
    '<div class="nexon-dialog-actions"><button type="button" class="btn" id="nexonSchedulerCancel">취소</button><button type="button" class="btn primary" id="nexonSchedulerApply">확인 · 닫기</button></div>';
  el.querySelectorAll("[data-scheduler-option]").forEach(input=>{input.onchange=()=>{const i=Number(input.dataset.schedulerOption);if(input.checked)p.selected.add(i);else p.selected.delete(i);schedulerPreviewUpdate(p);};});
  document.getElementById("nexonSchedulerCancel").onclick=clearSchedulerPreview;
  document.getElementById("nexonSchedulerApply").onclick=applySchedulerPreview;
  schedulerPreviewUpdate(p);
}
async function previewScheduler(){
  const o=owner();if(!o||nexonBusy||nexonAuthBusy)return;
  if(!schedulerIdle()){toast("보스판과 체크리스트를 저장한 뒤 다시 시도해 주세요.");return;}
  if(!nexonHasKey(o.id)){nexonStatus.textContent="먼저 개인 API 키를 연결하고 갱신해 주세요.";return;}
  clearSchedulerPreview();
  const id=o.id,pin=await nexonAuthorize(o);
  if(!pin||owner()?.id!==id||nexonBusy||!nexonDialog.open)return;
  const admin=ADMIN_UNLOCKED,auth=admin?{adminCode:pin}:{pin};
  const base=JSON.parse(JSON.stringify(state())),today=koreaDateKey();
  const p={id,ownerName:o.name,base,today,admin,created:Date.now(),changes:[],optional:[],selected:new Set(),registered:[],warnings:[],completed:[],scanned:0};
  const still=()=>nexonDialog.open&&owner()?.id===id&&ADMIN_UNLOCKED===admin&&today===koreaDateKey()&&schedulerIdle()&&JSON.stringify(state())===JSON.stringify(base);
  nexonBusy=true;nexonBusyOwner=id;
  const progress=m=>{nexonProgress=m;nexonRefreshUI();};
  try{
    progress("인게임 스케줄러 조회 중…");
    await callApi(admin?"verify_admin":"verify",{ownerId:id,...auth});
    if(!still())throw new Error("보스판이 변경됐어요. 다시 조회해 주세요.");
    const key=nexonSessions.get(id)||await readNexon(id,pin);
    const list=await nexonGet("character/list",key);
    const chars=(list.account_list||[]).flatMap(a=>a.character_list||[]);
    for(const [pi,name] of base.players.entries()){
      if(!still())throw new Error("보스판이 변경됐어요. 다시 조회해 주세요.");
      const found=chars.filter(c=>c.character_name===name&&c.ocid);
      if(found.length!==1){p.warnings.push(name+" · API 계정 불일치");continue;}
      progress(name+" 스케줄러 확인 중…");
      try{
        const data=await nexonGet("scheduler/character-state?ocid="+encodeURIComponent(found[0].ocid),key);
        if(data.date&&String(data.date).slice(0,10)!==today)throw new Error("오늘 데이터가 아니에요.");
        const result=schedulerPlanCharacter(base,pi,data,boardBossChecked);
        const clearDate=nexonClearDateLookup(found[0].ocid,key,today);
        for(const x of result.completed){
          x.runDate=await clearDate(x.boss,x.difficulty,MONTHLY.has(x.boss)?"bossMonthly":"bossWeekly");
          if(!x.runDate)p.warnings.push(name+" · "+x.boss+" 날짜 미확인");
        }
        p.changes.push(...result.changes);p.optional.push(...result.optional);p.registered.push({name,list:result.registered});p.warnings.push(...result.warnings);p.completed.push(...result.completed);p.scanned++;
      }catch(e){p.warnings.push(name+" · 조회 실패 (기존 설정 유지)");}
    }
    if(!still())throw new Error("보스판이 변경됐어요. 다시 조회해 주세요.");
    if(!p.scanned)throw new Error("조회에 성공한 캐릭터가 없어요. 기존 설정은 유지됩니다.");
    schedulerPreview=p;schedulerPreviewUI(p);
  }catch(e){toast(e.message||"스케줄러 조회 실패");}
  finally{nexonBusy=false;nexonBusyOwner="";nexonProgress="";nexonRefreshUI();if(schedulerPreview===p)schedulerPreviewUpdate(p);}
}
async function applySchedulerPreview(){
  const p=schedulerPreview,o=owner();
  if(!p||!o||o.id!==p.id||nexonBusy||nexonAuthBusy)return;
  const changes=schedulerSelectedChanges(p),completed=schedulerSelectedCompletions(p);
  if(!changes.length&&!completed.length){clearSchedulerPreview();nexonDialog.close();toast("스케줄러 조회 확인 완료 · 보스판 변경 없음");return;}
  const target=JSON.parse(JSON.stringify(p.base));
  for(const x of changes)target.cells[x.boss][x.pi]=x.cell;
  const over=target.players.findIndex((_,pi)=>BOSSES.filter(b=>!MONTHLY.has(b)&&planned(target.cells[b]?.[pi])).length>LIMIT);
  if(over>=0){toast(target.players[over]+" · 주간 보스를 12개 이하로 선택해 주세요.");return;}
  if(p.selected.size&&!window.confirm("선택한 원본 파티 "+p.selected.size+"건을 변경합니다. 다른 파티원의 연동 보스에도 영향을 줄 수 있어요. 적용할까요?"))return;
  const valid=()=>owner()?.id===p.id&&ADMIN_UNLOCKED===p.admin&&koreaDateKey()===p.today&&Date.now()-p.created<300000&&schedulerIdle()&&JSON.stringify(state())===JSON.stringify(p.base);
  if(!valid()){clearSchedulerPreview();toast("보스판 또는 시간이 변경됐어요. 다시 조회해 주세요.");return;}
  const pin=await nexonAuthorize(o);if(!pin||!valid())return;
  const auth=p.admin?{adminCode:pin}:{pin};
  nexonBusy=true;nexonBusyOwner=p.id;nexonProgress="변경사항 확인 중…";nexonRefreshUI();
  const apply=document.getElementById("nexonSchedulerApply");if(apply)apply.disabled=true;
  let boardSaved=false,added=0;
  try{
    const latest=await callApi("bootstrap");
    const live=(latest.owners||[]).find(x=>x.id===p.id);
    if(!valid()||!live||JSON.stringify(normalizeBoard(live.board,live.name))!==JSON.stringify(p.base))throw new Error("다른 기기에서 보스판이 변경됐어요. 다시 조회해 주세요.");
    saving=true;updateSaveUI();
    if(changes.length){
      nexonProgress="보스 설정 저장 중…";nexonRefreshUI();
      const result=await callApi("save_board",{ownerId:p.id,...auth,baseBoard:p.base,board:target});
      if(!result?.ok||!Array.isArray(result.owners))throw new Error("설정 저장을 확인하지 못했어요.");
      boardSaved=true;applyPayload(result);
    }
    const current=APP.owners.find(x=>x.id===p.id)?.board;
    const batches={bossWeekly:[],bossMonthly:[]};
    if(owner()?.id!==p.id||koreaDateKey()!==p.today)throw new Error("보스판 또는 날짜가 바뀌었어요.");
    for(const x of completed){
      const pi=current?.players.indexOf(x.name),cell=current?.cells[x.boss]?.[pi];
      if(pi<0||!planned(cell)||cell.difficulty!==x.difficulty||!x.runDate)continue;
      batches[MONTHLY.has(x.boss)?"bossMonthly":"bossWeekly"].push({runDate:x.runDate,characterName:x.name,bossName:x.boss,completed:true,mesoEarned:Math.round(bossWeeklyIncome(x.boss,cell))});
    }
    for(const [cycle,items] of Object.entries(batches)){
      if(!items.length)continue;
      if(owner()?.id!==p.id||koreaDateKey()!==p.today)throw new Error("보스판 또는 날짜가 바뀌었어요.");
      nexonProgress="신규 클리어 저장 중…";nexonRefreshUI();
      await saveImportedBossRuns(cycle,items,{ownerId:p.id,weekStart:currentBossWeekStart(),monthStart:currentKstMonthStart(),runDate:p.today},auth);
      added+=items.length;
    }
    clearSchedulerPreview();toast("스케줄러 반영 완료 · 설정 "+changes.length+"개 · 신규 클리어 "+added+"개");
    nexonStatus.textContent="스케줄러 반영 완료";
  }catch(e){clearSchedulerPreview();toast((boardSaved?"설정 저장 완료 · 클리어 저장 미확인: ":"적용 중단: ")+(e.message||"다시 조회해 주세요."));}
  finally{
    saving=false;nexonBusy=false;nexonBusyOwner="";nexonProgress="";
    if(boardSaved||added){CHECKLIST_REVISION++;await loadChecklist(false);}
    render();nexonRefreshUI();
  }
}
document.getElementById("nexonScheduler").onclick=previewScheduler;

const nexonDetailsBtn=document.getElementById("nexonDetails");
if(nexonDetailsBtn)nexonDetailsBtn.onclick=openNexonSettings;
const nexonQuickBtn=document.getElementById("nexonQuick");
if(nexonQuickBtn)nexonQuickBtn.onclick=()=>{const o=owner();if(!o)return;if(nexonHasKey(o.id))syncNexon("");else openNexonSettings()};
nexonDialog.onclose=()=>{nexonInput.value="";clearSchedulerPreview()};
document.getElementById("nexonSync").onclick=()=>{
  const k=nexonInput.value.trim(),remember=document.getElementById("nexonRemember");
  nexonInput.value="";
  clearSchedulerPreview();syncNexon(k,remember?remember.checked:true);
};
document.getElementById("nexonForget").onclick=()=>{
  if(nexonBusy||nexonAuthBusy)return;
  clearSchedulerPreview();const o=owner();if(!o)return;
  if(!confirm(o.name+"의 기기 저장 키를 주인·관리자 모드에서 모두 해제할까요?"))return;
  nexonLocalRemove(nexonStorage(o.id,true));nexonLocalRemove(nexonStorage(o.id,false));nexonLocalRemove(nexonReportKey(o.id));nexonLocalRemove(nexonProfileKey(o.id));nexonProfileCache.delete(o.id);
  nexonSessions.delete(o.id);nexonPins.delete(o.id);nexonReports.delete(o.id);
  const settings=document.getElementById("nexonKeySettings");if(settings)settings.open=true;
  nexonInput.value="";nexonRefreshUI();if(PAGE_VIEW==="board")renderMobile();
  nexonStatus.textContent="이 기기에서 API 키를 해제했어요. 공용 외형과 기존 보스 기록은 유지됩니다.";
};

const nexonAutoAttempts=new Map();
function refreshRememberedNexon(){
  const o=owner();
  if(!o||document.hidden||PAGE_VIEW!=="board"||!CHECKLIST_LOADED||dirty||saving||
     CHECKLIST_SAVING||checklistHasDrafts()||nexonBusy||nexonAuthBusy||nexonDialog.open)return;
  if(!nexonLocalGet(nexonStorage(o.id))||!(ADMIN_UNLOCKED||getPin(o.id)||nexonPins.get(o.id)))return;
  const previous=Math.max(nexonAutoAttempts.get(o.id)||0,Number(nexonLastReport(o.id)?.attemptAt)||0);
  if(Date.now()-previous<15*60*1000)return;
  nexonAutoAttempts.set(o.id,Date.now());
  syncNexon("",true,true);
}
document.addEventListener("visibilitychange",refreshRememberedNexon);
setInterval(refreshRememberedNexon,30000);
LAST_KST_MONTH=currentKstMonthStart();
loadRemote(true).then(function(){
  updatePageView();
  if(PAGE_VIEW==="checklist")return loadChecklist(true);
  if(PAGE_VIEW==="board")return loadChecklist(false);
}).then(()=>{startPolling();refreshRememberedNexon()});
})();