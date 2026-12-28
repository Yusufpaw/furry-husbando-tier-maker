// Furry Tier Maker v0.4.4
// New minigame: Torre / Ubicar personaje.
// The tower is intentionally isolated from character identification. It only
// reads the current identity metadata for display and never edits it.

const FT044_ENGINE='tower-locator-v1';
const FT044_VERSION='0.5.1';
const FT044_TOWER_SCHEMA=1;
const FT044_UNDO_LIMIT=8;

let ft044TowerOpen=false;
let ft044SearchQuery='';
let ft044BaseSwitchMode=typeof ft030SwitchMode==='function'?ft030SwitchMode:null;

function ft044Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}
function ft044Clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function ft044Now(){return new Date().toISOString();}
function ft044Pg(){return typeof ft030EnsurePreferenceGame==='function'?ft030EnsurePreferenceGame():null;}
function ft044MainTiers(){return typeof ft030MainTiers==='function'?ft030MainTiers():[];}
function ft044MainOrder(){const out=[];for(const t of ft044MainTiers())for(const id of state?.project?.tierContents?.[t.id]||[])out.push(String(id));return out;}
function ft044Char(id){return typeof ft030Character==='function'?ft030Character(String(id)):null;}
function ft044Name(id){const c=ft044Char(id);return typeof ft030CharacterName==='function'?ft030CharacterName(c):(c?.name||'Unknown');}
function ft044Media(id){const c=ft044Char(id);return typeof ft030Media==='function'?ft030Media(c):'';}
function ft044Franchise(id){const c=ft044Char(id);return c?.franchise||c?.franchises?.[0]||c?.rawGroup||'Franquicia desconocida';}
function ft044Esc(v=''){return typeof ft030Esc==='function'?ft030Esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function ft044Toast(msg){if(typeof ft030Toast==='function')ft030Toast(msg);else console.log(msg);}

function ft044TowerRoot(){
  const pg=ft044Pg();if(!pg)return null;
  pg.tower=(pg.tower&&typeof pg.tower==='object')?pg.tower:{};
  pg.tower.schemaVersion=FT044_TOWER_SCHEMA;
  pg.tower.crossTiers=pg.tower.crossTiers!==false;
  pg.tower.undoHistory=Array.isArray(pg.tower.undoHistory)?pg.tower.undoHistory.slice(-FT044_UNDO_LIMIT):[];
  pg.tower.session=(pg.tower.session&&typeof pg.tower.session==='object')?pg.tower.session:null;
  pg.tower.lastRun=(pg.tower.lastRun&&typeof pg.tower.lastRun==='object')?pg.tower.lastRun:null;
  return pg.tower;
}

function ft044TierForId(id){
  id=String(id);for(const t of ft044MainTiers())if((state?.project?.tierContents?.[t.id]||[]).some(x=>String(x)===id))return t.id;return null;
}
function ft044GlobalRank(id){const i=ft044MainOrder().indexOf(String(id));return i>=0?i+1:null;}
function ft044TowerBaseList(session){return ft044MainOrder().filter(id=>String(id)!==String(session?.fighterId));}
function ft044EstimateRank(session){return session?Math.max(1,Number(session.estimate||0)+1):null;}
function ft044RangeText(session){if(!session)return '—';const lo=Math.max(0,Number(session.low||0))+1,hi=Math.max(lo,Number(session.high??0)+1);return lo===hi?`#${lo.toLocaleString()}`:`#${lo.toLocaleString()}–#${hi.toLocaleString()}`;}

function ft044SessionSnapshot(s){
  if(!s)return null;
  return {
    low:s.low,high:s.high,lowKnown:!!s.lowKnown,highKnown:!!s.highKnown,estimate:s.estimate,
    probeIndex:s.probeIndex,currentOpponentId:s.currentOpponentId,decisions:s.decisions,lastDirection:s.lastDirection,
    streak:s.streak,phase:s.phase,beatenIds:[...(s.beatenIds||[])],compared:{...(s.compared||{})},
    log:ft044Clone(s.log||[]),contradictions:Number(s.contradictions)||0,ready:!!s.ready,
    upperChecked:!!s.upperChecked,lowerChecked:!!s.lowerChecked,precisionChecks:Number(s.precisionChecks)||0
  };
}
function ft044RestoreSnapshot(s,x){if(!s||!x)return;Object.assign(s,ft044Clone(x));}

function ft044NewSession(fighterId,{clearVault=true}={}){
  fighterId=String(fighterId||'');const full=ft044MainOrder(),start=full.indexOf(fighterId);
  if(start<0){ft044Toast('La Torre v0.4.4 trabaja con personajes que ya están en los 16 tiers principales.');return null;}
  const base=full.filter(id=>id!==fighterId),n=base.length;
  const tower=ft044TowerRoot();
  const s={
    schemaVersion:FT044_TOWER_SCHEMA,engine:FT044_ENGINE,active:true,fighterId,startedAt:ft044Now(),updatedAt:ft044Now(),
    originalRank:start+1,originalTierId:ft044TierForId(fighterId),crossTiers:tower.crossTiers!==false,
    low:0,high:n,lowKnown:false,highKnown:false,estimate:ft044Clamp(start,0,n),probeIndex:null,currentOpponentId:null,
    decisions:0,lastDirection:null,streak:0,phase:'explore',history:[],beatenIds:clearVault?[]:[...(tower.lastRun?.beatenIds||[])],
    compared:{},log:[],contradictions:0,ready:false,upperChecked:false,lowerChecked:false,precisionChecks:0
  };
  // First test: the character immediately above. At #1 use the first character below.
  s.probeIndex=start>0?start-1:0;
  s.currentOpponentId=base[s.probeIndex]||null;
  tower.session=s;tower.lastRun=null;ft044SearchQuery='';ft030SaveQueued?.();return s;
}

function ft044AllowedBounds(s){
  const base=ft044TowerBaseList(s),n=base.length;if(s.crossTiers!==false)return {min:0,max:n};
  const tierId=s.originalTierId,tiers=ft044MainTiers();let cursor=0;
  for(const t of tiers){const ids=(state.project.tierContents?.[t.id]||[]).map(String),count=ids.filter(id=>id!==String(s.fighterId)).length;if(t.id===tierId)return {min:cursor,max:cursor+count};cursor+=count;}
  return {min:0,max:n};
}
function ft044NormalizeBounds(s){
  const {min,max}=ft044AllowedBounds(s);s.low=ft044Clamp(Number(s.low)||0,min,max);s.high=ft044Clamp(Number(s.high??max),min,max);
  if(s.high<s.low)s.high=s.low;s.estimate=ft044Clamp(Number(s.estimate??s.low),s.low,s.high);
}
function ft044JumpSize(strength,streak){
  const base={slight:1,normal:4,strong:12,extreme:30,tie:1}[strength]||2;
  const mult=Math.min(4,1+Math.max(0,(Number(streak)||1)-1)*.7);return Math.max(1,Math.round(base*mult));
}
function ft044ChoiceData(choice){
  if(choice==='extreme-a')return {direction:'up',strength:'extreme',fighterWins:true};
  if(choice==='strong-a')return {direction:'up',strength:'strong',fighterWins:true};
  if(choice==='a')return {direction:'up',strength:'normal',fighterWins:true};
  if(choice==='slight-a')return {direction:'up',strength:'slight',fighterWins:true};
  if(choice==='tie')return {direction:'tie',strength:'tie',fighterWins:false};
  if(choice==='slight-b')return {direction:'down',strength:'slight',fighterWins:false};
  if(choice==='b')return {direction:'down',strength:'normal',fighterWins:false};
  if(choice==='strong-b')return {direction:'down',strength:'strong',fighterWins:false};
  if(choice==='extreme-b')return {direction:'down',strength:'extreme',fighterWins:false};
  return null;
}

function ft044ConstraintUpdate(s,probe,data){
  const before={low:Number(s.low)||0,high:Number(s.high??0),estimate:Number(s.estimate)||0,lowKnown:!!s.lowKnown,highKnown:!!s.highKnown};
  let nextLow=before.low,nextHigh=before.high,nextLowKnown=before.lowKnown,nextHighKnown=before.highKnown;
  if(data.direction==='up'){nextHigh=Math.min(nextHigh,probe);nextHighKnown=true;}
  else if(data.direction==='down'){nextLow=Math.max(nextLow,probe+1);nextLowKnown=true;}
  else {nextLow=Math.max(nextLow,probe);nextHigh=Math.min(nextHigh,probe+1);nextLowKnown=nextHighKnown=true;}
  const {min,max}=ft044AllowedBounds(s);
  nextLow=ft044Clamp(nextLow,min,max);nextHigh=ft044Clamp(nextHigh,min,max);
  if(nextLow>nextHigh){
    // Preferences can be inconsistent. Do not punish the user or force an impossible bracket;
    // reopen a small review zone around the conflict and let the next comparisons settle it.
    s.contradictions=(Number(s.contradictions)||0)+1;
    const lo=Math.max(min,Math.min(before.estimate,probe)-3),hi=Math.min(max,Math.max(before.estimate,probe+1)+3);
    s.low=lo;s.high=Math.max(lo,hi);s.lowKnown=s.highKnown=true;s.phase='precision';
    return;
  }
  s.low=nextLow;s.high=nextHigh;s.lowKnown=nextLowKnown;s.highKnown=nextHighKnown;ft044NormalizeBounds(s);
}

function ft044PrecisionCandidates(s){
  const base=ft044TowerBaseList(s),n=base.length,est=ft044Clamp(Math.round(Number(s.estimate)||0),0,n),c=[];
  const push=(idx,side,weight)=>{if(idx<0||idx>=n)return;const id=base[idx];if(!id||id===s.currentOpponentId)return;c.push({idx,id,side,seen:Number(s.compared?.[id]||0),weight});};
  push(est-1,'above',0);push(est,'below',0);push(est-2,'above',1);push(est+1,'below',1);push(est-3,'above',2);push(est+2,'below',2);
  c.sort((a,b)=>(a.seen-b.seen)||(a.weight-b.weight));return c;
}
function ft044RecomputeChecks(s){
  const base=ft044TowerBaseList(s),n=base.length,est=ft044Clamp(Math.round(Number(s.estimate)||0),0,n),cmp=s.compared||{};
  const up=est<=0?true:Number(cmp[base[est-1]]||0)>0,down=est>=n?true:Number(cmp[base[est]]||0)>0;
  const near=[est-2,est-1,est,est+1].filter(i=>i>=0&&i<n).map(i=>base[i]);
  s.upperChecked=up;s.lowerChecked=down;s.precisionChecks=near.filter(id=>Number(cmp[id]||0)>0).length;
  const width=Math.max(0,s.high-s.low);
  s.ready=!!(up&&down&&s.decisions>=4&&(width<=3||s.precisionChecks>=3||s.decisions>=10));
}
function ft044ChooseNextOpponent(s,data){
  const base=ft044TowerBaseList(s),n=base.length;if(!n){s.currentOpponentId=null;s.probeIndex=null;s.ready=true;return;}
  ft044NormalizeBounds(s);
  const width=Math.max(0,s.high-s.low);
  if(width<=8||(s.lowKnown&&s.highKnown&&width<=14))s.phase='precision';
  else if(s.lowKnown&&s.highKnown)s.phase='closing';else s.phase='explore';

  if(s.phase==='precision'){
    s.estimate=ft044Clamp(Math.round((s.low+s.high)/2),s.low,s.high);ft044RecomputeChecks(s);
    const cand=ft044PrecisionCandidates(s);if(cand.length){s.probeIndex=cand[0].idx;s.currentOpponentId=cand[0].id;return;}
    // All nearby candidates have just been used; pick the immediate side relevant to the last direction.
    const fallback=s.estimate>0?s.estimate-1:Math.min(n-1,s.estimate);s.probeIndex=ft044Clamp(fallback,0,n-1);s.currentOpponentId=base[s.probeIndex];return;
  }

  if(s.lowKnown&&s.highKnown){
    // Once both sides are bounded, close the interval rapidly. Stronger choices bias the probe deeper into the direction just chosen.
    const span=Math.max(1,s.high-s.low),bias={slight:.50,normal:.50,strong:.42,extreme:.34,tie:.50}[data.strength]??.5;
    let x=data.direction==='up'?s.low+Math.round(span*bias):data.direction==='down'?s.low+Math.round(span*(1-bias)):s.low+Math.round(span*.5);
    x=ft044Clamp(x,s.low,Math.max(s.low,s.high-1));s.estimate=ft044Clamp(Math.round((s.low+s.high)/2),s.low,s.high);s.probeIndex=ft044Clamp(x,0,n-1);s.currentOpponentId=base[s.probeIndex];return;
  }

  const jump=ft044JumpSize(data.strength,s.streak);
  if(data.direction==='up'){
    const anchor=Math.min(Number(s.probeIndex)||0,s.high);const next=ft044Clamp(anchor-jump,s.low,Math.max(s.low,s.high-1));s.estimate=next;s.probeIndex=ft044Clamp(next,0,n-1);
  }else if(data.direction==='down'){
    const anchor=Math.max(Number(s.probeIndex)||0,s.low-1);const next=ft044Clamp(anchor+jump,Math.min(s.low,n-1),Math.max(0,s.high-1));s.estimate=ft044Clamp(next+1,s.low,s.high);s.probeIndex=ft044Clamp(next,0,n-1);
  }else{
    s.estimate=ft044Clamp(Math.round((s.low+s.high)/2),s.low,s.high);s.probeIndex=ft044Clamp(Math.min(n-1,s.estimate),0,n-1);
  }
  s.currentOpponentId=base[s.probeIndex];
}

function ft044Answer(choice){
  const tower=ft044TowerRoot(),s=tower?.session;if(!ft044TowerOpen||!s?.fighterId||!s.currentOpponentId)return;
  const data=ft044ChoiceData(choice);if(!data)return;
  const base=ft044TowerBaseList(s),probe=base.indexOf(String(s.currentOpponentId));if(probe<0)return;
  s.history ||= [];s.history.push(ft044SessionSnapshot(s));if(s.history.length>60)s.history.shift();
  const previousDirection=s.lastDirection;if(data.direction==='tie'){s.lastDirection='tie';s.streak=0;}else{s.streak=previousDirection===data.direction?(Number(s.streak)||0)+1:1;s.lastDirection=data.direction;}
  s.compared ||= {};s.compared[s.currentOpponentId]=(Number(s.compared[s.currentOpponentId])||0)+1;
  if(data.fighterWins&&!s.beatenIds.includes(String(s.currentOpponentId)))s.beatenIds.push(String(s.currentOpponentId));
  s.log ||= [];s.log.push({decision:(Number(s.decisions)||0)+1,opponentId:String(s.currentOpponentId),opponentIndex:probe,choice,strength:data.strength,direction:data.direction,at:ft044Now()});
  ft044ConstraintUpdate(s,probe,data);s.decisions=(Number(s.decisions)||0)+1;s.updatedAt=ft044Now();
  ft044ChooseNextOpponent(s,data);ft044RecomputeChecks(s);ft030SaveQueued?.();ft044RenderTower();
}

function ft044UndoDecision(){
  const s=ft044TowerRoot()?.session;if(!s?.history?.length)return;const snap=s.history.pop(),history=s.history;ft044RestoreSnapshot(s,snap);s.history=history;s.updatedAt=ft044Now();ft030SaveQueued?.();ft044RenderTower();
}

function ft044CurrentProvisionalOrder(s){const base=ft044TowerBaseList(s),at=ft044Clamp(Math.round(Number(s.estimate)||0),0,base.length),full=[...base];full.splice(at,0,String(s.fighterId));return full;}
function ft044LadderEntries(s){
  if(!s?.currentOpponentId)return [];
  const full=ft044CurrentProvisionalOrder(s),oppIndex=full.indexOf(String(s.currentOpponentId));if(oppIndex<0)return [];
  const items=full.map((id,i)=>({id,rank:i+1})).filter(x=>String(x.id)!==String(s.fighterId));const p=items.findIndex(x=>String(x.id)===String(s.currentOpponentId));
  let a=Math.max(0,p-4),b=Math.min(items.length,a+9);a=Math.max(0,b-9);return items.slice(a,b);
}

function ft044SearchResults(query){
  const q=String(query||'').trim().toLowerCase(),ids=ft044MainOrder();let arr=ids;
  if(q)arr=ids.filter(id=>`${ft044Name(id)} ${ft044Franchise(id)}`.toLowerCase().includes(q));
  return arr.slice(0,40);
}
function ft044RenderSearch(){
  const box=document.querySelector('#ft044TowerSearchResults');if(!box)return;const s=ft044TowerRoot()?.session;
  if(s?.fighterId){box.innerHTML='';box.hidden=true;return;}
  const ids=ft044SearchResults(ft044SearchQuery);box.hidden=false;
  box.innerHTML=ids.length?ids.map(id=>`<button type="button" class="ft044-search-result" data-ft044-pick="${ft044Esc(id)}"><img src="${ft044Esc(ft044Media(id))}" alt="" loading="lazy" decoding="async"><span><strong>${ft044Esc(ft044Name(id))}</strong><small>${ft044Esc(ft044Franchise(id))} · #${(ft044GlobalRank(id)||0).toLocaleString()}</small></span></button>`).join(''):'<div class="ft044-empty-small">No encontré personajes en los tiers principales.</div>';
}

function ft044PhaseLabel(s){if(!s)return 'Sin luchador';if(s.ready)return 'Posición lista';if(s.phase==='precision')return 'Precisión';if(s.phase==='closing')return 'Cerrando intervalo';return 'Ascenso / descenso';}
function ft044RenderTower(){
  const panel=document.querySelector('#ft044TowerPanel');if(!panel||!ft044TowerOpen)return;const tower=ft044TowerRoot(),s=tower?.session;
  const cross=document.querySelector('#ft044TowerCrossTiers');if(cross)cross.checked=tower.crossTiers!==false;
  const undo=document.querySelector('#ft044TowerUndoChoice');if(undo)undo.disabled=!s?.history?.length;
  const confirmBtn=document.querySelector('#ft044TowerConfirm');if(confirmBtn){confirmBtn.disabled=!s?.fighterId||!s.ready;confirmBtn.title=s?.ready?'Aplicar esta posición a la Tier List':'La Torre seguirá comprobando vecinos antes de habilitar la confirmación';}
  const keep=document.querySelector('#ft044TowerKeepChecking');if(keep)keep.disabled=!s?.fighterId;

  const phase=document.querySelector('#ft044TowerPhase');if(phase)phase.textContent=ft044PhaseLabel(s);
  const status=document.querySelector('#ft044TowerStatus');if(status){
    if(s?.fighterId)status.textContent=`${s.phase==='explore'?(s.lastDirection==='down'?'Buscando ↓':s.lastDirection==='up'?'Buscando ↑':'Buscando dirección'):s.phase==='closing'?'Cerrando la zona':'Confirmando vecinos'} · rango estimado ${ft044RangeText(s)} · ${s.decisions} decisiones${s.contradictions?` · ${s.contradictions} contradicción${s.contradictions===1?'':'es'}`:''}`;
    else status.textContent=tower?.lastRun?.summary||'Escoge un personaje de los tiers principales para comenzar.';
  }

  const fighter=document.querySelector('#ft044TowerFighter');
  if(fighter){
    if(s?.fighterId){const start=Number(s.originalRank)||ft044GlobalRank(s.fighterId),suggest=ft044EstimateRank(s);fighter.classList.remove('empty');fighter.innerHTML=`<div class="ft044-fighter-rank"><span>Inicio #${Number(start||0).toLocaleString()}</span><strong>→ #${Number(suggest||0).toLocaleString()}</strong></div><img src="${ft044Esc(ft044Media(s.fighterId))}" alt=""><h2>${ft044Esc(ft044Name(s.fighterId))}</h2><div class="muted">${ft044Esc(ft044Franchise(s.fighterId))}</div><small>${s.ready?'✓ Vecinos inmediatos comprobados':'La posición todavía es provisional'}</small>`;}
    else {fighter.classList.add('empty');fighter.innerHTML=`<div class="ft044-empty-fighter"><div class="ft044-empty-icon">A</div><h2>Elige tu próximo personaje</h2><p>${tower?.lastRun?'La carrera anterior quedó aplicada. Los superados permanecerán a la izquierda hasta que elijas otro personaje.':'Busca un personaje y la Torre intentará encontrarle su lugar.'}</p></div>`;}
  }

  const ladder=document.querySelector('#ft044TowerLadder');
  if(ladder){
    if(s?.fighterId&&s.currentOpponentId){const entries=ft044LadderEntries(s);ladder.innerHTML=entries.map(x=>{const active=String(x.id)===String(s.currentOpponentId);return `<button type="button" class="ft044-ladder-card ${active?'active':''}" data-ft044-pick="${ft044Esc(x.id)}" title="Usar ${ft044Esc(ft044Name(x.id))} como nuevo personaje A"><span class="ft044-ladder-rank">#${x.rank.toLocaleString()}</span><img src="${ft044Esc(ft044Media(x.id))}" alt="" loading="lazy" decoding="async"><span class="ft044-ladder-meta"><strong>${ft044Esc(ft044Name(x.id))}</strong><small>${ft044Esc(ft044Franchise(x.id))}</small></span>${active?'<em>RIVAL</em>':''}</button>`;}).join('');}
    else ladder.innerHTML='<div class="ft044-ladder-empty"><strong>Torre</strong><span>El rival activo aparecerá aquí con cuatro puestos arriba y cuatro abajo.</span></div>';
  }

  const vault=document.querySelector('#ft044TowerVault');if(vault){const ids=s?.fighterId?(s.beatenIds||[]):(tower?.lastRun?.beatenIds||[]);vault.innerHTML=ids.length?ids.map(id=>`<button type="button" class="ft044-vault-card" data-ft044-pick="${ft044Esc(id)}" title="Usar como nuevo personaje A"><img src="${ft044Esc(ft044Media(id))}" alt="" loading="lazy" decoding="async"><span>${ft044Esc(ft044Name(id))}</span></button>`).join(''):'<div class="ft044-vault-empty">Los personajes vencidos por A aparecerán aquí.</div>';}

  const opponent=document.querySelector('#ft044TowerOpponentName');if(opponent)opponent.textContent=s?.currentOpponentId?`${ft044Name(s.currentOpponentId)} · #${ft044CurrentProvisionalOrder(s).indexOf(String(s.currentOpponentId))+1}`:'—';
  const decisions=document.querySelector('#ft044TowerDecisionBar');if(decisions)decisions.hidden=!s?.fighterId||!s.currentOpponentId;
  const prompt=document.querySelector('#ft044TowerPrompt');if(prompt)prompt.textContent=s?.ready?'Puedes confirmar o seguir comprobando':s?.phase==='precision'?'¿Quién debe quedar arriba en esta zona?':'¿Quién prefieres?';
  ft044RenderSearch();
}

function ft044PickFighter(id){
  const current=ft044TowerRoot()?.session;if(current?.fighterId&&String(current.fighterId)===String(id))return;
  if(current?.fighterId&&current.decisions>0&&!language.confirm(`Cambiar a ${ft044Name(id)} como personaje A?\n\nLa carrera actual de ${ft044Name(current.fighterId)} no se aplicará.`))return;
  ft044NewSession(id,{clearVault:true});ft044RenderTower();
}
function ft044SetCrossTiers(on){const tower=ft044TowerRoot();tower.crossTiers=!!on;if(tower.session){tower.session.crossTiers=!!on;const b=ft044AllowedBounds(tower.session);tower.session.low=b.min;tower.session.high=b.max;tower.session.lowKnown=tower.session.highKnown=false;tower.session.phase='explore';tower.session.ready=false;tower.session.history=[];tower.session.compared={};tower.session.log=[];tower.session.decisions=0;tower.session.streak=0;tower.session.lastDirection=null;const full=ft044MainOrder(),idx=full.indexOf(String(tower.session.fighterId));tower.session.estimate=ft044Clamp(idx,b.min,b.max);const base=ft044TowerBaseList(tower.session);let probe=tower.session.estimate>b.min?tower.session.estimate-1:Math.min(Math.max(b.min,0),Math.max(0,base.length-1));probe=ft044Clamp(probe,Math.min(b.min,Math.max(0,base.length-1)),Math.max(0,Math.min(base.length-1,b.max-1)));tower.session.probeIndex=probe;tower.session.currentOpponentId=base[probe]||null;}ft030SaveQueued?.();ft044RenderTower();}


async function ft044ConfirmPlacement(){
  const tower=ft044TowerRoot(),s=tower?.session;if(!s?.fighterId||!s.ready)return;
  const tiers=ft044MainTiers(),full=ft044MainOrder(),oldRank=full.indexOf(String(s.fighterId))+1;if(oldRank<=0)return;
  const counts=tiers.map(t=>(state.project.tierContents?.[t.id]||[]).length),base=full.filter(id=>String(id)!==String(s.fighterId));
  const at=ft044Clamp(Math.round(Number(s.estimate)||0),0,base.length),next=[...base];next.splice(at,0,String(s.fighterId));const newRank=at+1;
  recordHistory("Torre");
  let cursor=0;tiers.forEach((t,i)=>{const count=counts[i];state.project.tierContents[t.id]=next.slice(cursor,cursor+count);cursor+=count;});
  state.project.settings.lastTowerPlacementAt=ft044Now();state.project.settings.lastTowerPlacement={fighterId:String(s.fighterId),fromRank:oldRank,toRank:newRank};
  tower.lastRun={fighterId:String(s.fighterId),beatenIds:[...(s.beatenIds||[])],summary:`${ft044Name(s.fighterId)}: #${oldRank.toLocaleString()} → #${newRank.toLocaleString()} · ${s.decisions} decisiones`,decisions:s.decisions,fromRank:oldRank,toRank:newRank,completedAt:ft044Now()};tower.session=null;
  try{await ft030PersistNow();ft044Toast(`Torre aplicada: #${oldRank} → #${newRank}`);finishListChange();ft044RenderTower();}
  catch(err){finishListChange();ft044Toast('Ubicación pendiente de guardado: '+(err?.message||err));ft044RenderTower();}
}
function ft044KeepChecking(){const s=ft044TowerRoot()?.session;if(!s?.fighterId)return;s.ready=false;s.phase='precision';const c=ft044PrecisionCandidates(s);if(c.length){s.probeIndex=c[0].idx;s.currentOpponentId=c[0].id;}ft030SaveQueued?.();ft044RenderTower();}
function ft044CancelRun(){const tower=ft044TowerRoot(),s=tower?.session;if(!s)return;if(s.decisions>0&&!language.confirm('Cancelar esta carrera sin aplicar la posición?'))return;tower.session=null;ft030SaveQueued?.();ft044RenderTower();}


function ft044ShowTower(){ft044TowerOpen=true;const setup=document.querySelector('#pgSetupPanel'),game=document.querySelector('#pgGamePanel'),panel=document.querySelector('#ft044TowerPanel');if(setup)setup.hidden=true;if(game)game.hidden=true;if(panel)panel.hidden=false;ft044RenderTower();document.querySelector('#ft044TowerSearch')?.focus();}
function ft044HideTower(){ft044TowerOpen=false;const panel=document.querySelector('#ft044TowerPanel');if(panel)panel.hidden=true;if(typeof ft030ShowSetup==='function')ft030ShowSetup();}

function ft044Keyboard(e){
  if(!ft044TowerOpen||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
  if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const s=ft044TowerRoot()?.session;if(!s?.fighterId)return;
  const key=e.key,low=String(key||'').toLowerCase();if(low==='b'){e.preventDefault();e.stopImmediatePropagation();ft044UndoDecision();return;}
  const map={q:'extreme-a',w:'strong-a',e:'a',r:'slight-a',u:'slight-b',i:'b',o:'strong-b',p:'extreme-b'};let choice=map[low]||null;
  if(key==='ArrowLeft')choice='slight-a';else if(key==='ArrowRight')choice='slight-b';else if(key==='ArrowDown'||key===' '||key==='Spacebar')choice='tie';
  if(choice){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();ft044Answer(choice);}
}

function ft044InjectUi(){
  if(document.querySelector('#ft044TowerPanel'))return;
  const start=document.querySelector('.pg-start-row');if(start&&!document.querySelector('#ft044TowerOpen'))start.insertAdjacentHTML('beforebegin',`<section class="ft044-tower-entry"><div><span class="pg-kicker">NUEVO · TORRE</span><strong>Ubicar un personaje</strong><p>Elige un personaje concreto y enfréntalo con el ranking hasta encontrarle una posición. Cruza tiers por defecto.</p></div><button id="ft044TowerOpen" type="button" class="btn">Abrir Torre</button></section>`);
  const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;
  shell.insertAdjacentHTML('beforeend',`<section id="ft044TowerPanel" class="ft044-tower-panel" hidden>
    <div class="ft044-tower-topbar"><div><span id="ft044TowerPhase" class="pg-phase-chip">Torre</span><strong>Ubicar personaje</strong><span id="ft044TowerStatus" class="muted">Escoge un personaje.</span></div><div class="ft044-tower-actions"><label class="pg-switch compact"><input id="ft044TowerCrossTiers" type="checkbox" checked><span>Cruzar tiers</span></label><button id="ft044TowerUndoChoice" class="btn secondary" type="button" disabled>↶ Deshacer <kbd>B</kbd></button><button id="ft044TowerCancel" class="btn secondary" type="button">Cancelar carrera</button><button id="ft044TowerBack" class="btn secondary" type="button">Volver</button></div></div>
    <div class="ft044-ident-note">Nota: algunos personajes pueden no estar identificados o estar identificados incorrectamente. La Torre usa los datos actuales solo como etiquetas y no modifica nombre, franquicia ni metadata.</div>
    <div class="ft044-search"><input id="ft044TowerSearch" type="search" placeholder="Buscar personaje por nombre o franquicia…" autocomplete="off"><div id="ft044TowerSearchResults" class="ft044-search-results"></div></div>
    <div class="ft044-tower-grid">
      <aside class="ft044-vault"><div class="ft044-panel-title"><strong>Superados</strong><span>Esta carrera</span></div><div id="ft044TowerVault" class="ft044-vault-grid"></div></aside>
      <main class="ft044-center"><div id="ft044TowerFighter" class="ft044-fighter empty"></div><div class="ft044-versus"><span>VS</span><small id="ft044TowerOpponentName">—</small><em id="ft044TowerPrompt">¿Quién prefieres?</em></div></main>
      <aside class="ft044-ladder-wrap"><div class="ft044-panel-title"><strong>Torre / ranking</strong><span>Haz clic en cualquiera para convertirlo en A</span></div><div id="ft044TowerLadder" class="ft044-ladder"></div></aside>
    </div>
    <div id="ft044TowerDecisionBar" class="pg-decision-bar ft044-decision-bar" hidden>
      <button type="button" class="pg-decision extreme" data-ft044-choice="extreme-a"><span>🥵</span><strong>A domina</strong><kbd>Q</kbd></button>
      <button type="button" class="pg-decision strong" data-ft044-choice="strong-a"><span>🔥</span><strong>A muchísimo</strong><kbd>W</kbd></button>
      <button type="button" class="pg-decision" data-ft044-choice="a"><span>❤️</span><strong>Prefiero A</strong><kbd>E</kbd></button>
      <button type="button" class="pg-decision slight" data-ft044-choice="slight-a"><span>👈</span><strong>Me inclino por A</strong><kbd>R / ←</kbd></button>
      <button type="button" class="pg-decision tie" data-ft044-choice="tie"><span>🤝</span><strong>Empate</strong><kbd>Espacio / ↓</kbd></button>
      <button type="button" class="pg-decision slight" data-ft044-choice="slight-b"><span>👉</span><strong>Me inclino por rival</strong><kbd>U / →</kbd></button>
      <button type="button" class="pg-decision" data-ft044-choice="b"><span>❤️</span><strong>Prefiero rival</strong><kbd>I</kbd></button>
      <button type="button" class="pg-decision strong" data-ft044-choice="strong-b"><span>🔥</span><strong>Rival muchísimo</strong><kbd>O</kbd></button>
      <button type="button" class="pg-decision extreme" data-ft044-choice="extreme-b"><span>🥵</span><strong>Rival domina</strong><kbd>P</kbd></button>
    </div>
    <div class="ft044-shortcuts"><span><kbd>Q W E R</kbd> lado A</span><span><kbd>U I O P</kbd> rival</span><span><kbd>← / →</kbd> inclinación</span><span><kbd>Espacio / ↓</kbd> empate</span><span><kbd>B</kbd> deshacer</span></div>
    <div class="ft044-confirm-row"><div class="muted">La confirmación se habilita cuando la Torre comprueba la zona y sus vecinos inmediatos.</div><div><button id="ft044TowerKeepChecking" class="btn secondary" type="button" disabled>Seguir comprobando</button> <button id="ft044TowerConfirm" class="btn" type="button" disabled>Confirmar posición</button></div></div>
  </section>`);
}

function ft044Bind(){
  document.querySelector('#ft044TowerOpen')?.addEventListener('click',ft044ShowTower);document.querySelector('#ft044TowerBack')?.addEventListener('click',ft044HideTower);
  document.querySelector('#ft044TowerUndoChoice')?.addEventListener('click',ft044UndoDecision);document.querySelector('#ft044TowerCancel')?.addEventListener('click',ft044CancelRun);
  document.querySelector('#ft044TowerConfirm')?.addEventListener('click',ft044ConfirmPlacement);document.querySelector('#ft044TowerKeepChecking')?.addEventListener('click',ft044KeepChecking);
  document.querySelector('#ft044TowerCrossTiers')?.addEventListener('change',e=>ft044SetCrossTiers(e.target.checked));
  document.querySelector('#ft044TowerSearch')?.addEventListener('input',e=>{ft044SearchQuery=e.target.value;ft044RenderSearch();});
  document.querySelector('#ft044TowerPanel')?.addEventListener('click',e=>{const c=e.target.closest('[data-ft044-choice]');if(c){ft044Answer(c.dataset.ft044Choice);return;}const p=e.target.closest('[data-ft044-pick]');if(p)ft044PickFighter(p.dataset.ft044Pick);});
  window.addEventListener('keydown',ft044Keyboard,true);
}

function ft044InstallModePatch(){
  if(!ft044BaseSwitchMode||ft030SwitchMode?.ft044Wrapped)return;
  const wrapped=function(mode){ft044BaseSwitchMode(mode);if(mode==='preference'&&ft044TowerOpen){document.querySelector('#pgSetupPanel').hidden=true;document.querySelector('#pgGamePanel').hidden=true;document.querySelector('#ft044TowerPanel').hidden=false;ft044RenderTower();}else if(mode!=='preference'){const p=document.querySelector('#ft044TowerPanel');if(p)p.hidden=true;}};
  wrapped.ft044Wrapped=true;ft030SwitchMode=wrapped;
}

function ft044NormalizeVersion(){if(!state?.project)return;state.project.settings ||= {};ft044TowerRoot();try{ft030SaveQueued?.();}catch(_){} }
function ft044Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft030MainTiers!=='function'||typeof ft030PersistNow!=='function'){
    if(attempt<200)setTimeout(()=>ft044Init(attempt+1),100);return;
  }
  ft044InjectUi();ft044Bind();ft044InstallModePatch();ft044NormalizeVersion();
  console.info('[Furry Tier Maker v0.4.4] Torre / Ubicar personaje active:',FT044_ENGINE);
}

ft044Init();
