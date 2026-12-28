// Furry Tier Maker v0.4.9a
// Preference Games foundation: safe lobby + A/B naming + temporary shared-session API.
// IMPORTANT: this patch intentionally does NOT change the A/B matchmaking/ranking engine.

const FT049A_VERSION='0.5.1';
const FT049A_ENGINE='preference-games-foundation-v1';
let ft049aSharedSession=null;
let ft049aBaseSwitchMode=null;

function ft049aClone(value){
  try{return structuredClone(value);}catch(_){return JSON.parse(JSON.stringify(value));}
}
function ft049aNow(){return new Date().toISOString();}
function ft049aId(){return `pgs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;}
function ft049aModeName(mode){
  return mode==='recalibrate'?'Recalibrar':mode==='validate'?'Long Range':mode==='boundary'?'Tier Fight':'Ordenar';
}

// ---------------------------------------------------------------------------
// Shared session foundation for future minigames.
// This data is deliberately memory-only. It is NOT stored in state.project and
// disappears on reload/new session, preventing old evidence from freezing a
// character in future sessions.
// ---------------------------------------------------------------------------
const FTPreferenceSession={
  version:1,
  persistent:false,
  begin(options={}){
    ft049aSharedSession={
      id:ft049aId(),
      engine:FT049A_ENGINE,
      source:String(options.source||'manual'),
      startedAt:ft049aNow(),updatedAt:ft049aNow(),
      baseOrder:Array.isArray(options.baseOrder)?options.baseOrder.map(String):[],
      scopeIds:Array.isArray(options.scopeIds)?options.scopeIds.map(String):[],
      events:[],meta:options.meta&&typeof options.meta==='object'?ft049aClone(options.meta):{}
    };
    return this.snapshot();
  },
  ensure(options={}){return ft049aSharedSession||this.begin(options)&&ft049aSharedSession;},
  record(event={}){
    if(!ft049aSharedSession)this.begin({source:event.source||'unknown'});
    const aId=event.aId!=null?String(event.aId):null,bId=event.bId!=null?String(event.bId):null;
    if(!aId||!bId||aId===bId)return null;
    const relation=event.relation==='tie'?'tie':'preference';
    let winnerId=event.winnerId!=null?String(event.winnerId):null;
    let loserId=event.loserId!=null?String(event.loserId):null;
    if(relation==='preference'&&(!winnerId||!loserId))return null;
    const row={
      id:`e${ft049aSharedSession.events.length+1}`,
      at:ft049aNow(),source:String(event.source||ft049aSharedSession.source||'unknown'),
      aId,bId,relation,
      winnerId:relation==='preference'?winnerId:null,
      loserId:relation==='preference'?loserId:null,
      strength:['slight','normal','strong','extreme'].includes(event.strength)?event.strength:(relation==='tie'?'tie':'normal'),
      context:event.context&&typeof event.context==='object'?ft049aClone(event.context):null
    };
    ft049aSharedSession.events.push(row);ft049aSharedSession.updatedAt=ft049aNow();return ft049aClone(row);
  },
  undo(){
    if(!ft049aSharedSession?.events?.length)return null;
    const row=ft049aSharedSession.events.pop();ft049aSharedSession.updatedAt=ft049aNow();return ft049aClone(row);
  },
  reset(){
    if(!ft049aSharedSession)return null;
    ft049aSharedSession.events=[];ft049aSharedSession.updatedAt=ft049aNow();return this.snapshot();
  },
  clear(){ft049aSharedSession=null;return null;},
  snapshot(){return ft049aSharedSession?ft049aClone(ft049aSharedSession):null;},
  get active(){return !!ft049aSharedSession;},
  get eventCount(){return ft049aSharedSession?.events?.length||0;}
};
globalThis.FTPreferenceSession=FTPreferenceSession;

function ft049aInjectStyle(){
  if(document.querySelector('#ft049aStyle'))return;
  const style=document.createElement('style');style.id='ft049aStyle';style.textContent=`
    .ft049a-hub{display:flex;flex-direction:column;gap:18px}
    .ft049a-hub[hidden]{display:none!important}
    .ft049a-hub-hero{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;padding:24px;border:1px solid var(--line,#303341);border-radius:18px;background:linear-gradient(135deg,rgba(139,92,246,.12),rgba(59,130,246,.05))}
    .ft049a-hub-hero h1{margin:6px 0 8px;font-size:clamp(26px,3vw,42px)}
    .ft049a-hub-hero p{margin:0;max-width:760px;color:var(--muted,#a6a8b3);line-height:1.5}
    .ft049a-version-badge{white-space:nowrap;padding:8px 11px;border-radius:999px;border:1px solid rgba(139,92,246,.35);background:rgba(139,92,246,.10);font-size:12px;font-weight:800}
    .ft049a-game-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .ft049a-game-card{display:flex;flex-direction:column;min-height:190px;padding:18px;border:1px solid var(--line,#303341);border-radius:16px;background:var(--panel,#171821);box-shadow:0 10px 28px rgba(0,0,0,.12)}
    .ft049a-game-card.primary{border-color:rgba(139,92,246,.46);background:linear-gradient(180deg,rgba(139,92,246,.10),var(--panel,#171821) 55%)}
    .ft049a-game-card.soon{opacity:.66}
    .ft049a-game-card-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
    .ft049a-game-icon{font-size:25px}.ft049a-game-tag{font-size:10px;letter-spacing:.08em;font-weight:900;text-transform:uppercase;padding:5px 8px;border-radius:999px;background:rgba(255,255,255,.07)}
    .ft049a-game-card h2{margin:0 0 7px;font-size:19px}.ft049a-game-card p{margin:0;color:var(--muted,#a6a8b3);line-height:1.45;font-size:13px}
    .ft049a-game-status{min-height:18px;margin-top:9px;font-size:12px;color:var(--muted,#a6a8b3)}
    .ft049a-game-actions{display:flex;gap:8px;align-items:center;margin-top:auto;padding-top:14px;flex-wrap:wrap}
    .ft049a-back-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
    .ft049a-foundation-note{padding:13px 15px;border:1px dashed rgba(139,92,246,.38);border-radius:13px;color:var(--muted,#a6a8b3);font-size:13px}
    #pgSetupPanel .ft044-tower-entry{display:none!important}
    @media(max-width:980px){.ft049a-game-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:620px){.ft049a-game-grid{grid-template-columns:1fr}.ft049a-hub-hero{flex-direction:column}.ft049a-game-card{min-height:165px}}
  `;document.head.append(style);
}

function ft049aInjectHub(){
  if(document.querySelector('#ft049aPreferenceHub'))return;
  const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;
  shell.insertAdjacentHTML('afterbegin',`<section id="ft049aPreferenceHub" class="ft049a-hub" hidden>
    <div class="ft049a-hub-hero">
      <div><span class="pg-kicker">PREFERENCE GAMES</span><h1>¿Cómo quieres ordenar hoy?</h1><p>Cada minijuego atacará el ranking de una forma distinta. v0.5.1 r2 mantiene A/B y Torre y añade Pivot Rush como primer minijuego nuevo de la rama v0.5.x.</p></div>
      <span class="ft049a-version-badge">v0.5.1 r2 · Pivot Rush</span>
    </div>
    <div class="ft049a-game-grid">
      <article class="ft049a-game-card primary"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">⚔️</span><span class="ft049a-game-tag">Disponible</span></div><h2>A/B</h2><p>El juego clásico de comparaciones. Incluye Ordenar, Recalibrar, Long Range y Tier Fight, con tus intensidades 🥵 🔥 ❤️ y empate.</p><div id="ft049aABStatus" class="ft049a-game-status">Sin sesión activa.</div><div class="ft049a-game-actions"><button class="btn" type="button" data-ft049a-open="ab">Abrir A/B</button><button id="ft049aABResume" class="btn secondary" type="button" data-ft049a-open="ab-resume" hidden>Continuar sesión</button></div></article>
      <article class="ft049a-game-card primary"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">🗼</span><span class="ft049a-game-tag">Disponible</span></div><h2>Torre</h2><p>Ubica un personaje concreto dentro del ranking. Se conserva como herramienta independiente y no entra automáticamente en el futuro Mix.</p><div class="ft049a-game-status">La lógica actual no cambia.</div><div class="ft049a-game-actions"><button class="btn" type="button" data-ft049a-open="tower">Abrir Torre</button></div></article>
      <article class="ft049a-game-card soon"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">🎯</span><span class="ft049a-game-tag">v0.5.1</span></div><h2>Pivot Rush</h2><p>Un pivote divide muchos personajes en mejores, similares y peores. Será el primer minijuego nuevo.</p><div class="ft049a-game-actions"><button class="btn secondary" type="button" disabled>Próximamente</button></div></article>
      <article class="ft049a-game-card soon"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">🧩</span><span class="ft049a-game-tag">Próximamente</span></div><h2>Mesa</h2><p>Ordena pequeños grupos visualmente y, más adelante, permite recorrer bloques de forma continua.</p><div class="ft049a-game-actions"><button class="btn secondary" type="button" disabled>Próximamente</button></div></article>
      <article class="ft049a-game-card soon"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">↕️</span><span class="ft049a-game-tag">Próximamente</span></div><h2>Mejor / Peor</h2><p>Elige los extremos de un grupo pequeño para obtener mucha información con muy pocas decisiones.</p><div class="ft049a-game-actions"><button class="btn secondary" type="button" disabled>Próximamente</button></div></article>
      <article class="ft049a-game-card soon"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">🔀</span><span class="ft049a-game-tag">Próximamente</span></div><h2>Pulido Final</h2><p>Fusionará dos bloques que ya estén ordenados sin obligarte a empezar de cero.</p><div class="ft049a-game-actions"><button class="btn secondary" type="button" disabled>Próximamente</button></div></article>
    </div>
    <div class="ft049a-foundation-note"><strong>Plan:</strong> la rama <strong>v0.5.x</strong> añadirá los minijuegos uno por uno. <strong>v0.6.0</strong> será la primera versión con Mix completo.</div>
  </section>`);

  const setup=document.querySelector('#pgSetupPanel');
  if(setup&&!setup.querySelector('.ft049a-back-row'))setup.insertAdjacentHTML('afterbegin','<div class="ft049a-back-row"><button class="btn secondary" type="button" data-ft049a-home>← Preference Games</button><span class="muted">A/B · configuración</span></div>');
  const game=document.querySelector('#pgGamePanel');
  if(game&&!game.querySelector('.ft049a-back-row'))game.insertAdjacentHTML('afterbegin','<div class="ft049a-back-row"><button class="btn secondary" type="button" data-ft049a-home>← Preference Games</button><span class="muted">A/B · sesión activa</span></div>');
}

function ft049aPatchLabels(){
  const tab=document.querySelector('#preferenceGameTab');if(tab)tab.textContent='Preference Games';
  const kick=document.querySelector('#pgSetupPanel .pg-hero .pg-kicker');if(kick)kick.textContent='A/B';
  const start=document.querySelector('#pgStartBtn');if(start)start.textContent='Comenzar A/B';
  const title=document.querySelector('#pgSessionTitle');if(title&&title.textContent.trim()==='Preference Game')title.textContent='A/B';
  const boundary=document.querySelector('[data-pg-mode="boundary"] strong');if(boundary)boundary.textContent='Tier Fight';
  const boundarySpan=document.querySelector('[data-pg-mode="boundary"] span');if(boundarySpan)boundarySpan.textContent='Últimos de arriba contra primeros de abajo.';
}

function ft049aRefreshHub(){
  const s=typeof ft030EnsurePreferenceGame==='function'?ft030EnsurePreferenceGame()?.session:null;
  const status=document.querySelector('#ft049aABStatus'),resume=document.querySelector('#ft049aABResume');
  if(status)status.textContent=s?`Sesión activa · ${Number(s.decisions||0)} decisiones · ${ft049aModeName(s.gameMode)}`:'Sin sesión activa.';
  if(resume)resume.hidden=!s;
}
function ft049aHideAllPreferenceViews(){
  const ids=['ft049aPreferenceHub','pgSetupPanel','pgGamePanel','ft044TowerPanel'];for(const id of ids){const el=document.getElementById(id);if(el)el.hidden=true;}
}
function ft049aShowHub(){
  ft049aHideAllPreferenceViews();
  try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}
  const hub=document.querySelector('#ft049aPreferenceHub');if(hub)hub.hidden=false;
  ft049aRefreshHub();
}
function ft049aShowABSetup(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(hub)hub.hidden=true;
  const tower=document.querySelector('#ft044TowerPanel');if(tower)tower.hidden=true;
  try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}
  if(typeof ft030ShowSetup==='function')ft030ShowSetup();
}
function ft049aShowABResume(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(hub)hub.hidden=true;
  const tower=document.querySelector('#ft044TowerPanel');if(tower)tower.hidden=true;
  try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}
  if(typeof ft030ShowGame==='function')ft030ShowGame();
}
function ft049aShowTower(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(hub)hub.hidden=true;
  if(typeof ft044ShowTower==='function')ft044ShowTower();
}

function ft049aInstallNavigation(){
  if(typeof ft030SwitchMode==='function'&&!ft030SwitchMode.ft049aWrapped){
    ft049aBaseSwitchMode=ft030SwitchMode;
    const wrapped=function(mode){
      const r=ft049aBaseSwitchMode.apply(this,arguments);
      if(mode==='preference')ft049aShowHub();else{const hub=document.querySelector('#ft049aPreferenceHub');if(hub)hub.hidden=true;}
      return r;
    };
    wrapped.ft049aWrapped=true;ft030SwitchMode=wrapped;
  }
  const workspace=document.querySelector('#preferenceWorkspace');
  if(workspace&&!workspace.dataset.ft049aBound){
    workspace.dataset.ft049aBound='1';
    workspace.addEventListener('click',e=>{
      const home=e.target.closest('[data-ft049a-home]');if(home){e.preventDefault();ft049aShowHub();return;}
      const open=e.target.closest('[data-ft049a-open]');if(!open)return;
      e.preventDefault();
      if(open.dataset.ft049aOpen==='ab')ft049aShowABSetup();
      else if(open.dataset.ft049aOpen==='ab-resume')ft049aShowABResume();
      else if(open.dataset.ft049aOpen==='tower')ft049aShowTower();
    });
  }
  const towerBack=document.querySelector('#ft044TowerBack');
  if(towerBack&&!towerBack.dataset.ft049aBound){towerBack.dataset.ft049aBound='1';towerBack.addEventListener('click',()=>setTimeout(ft049aShowHub,0));}
}

function ft049aInstallTextPatches(){
  if(typeof ft030UpdateSetupHint==='function'&&!ft030UpdateSetupHint.ft049aWrapped){
    const base=ft030UpdateSetupHint;
    const wrapped=function(){const r=base.apply(this,arguments);if(typeof ft030GameMode!=='undefined'&&ft030GameMode==='boundary'){const h=document.querySelector('#pgSetupHint');if(h)h.textContent='Tier Fight enfrenta la parte baja del tier superior contra la parte alta del inferior.';}return r;};
    wrapped.ft049aWrapped=true;ft030UpdateSetupHint=wrapped;
  }
  if(typeof ft030RenderGame==='function'&&!ft030RenderGame.ft049aWrapped){
    const base=ft030RenderGame;
    const wrapped=function(){const r=base.apply(this,arguments);const s=typeof ft030EnsurePreferenceGame==='function'?ft030EnsurePreferenceGame()?.session:null;if(s?.gameMode==='boundary'){const t=document.querySelector('#pgSessionTitle');if(t)t.textContent='Tier Fight';}return r;};
    wrapped.ft049aWrapped=true;ft030RenderGame=wrapped;
  }
}

function ft049aInit(attempt=0){
  if(typeof state==='undefined'||!state?.project||typeof ft030SwitchMode!=='function'||!document.querySelector('#preferenceWorkspace')){
    if(attempt<200)setTimeout(()=>ft049aInit(attempt+1),75);return;
  }
  ft049aInjectStyle();ft049aInjectHub();ft049aPatchLabels();ft049aInstallTextPatches();ft049aInstallNavigation();
  try{ft030SaveQueued?.();}catch(_){}
  console.info('[Furry Tier Maker v0.5.0] Preference Games foundation active:',FT049A_ENGINE);
}
ft049aInit();


// Furry Tier Maker v0.5.0 — stabilization baseline before the 0.5.x minigame cycle.
// No new minigames in this build. This patch focuses on:
// - one-click collapse/expand for the Tier List side panel;
// - Tower back navigation to Preference Games;
// - Tower search that stays closed until the user actually searches;
// - Long Range freshness/exhaustion so Deep sessions do not recycle the same
//   characters/pairs merely to hit an artificial decision target.

const FT050_VERSION='0.5.1';
const FT050_ENGINE='stabilization-panel-tower-longrange-v1';
const ft050BaseChoosePair=typeof ft030ChoosePair==='function'?ft030ChoosePair:null;
const ft050BaseAnswer=typeof ft030Answer==='function'?ft030Answer:null;
const ft050BaseOpenResult=typeof ft030OpenResult==='function'?ft030OpenResult:null;
const ft050BaseTowerPick=typeof ft044PickFighter==='function'?ft044PickFighter:null;
const ft050BaseTowerHide=typeof ft044HideTower==='function'?ft044HideTower:null;

function ft050SaveSoon(){
  try{if(typeof queueSave==='function')queueSave();else if(typeof ft030SaveQueued==='function')ft030SaveQueued();}catch(_){}
}
function ft050Toast(msg){
  try{if(typeof ft030Toast==='function')ft030Toast(msg);else if(typeof toast==='function')toast(msg);else console.info(msg);}catch(_){console.info(msg);}
}

// ---------------------------------------------------------------------------
// 1) Tier List side panel: visibility and position are separate states.
//    The toolbar button becomes Contraer panel <-> Expandir panel in one click.
// ---------------------------------------------------------------------------
function ft050TowerHome(){
  try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}
  const panel=document.querySelector('#ft044TowerPanel');if(panel)panel.hidden=true;
  if(typeof ft049aShowHub==='function')ft049aShowHub();
  else if(typeof ft030ShowSetup==='function')ft030ShowSetup();
}
function ft050InstallTowerBack(){
  if(document.documentElement.dataset.ft050TowerBackBound)return;
  document.documentElement.dataset.ft050TowerBackBound='1';
  // Capture at document level so the legacy Tower click handler never gets a
  // chance to redirect to the old A/B setup first.
  document.addEventListener('click',e=>{
    if(!e.target.closest?.('#ft044TowerBack'))return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();ft050TowerHome();
  },true);
  if(ft050BaseTowerHide){
    ft044HideTower=function(){ft050TowerHome();};
  }
}

// ---------------------------------------------------------------------------
// 3) Tower search: empty search means empty dropdown, not characters #1–40.
//    Require two characters, show at most 20 results, clear after choosing A.
// ---------------------------------------------------------------------------
function ft050TowerQuery(){
  const input=document.querySelector('#ft044TowerSearch');
  return String(input?.value??(typeof ft044SearchQuery!=='undefined'?ft044SearchQuery:'')).trim();
}
function ft050TowerHideSearchResults(){
  const box=document.querySelector('#ft044TowerSearchResults');if(!box)return;box.innerHTML='';box.hidden=true;
}
function ft050InstallTowerSearch(){
  if(typeof ft044SearchResults==='function'){
    ft044SearchResults=function(query){
      const q=String(query||'').trim().toLowerCase();if(q.length<2)return [];
      const ids=typeof ft044MainOrder==='function'?ft044MainOrder():[];
      const arr=ids.filter(id=>`${ft044Name(id)} ${ft044Franchise(id)}`.toLowerCase().includes(q));
      return arr.slice(0,20);
    };
  }
  if(typeof ft044RenderSearch==='function'){
    ft044RenderSearch=function(){
      const box=document.querySelector('#ft044TowerSearchResults'),input=document.querySelector('#ft044TowerSearch');if(!box)return;
      const s=ft044TowerRoot?.()?.session;
      if(s?.fighterId){
        if(input&&typeof ft044SearchQuery!=='undefined'&&!String(ft044SearchQuery||'').trim())input.value='';
        ft050TowerHideSearchResults();return;
      }
      const q=ft050TowerQuery();
      if(typeof ft044SearchQuery!=='undefined')ft044SearchQuery=q;
      if(q.length<2){
        if(q.length===1){box.hidden=false;box.innerHTML='<div class="ft044-empty-small">Escribe al menos 2 caracteres para buscar.</div>';}
        else ft050TowerHideSearchResults();
        return;
      }
      const ids=ft044SearchResults(q);box.hidden=false;
      box.innerHTML=ids.length?ids.map(id=>`<button type="button" class="ft044-search-result" data-ft044-pick="${ft044Esc(id)}"><img src="${ft044Esc(ft044Media(id))}" alt="" loading="lazy" decoding="async"><span><strong>${ft044Esc(ft044Name(id))}</strong><small>${ft044Esc(ft044Franchise(id))} · #${(ft044GlobalRank(id)||0).toLocaleString()}</small></span></button>`).join(''):'<div class="ft044-empty-small">No encontré coincidencias en los tiers principales.</div>';
    };
  }
  if(ft050BaseTowerPick){
    ft044PickFighter=function(id){
      const r=ft050BaseTowerPick.apply(this,arguments),s=ft044TowerRoot?.()?.session;
      if(s?.fighterId&&String(s.fighterId)===String(id)){
        if(typeof ft044SearchQuery!=='undefined')ft044SearchQuery='';
        const input=document.querySelector('#ft044TowerSearch');if(input)input.value='';
        ft050TowerHideSearchResults();
      }
      return r;
    };
  }
  const input=document.querySelector('#ft044TowerSearch');
  if(input&&!input.dataset.ft050SearchBound){
    input.dataset.ft050SearchBound='1';
    input.addEventListener('focus',()=>{if(ft050TowerQuery().length>=2)ft044RenderSearch?.();});
    input.addEventListener('keydown',e=>{if(e.key==='Escape'){input.value='';if(typeof ft044SearchQuery!=='undefined')ft044SearchQuery='';ft050TowerHideSearchResults();input.blur();}});
  }
  document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('.ft044-search'))ft050TowerHideSearchResults();},true);
  ft044RenderSearch?.();
}

// ---------------------------------------------------------------------------
// 4) Long Range freshness.
//    Existing v0.4.x scoring remains authoritative. v0.5.0 only intervenes when
//    the selected pair is being recycled or the same characters just appeared.
// ---------------------------------------------------------------------------
function ft050LocalPairCount(session,a,b){
  try{return typeof ft039SessionPairCount==='function'?Number(ft039SessionPairCount(session,a,b)||0):0;}catch(_){return 0;}
}
function ft050RecentCharacterSet(session,windowSize=2){
  const out=new Set(),history=Array.isArray(session?.history)?session.history:[];
  for(const h of history.slice(-windowSize)){if(h?.a)out.add(String(h.a));if(h?.b)out.add(String(h.b));}
  return out;
}
function ft050PairContainsRecent(pair,recent){return !!pair?.some(id=>recent.has(String(id)));}
function ft050NeedsReview(session,id){try{return typeof ft040NeedsReview==='function'&&ft040NeedsReview(session,id);}catch(_){return false;}}
function ft050RepeatJustified(session,a,b){
  const count=ft050LocalPairCount(session,a,b);if(count<=0||count>=2)return false;
  try{
    const m=typeof ft040EvidenceMetrics==='function'?ft040EvidenceMetrics(session,a,b):null;
    if(m?.contradiction)return true;
    if((Number(m?.ties)||0)>0&&Number(m?.certainty||0)<.5)return true;
  }catch(_){}
  return ft050NeedsReview(session,a)||ft050NeedsReview(session,b);
}
function ft050PairScore(session,a,b,{gap=1,tierGap=0}={}){
  const ca=Number(session?.sessionCounts?.[a]||0),cb=Number(session?.sessionCounts?.[b]||0);
  let score=Math.max(0,4-ca)+Math.max(0,4-cb);
  if(ca===0)score+=1.1;if(cb===0)score+=1.1;
  if(ft050NeedsReview(session,a))score+=.75;if(ft050NeedsReview(session,b))score+=.75;
  if(tierGap===2)score+=.55;else if(tierGap===1)score+=.25;
  score-=Math.max(0,gap-1)*.12;
  return score+Math.random()*.08;
}
function ft050FreshLocalPair(session,maxGap,avoidRecent=true){
  const candidate=new Set((session.candidateIds||[]).map(String)),order=(session.localOrder||[]).map(String).filter(id=>candidate.has(id));
  const recent=avoidRecent?ft050RecentCharacterSet(session,2):new Set();let best=null,bestScore=-Infinity;
  for(let i=0;i<order.length-1;i++)for(let g=1;g<=maxGap&&i+g<order.length;g++){
    const a=order[i],b=order[i+g];if(ft050LocalPairCount(session,a,b)>0)continue;
    if(avoidRecent&&ft050PairContainsRecent([a,b],recent))continue;
    const score=ft050PairScore(session,a,b,{gap:g});if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}
function ft050FreshCrossTierPair(session,avoidRecent=true){
  const tierMap=typeof ft043ProvisionalTierMap==='function'?ft043ProvisionalTierMap(session):ft030CandidateTierMap(session);
  const tierIds=session.tierIds||[],idx=new Map(tierIds.map((id,i)=>[id,i])),buckets=tierIds.map(()=>[]),candidate=new Set((session.candidateIds||[]).map(String));
  const order=(session.localOrder||session.candidateIds||[]).map(String).filter(id=>candidate.has(id));
  for(const id of order){const i=idx.get(tierMap.get(id));if(i!=null)buckets[i].push(id);}
  const recent=avoidRecent?ft050RecentCharacterSet(session,2):new Set();let best=null,bestScore=-Infinity;
  for(let i=0;i<buckets.length;i++)for(const hop of [1,2]){
    const j=i+hop;if(j>=buckets.length)continue;
    const left=typeof ft030Sample==='function'?ft030Sample(buckets[i],Math.min(40,buckets[i].length)):buckets[i].slice(0,40);
    const right=typeof ft030Sample==='function'?ft030Sample(buckets[j],Math.min(40,buckets[j].length)):buckets[j].slice(0,40);
    for(const a of left)for(const b of right){
      if(ft050LocalPairCount(session,a,b)>0)continue;
      if(avoidRecent&&ft050PairContainsRecent([a,b],recent))continue;
      const score=ft050PairScore(session,a,b,{tierGap:hop});if(score>bestScore){bestScore=score;best=[a,b];}
    }
  }
  return best;
}
function ft050FreshValidatePair(session,avoidRecent=true){
  const level=typeof ft040DecisionLevel==='function'?ft040DecisionLevel(session):ft030PhaseFor(session);
  if(level==='binary')return ft050FreshLocalPair(session,1,avoidRecent);
  if(level==='three')return ft050FreshLocalPair(session,3,avoidRecent);
  return ft050FreshCrossTierPair(session,avoidRecent);
}
function ft050FindJustifiedRepeat(session,avoidRecent=true){
  const order=(session.localOrder||[]).map(String),recent=avoidRecent?ft050RecentCharacterSet(session,2):new Set();
  const level=typeof ft040DecisionLevel==='function'?ft040DecisionLevel(session):ft030PhaseFor(session);
  // During broad Long Range, an intentional cross-tier recheck must come from
  // the proven legacy matcher itself. This fallback is reserved for the late
  // local audit stages, where adjacency is the intended semantics.
  if(!['three','binary'].includes(level))return null;
  const maxGap=level==='binary'?1:3;
  let best=null,bestScore=-Infinity;
  for(let i=0;i<order.length-1;i++)for(let g=1;g<=maxGap&&i+g<order.length;g++){
    const a=order[i],b=order[i+g];if(!ft050RepeatJustified(session,a,b))continue;
    if(avoidRecent&&ft050PairContainsRecent([a,b],recent))continue;
    const score=ft050PairScore(session,a,b,{gap:g})+2;if(score>bestScore){bestScore=score;best=[a,b];}
  }
  return best;
}
function ft050MarkCoverageExhausted(session){
  if(!session)return;session.ft050CoverageExhausted=true;session.ft050CoverageExhaustedAt=Number(session.decisions)||0;session.ft050OriginalTargetDecisions ||= Number(session.targetDecisions)||0;
}
function ft050ClearCoverageExhausted(session){
  if(!session)return;session.ft050CoverageExhausted=false;delete session.ft050CoverageExhaustedAt;
}
function ft050InstallLongRangeFreshness(){
  if(!ft050BaseChoosePair)return;
  ft030ChoosePair=function(session){
    const pair=ft050BaseChoosePair.apply(this,arguments);
    if(session?.gameMode!=='validate')return pair;
    ft050ClearCoverageExhausted(session);
    const recent=ft050RecentCharacterSet(session,2),n=session.candidateIds?.length||0;
    const repeated=pair?ft050LocalPairCount(session,pair[0],pair[1])>0:false;
    const tooSoon=pair&&n>=10&&ft050PairContainsRecent(pair,recent);

    // The old matcher is still first choice when it is fresh and does not keep
    // the same faces on screen in consecutive rounds.
    if(pair&&!repeated&&!tooSoon)return pair;

    // Fresh unseen pairs have absolute priority. First let recent characters rest;
    // if the pool is tight, relax only that rest rule, never the unseen rule.
    const fresh=ft050FreshValidatePair(session,true)||ft050FreshValidatePair(session,false);
    if(fresh)return fresh;

    // A deliberate recheck is allowed once for contradictions/uncertain movers.
    if(pair&&ft050RepeatJustified(session,pair[0],pair[1])&&!tooSoon)return pair;
    const review=ft050FindJustifiedRepeat(session,true)||ft050FindJustifiedRepeat(session,false);
    if(review)return review;

    // No informative work remains for the current Long Range stage. Do not pad a
    // Deep session with recycled fights just to reach its theoretical counter.
    ft050MarkCoverageExhausted(session);return null;
  };

  if(ft050BaseAnswer){
    ft030Answer=function(choice){
      const s=ft030EnsurePreferenceGame?.()?.session,before=Number(s?.decisions)||0;
      const r=ft050BaseAnswer.apply(this,arguments);
      if(s?.gameMode==='validate'&&Number(s.decisions)>before&&s.ft050CoverageExhausted&&Number(s.decisions)<Number(s.targetDecisions||0)){
        setTimeout(()=>{if(ft030EnsurePreferenceGame?.()?.session===s&&!document.querySelector('#pgResultDialog')?.open)ft030OpenResult();},190);
      }
      return r;
    };
  }

  if(ft050BaseOpenResult){
    ft030OpenResult=function(){
      const s=ft030EnsurePreferenceGame?.()?.session,r=ft050BaseOpenResult.apply(this,arguments);
      if(s?.gameMode==='validate'&&s.ft050CoverageExhausted){
        const subtitle=document.querySelector('#pgResultSubtitle');
        if(subtitle)subtitle.textContent=`${Number(s.decisions||0)} decisiones · cobertura útil completada antes de ${Number(s.targetDecisions||0)} previstas`;
        const keep=document.querySelector('#pgKeepPlayingBtn');
        if(keep){keep.disabled=true;keep.textContent='Sin comparaciones nuevas';keep.title='Long Range ya agotó las comparaciones nuevas/relevantes de esta etapa.';}
      }else{
        const keep=document.querySelector('#pgKeepPlayingBtn');if(keep){keep.disabled=false;keep.textContent='Seguir jugando';keep.removeAttribute('title');}
      }
      return r;
    };
  }
}

// ---------------------------------------------------------------------------
// 5) Version/UI plan: v0.5.x adds minigames one at a time; v0.6.0 is Mix.
// ---------------------------------------------------------------------------
function ft050PatchVersionAndPlan(){
  const sub=document.querySelector('.brand-sub');if(sub)sub.textContent='v0.5.1 r2 · local';
  const badge=document.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.1 r2 · Pivot Rush';
  const hero=document.querySelector('#ft049aPreferenceHub .ft049a-hub-hero p');if(hero)hero.textContent='Preference Games reúne los minijuegos de ranking. v0.5.1 r2 mantiene estable A/B, corrige Torre y pule Pivot Rush.';
  const pivotTag=document.querySelector('#ft049aPreferenceHub .ft049a-game-card.soon .ft049a-game-tag');if(pivotTag)pivotTag.textContent='v0.5.1';
  const note=document.querySelector('#ft049aPreferenceHub .ft049a-foundation-note');if(note)note.innerHTML='<strong>Plan:</strong> la rama <strong>v0.5.x</strong> añadirá los minijuegos uno por uno. <strong>v0.6.0</strong> será la primera versión con Mix completo.';
  
}
function ft050InstallVersionPersistence(){
  // v049a is already the outer persistence wrapper in this build. Updating its
  // version constant in the source package plus the server normalization keeps
  // disk and UI aligned; this hook keeps runtime state aligned too.
  try{ft050SaveSoon();}catch(_){}
}

function ft050Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#workspace')||typeof ft030ChoosePair!=='function'){
    if(attempt<220)setTimeout(()=>ft050Init(attempt+1),75);return;
  }
  ft050InstallTowerBack();ft050InstallTowerSearch();ft050InstallLongRangeFreshness();ft050PatchVersionAndPlan();ft050InstallVersionPersistence();
  console.info('[Furry Tier Maker v0.5.0] stabilization active:',FT050_ENGINE);
}
ft050Init();
