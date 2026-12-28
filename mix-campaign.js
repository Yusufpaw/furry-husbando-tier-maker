// Furry Tier Maker v0.5.5 — Mix experimental (single tier) + Pulido Final naming.
// Mix memory is deliberately runtime-only: it is keyed to a server run id that
// changes every time start.bat starts Node. A new start.bat therefore starts a
// fresh Mix director memory. The Tier List itself is still persisted normally.

const FT055_VERSION='0.5.5 r1';
const FT055_SCHEMA=1;


let ft055Open=false;
let ft055RunId=null;
let ft055Runtime=null;

function ft055Now(){return new Date().toISOString();}
function ft055Esc(v=''){return typeof ft030Esc==='function'?ft030Esc(v):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function ft055Toast(msg){if(typeof ft030Toast==='function')ft030Toast(msg);else console.log(msg);}
function ft055Tiers(){return typeof ft030MainTiers==='function'?ft030MainTiers():(typeof ft030MainTiers==='function'?ft030MainTiers():[]);}
function ft055Tier(id){return ft055Tiers().find(t=>String(t.id)===String(id))||null;}
function ft055Name(id){return typeof gameName==='function'?gameName(id):String(id);}
function ft055Media(id){return typeof gameMedia==='function'?gameMedia(id):'';}
function ft055Franchise(id){return typeof gameFranchise==='function'?gameFranchise(id):'';}
function ft055TierIds(id){return (state?.project?.tierContents?.[id]||[]).map(String);}
function ft055Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}
function ft055EqualOrder(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>String(x)===String(b[i]));}
function ft055ReplaceRelative(order,memberIds,newOrder){
  if(typeof ft052ReplaceRelative==='function')return ft052ReplaceRelative(order,memberIds,newOrder);
  const members=new Set((memberIds||[]).map(String)),next=[...(order||[]).map(String)],positions=[];
  for(let i=0;i<next.length;i++)if(members.has(next[i]))positions.push(i);
  if(positions.length!==(newOrder||[]).length)return next;
  positions.forEach((p,i)=>{next[p]=String(newOrder[i]);});return next;
}
function ft055StorageKey(){return ft055RunId?`ft055-mix:${ft055RunId}`:null;}
function ft055SaveRuntime(){if(publicPreview&&ft055Runtime&&state.project){state.project.mixRuntime=ft055Runtime;queueSave();return}const key=ft055StorageKey();if(!key||!ft055Runtime)return;try{sessionStorage.setItem(key,JSON.stringify(ft055Runtime));sessionStorage.setItem('ft055-active-run',ft055RunId);}catch(_){}}
function ft055LoadRuntime(){if(publicPreview)return state.project.mixRuntime||null;
  const key=ft055StorageKey();if(!key)return null;
  try{const raw=sessionStorage.getItem(key);if(!raw)return null;const v=JSON.parse(raw);return v&&v.schemaVersion===FT055_SCHEMA?v:null;}catch(_){return null;}
}
function ft055ClearRuntime(){if(publicPreview){const changed=!!state.project.mixRuntime;delete state.project.mixRuntime;ft055Runtime=null;if(changed)queueSave();return}const key=ft055StorageKey();try{if(key)sessionStorage.removeItem(key);}catch(_){}ft055Runtime=null;}
function ft055NewRuntime(tierId){
  const tier=ft055Tier(tierId),ids=ft055TierIds(tierId);if(!tier||ids.length<5)return null;
  return {schemaVersion:FT055_SCHEMA,runId:ft055RunId,tierId:String(tierId),tierName:tier.name||tier.id,startedAt:ft055Now(),updatedAt:ft055Now(),roundsCompleted:0,history:[],coverage:{},recentGames:[],currentPlan:null};
}

async function ft055GetRunId(){
  try{const j=await projectStore.runtime();return String(j.runId||'');}catch(err){console.warn('[v0.5.5] runtime id fallback',err);return `browser-${performance.timeOrigin||Date.now()}`;}
}
function ft055CleanStaleMixSessions(){
  const roots=[typeof ft051Root==='function'?ft051Root():null,typeof ft052Root==='function'?ft052Root():null,typeof ft053Root==='function'?ft053Root():null,typeof ft054Root==='function'?ft054Root():null];let changed=false;
  for(const root of roots){const s=root?.session;if(s?.mixScope&&String(s.mixScope.runId||'')!==String(ft055RunId||'')){root.session=null;changed=true;}}
  if(changed){try{if(typeof queueSave==='function')queueSave();}catch(_){}}
}

function ft055InjectStyle(){
  if(document.querySelector('#ft055Style'))return;const style=document.createElement('style');style.id='ft055Style';style.textContent=`
    .ft055-panel{display:flex;flex-direction:column;gap:14px;padding:18px 22px;border:1px solid var(--border);border-radius:18px;background:rgba(20,22,28,.96);box-shadow:0 18px 55px rgba(0,0,0,.28)}.ft055-panel[hidden]{display:none!important}
    .ft055-topbar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.ft055-topbar>div:first-child{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.ft055-actions{display:flex;gap:7px;flex-wrap:wrap}
    .ft055-note{padding:10px 12px;border:1px solid #4a4130;border-radius:10px;background:#1d1a12;color:#d4cbb6;font-size:10px;line-height:1.55}.ft055-note strong{color:#fff}
    .ft055-setup{display:grid;grid-template-columns:minmax(260px,1fr) auto;gap:12px;align-items:end;padding:16px;border:1px solid #303641;border-radius:14px;background:#0f1217}.ft055-setup label{display:grid;gap:6px;font-size:11px;color:var(--muted)}.ft055-setup select{width:100%;padding:10px 11px;border:1px solid #383f4a;border-radius:10px;background:#0b0e13;color:var(--text)}
    .ft055-runtime{padding:9px 12px;border:1px solid #30405a;border-radius:10px;background:#111823;color:#b8c6db;font-size:10px;line-height:1.45}.ft055-runtime code{color:#ddd}
    .ft055-dashboard{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:14px}.ft055-main{display:grid;gap:12px}.ft055-side{display:grid;align-content:start;gap:10px}
    .ft055-card{border:1px solid #303641;border-radius:15px;background:#0f1217;padding:15px}.ft055-card h3{margin:0 0 5px;font-size:16px}.ft055-card p{margin:0;color:var(--muted);font-size:10px;line-height:1.5}
    .ft055-plan-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.ft055-game-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border:1px solid #564a75;border-radius:999px;background:#181320;color:#d4c8ff;font-size:9px;font-weight:900}.ft055-range{margin-top:10px;font-size:23px;font-weight:950}.ft055-range small{display:block;margin-top:3px;font-size:10px;font-weight:500;color:var(--muted)}
    .ft055-thumbs{display:flex;gap:5px;overflow:hidden;margin:13px 0}.ft055-thumb{width:54px;min-width:54px}.ft055-thumb img{width:54px;height:54px;display:block;object-fit:cover;border:1px solid #343b46;border-radius:8px;background:#080a0e}.ft055-thumb span{display:block;margin-top:3px;font-size:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted)}
    .ft055-plan-actions{display:flex;gap:7px;flex-wrap:wrap}.ft055-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.ft055-stat{padding:10px;border:1px solid #303641;border-radius:10px;background:#11151b}.ft055-stat strong{display:block;font-size:18px}.ft055-stat span{font-size:8px;color:var(--muted)}
    .ft055-history{display:grid;gap:6px;max-height:250px;overflow:auto}.ft055-history-row{display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;padding:8px;border:1px solid #2e3540;border-radius:9px;background:#0d1015;font-size:9px}.ft055-history-row em{font-style:normal;color:var(--muted)}
    .ft055-empty{padding:24px;border:1px dashed #3b424e;border-radius:13px;text-align:center;color:var(--muted);font-size:10px}.ft055-mix-badge{display:inline-flex;margin-left:8px;padding:3px 6px;border:1px solid #66518e;border-radius:999px;background:#1a1427;color:#d9caff;font-size:8px;font-weight:900}
    @media(max-width:900px){.ft055-panel{padding:12px}.ft055-setup,.ft055-dashboard{grid-template-columns:1fr}}
  `;document.head.append(style);
}

function ft055GameLabel(game){return game==='mesa'?'Mesa':game==='bestworst'?'Mejor / Peor':game==='pivot'?'Pivot Rush':game==='polish'?'Pulido Final':game;}
function ft055GameIcon(game){return game==='mesa'?'🧩':game==='bestworst'?'↕️':game==='pivot'?'🎯':game==='polish'?'✨':'🎲';}
function ft055GameDescription(game){
  if(game==='mesa')return 'Ordena directamente un grupo pequeño. Buena para corregir una zona local con bastante información por ronda.';
  if(game==='bestworst')return 'Busca los extremos de un bloque sin obligarte a ordenar completamente el centro.';
  if(game==='pivot')return 'Divide un rango alrededor de pivotes para separar rápido quién va arriba, parecido o abajo.';
  if(game==='polish')return 'Entrelaza dos órdenes ya razonables. En Mix se reserva para rangos que ya recibieron algo de trabajo.';
  return '';
}
function ft055GameBounds(game,total){
  const cap=Math.max(5,total);
  if(game==='mesa')return [Math.min(8,cap),Math.min(16,cap)];
  if(game==='bestworst')return [Math.min(8,cap),Math.min(17,cap)];
  if(game==='pivot')return [Math.min(10,cap),Math.min(24,cap)];
  return [Math.min(12,cap),Math.min(28,cap)];
}
function ft055CoverageAt(i){return Number(ft055Runtime?.coverage?.[i]||0);}
function ft055ChooseGame(total){
  const recent=ft055Runtime?.recentGames||[],last=recent[recent.length-1],prev=recent[recent.length-2];
  const completed=Number(ft055Runtime?.roundsCompleted)||0;
  const games=['mesa','bestworst','pivot','polish'];
  const weights={mesa:1.25,bestworst:1.05,pivot:1.15,polish:completed>=2?0.75:0.15};
  // Avoid monotony: repeating once is possible, repeating three times is not.
  for(const g of games){if(g===last)weights[g]*=.35;if(g===last&&g===prev)weights[g]=0;if(total<10&&g==='pivot')weights[g]*=.35;if(total<12&&g==='polish')weights[g]=0;}
  let sum=games.reduce((a,g)=>a+weights[g],0),r=Math.random()*sum;for(const g of games){r-=weights[g];if(r<=0)return g;}return 'mesa';
}
function ft055ChooseRange(game,ids){
  const total=ids.length,[lo0,hi0]=ft055GameBounds(game,total),lo=Math.max(2,Math.min(lo0,total)),hi=Math.max(lo,Math.min(hi0,total));
  const len=lo+Math.floor(Math.random()*Math.max(1,hi-lo+1));if(total<=len)return {start:0,end:total-1,ids:[...ids]};
  let best=null,bestScore=-Infinity;
  for(let k=0;k<14;k++){
    const start=Math.floor(Math.random()*(total-len+1)),end=start+len-1;let coverage=0;for(let i=start;i<=end;i++)coverage+=ft055CoverageAt(i);
    const avg=coverage/len,last=ft055Runtime?.currentPlan;let overlap=0;if(last){const a=Math.max(start,last.start),b=Math.min(end,last.end);if(b>=a)overlap=(b-a+1)/len;}
    const score=(-avg*1.5)-(overlap*.55)+(Math.random()*.45);if(score>bestScore){bestScore=score;best={start,end,ids:ids.slice(start,end+1)};}
  }
  return best;
}
function ft055PlanNext(){
  if(!ft055Runtime)return null;const ids=ft055TierIds(ft055Runtime.tierId);if(ids.length<5)return null;
  const game=ft055ChooseGame(ids.length),range=ft055ChooseRange(game,ids),roundId=`${ft055RunId}:${Date.now()}:${Math.random().toString(36).slice(2,7)}`;
  const plan={roundId,game,start:range.start,end:range.end,ids:range.ids,tierId:ft055Runtime.tierId,tierName:ft055Runtime.tierName,createdAt:ft055Now()};ft055Runtime.currentPlan=plan;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft055Render();return plan;
}
function ft055MarkPlanComplete(marker){
  if(!ft055Runtime||!marker||marker.roundId!==ft055Runtime.currentPlan?.roundId)return;
  const p=ft055Runtime.currentPlan;for(let i=p.start;i<=p.end;i++)ft055Runtime.coverage[i]=ft055CoverageAt(i)+1;
  ft055Runtime.roundsCompleted=(Number(ft055Runtime.roundsCompleted)||0)+1;ft055Runtime.history.push({round:ft055Runtime.roundsCompleted,game:p.game,start:p.start,end:p.end,count:p.ids.length,completedAt:ft055Now()});ft055Runtime.history=ft055Runtime.history.slice(-30);ft055Runtime.recentGames=[...(ft055Runtime.recentGames||[]),p.game].slice(-4);ft055Runtime.currentPlan=null;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();
}

function ft055ScopeMeta(plan){return {runId:ft055RunId,roundId:plan.roundId,game:plan.game,tierId:plan.tierId,ids:[...plan.ids],start:plan.start,end:plan.end,sourceFullOrder:ft055TierIds(plan.tierId),createdAt:ft055Now()};}
function ft055ActiveManualSession(){
  const found=[];try{const session=ft030EnsurePreferenceGame()?.session;if(session&&!session.mixScope)found.push('A/B');}catch(_){}
  try{if(ft051Session?.()&&!ft051Session().mixScope)found.push('Pivot Rush');}catch(_){}
  try{if(ft052Session?.()&&!ft052Session().mixScope)found.push('Mesa');}catch(_){}
  try{if(ft053Session?.()&&!ft053Session().mixScope)found.push('Mejor / Peor');}catch(_){}
  try{if(ft054Session?.()&&!ft054Session().mixScope)found.push('Pulido Final');}catch(_){}
  return found;
}
function ft055LaunchPlan(){
  const p=ft055Runtime?.currentPlan;if(!p)return;
  const active=[['pivot',typeof ft051Session==='function'?ft051Session():null],['mesa',typeof ft052Session==='function'?ft052Session():null],['bestworst',typeof ft053Session==='function'?ft053Session():null],['polish',typeof ft054Session==='function'?ft054Session():null]].find(([,s])=>s?.mixScope?.roundId===p.roundId);
  if(active){if(active[0]==='pivot')ft051ShowPivot?.();else if(active[0]==='mesa')ft052ShowMesa?.();else if(active[0]==='bestworst')ft053Show?.();else ft054Show?.();ft055DecorateActiveGame();return;}
  const manual=ft055ActiveManualSession();if(manual.length){ft055Toast('Antes de iniciar esta ronda Mix, finaliza o cancela la sesión manual activa: '+manual.join(', ')+'.');return;}const tier=ft055Tier(p.tierId),ids=p.ids.map(String);if(!tier||ids.length<2)return;
  // If the tier changed after planning, re-plan instead of starting on stale positions.
  const current=ft055TierIds(p.tierId),actual=current.slice(p.start,p.end+1);if(!ft055EqualOrder(actual,ids)){ft055Toast('Ese rango cambió desde que Mix lo preparó. Generé una ronda nueva.');ft055PlanNext();return;}
  const mixScope=ft055ScopeMeta(p);
  if(p.game==='pivot'){
    const s={schemaVersion:FT051_SCHEMA,engine:FT051_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],queue:[ft051MakeSegment(ids)],current:null,decisions:0,pivotsStarted:0,completedPartitions:0,appliedPartitions:0,appliedAt:null,finished:false,finishedAt:null,lastAppliedOrder:[...ids],mixScope};ft051Root().session=s;ft051Root().lastRun=null;ft051AdvanceToNextSegment(s);ft051ShowPivot();ft055DecorateActiveGame();return;
  }
  if(p.game==='mesa'){
    const s={schemaVersion:FT052_SCHEMA,engine:FT052_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,tablesCompleted:0,appliedTables:0,appliedAt:null,lastAppliedOrder:[...ids],relations:[],finished:false,finishedAt:null,mixScope};ft052Root().session=s;ft052Root().lastRun=null;ft052StartFirstTable(s);ft052ShowMesa();ft055DecorateActiveGame();return;
  }
  if(p.game==='bestworst'){
    const s={schemaVersion:FT053_SCHEMA,engine:FT053_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,groupsCompleted:0,appliedGroups:0,lastAppliedOrder:[...ids],decisions:[],finished:false,finishedAt:null,mixScope};ft053Root().session=s;ft053Root().lastRun=null;ft053StartFirstGroup(s);ft053Show();ft055DecorateActiveGame();return;
  }
  if(p.game==='polish'){
    const [leftIds,rightIds]=ft054SplitAlternating(ids),s={schemaVersion:FT054_SCHEMA,engine:FT054_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],leftIds,rightIds,leftIndex:0,rightIndex:0,merged:[],decisions:[],comparisonsCompleted:0,finished:false,finishedAt:null,mixScope};ft054Root().session=s;ft054Root().lastRun=null;ft054Show();ft055DecorateActiveGame();return;
  }
}
function ft055DecorateActiveGame(){
  setTimeout(()=>{
    const s=ft051Session?.()?.mixScope?ft051Session():ft052Session?.()?.mixScope?ft052Session():ft053Session?.()?.mixScope?ft053Session():ft054Session?.()?.mixScope?ft054Session():null;if(!s?.mixScope)return;
    const selectors=['#ft051PivotPanel .ft051-pivot-topbar>div:first-child','#ft052MesaPanel .ft052-mesa-topbar>div:first-child','#ft053Panel .ft053-topbar>div:first-child','#ft054Panel .ft054-topbar>div:first-child'];const host=selectors.map(x=>document.querySelector(x)).find(Boolean);if(host&&!host.querySelector('.ft055-mix-badge'))host.insertAdjacentHTML('beforeend',`<span class="ft055-mix-badge">MIX · #${s.mixScope.start+1}–#${s.mixScope.end+1}</span>`);
  },0);
}

function ft055InjectUi(){
  if(document.querySelector('#ft055Panel'))return;const shell=document.querySelector('#preferenceWorkspace .pg-shell');if(!shell)return;
  shell.insertAdjacentHTML('beforeend',`<section id="ft055Panel" class="ft055-panel" hidden>
    <div class="ft055-topbar"><div><span class="pg-phase-chip">Mix · experimental</span><strong>Variar minijuegos sobre un solo tier</strong><span id="ft055Status" class="muted">Primera etapa de Mix.</span></div><div class="ft055-actions"><button id="ft055Back" class="btn secondary" type="button">← Preference Games</button><button id="ft055Stop" class="btn secondary" type="button" hidden>Finalizar Mix</button></div></div>
    <div class="ft055-note"><strong>Objetivo de v0.5.5:</strong> comprobar si el director se siente variado y lógico. Mix elige un rango del tier y alterna entre Mesa, Mejor / Peor, Pivot Rush y Pulido Final. <strong>La memoria del director solo vive durante este arranque de start.bat.</strong> Reiniciar Node crea una memoria nueva; la Tier List guardada sí permanece.</div>
    <div id="ft055Runtime" class="ft055-runtime">Inicializando memoria de ejecución…</div>
    <div id="ft055Setup" class="ft055-setup"><label>Tier a mezclar<select id="ft055Tier"></select></label><button id="ft055Start" class="btn" type="button" disabled>Comenzar Mix experimental</button></div>
    <div id="ft055Run" hidden></div>
  </section>`);
  document.querySelector('#ft055Back')?.addEventListener('click',()=>{ft055Hide();ft049aShowHub?.();});
  document.querySelector('#ft055Start')?.addEventListener('click',()=>{const id=document.querySelector('#ft055Tier')?.value;const r=ft055NewRuntime(id);if(!r){ft055Toast('Ese tier necesita al menos 5 personajes.');return;}ft055Runtime=r;ft055SaveRuntime();ft055PlanNext();});
  document.querySelector('#ft055Stop')?.addEventListener('click',()=>{if(language.confirm('¿Finalizar este Mix?\n\nSolo se borra la memoria temporal del director. Los cambios que ya aplicaste a la Tier List permanecen.')){ft055ClearRuntime();ft055Render();}});
  document.querySelector('#ft055Run')?.addEventListener('click',e=>{const b=e.target.closest('[data-ft055-action]');if(!b)return;const a=b.dataset.ft055Action;if(a==='play')ft055LaunchPlan();else if(a==='reroll')ft055PlanNext();else if(a==='next')ft055PlanNext();});
}
function ft055FillTierSelect(){const sel=document.querySelector('#ft055Tier');if(!sel)return;const cur=sel.value;sel.innerHTML=ft055Tiers().map(t=>`<option value="${ft055Esc(t.id)}">${ft055Esc(t.name||t.id)} · ${ft055TierIds(t.id).length} personajes</option>`).join('');if(cur&&[...sel.options].some(o=>o.value===cur))sel.value=cur;}
function ft055Thumbs(p){return (p?.ids||[]).slice(0,10).map(id=>`<div class="ft055-thumb"><img src="${ft055Esc(ft055Media(id))}" alt="" loading="lazy" decoding="async"><span>${ft055Esc(ft055Name(id))}</span></div>`).join('');}
function ft055HistoryHtml(){const h=(ft055Runtime?.history||[]).slice().reverse();return h.length?h.slice(0,10).map(x=>`<div class="ft055-history-row"><strong>#${x.round}</strong><span>${ft055Esc(ft055GameLabel(x.game))}<br><em>#${x.start+1}–#${x.end+1} · ${x.count} personajes</em></span><span>✓</span></div>`).join(''):'<div class="ft055-empty">Todavía no terminaste ninguna ronda Mix.</div>';}
function ft055RenderRun(){
  const run=document.querySelector('#ft055Run');if(!run||!ft055Runtime)return;const p=ft055Runtime.currentPlan,ids=ft055TierIds(ft055Runtime.tierId),covered=Object.values(ft055Runtime.coverage||{}).filter(v=>Number(v)>0).length;
  run.innerHTML=`<div class="ft055-dashboard"><div class="ft055-main">${p?`<section class="ft055-card"><div class="ft055-plan-head"><div><span class="ft055-game-chip">${ft055GameIcon(p.game)} ${ft055Esc(ft055GameLabel(p.game))}</span><div class="ft055-range">#${p.start+1} → #${p.end+1}<small>${p.ids.length} personajes de ${ids.length} · ${ft055Esc(ft055Runtime.tierName)}</small></div></div><span class="muted">Ronda ${Number(ft055Runtime.roundsCompleted)+1}</span></div><p style="margin-top:10px">${ft055Esc(ft055GameDescription(p.game))}</p><div class="ft055-thumbs">${ft055Thumbs(p)}</div><div class="ft055-plan-actions"><button class="btn" type="button" data-ft055-action="play">Jugar esta ronda</button><button class="btn secondary" type="button" data-ft055-action="reroll">Cambiar juego / rango</button></div></section>`:`<section class="ft055-card"><h3>Ronda completada</h3><p>El resultado ya se aplicó al tier. Genera otra ronda para seguir mezclando.</p><div class="ft055-plan-actions" style="margin-top:12px"><button class="btn" type="button" data-ft055-action="next">Preparar siguiente ronda</button></div></section>`}</div><aside class="ft055-side"><div class="ft055-stats"><div class="ft055-stat"><strong>${Number(ft055Runtime.roundsCompleted)||0}</strong><span>rondas aplicadas</span></div><div class="ft055-stat"><strong>${covered}</strong><span>posiciones tocadas</span></div></div><section class="ft055-card"><h3>Historial de este start.bat</h3><div class="ft055-history">${ft055HistoryHtml()}</div></section></aside></div>`;
}
function ft055Render(){
  const panel=document.querySelector('#ft055Panel');if(!panel||!ft055Open)return;ft055FillTierSelect();const setup=document.querySelector('#ft055Setup'),run=document.querySelector('#ft055Run'),stop=document.querySelector('#ft055Stop'),status=document.querySelector('#ft055Status'),rt=document.querySelector('#ft055Runtime');if(rt&&publicPreview)rt.textContent=projectStore.primary()?'La campaña se guarda con esta lista.':'Campaña temporal. Exporta JSON para conservarla.';else if(rt)rt.innerHTML=`Memoria actual: <strong>solo esta ejecución de start.bat</strong> · run <code>${ft055Esc((ft055RunId||'').slice(0,12))}</code>. Al reiniciar el servidor, Mix empieza sin historial.`;
  if(setup)setup.hidden=!!ft055Runtime;if(run)run.hidden=!ft055Runtime;if(stop)stop.hidden=!ft055Runtime;if(status)status.textContent=ft055Runtime?`${ft055Runtime.tierName} · ${Number(ft055Runtime.roundsCompleted)||0} rondas completadas`:'Selecciona un tier para comenzar.';if(ft055Runtime)ft055RenderRun();
}
function ft055Show(){ft049aHideAllPreferenceViews?.();try{if(typeof ft044TowerOpen!=='undefined')ft044TowerOpen=false;}catch(_){}ft055Open=true;const p=document.querySelector('#ft055Panel');if(p)p.hidden=false;ft055Render();}
function ft055Hide(){ft055Open=false;const p=document.querySelector('#ft055Panel');if(p)p.hidden=true;}

function ft055PatchHideAll(){if(typeof ft049aHideAllPreferenceViews!=='function'||ft049aHideAllPreferenceViews.ft055Wrapped)return;const base=ft049aHideAllPreferenceViews;const wrapped=function(){const r=base.apply(this,arguments);const p=document.querySelector('#ft055Panel');if(p)p.hidden=true;ft055Open=false;return r;};wrapped.ft055Wrapped=true;ft049aHideAllPreferenceViews=wrapped;}
function ft055PatchHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;
  // Rename the old card without changing the persisted internal key for compatibility.
  for(const card of hub.querySelectorAll('.ft049a-game-card')){const h=card.querySelector('h2');if(['Merge Battle','Pulido Final'].includes(language.source(h))){h.textContent='Pulido Final';const p=card.querySelector('p');if(p)p.textContent='Arreglo final de un orden ya razonable: entrelaza dos carriles mediante duelos directos sin empezar de cero.';const tag=card.querySelector('.ft049a-game-tag');if(tag)tag.textContent='Disponible · v0.5.5';const btn=card.querySelector('[data-ft054-open="merge"]');if(btn)btn.textContent='Abrir Convergencia';}}
  if(!document.querySelector('#ft055MixCard')){
    const grid=hub.querySelector('.ft049a-game-grid');if(grid)grid.insertAdjacentHTML('beforeend',`<article id="ft055MixCard" class="ft049a-game-card primary"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">🎲</span><span class="ft049a-game-tag">EXPERIMENTAL · v0.5.5</span></div><h2>Mix</h2><p>Elige un tier y deja que el director alterne minijuegos y rangos para que la sesión no sea siempre lo mismo.</p><div id="ft055HubStatus" class="ft049a-game-status">Memoria temporal por start.bat.</div><div class="ft049a-game-actions"><button class="btn" type="button" data-ft055-open="mix">Abrir Mix experimental</button></div></article>`);
  }
  hub.querySelector('[data-ft055-open="mix"]')?.addEventListener('click',ft055Show,{once:true});
}
function ft055PatchPulidoLabels(){
  const panel=document.querySelector('#ft054Panel');if(panel){const chip=panel.querySelector('.pg-phase-chip');if(chip)chip.textContent='Pulido Final';const strong=panel.querySelector('.ft054-topbar strong');if(strong)strong.textContent='Entrelazar dos órdenes como arreglo final';const start=document.querySelector('#ft054Start');if(start)start.textContent='Comenzar Pulido Final';const note=panel.querySelector('.ft054-note');if(note)note.innerHTML='<strong>Cómo funciona:</strong> toma el orden actual, lo reparte en dos carriles conservando el orden interno de cada uno y te pregunta cuál de las dos cartas debe ir antes. Sirve como <strong>pulido de un ranking que ya está razonablemente ordenado</strong>. Cuando un carril se agota, el resto entra automáticamente. <strong>Nada toca la Tier List hasta la vista previa final.</strong>';}
  const d=document.querySelector('#ft054MergePreviewDialog');if(d){const h=d.querySelector('h2');if(h)h.textContent='Vista previa de Pulido Final';const proposed=d.querySelector('.ft051-preview-column:nth-child(2) .ft051-preview-column-head span');if(proposed)proposed.textContent='Pulido Final';}
}
function ft055InstallNavigation(){document.addEventListener('click',e=>{const b=e.target.closest('[data-ft055-open="mix"]');if(b){e.preventDefault();ft055Show();}},true);}
function ft055SetBrand(){const sub=document.querySelector('.brand-sub'),label='v0.5.5 · local';if(sub&&sub.textContent!==label)sub.textContent=label;}
function ft055InstallVersion(){
  // Hotfix r1: never observe the whole document. Large tier lists can create thousands
  // of DOM mutations while rendering; a global MutationObserver adds needless work
  // and can make the main board appear to load forever. Set the label a few times
  // during startup only, then leave the renderer alone.
  ft055SetBrand();
  setTimeout(ft055SetBrand,250);
  setTimeout(ft055SetBrand,1200);
}
async function ft055ResumeRuntime(){
  ft055RunId=await ft055GetRunId();
  if(publicPreview){
    ft055Runtime=ft055LoadRuntime();
    const start=document.querySelector('#ft055Start');
    if(start)start.disabled=false;
    ft055Render();
    return;
  }
  const previous=(()=>{try{return sessionStorage.getItem('ft055-active-run');}catch(_){return null;}})();if(previous&&previous!==ft055RunId){try{sessionStorage.removeItem('ft055-return');}catch(_){}}
  ft055CleanStaleMixSessions();const start=document.querySelector('#ft055Start');if(start)start.disabled=false;ft055Runtime=ft055LoadRuntime();let marker=null;try{marker=JSON.parse(sessionStorage.getItem('ft055-return')||'null');sessionStorage.removeItem('ft055-return');}catch(_){}
  if(marker&&marker.runId===ft055RunId&&ft055Runtime){ft055MarkPlanComplete(marker);setTimeout(()=>{ft030SwitchMode?.('preference');ft055Show();ft055Toast('Ronda Mix aplicada. Puedes preparar la siguiente.');},180);}ft055Render();
}
function ft055Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')){if(attempt<100)setTimeout(()=>ft055Init(attempt+1),100);return;}
  ft055InjectStyle();ft055InjectUi();ft055PatchHideAll();ft055PatchHub();ft055PatchPulidoLabels();ft055InstallNavigation();ft055InstallVersion();ft055ResumeRuntime();console.info('[Furry Tier Maker v0.5.5] Mix experimental active');
}
setTimeout(()=>ft055Init(),0);


// Furry Tier Maker v0.5.6 — Mix campaign: automatic ranges + real minigame rotation.
// Builds on v0.5.5's runtime-only Mix memory. The saved Tier List persists;
// Mix coverage/history still resets whenever a new start.bat/server run begins.

const FT056_VERSION='0.5.6';
const FT056_LABEL='v0.5.6 · local';

function ft056Clamp(n,a,b){return Math.max(a,Math.min(b,n));}
function ft056Shuffle(arr){const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function ft056EnsureRuntimeFields(){
  if(!ft055Runtime)return;
  if(!ft055Runtime.characterCoverage)ft055Runtime.characterCoverage={};
  if(!Array.isArray(ft055Runtime.gameDeck))ft055Runtime.gameDeck=[];
  if(!Array.isArray(ft055Runtime.recentRanges))ft055Runtime.recentRanges=[];
  if(!Number.isFinite(Number(ft055Runtime.cyclesCompleted)))ft055Runtime.cyclesCompleted=0;
}
function ft056CharacterCoverage(id){return Number(ft055Runtime?.characterCoverage?.[String(id)]||0);}
function ft056CoverageRatio(ids){if(!ids?.length)return 0;let n=0;for(const id of ids)if(ft056CharacterCoverage(id)>0)n++;return n/ids.length;}

// Work-zone sizes are deliberately larger than v0.5.5. A Mix round is a block/campaign
// for the chosen minigame, not merely the number of cards visible at one instant.
ft055GameBounds=function(game,total){
  total=Math.max(2,Number(total)||2);
  if(total<=18)return [total,total];
  const short=Math.random()<0.22; // Sometimes use a compact correction block for variety.
  let lo,hi;
  if(game==='mesa'){
    lo=short?12:Math.max(18,Math.round(total*.12));
    hi=short?Math.min(24,total):Math.max(lo,Math.round(total*.24));
    hi=Math.min(48,hi,total);
  }else if(game==='bestworst'){
    lo=short?10:Math.max(16,Math.round(total*.10));
    hi=short?Math.min(22,total):Math.max(lo,Math.round(total*.21));
    hi=Math.min(44,hi,total);
  }else if(game==='pivot'){
    lo=short?18:Math.max(24,Math.round(total*.15));
    hi=short?Math.min(32,total):Math.max(lo,Math.round(total*.30));
    hi=Math.min(70,hi,total);
  }else{
    lo=short?24:Math.max(34,Math.round(total*.22));
    hi=short?Math.min(42,total):Math.max(lo,Math.round(total*.42));
    hi=Math.min(90,hi,total);
  }
  lo=ft056Clamp(lo,5,total);hi=ft056Clamp(hi,lo,total);return [lo,hi];
};

// Real rotation: Mix uses a shuffled deck. The first cycle uses the three exploratory
// games; Pulido Final joins after the tier has already received some work.
ft055ChooseGame=function(total){
  ft056EnsureRuntimeFields();
  const completed=Number(ft055Runtime?.roundsCompleted)||0;
  const ids=ft055TierIds(ft055Runtime?.tierId),coverage=ft056CoverageRatio(ids);
  let allowed=(completed>=3||coverage>=.32)?['mesa','bestworst','pivot','polish']:['mesa','bestworst','pivot'];
  if(total<12)allowed=allowed.filter(g=>g!=='polish');
  const last=(ft055Runtime?.recentGames||[]).at(-1);
  let deck=(ft055Runtime.gameDeck||[]).filter(g=>allowed.includes(g));
  if(!deck.length){
    deck=ft056Shuffle(allowed);
    if(deck.length>1&&deck[0]===last){const i=deck.findIndex(g=>g!==last);if(i>0)[deck[0],deck[i]]=[deck[i],deck[0]];}
    ft055Runtime.cyclesCompleted=(Number(ft055Runtime.cyclesCompleted)||0)+1;
  }
  let game=deck.shift();
  if(game===last&&deck.length){const alt=deck.findIndex(g=>g!==last);if(alt>=0){deck.unshift(game);game=deck.splice(alt+1,1)[0];}}
  ft055Runtime.gameDeck=deck;
  return game||'mesa';
};

function ft056RangeOverlap(aStart,aEnd,bStart,bEnd){const a=Math.max(aStart,bStart),b=Math.min(aEnd,bEnd);return b>=a?(b-a+1)/Math.max(1,aEnd-aStart+1):0;}
ft055ChooseRange=function(game,ids){
  ft056EnsureRuntimeFields();
  const total=ids.length,[lo0,hi0]=ft055GameBounds(game,total),lo=ft056Clamp(lo0,2,total),hi=ft056Clamp(hi0,lo,total);
  const len=lo+Math.floor(Math.random()*Math.max(1,hi-lo+1));
  if(total<=len)return {start:0,end:total-1,ids:[...ids]};
  const recent=(ft055Runtime.recentRanges||[]).slice(-4),history=(ft055Runtime.history||[]).slice(-6);
  let best=null,bestScore=-Infinity;
  const candidates=Math.min(80,Math.max(28,total));
  for(let k=0;k<candidates;k++){
    // Half the candidates are distributed across the tier, half are random. This makes
    // Mix actually sweep the complete tier instead of clustering around lucky random spots.
    const maxStart=total-len;
    const start=k<candidates/2?Math.round((k/(Math.max(1,candidates/2-1)))*maxStart):Math.floor(Math.random()*(maxStart+1));
    const end=start+len-1,slice=ids.slice(start,end+1);
    let charCov=0,posCov=0,untouched=0;
    for(let i=0;i<slice.length;i++){const c=ft056CharacterCoverage(slice[i]);charCov+=c;if(c===0)untouched++;posCov+=ft055CoverageAt(start+i);}
    const avgChar=charCov/len,avgPos=posCov/len;
    let overlapPenalty=0;
    for(const r of recent)overlapPenalty+=ft056RangeOverlap(start,end,r.start,r.end)*1.4;
    for(const h of history)overlapPenalty+=ft056RangeOverlap(start,end,h.start,h.end)*.35;
    const untouchedBonus=(untouched/len)*4.2;
    // Tiny edge bonus ensures positions 1 and N are not accidentally neglected forever.
    const edgeBonus=(start===0||end===total-1)?.25:0;
    const score=untouchedBonus-(avgChar*2.8)-(avgPos*.8)-overlapPenalty+edgeBonus+(Math.random()*.35);
    if(score>bestScore){bestScore=score;best={start,end,ids:slice};}
  }
  return best;
};

ft055PlanNext=function(){
  if(!ft055Runtime)return null;ft056EnsureRuntimeFields();
  const ids=ft055TierIds(ft055Runtime.tierId);if(ids.length<5)return null;
  const game=ft055ChooseGame(ids.length),range=ft055ChooseRange(game,ids),roundId=`${ft055RunId}:${Date.now()}:${Math.random().toString(36).slice(2,7)}`;
  const plan={roundId,game,start:range.start,end:range.end,ids:range.ids,tierId:ft055Runtime.tierId,tierName:ft055Runtime.tierName,createdAt:ft055Now(),campaignSize:ids.length};
  ft055Runtime.currentPlan=plan;ft055Runtime.updatedAt=ft055Now();ft055Runtime.recentRanges=[...(ft055Runtime.recentRanges||[]),{start:plan.start,end:plan.end}].slice(-6);ft055SaveRuntime();ft055Render();return plan;
};

// Completing a game immediately prepares the next one. The user returns to a continuous
// Mix campaign rather than an empty "prepare another round" state.
ft055MarkPlanComplete=function(marker){
  if(!ft055Runtime||!marker||marker.roundId!==ft055Runtime.currentPlan?.roundId)return;
  ft056EnsureRuntimeFields();const p=ft055Runtime.currentPlan;
  for(let i=p.start;i<=p.end;i++)ft055Runtime.coverage[i]=ft055CoverageAt(i)+1;
  for(const id of p.ids)ft055Runtime.characterCoverage[String(id)]=ft056CharacterCoverage(id)+1;
  ft055Runtime.roundsCompleted=(Number(ft055Runtime.roundsCompleted)||0)+1;
  ft055Runtime.history.push({round:ft055Runtime.roundsCompleted,game:p.game,start:p.start,end:p.end,count:p.ids.length,completedAt:ft055Now()});
  ft055Runtime.history=ft055Runtime.history.slice(-40);ft055Runtime.recentGames=[...(ft055Runtime.recentGames||[]),p.game].slice(-6);ft055Runtime.currentPlan=null;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();
  ft055PlanNext();
};

function ft056ProgressHtml(ids){
  const touched=ids.filter(id=>ft056CharacterCoverage(id)>0).length,ratio=ids.length?touched/ids.length:0,pct=Math.round(ratio*100);
  return `<div class="ft056-progress"><div><strong>${touched}/${ids.length}</strong><span>personajes alcanzados al menos una vez</span></div><div class="ft056-bar"><i style="width:${pct}%"></i></div><b>${pct}%</b></div>`;
}

ft055RenderRun=function(){
  const run=document.querySelector('#ft055Run');if(!run||!ft055Runtime)return;ft056EnsureRuntimeFields();
  const p=ft055Runtime.currentPlan,ids=ft055TierIds(ft055Runtime.tierId),covered=ids.filter(id=>ft056CharacterCoverage(id)>0).length;
  run.innerHTML=`${ft056ProgressHtml(ids)}<div class="ft055-dashboard"><div class="ft055-main">${p?`<section class="ft055-card"><div class="ft055-plan-head"><div><span class="ft055-game-chip">${ft055GameIcon(p.game)} ${ft055Esc(ft055GameLabel(p.game))}</span><div class="ft055-range">#${p.start+1} → #${p.end+1}<small>zona de trabajo: ${p.ids.length} de ${ids.length} personajes · ${ft055Esc(ft055Runtime.tierName)}</small></div></div><span class="muted">Ronda ${Number(ft055Runtime.roundsCompleted)+1}</span></div><p style="margin-top:10px">${ft055Esc(ft055GameDescription(p.game))}</p><div class="ft055-thumbs">${ft055Thumbs(p)}</div><div class="ft055-plan-actions"><button class="btn" type="button" data-ft055-action="play">Jugar siguiente juego</button><button class="btn secondary" type="button" data-ft055-action="reroll">Cambiar juego / zona</button></div></section>`:`<section class="ft055-card"><h3>Preparando siguiente juego…</h3><p>Mix continúa recorriendo el tier completo.</p></section>`}</div><aside class="ft055-side"><div class="ft055-stats"><div class="ft055-stat"><strong>${Number(ft055Runtime.roundsCompleted)||0}</strong><span>juegos aplicados</span></div><div class="ft055-stat"><strong>${covered}</strong><span>personajes alcanzados</span></div></div><section class="ft055-card"><h3>Historial de este start.bat</h3><div class="ft055-history">${ft055HistoryHtml()}</div></section></aside></div>`;
};

// Keep the chosen Mix tier visually locked inside the delegated minigame. This avoids
// the confusing v0.5.5 situation where the game worked on tier A while its select showed B.
function ft056SyncGameTier(game){
  const map={pivot:['#ft051PivotTier','#ft051PivotStart'],mesa:['#ft052MesaTier','#ft052MesaStart'],bestworst:['#ft053TierSelect','#ft053Start'],polish:['#ft054TierSelect','#ft054Start']};
  const pair=map[game];if(!pair)return;let s=null;
  if(game==='pivot')s=ft051Session?.();else if(game==='mesa')s=ft052Session?.();else if(game==='bestworst')s=ft053Session?.();else s=ft054Session?.();
  const sel=document.querySelector(pair[0]),btn=document.querySelector(pair[1]);
  if(sel){if(s?.mixScope){sel.value=String(s.tierId);sel.disabled=true;sel.title=`Mix: ${s.tierName} · #${s.mixScope.start+1}–#${s.mixScope.end+1}`;}else{sel.disabled=false;sel.removeAttribute('title');}}
  if(btn)btn.disabled=!!s?.mixScope;
}
function ft056WrapRender(name,game){
  const base=globalThis[name];if(typeof base!=='function'||base.ft056Wrapped)return;
  const wrapped=function(){const r=base.apply(this,arguments);ft056SyncGameTier(game);return r;};wrapped.ft056Wrapped=true;globalThis[name]=wrapped;
}
function ft056InstallGameTierLocks(){ft056WrapRender('ft051RenderPivot','pivot');ft056WrapRender('ft052RenderMesa','mesa');ft056WrapRender('ft053Render','bestworst');ft056WrapRender('ft054Render','polish');}

const ft056BaseDecorate=ft055DecorateActiveGame;
ft055DecorateActiveGame=function(){if(typeof ft056BaseDecorate==='function')ft056BaseDecorate();setTimeout(()=>{const s=ft051Session?.()?.mixScope?ft051Session():ft052Session?.()?.mixScope?ft052Session():ft053Session?.()?.mixScope?ft053Session():ft054Session?.()?.mixScope?ft054Session():null;if(!s?.mixScope)return;ft056SyncGameTier(s.mixScope.game);const badge=document.querySelector('.ft055-mix-badge');if(badge)badge.textContent=`MIX · ${s.tierName} · #${s.mixScope.start+1}–#${s.mixScope.end+1}`;},0);};

ft055SetBrand=function(){const sub=document.querySelector('.brand-sub');if(sub&&sub.textContent!==FT056_LABEL)sub.textContent=FT056_LABEL;};

function ft056InjectStyle(){
  if(document.querySelector('#ft056Style'))return;const s=document.createElement('style');s.id='ft056Style';s.textContent=`
    .ft056-progress{display:grid;grid-template-columns:auto minmax(180px,1fr) auto;gap:12px;align-items:center;padding:10px 13px;border:1px solid #303641;border-radius:12px;background:#0f1217}.ft056-progress>div:first-child{display:grid}.ft056-progress strong{font-size:13px}.ft056-progress span{font-size:8px;color:var(--muted)}.ft056-progress b{font-size:11px}.ft056-bar{height:8px;border-radius:999px;background:#171c24;overflow:hidden;border:1px solid #303641}.ft056-bar i{display:block;height:100%;background:linear-gradient(90deg,#8154e8,#a67cff);border-radius:999px}
    select:disabled{opacity:.82;cursor:not-allowed}
    @media(max-width:760px){.ft056-progress{grid-template-columns:1fr auto}.ft056-bar{grid-column:1/-1;grid-row:2}}
  `;document.head.append(s);
}
function ft056StopLegacyBrandObservers(){
  // v0.5.4 still kept a brand-only MutationObserver alive. It is small, but it also
  // explains why some v0.5.5 screenshots kept snapping back to “v0.5.4 · local”.
  // Disconnect every older version observer and keep v0.5.6 on simple startup writes.
  try{if(typeof ft051BrandObserver!=='undefined'&&ft051BrandObserver){ft051BrandObserver.disconnect();ft051BrandObserver=null;}}catch(_){}
  try{if(typeof ft052BrandObserver!=='undefined'&&ft052BrandObserver){ft052BrandObserver.disconnect();ft052BrandObserver=null;}}catch(_){}
  try{if(typeof ft053BrandObserver!=='undefined'&&ft053BrandObserver){ft053BrandObserver.disconnect();ft053BrandObserver=null;}}catch(_){}
  try{if(typeof ft054BrandObserver!=='undefined'&&ft054BrandObserver){ft054BrandObserver.disconnect();ft054BrandObserver=null;}}catch(_){}
}
function ft056InstallVersionPersistence(){
  ft056StopLegacyBrandObservers();ft055SetBrand();setTimeout(ft055SetBrand,300);setTimeout(ft055SetBrand,1400);
  
}

function ft056PatchUi(){
  ft055SetBrand();
  const panel=document.querySelector('#ft055Panel');if(panel){const chip=panel.querySelector('.pg-phase-chip');if(chip)chip.textContent='Mix · v0.5.6';const strong=panel.querySelector('.ft055-topbar strong');if(strong)strong.textContent='Campaña variable sobre un tier completo';const note=panel.querySelector('.ft055-note');if(note)note.innerHTML='<strong>v0.5.6:</strong> eliges un tier completo una sola vez. Mix recorre distintas zonas automáticamente y rota Mesa, Mejor / Peor, Pivot Rush y Pulido Final. Cada juego recibe una <strong>zona de trabajo mayor</strong> y puede hacer varias subrondas dentro de ella. Al aplicar, el siguiente juego queda preparado automáticamente. La memoria del director sigue viviendo solo durante este start.bat.';const start=document.querySelector('#ft055Start');if(start)start.textContent='Comenzar campaña Mix';}
  const hub=document.querySelector('#ft049aPreferenceHub');if(hub){const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.6 · Mix experimental';const card=document.querySelector('#ft055MixCard');if(card){const tag=card.querySelector('.ft049a-game-tag');if(tag)tag.textContent='EXPERIMENTAL · v0.5.6';const p=card.querySelector('p');if(p)p.textContent='Selecciona un tier completo y deja que Mix recorra zonas grandes mientras rota minijuegos automáticamente.';const b=card.querySelector('[data-ft055-open="mix"]');if(b)b.textContent='Abrir Mix v0.5.6';}const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.6 convierte Mix en una campaña de un tier completo: selección automática de zonas grandes, rotación real de minijuegos y siguiente juego preparado al aplicar.';}
}
function ft056Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')){if(attempt<100)setTimeout(()=>ft056Init(attempt+1),100);return;}
  ft056InjectStyle();ft056InstallGameTierLocks();ft056InstallVersionPersistence();ft056PatchUi();
  // Existing v0.5.5 runtime from the same server run can continue, but receives the new fields.
  ft056EnsureRuntimeFields();if(ft055Runtime&&!ft055Runtime.currentPlan)ft055PlanNext();if(ft055Open)ft055Render();
  console.info('[Furry Tier Maker v0.5.6] Mix campaign active');
}
setTimeout(()=>ft056Init(),20);
