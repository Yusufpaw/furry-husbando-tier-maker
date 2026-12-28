// Furry Tier Maker v0.5.7 — Mix acumulativo + Guerra de Fronteras + undo de Mejor/Peor.
// En Mix, cada minijuego actualiza un orden provisional en memoria. La Tier List real
// solo se modifica una vez, al aplicar la vista previa acumulada de Mix.

const FT057_VERSION='0.5.7';
const FT057_LABEL='v0.5.7 · local';

function ft057Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}
function ft057ActualTierIds(tierId){return (state?.project?.tierContents?.[tierId]||[]).map(String);}
function ft057WorkingIds(tierId){
  if(ft055Runtime&&String(ft055Runtime.tierId)===String(tierId)&&Array.isArray(ft055Runtime.workingOrder))return ft055Runtime.workingOrder.map(String);
  return ft057ActualTierIds(tierId);
}
function ft057SameMembers(a,b){const aa=(a||[]).map(String),bb=(b||[]).map(String);if(aa.length!==bb.length)return false;const sa=new Set(aa),sb=new Set(bb);return sa.size===aa.length&&sb.size===bb.length&&sa.size===sb.size&&aa.every(x=>sb.has(x));}
function ft057MaxMove(before,after){const br=new Map(before.map((id,i)=>[String(id),i+1])),ar=new Map(after.map((id,i)=>[String(id),i+1]));let changed=0,maxMove=0;for(const id of after){const d=Math.abs((br.get(String(id))||0)-(ar.get(String(id))||0));if(d){changed++;maxMove=Math.max(maxMove,d);}}return {changed,maxMove,br,ar};}

// ---------------------------------------------------------------------------
// Version: neutraliza los setters/observers viejos en vez de pelear con ellos.
// ---------------------------------------------------------------------------
function ft057SetBrand(){
  const sub=document.querySelector('.brand-sub');if(sub&&sub.textContent!==FT057_LABEL)sub.textContent=FT057_LABEL;
  
}
function ft057OwnLegacyBrandSetters(){
  try{if(typeof ft051SetBrand==='function')ft051SetBrand=ft057SetBrand;}catch(_){}
  try{if(typeof ft052SetBrand==='function')ft052SetBrand=ft057SetBrand;}catch(_){}
  try{if(typeof ft053SetBrand==='function')ft053SetBrand=ft057SetBrand;}catch(_){}
  try{if(typeof ft054SetBrand==='function')ft054SetBrand=ft057SetBrand;}catch(_){}
  try{if(typeof ft055SetBrand==='function')ft055SetBrand=ft057SetBrand;}catch(_){}
  for(const name of ['ft051BrandObserver','ft052BrandObserver','ft053BrandObserver','ft054BrandObserver']){
    try{const obs=globalThis[name];if(obs?.disconnect)obs.disconnect();if(name in globalThis)globalThis[name]=null;}catch(_){}
  }
  ft057SetBrand();setTimeout(ft057SetBrand,120);setTimeout(ft057SetBrand,700);setTimeout(ft057SetBrand,1800);
}
function ft057InstallVersionPersistence(){
}

// ---------------------------------------------------------------------------
// Mix UI y persistencia provisional.
// ---------------------------------------------------------------------------
const ft057BaseNewRuntime=typeof ft055NewRuntime==='function'?ft055NewRuntime:null;
if(ft057BaseNewRuntime){
  ft055NewRuntime=function(tierId){
    const r=ft057BaseNewRuntime(tierId);if(!r)return r;
    const original=ft057ActualTierIds(tierId),mode=document.querySelector('#ft057FrontMode')?.value||'20';
    r.originalOrder=[...original];r.workingOrder=[...original];r.mixMode=mode==='all'?'all':'frontier';r.frontSize=mode==='all'?null:Math.max(10,Number(mode)||20);
    r.characterCoverage=r.characterCoverage||{};r.gameDeck=[];r.recentRanges=[];r.frontierHistory=[];r.cyclesCompleted=0;r.pendingChanges=0;
    return r;
  };
}
function ft057EnsureRuntime(){
  if(!ft055Runtime)return;
  const actual=ft057ActualTierIds(ft055Runtime.tierId);
  if(!Array.isArray(ft055Runtime.originalOrder)||!ft057SameMembers(ft055Runtime.originalOrder,actual))ft055Runtime.originalOrder=[...actual];
  if(!Array.isArray(ft055Runtime.workingOrder)||!ft057SameMembers(ft055Runtime.workingOrder,ft055Runtime.originalOrder))ft055Runtime.workingOrder=[...ft055Runtime.originalOrder];
  if(!ft055Runtime.mixMode)ft055Runtime.mixMode='frontier';if(ft055Runtime.mixMode==='frontier'&&!Number(ft055Runtime.frontSize))ft055Runtime.frontSize=20;
  if(!Array.isArray(ft055Runtime.frontierHistory))ft055Runtime.frontierHistory=[];
  ft056EnsureRuntimeFields?.();
}
function ft057ModeLabel(){
  if(!ft055Runtime)return '';
  return ft055Runtime.mixMode==='all'?'Todo el tier':`Guerra de fronteras · ${ft055Runtime.frontSize}/${ft055Runtime.frontSize}`;
}
function ft057InjectMixSetup(){
  const setup=document.querySelector('#ft055Setup');if(!setup)return;
  if(!document.querySelector('#ft057FrontMode')){
    const start=document.querySelector('#ft055Start');const label=document.createElement('label');label.id='ft057FrontModeLabel';label.innerHTML=`Cobertura por juego<select id="ft057FrontMode"><option value="all">Todo el tier</option><option value="10">Guerra de fronteras · 10 / 10</option><option value="20" selected>Guerra de fronteras · 20 / 20</option><option value="30">Guerra de fronteras · 30 / 30</option><option value="40">Guerra de fronteras · 40 / 40</option><option value="50">Guerra de fronteras · 50 / 50</option></select>`;setup.insertBefore(label,start||null);
  }
}
function ft057InjectStyle(){
  if(document.querySelector('#ft057Style'))return;const s=document.createElement('style');s.id='ft057Style';s.textContent=`
    #ft055Setup{grid-template-columns:minmax(250px,1fr) minmax(245px,.7fr) auto}.ft057-mix-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}.ft057-frontier-note{display:inline-flex;align-items:center;gap:6px;margin-top:7px;padding:4px 8px;border:1px solid #4f4469;border-radius:999px;background:#171221;color:#d8ccff;font-size:9px;font-weight:850}.ft057-unsaved{margin-top:9px;padding:8px 10px;border:1px solid #4a4130;border-radius:9px;background:#1b1811;color:#d6ceb8;font-size:9px;line-height:1.45}.ft057-unsaved strong{color:#fff}
    #ft057MixPreviewDialog{width:min(1580px,96vw);max-width:none;padding:0}#ft057MixPreviewDialog>form{padding:18px}.ft057-preview-list{display:grid;gap:4px;padding:7px}.ft057-preview-warning{margin:10px 0}.ft057-setup-help{font-size:8px;color:var(--muted)}
    @media(max-width:950px){#ft055Setup{grid-template-columns:1fr}}
  `;document.head.append(s);
}

// Pulido Final solo entra después de completar primero un ciclo exploratorio real.
ft055ChooseGame=function(total){
  ft057EnsureRuntime();const completed=Number(ft055Runtime?.roundsCompleted)||0;let allowed=completed>=3?['mesa','bestworst','pivot','polish']:['mesa','bestworst','pivot'];if(total<12)allowed=allowed.filter(g=>g!=='polish');const last=(ft055Runtime?.recentGames||[]).at(-1);let deck=(ft055Runtime.gameDeck||[]).filter(g=>allowed.includes(g));if(!deck.length){deck=ft056Shuffle(allowed);if(deck.length>1&&deck[0]===last){const i=deck.findIndex(g=>g!==last);if(i>0)[deck[0],deck[i]]=[deck[i],deck[0]];}ft055Runtime.cyclesCompleted=(Number(ft055Runtime.cyclesCompleted)||0)+1;}let game=deck.shift();if(game===last&&deck.length){const i=deck.findIndex(g=>g!==last);if(i>=0){deck.unshift(game);game=deck.splice(i+1,1)[0];}}ft055Runtime.gameDeck=deck;return game||'mesa';
};

// ---------------------------------------------------------------------------
// Guerra de Fronteras: N arriba + N abajo de una frontera interna.
// ---------------------------------------------------------------------------
function ft057Overlap(aStart,aEnd,bStart,bEnd){const a=Math.max(aStart,bStart),b=Math.min(aEnd,bEnd);return b>=a?(b-a+1)/Math.max(1,aEnd-aStart+1):0;}
function ft057ChooseFrontierRange(ids){
  const total=ids.length,n=Math.max(1,Math.min(Number(ft055Runtime.frontSize)||20,Math.floor(total/2)));
  if(total<=n*2)return {start:0,end:total-1,ids:[...ids],frontier:Math.floor(total/2),leftCount:Math.floor(total/2),rightCount:total-Math.floor(total/2)};
  const minBoundary=n,maxBoundary=total-n,recent=(ft055Runtime.frontierHistory||[]).slice(-5),recentRanges=(ft055Runtime.recentRanges||[]).slice(-5);
  let best=null,bestScore=-Infinity;const candidates=[];
  const slots=Math.min(70,Math.max(20,maxBoundary-minBoundary+1));for(let i=0;i<slots;i++)candidates.push(Math.round(minBoundary+(i/Math.max(1,slots-1))*(maxBoundary-minBoundary)));
  for(let i=0;i<25;i++)candidates.push(minBoundary+Math.floor(Math.random()*(maxBoundary-minBoundary+1)));
  for(const boundary of candidates){
    const start=boundary-n,end=boundary+n-1,slice=ids.slice(start,end+1);let untouched=0,cov=0;
    for(const id of slice){const c=ft056CharacterCoverage?.(id)||0;cov+=c;if(c===0)untouched++;}
    let penalty=0;for(const f of recent)penalty+=Math.max(0,1-Math.abs(boundary-Number(f))/Math.max(1,n*1.5))*1.6;for(const r of recentRanges)penalty+=ft057Overlap(start,end,r.start,r.end)*.9;
    const score=(untouched/slice.length)*5-(cov/slice.length)*2.4-penalty+Math.random()*.25;
    if(score>bestScore){bestScore=score;best={start,end,ids:slice,frontier:boundary,leftCount:n,rightCount:n};}
  }
  return best;
}
ft055PlanNext=function(){
  if(!ft055Runtime)return null;ft057EnsureRuntime();const ids=ft057WorkingIds(ft055Runtime.tierId);if(ids.length<5)return null;
  const game=ft055ChooseGame(ids.length);let range;
  if(ft055Runtime.mixMode==='all')range={start:0,end:ids.length-1,ids:[...ids],frontier:null,leftCount:null,rightCount:null};else range=ft057ChooseFrontierRange(ids);
  const roundId=`${ft055RunId}:${Date.now()}:${Math.random().toString(36).slice(2,7)}`;
  const plan={roundId,game,start:range.start,end:range.end,ids:[...range.ids],tierId:ft055Runtime.tierId,tierName:ft055Runtime.tierName,createdAt:ft055Now(),campaignSize:ids.length,frontier:range.frontier,leftCount:range.leftCount,rightCount:range.rightCount};
  ft055Runtime.currentPlan=plan;ft055Runtime.updatedAt=ft055Now();ft055Runtime.recentRanges=[...(ft055Runtime.recentRanges||[]),{start:plan.start,end:plan.end}].slice(-7);if(Number.isFinite(plan.frontier))ft055Runtime.frontierHistory=[...(ft055Runtime.frontierHistory||[]),plan.frontier].slice(-8);ft055SaveRuntime();ft055Render();return plan;
};

ft055ScopeMeta=function(plan){return {runId:ft055RunId,roundId:plan.roundId,game:plan.game,tierId:plan.tierId,ids:[...plan.ids],start:plan.start,end:plan.end,sourceFullOrder:[...ft057WorkingIds(plan.tierId)],createdAt:ft055Now(),frontier:plan.frontier,leftCount:plan.leftCount,rightCount:plan.rightCount};};


// Copia de launch con fuente provisional, no con la Tier List guardada.
ft055LaunchPlan=function(){
  const p=ft055Runtime?.currentPlan;if(!p)return;
  const active=[['pivot',typeof ft051Session==='function'?ft051Session():null],['mesa',typeof ft052Session==='function'?ft052Session():null],['bestworst',typeof ft053Session==='function'?ft053Session():null],['polish',typeof ft054Session==='function'?ft054Session():null]].find(([,s])=>s?.mixScope?.roundId===p.roundId);
  if(active){if(active[0]==='pivot')ft051ShowPivot?.();else if(active[0]==='mesa')ft052ShowMesa?.();else if(active[0]==='bestworst')ft053Show?.();else ft054Show?.();ft055DecorateActiveGame();return;}
  const manual=ft055ActiveManualSession();if(manual.length){ft055Toast('Antes de iniciar esta ronda Mix, finaliza o cancela la sesión manual activa: '+manual.join(', ')+'.');return;}
  const tier=ft055Tier(p.tierId),ids=p.ids.map(String);if(!tier||ids.length<2)return;const current=ft057WorkingIds(p.tierId),actual=current.slice(p.start,p.end+1);if(!ft055EqualOrder(actual,ids)){ft055Toast('La vista provisional cambió desde que Mix preparó esta ronda. Generé otra.');ft055PlanNext();return;}
  const mixScope=ft055ScopeMeta(p);
  if(p.game==='pivot'){
    const s={schemaVersion:FT051_SCHEMA,engine:FT051_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],queue:[ft051MakeSegment(ids)],current:null,decisions:0,pivotsStarted:0,completedPartitions:0,appliedPartitions:0,appliedAt:null,finished:false,finishedAt:null,lastAppliedOrder:[...ids],mixScope};ft051Root().session=s;ft051Root().lastRun=null;ft051AdvanceToNextSegment(s);ft051ShowPivot();ft055DecorateActiveGame();return;
  }
  if(p.game==='mesa'){
    const s={schemaVersion:FT052_SCHEMA,engine:FT052_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,tablesCompleted:0,appliedTables:0,appliedAt:null,lastAppliedOrder:[...ids],relations:[],finished:false,finishedAt:null,mixScope};ft052Root().session=s;ft052Root().lastRun=null;ft052StartFirstTable(s);ft052ShowMesa();ft055DecorateActiveGame();return;
  }
  if(p.game==='bestworst'){
    const s={schemaVersion:FT053_SCHEMA,engine:FT053_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,groupsCompleted:0,appliedGroups:0,lastAppliedOrder:[...ids],decisions:[],undoStack:[],finished:false,finishedAt:null,mixScope};ft053Root().session=s;ft053Root().lastRun=null;ft053StartFirstGroup(s);ft053Show();ft055DecorateActiveGame();return;
  }
  if(p.game==='polish'){
    const [leftIds,rightIds]=ft054SplitAlternating(ids),s={schemaVersion:FT054_SCHEMA,engine:FT054_ENGINE,active:true,tierId:String(p.tierId),tierName:tier.name||tier.id,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],leftIds,rightIds,leftIndex:0,rightIndex:0,merged:[],decisions:[],comparisonsCompleted:0,finished:false,finishedAt:null,mixScope};ft054Root().session=s;ft054Root().lastRun=null;ft054Show();ft055DecorateActiveGame();
  }
};

// ---------------------------------------------------------------------------
// Cada minijuego entrega su resultado a Mix sin guardar/reload.
// ---------------------------------------------------------------------------
function ft057GameSubset(game,s){if(game==='polish')return ft054ProposedOrder(s).map(String);return (s?.provisionalOrder||[]).map(String);}
function ft057ClearGameSession(game,s){
  try{
    if(game==='pivot'){const r=ft051Root();r.lastRun={tierId:s.tierId,tierName:s.tierName,completedPartitions:s.completedPartitions,finished:!!s.finished,mix:true,endedAt:gameNow()};r.session=null;ft051HidePivot?.();}
    else if(game==='mesa'){const r=ft052Root();r.lastRun={tierId:s.tierId,tierName:s.tierName,tablesCompleted:s.tablesCompleted,finished:!!s.finished,mix:true,endedAt:gameNow()};r.session=null;ft052HideMesa?.();}
    else if(game==='bestworst'){const r=ft053Root();r.lastRun={tierId:s.tierId,tierName:s.tierName,groupsCompleted:s.groupsCompleted,finished:!!s.finished,mix:true,endedAt:gameNow()};r.session=null;ft053Hide?.();}
    else {const r=ft054Root();r.lastRun={tierId:s.tierId,tierName:s.tierName,comparisons:s.decisions?.length||0,finished:!!s.finished,mix:true,endedAt:gameNow()};r.session=null;ft054Hide?.();}
  }catch(_){}
}
function ft057CloseGameDialog(game){const id=game==='pivot'?'#ft051PivotPreviewDialog':game==='mesa'?'#ft052MesaPreviewDialog':game==='bestworst'?'#ft053BestWorstPreviewDialog':'#ft054MergePreviewDialog';const d=document.querySelector(id);if(d?.open)d.close();}
function ft057FinishRound(game,s){
  if(!ft055Runtime||!s?.mixScope||s.mixScope.roundId!==ft055Runtime.currentPlan?.roundId)return false;
  if(!s.finished){ft055Toast('Termina primero esta ronda del minijuego. En Mix no se guarda una ronda parcial.');return false;}
  const subset=ft057GameSubset(game,s),members=(s.mixScope.ids||[]).map(String),current=ft057WorkingIds(s.tierId),set=new Set(subset);
  if(subset.length!==members.length||!members.every(id=>set.has(id))){ft055Toast('No pude enviar esta ronda a Mix porque el bloque quedó inconsistente.');return false;}
  const next=ft055ReplaceRelative(current,members,subset);if(!ft057SameMembers(current,next)){ft055Toast('Mix detectó una inconsistencia de personajes y no aplicó la ronda.');return false;}
  const d=ft057MaxMove(current,next);ft055Runtime.workingOrder=[...next];ft055Runtime.pendingChanges=ft057MaxMove(ft055Runtime.originalOrder,ft055Runtime.workingOrder).changed;
  ft057ClearGameSession(game,s);ft057CloseGameDialog(game);ft055MarkPlanComplete({roundId:s.mixScope.roundId,game});
  try{if(typeof queueSave==='function')queueSave();}catch(_){}
  setTimeout(()=>{ft030SwitchMode?.('preference');ft055Show();ft055Toast(`Ronda enviada a Mix. ${d.changed} posiciones cambiaron en la vista provisional; la Tier List real todavía no se guardó.`);},30);return true;
}
ft055MarkPlanComplete=function(marker){
  if(!ft055Runtime||!marker||marker.roundId!==ft055Runtime.currentPlan?.roundId)return;ft057EnsureRuntime();const p=ft055Runtime.currentPlan;
  for(let i=p.start;i<=p.end;i++)ft055Runtime.coverage[i]=ft055CoverageAt(i)+1;for(const id of p.ids)ft055Runtime.characterCoverage[String(id)]=ft056CharacterCoverage(id)+1;
  ft055Runtime.roundsCompleted=(Number(ft055Runtime.roundsCompleted)||0)+1;ft055Runtime.history.push({round:ft055Runtime.roundsCompleted,game:p.game,start:p.start,end:p.end,count:p.ids.length,frontier:p.frontier,completedAt:ft055Now()});ft055Runtime.history=ft055Runtime.history.slice(-50);ft055Runtime.recentGames=[...(ft055Runtime.recentGames||[]),p.game].slice(-7);ft055Runtime.currentPlan=null;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft055PlanNext();
};

// ---------------------------------------------------------------------------
// Etiquetas de las vistas previas de cada juego cuando son delegadas por Mix.
// ---------------------------------------------------------------------------
function ft057PatchGamePreview(game){
  const s=game==='pivot'?ft051Session?.():game==='mesa'?ft052Session?.():game==='bestworst'?ft053Session?.():ft054Session?.();if(!s?.mixScope)return;
  const cfg=game==='pivot'?['#ft051PivotPreviewSubtitle','#ft051PivotPreviewApply','#ft052PivotPreviewFinish']:game==='mesa'?['#ft052MesaPreviewSubtitle','#ft052MesaPreviewApply','#ft053MesaPreviewFinish']:game==='bestworst'?['#ft053PreviewSubtitle','#ft053PreviewFinish','#ft053PreviewApply']:['#ft054PreviewSubtitle','#ft054PreviewApply',null];
  const sub=document.querySelector(cfg[0]);if(sub)sub.textContent=`${s.tierName} · vista provisional de esta ronda · todavía NO se guarda en la Tier List`;
  const primary=document.querySelector(cfg[1]),secondary=cfg[2]?document.querySelector(cfg[2]):null;if(primary){primary.hidden=false;primary.textContent=s.finished?'Enviar resultado a Mix':'Termina la ronda para enviarla a Mix';primary.disabled=!s.finished;}if(secondary)secondary.hidden=true;
  const dialog=primary?.closest?.('dialog');const h=dialog?.querySelector('h2');if(h)h.textContent=`Vista previa de ${ft055GameLabel(game)} · Mix`;
}
function ft057WrapPreviewRender(name,game){const base=globalThis[name];if(typeof base!=='function'||base.ft057Wrapped)return;const wrapped=function(){const r=base.apply(this,arguments);ft057PatchGamePreview(game);return r;};wrapped.ft057Wrapped=true;globalThis[name]=wrapped;}
function ft057WrapGameRender(name,game){const base=globalThis[name];if(typeof base!=='function'||base.ft057Wrapped)return;const wrapped=function(){const r=base.apply(this,arguments);const s=game==='pivot'?ft051Session?.():game==='mesa'?ft052Session?.():game==='bestworst'?ft053Session?.():ft054Session?.();if(s?.mixScope){const panel=game==='pivot'?'#ft051PivotPanel':game==='mesa'?'#ft052MesaPanel':game==='bestworst'?'#ft053Panel':'#ft054Panel';const finished=document.querySelector(`${panel} .ft051-finished p,${panel} .ft052-mesa-finished p,${panel} .ft053-finished p,${panel} .ft054-finished p`);if(finished)finished.innerHTML='Esta ronda terminó. Revisa el resultado y envíalo a <strong>Mix</strong>; la Tier List real todavía no se modifica.';const buttons=document.querySelectorAll(`${panel} [data-ft051-action="finish"],${panel} [data-ft052-action="finish"],${panel} [data-ft053-action="finish"],${panel} [data-ft054-action="preview"]`);buttons.forEach(b=>{if(s.finished)b.textContent='Vista previa de ronda → Mix';});}return r;};wrapped.ft057Wrapped=true;globalThis[name]=wrapped;}
function ft057InstallGameLabels(){ft057WrapPreviewRender('ft051RenderPreview','pivot');ft057WrapPreviewRender('ft052RenderPreview','mesa');ft057WrapPreviewRender('ft053RenderPreview','bestworst');ft057WrapPreviewRender('ft054RenderPreview','polish');ft057WrapGameRender('ft051RenderPivot','pivot');ft057WrapGameRender('ft052RenderMesa','mesa');ft057WrapGameRender('ft053Render','bestworst');ft057WrapGameRender('ft054Render','polish');}

// ---------------------------------------------------------------------------
// Vista previa acumulada de Mix y guardado único al final.
// ---------------------------------------------------------------------------
function ft057PreviewRow(id,rank,beforeRank,afterRank){const a=beforeRank.get(String(id))||0,b=afterRank.get(String(id))||0,d=a-b,txt=!d?'sin cambio':d>0?`↑ ${d}`:`↓ ${Math.abs(d)}`,cls=!d?'same':d>0?'up':'down';return `<div class="ft051-preview-row ${d?'changed':''}"><span class="ft051-preview-rank">#${Number(rank).toLocaleString()}</span><img src="${ft055Esc(ft055Media(id))}" alt="" loading="lazy" decoding="async"><span class="ft051-preview-meta"><strong>${ft055Esc(ft055Name(id))}</strong><small>${ft055Esc(ft055Franchise(id))}</small></span><span class="ft051-preview-move ${cls}">${txt}</span></div>`;}
function ft057InjectPreviewDialog(){
  if(document.querySelector('#ft057MixPreviewDialog'))return;document.body.insertAdjacentHTML('beforeend',`<dialog id="ft057MixPreviewDialog" class="modal"><form method="dialog"><div class="dialog-head-row"><div><h2>Vista previa acumulada de Mix</h2><div id="ft057MixPreviewSubtitle" class="muted">—</div></div><button class="btn secondary" value="cancel">Cerrar</button></div><div id="ft057MixPreviewStats" class="ft051-preview-stats"></div><div id="ft057MixPreviewWarning" class="notice ft057-preview-warning" hidden></div><div class="ft051-preview-tools"><span>Izquierda: Tier List guardada al comenzar Mix. Derecha: resultado provisional acumulado de todos los juegos.</span><label class="check"><input id="ft057MixOnlyChanges" type="checkbox"> Solo cambios</label></div><div class="ft051-preview-columns ft053-shared-preview"><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>ORIGINAL / GUARDADO</strong><span>Tier List real</span></div><div id="ft057MixOriginal" class="ft057-preview-list"></div></section><section class="ft051-preview-column"><div class="ft051-preview-column-head"><strong>PROVISIONAL MIX</strong><span>No guardado todavía</span></div><div id="ft057MixProposed" class="ft057-preview-list"></div></section></div><div class="modal-actions spread"><button value="cancel" class="btn secondary">Seguir campaña</button><button id="ft057MixApply" type="button" class="btn">Aplicar Mix a la Tier List</button></div></form></dialog>`);
  document.querySelector('#ft057MixOnlyChanges')?.addEventListener('change',ft057RenderMixPreview);document.querySelector('#ft057MixApply')?.addEventListener('click',ft059ApplyMix);
}
function ft057RenderMixPreview(){
  if(!ft055Runtime)return;ft057EnsureRuntime();const before=ft055Runtime.originalOrder.map(String),after=ft055Runtime.workingOrder.map(String),actual=ft057ActualTierIds(ft055Runtime.tierId),stats=ft057MaxMove(before,after),same=ft057SameMembers(before,after),sourceUnchanged=ft055EqualOrder(actual,before),only=!!document.querySelector('#ft057MixOnlyChanges')?.checked;
  const sub=document.querySelector('#ft057MixPreviewSubtitle');if(sub)sub.textContent=`${ft055Runtime.tierName} · ${ft055Runtime.roundsCompleted||0} juegos acumulados · ${ft057ModeLabel()}`;
  const box=document.querySelector('#ft057MixPreviewStats');if(box)box.innerHTML=`<div class="ft051-preview-stat"><strong>${before.length}</strong><span>personajes</span></div><div class="ft051-preview-stat"><strong>${stats.changed}</strong><span>posiciones distintas</span></div><div class="ft051-preview-stat"><strong>${stats.maxMove}</strong><span>mayor movimiento</span></div><div class="ft051-preview-stat"><strong>${ft055Runtime.roundsCompleted||0}</strong><span>juegos acumulados</span></div>`;
  const warn=document.querySelector('#ft057MixPreviewWarning');if(warn){warn.hidden=same&&sourceUnchanged;warn.textContent=!same?'No se puede aplicar: el orden provisional perdió o duplicó personajes.':!sourceUnchanged?'No se puede aplicar: la Tier List real cambió fuera de Mix desde que comenzó esta campaña.':'';}
  const beforeIds=only?before.filter(id=>stats.br.get(id)!==stats.ar.get(id)):before,afterIds=only?after.filter(id=>stats.br.get(id)!==stats.ar.get(id)):after;const a=document.querySelector('#ft057MixOriginal'),b=document.querySelector('#ft057MixProposed');if(a)a.innerHTML=beforeIds.length?beforeIds.map(id=>ft057PreviewRow(id,stats.br.get(id),stats.br,stats.ar)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';if(b)b.innerHTML=afterIds.length?afterIds.map(id=>ft057PreviewRow(id,stats.ar.get(id),stats.br,stats.ar)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';
  const apply=document.querySelector('#ft057MixApply');if(apply)apply.disabled=!(same&&sourceUnchanged&&stats.changed>0);
}
function ft057OpenMixPreview(){if(!ft055Runtime)return;ft057InjectPreviewDialog();const only=document.querySelector('#ft057MixOnlyChanges');if(only)only.checked=false;ft057RenderMixPreview();const d=document.querySelector('#ft057MixPreviewDialog');if(d&&!d.open)d.showModal();}

// ---------------------------------------------------------------------------
// Mejor / Peor: regresar al grupo anterior (botón + Backspace).
// ---------------------------------------------------------------------------
const ft057BaseConfirmBestWorst=typeof ft053ConfirmGroup==='function'?ft053ConfirmGroup:null;
if(ft057BaseConfirmBestWorst){ft053ConfirmGroup=function(){const s=ft053Session?.(),c=s?.current;if(s&&c&&c.bestId&&c.worstId&&String(c.bestId)!==String(c.worstId)){s.undoStack=Array.isArray(s.undoStack)?s.undoStack:[];s.undoStack.push({provisionalOrder:[...(s.provisionalOrder||[])],seenCount:s.seenCount,current:ft057Clone(c),groupsCompleted:s.groupsCompleted,decisions:ft057Clone(s.decisions||[]),finished:!!s.finished,finishedAt:s.finishedAt||null});if(s.undoStack.length>80)s.undoStack.shift();}return ft057BaseConfirmBestWorst.apply(this,arguments);};}
function ft057UndoBestWorst(){const s=ft053Session?.();if(!s)return;const stack=Array.isArray(s.undoStack)?s.undoStack:[];if(Number(s.groupsCompleted)<=Number(s.appliedGroups||0)){ft030Toast('No puedes regresar a un grupo que ya fue aplicado a la Tier List.');return;}if(!stack.length){ft030Toast('Todavía no hay un grupo anterior para regresar.');return;}const x=stack.pop();s.provisionalOrder=[...x.provisionalOrder];s.seenCount=x.seenCount;s.current=ft057Clone(x.current);s.groupsCompleted=x.groupsCompleted;s.decisions=ft057Clone(x.decisions);s.finished=!!x.finished;s.finishedAt=x.finishedAt;s.updatedAt=gameNow();queueSave();ft053Render();}
function ft057DecorateBestWorstUndo(){const s=ft053Session?.();if(!s)return;const stage=document.querySelector('#ft053Stage');if(!stage)return;let host=stage.querySelector('.ft053-footer-actions')||stage.querySelector('.ft053-finished .ft053-footer-actions');if(!host)return;const canUndo=!!s.undoStack?.length&&Number(s.groupsCompleted)>Number(s.appliedGroups||0);if(!host.querySelector('[data-ft057-bw-undo]'))host.insertAdjacentHTML('afterbegin',`<button class="btn secondary" type="button" data-ft057-bw-undo ${canUndo?'':'disabled'}>← Grupo anterior</button>`);else host.querySelector('[data-ft057-bw-undo]').disabled=!canUndo;}
function ft057InstallBestWorstUndo(){
  const base=globalThis.ft053Render;if(typeof base==='function'&&!base.ft057UndoWrapped){const wrapped=function(){const r=base.apply(this,arguments);ft057DecorateBestWorstUndo();return r;};wrapped.ft057UndoWrapped=true;globalThis.ft053Render=wrapped;}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-ft057-bw-undo]');if(b){e.preventDefault();ft057UndoBestWorst();}},true);
  window.addEventListener('keydown',e=>{if(e.key!=='Backspace'||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;if(!ft053Open||document.querySelector('#ft053BestWorstPreviewDialog')?.open)return;if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;e.preventDefault();e.stopImmediatePropagation();ft057UndoBestWorst();},true);
}

// ---------------------------------------------------------------------------
// Render Mix: vista provisional + frente actual + botón global de preview.
// ---------------------------------------------------------------------------
ft055RenderRun=function(){
  const run=document.querySelector('#ft055Run');if(!run||!ft055Runtime)return;ft057EnsureRuntime();const p=ft055Runtime.currentPlan,ids=ft057WorkingIds(ft055Runtime.tierId),covered=ids.filter(id=>ft056CharacterCoverage(id)>0).length,delta=ft057MaxMove(ft055Runtime.originalOrder,ft055Runtime.workingOrder);
  const rangeNote=p?.frontier!=null?`<span class="ft057-frontier-note">Frontera #${p.frontier} / #${p.frontier+1} · ${p.leftCount} vs ${p.rightCount}</span>`:`<span class="ft057-frontier-note">Todo el tier · ${ids.length} personajes</span>`;
  run.innerHTML=`${ft056ProgressHtml(ids)}<div class="ft055-dashboard"><div class="ft055-main">${p?`<section class="ft055-card"><div class="ft055-plan-head"><div><span class="ft055-game-chip">${ft055GameIcon(p.game)} ${ft055Esc(ft055GameLabel(p.game))}</span><div class="ft055-range">#${p.start+1} → #${p.end+1}<small>${p.ids.length} de ${ids.length} personajes · ${ft055Esc(ft055Runtime.tierName)}</small></div>${rangeNote}</div><span class="muted">Ronda ${Number(ft055Runtime.roundsCompleted)+1}</span></div><p style="margin-top:10px">${ft055Esc(ft055GameDescription(p.game))}</p><div class="ft055-thumbs">${ft055Thumbs(p)}</div><div class="ft055-plan-actions"><button class="btn" type="button" data-ft055-action="play">Jugar siguiente juego</button><button class="btn secondary" type="button" data-ft055-action="reroll">Cambiar juego / frente</button><button class="btn secondary" type="button" data-ft057-action="preview">Ver progreso acumulado</button></div><div class="ft057-unsaved"><strong>Modo provisional:</strong> este juego modificará la vista de Mix, no la Tier List real. El guardado definitivo se hace una sola vez al finalizar Mix.</div></section>`:`<section class="ft055-card"><h3>Preparando siguiente juego…</h3></section>`}</div><aside class="ft055-side"><div class="ft055-stats"><div class="ft055-stat"><strong>${Number(ft055Runtime.roundsCompleted)||0}</strong><span>juegos acumulados</span></div><div class="ft055-stat"><strong>${delta.changed}</strong><span>posiciones provisionales cambiadas</span></div></div><section class="ft055-card"><h3>Historial de este start.bat</h3><div class="ft055-history">${ft055HistoryHtml()}</div><div class="ft057-mix-actions"><button class="btn secondary" type="button" data-ft057-action="preview">Vista previa Mix</button></div></section></aside></div>`;
};

function ft057EnsureHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;try{ft055PatchHub?.();}catch(_){}
  let card=document.querySelector('#ft055MixCard');if(!card){const grid=hub.querySelector('.ft049a-game-grid');grid?.insertAdjacentHTML('beforeend',`<article id="ft055MixCard" class="ft049a-game-card primary"><div class="ft049a-game-card-top"><span class="ft049a-game-icon">🎲</span><span class="ft049a-game-tag">EXPERIMENTAL · v0.5.7</span></div><h2>Mix</h2><p>Campaña acumulativa: los juegos cambian una vista provisional y la Tier List se guarda una sola vez al final.</p><div id="ft055HubStatus" class="ft049a-game-status">Todo el tier o Guerra de Fronteras.</div><div class="ft049a-game-actions"><button class="btn" type="button" data-ft055-open="mix">Abrir Mix v0.5.7</button></div></article>`);card=document.querySelector('#ft055MixCard');}
  if(card && (!card.querySelector('.ft049a-game-tag') || !card.querySelector('p'))) return;
  const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.7 · Mix acumulativo';if(card){card.querySelector('.ft049a-game-tag').textContent='EXPERIMENTAL · v0.5.7';card.querySelector('p').textContent='Todo el tier o Guerra de Fronteras 10/10–50/50. Cada juego alimenta una vista provisional acumulada; guardas una sola vez al final.';const b=card.querySelector('[data-ft055-open="mix"]');if(b)b.textContent='Abrir Mix v0.5.7';}
  const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Preference Games combina herramientas individuales con Mix acumulativo para recorrer rankings grandes sin guardar entre cada juego.';const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.7 prueba <strong>Mix acumulativo</strong>, Guerra de Fronteras y un único guardado final. Mejor / Peor también permite regresar al grupo anterior.';ft057SetBrand();
}
function ft057PatchMixPanel(){
  ft057InjectMixSetup();const panel=document.querySelector('#ft055Panel');if(panel){const chip=panel.querySelector('.pg-phase-chip');if(chip)chip.textContent='Mix · v0.5.7';const strong=panel.querySelector('.ft055-topbar strong');if(strong)strong.textContent='Campaña acumulativa · un solo guardado final';const note=panel.querySelector('.ft055-note');if(note)note.innerHTML='<strong>v0.5.7:</strong> elige <strong>Todo el tier</strong> o una <strong>Guerra de Fronteras</strong> de 10/10, 20/20, 30/30, 40/40 o 50/50. Los resultados de Mesa, Mejor / Peor, Pivot Rush y Pulido Final se acumulan en una vista provisional. <strong>La Tier List real no cambia entre juegos.</strong> Se guarda una sola vez desde la vista previa final de Mix.';const start=document.querySelector('#ft055Start');if(start)start.textContent='Comenzar campaña acumulativa';}
  const old=document.querySelector('#ft055Stop');if(old&&!old.dataset.ft057Owned){const n=old.cloneNode(true);n.dataset.ft057Owned='1';n.textContent='Finalizar / revisar Mix';old.replaceWith(n);n.addEventListener('click',ft057OpenMixPreview);}
}
function ft057InstallNavigation(){
  document.addEventListener('click',e=>{const b=e.target.closest('[data-ft057-action="preview"]');if(b){e.preventDefault();ft057OpenMixPreview();}},true);
  const wrap=name=>{const base=globalThis[name];if(typeof base!=='function'||base.ft057Wrapped)return;const fn=function(){const r=base.apply(this,arguments);setTimeout(()=>{ft057EnsureHub();ft057SetBrand();},0);return r;};fn.ft057Wrapped=true;globalThis[name]=fn;};wrap('ft049aShowHub');wrap('ft049aRefreshHub');
  document.addEventListener('tiermaker:view',event=>{if(event.detail.preference){ft057EnsureHub();}});
}

function ft057Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')||typeof ft055Render!=='function'){if(attempt<160)setTimeout(()=>ft057Init(attempt+1),80);return;}
  ft057InjectStyle();ft057InjectPreviewDialog();ft057OwnLegacyBrandSetters();ft057InstallVersionPersistence();ft057PatchMixPanel();ft057InstallGameLabels();ft057InstallBestWorstUndo();ft057InstallNavigation();ft057EnsureRuntime();ft057EnsureHub();
  // Si v0.5.6 dejó una campaña activa, la migramos a provisional sin tocar la Tier List.
  if(ft055Runtime){ft057EnsureRuntime();if(!ft055Runtime.currentPlan)ft055PlanNext();ft055SaveRuntime();if(ft055Open)ft055Render();}
  console.info('[Furry Tier Maker v0.5.7] Mix acumulativo + Guerra de Fronteras activo');
}
setTimeout(()=>ft057Init(),35);


// Furry Tier Maker v0.5.8 — Mix Director.
// Campaña acumulativa: cada minijuego aporta evidencia a workingOrder; la Tier List real
// solo cambia al confirmar la vista final. A/B entra al director. Tier Fights reutiliza
// la frontera real de A/B. La memoria de Mix sigue siendo temporal por start.bat.

const FT058_VERSION='0.5.8';
const FT058_LABEL='v0.5.8 · local';
const FT058_PROFILES={
  express:{label:'Express',coverage:.60,mesa:2,bestworst:3,pivot:1,ab:10,polish:10,refs:{mesa:1,bestworst:1,pivot:1,ab:1,polish:2},sizes:{mesa:14,bestworst:11,pivot:14,ab:18,polish:18}},
  rapid:{label:'Rápida',coverage:.82,mesa:4,bestworst:5,pivot:2,ab:20,polish:18,refs:{mesa:2,bestworst:1,pivot:2,ab:2,polish:3},sizes:{mesa:26,bestworst:17,pivot:24,ab:30,polish:28}},
  normal:{label:'Normal',coverage:1,mesa:6,bestworst:9,pivot:3,ab:35,polish:30,refs:{mesa:2,bestworst:2,pivot:2,ab:3,polish:4},sizes:{mesa:38,bestworst:29,pivot:36,ab:46,polish:42}},
  extended:{label:'Extendida',coverage:1,mesa:10,bestworst:15,pivot:4,ab:50,polish:45,refs:{mesa:3,bestworst:3,pivot:3,ab:4,polish:5},sizes:{mesa:62,bestworst:47,pivot:58,ab:72,polish:70}},
  deep:{label:'Profunda',coverage:1,mesa:15,bestworst:25,pivot:6,ab:80,polish:70,refs:{mesa:4,bestworst:4,pivot:5,ab:5,polish:5},sizes:{mesa:92,bestworst:77,pivot:82,ab:110,polish:105}}
};

function ft058Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}
function ft058Profile(){return FT058_PROFILES[ft055Runtime?.intensity]||FT058_PROFILES.normal;}
function ft058ActualTier(id){return (state?.project?.tierContents?.[id]||[]).map(String);}
function ft058TierNames(ids){return (ids||[]).map(id=>ft055Tier(id)?.name||id);}
function ft058ActualCombined(rt=ft055Runtime){return (rt?.tierIds||[rt?.tierId]).filter(Boolean).flatMap(ft058ActualTier);}
function ft058Working(){return Array.isArray(ft055Runtime?.workingOrder)?ft055Runtime.workingOrder.map(String):ft058ActualCombined();}
function ft058SplitWorking(rt=ft055Runtime,order=ft058Working()){
  const ids=rt?.tierIds||[rt?.tierId],counts=rt?.tierCounts||ids.map(id=>ft058ActualTier(id).length),out={};let at=0;
  ids.forEach((id,i)=>{out[id]=order.slice(at,at+(counts[i]||0));at+=counts[i]||0;});return out;
}
function ft058Coverage(id){return Number(ft055Runtime?.characterCoverage?.[String(id)]||0);}
function ft058TargetPool(){
  const rt=ft055Runtime,all=ft058Working();if(!rt)return [];
  if(rt.mode==='section')return all.slice(Math.max(0,rt.sectionStart||0),Math.min(all.length,Number(rt.sectionEnd)+1));
  if(rt.mode==='tierfight'){
    const topCount=Number(rt.tierCounts?.[0])||0,n=Math.max(1,Number(rt.fightSize)||20),a=Math.max(0,topCount-n),b=Math.min(all.length,topCount+n);return all.slice(a,b);
  }
  return all;
}
function ft058CoverageStats(){const pool=ft058TargetPool(),touched=pool.filter(id=>ft058Coverage(id)>0).length,total=pool.length;return {pool,touched,total,ratio:total?touched/total:0};}
function ft058SetBrand(){
  const sub=document.querySelector('.brand-sub');if(sub&&sub.textContent!==FT058_LABEL)sub.textContent=FT058_LABEL;
  
}
function ft058OwnBrand(){
  for(const n of ['ft051SetBrand','ft052SetBrand','ft053SetBrand','ft054SetBrand','ft055SetBrand','ft057SetBrand'])try{if(typeof globalThis[n]==='function')globalThis[n]=ft058SetBrand;}catch(_){}
  ft058SetBrand();setTimeout(ft058SetBrand,120);setTimeout(ft058SetBrand,700);setTimeout(ft058SetBrand,1800);
}

// ---------------- setup / runtime ----------------
function ft058InjectStyle(){if(document.querySelector('#ft058Style'))return;const s=document.createElement('style');s.id='ft058Style';s.textContent=`
#ft055Setup{grid-template-columns:minmax(230px,1fr) minmax(170px,.55fr) minmax(180px,.55fr) auto}.ft058-extra{display:grid;gap:6px}.ft058-extra[hidden]{display:none!important}.ft058-progress-meta{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.ft058-pill{padding:5px 8px;border:1px solid #343b46;border-radius:999px;background:#11151b;color:var(--muted);font-size:8px}.ft058-pill strong{color:var(--text)}.ft058-mode-note{margin-top:7px;color:var(--muted);font-size:8px}.ft058-ready{border-color:#5c4a82!important;background:#171222!important}.ft058-warn{color:#d9c98c}.ft058-actions{display:flex;gap:7px;flex-wrap:wrap}.ft058-auto{font-size:8px;color:#bfaeff;margin-top:7px}
@media(max-width:1100px){#ft055Setup{grid-template-columns:1fr 1fr}.ft058-start-cell{grid-column:1/-1}}@media(max-width:700px){#ft055Setup{grid-template-columns:1fr}}
`;document.head.append(s);}
function ft058InjectSetup(){
  const setup=document.querySelector('#ft055Setup');if(!setup)return;document.querySelector('#ft057FrontModeLabel')?.remove();
  const tierLabel=document.querySelector('#ft055Tier')?.closest('label');if(tierLabel)tierLabel.firstChild.textContent='Tier principal';
  if(!document.querySelector('#ft058CampaignMode')){
    const start=document.querySelector('#ft055Start');const mode=document.createElement('label');mode.innerHTML=`Objetivo de Mix<select id="ft058CampaignMode"><option value="tier" selected>Ordenar tier completo</option><option value="section">Ordenar una sección</option><option value="tierfight">Tier Fights</option></select>`;setup.insertBefore(mode,start);
    const intensity=document.createElement('label');intensity.innerHTML=`Intensidad<select id="ft058Intensity"><option value="express">Express</option><option value="rapid">Rápida</option><option value="normal" selected>Normal</option><option value="extended">Extendida</option><option value="deep">Profunda</option></select>`;setup.insertBefore(intensity,start);
    const extra=document.createElement('label');extra.id='ft058Extra';extra.className='ft058-extra';setup.insertBefore(extra,start);
    start?.classList.add('ft058-start-cell');
    document.querySelector('#ft058CampaignMode')?.addEventListener('change',ft058RefreshSetup);
    document.querySelector('#ft055Tier')?.addEventListener('change',ft058RefreshSetup);
    document.querySelector('#ft058Intensity')?.addEventListener('change',ft058RefreshSetup);
  }
  ft058RefreshSetup();
}
function ft058RefreshSetup(){
  const extra=document.querySelector('#ft058Extra'),mode=document.querySelector('#ft058CampaignMode')?.value||'tier',tierId=document.querySelector('#ft055Tier')?.value,total=ft058ActualTier(tierId).length;if(!extra)return;
  if(mode==='section')extra.innerHTML=`Sección (puestos)<span><input id="ft058SectionStart" type="number" min="1" max="${Math.max(1,total)}" value="1" style="width:48%;padding:10px;background:#0b0e13;color:var(--text);border:1px solid #383f4a;border-radius:9px"> <input id="ft058SectionEnd" type="number" min="1" max="${Math.max(1,total)}" value="${Math.max(1,total)}" style="width:48%;padding:10px;background:#0b0e13;color:var(--text);border:1px solid #383f4a;border-radius:9px"></span>`;
  else if(mode==='tierfight'){
    const tiers=ft055Tiers(),i=tiers.findIndex(t=>String(t.id)===String(tierId)),lower=tiers[i+1];extra.innerHTML=`Tier Fights · frontera<select id="ft058FightSize"><option>10</option><option selected>20</option><option>30</option><option>40</option><option>50</option></select><span class="ft057-setup-help">${lower?`${ft055Esc(ft055Tier(tierId)?.name||tierId)} ↔ ${ft055Esc(lower.name||lower.id)}`:'Elige un tier que tenga otro debajo.'}</span>`;
  }else extra.innerHTML=`Cobertura objetivo<span class="ft057-setup-help">${(FT058_PROFILES[document.querySelector('#ft058Intensity')?.value||'normal']?.coverage||1)>=1?'100%: todos participan al menos una vez.':'Cobertura parcial priorizando personajes nunca vistos.'}</span>`;
}

ft055NewRuntime=function(tierId){
  const tier=ft055Tier(tierId),first=ft058ActualTier(tierId),mode=document.querySelector('#ft058CampaignMode')?.value||'tier',intensity=document.querySelector('#ft058Intensity')?.value||'normal';if(!tier||first.length<5)return null;
  let tierIds=[String(tierId)],tierCounts=[first.length],names=[tier.name||tier.id],original=[...first],fightSize=null,sectionStart=0,sectionEnd=first.length-1;
  if(mode==='tierfight'){
    const tiers=ft055Tiers(),i=tiers.findIndex(t=>String(t.id)===String(tierId)),lower=tiers[i+1];if(!lower){ft055Toast('Tier Fights necesita un tier inmediatamente debajo del seleccionado.');return null;}const second=ft058ActualTier(lower.id);if(!second.length){ft055Toast('El tier inferior está vacío.');return null;}tierIds=[String(tierId),String(lower.id)];tierCounts=[first.length,second.length];names=[tier.name||tier.id,lower.name||lower.id];original=[...first,...second];fightSize=Math.max(10,Number(document.querySelector('#ft058FightSize')?.value)||20);
  }else if(mode==='section'){
    const a=Math.max(1,Number(document.querySelector('#ft058SectionStart')?.value)||1),b=Math.max(a,Number(document.querySelector('#ft058SectionEnd')?.value)||first.length);sectionStart=Math.max(0,Math.min(first.length-1,a-1));sectionEnd=Math.max(sectionStart,Math.min(first.length-1,b-1));
  }
  const p=FT058_PROFILES[intensity]||FT058_PROFILES.normal;
  return {schemaVersion:FT055_SCHEMA,runId:ft055RunId,tierId:String(tierId),tierName:mode==='tierfight'?`${names[0]} ↔ ${names[1]}`:names[0],tierIds,tierNames:names,tierCounts,mode,intensity,fightSize,sectionStart,sectionEnd,startedAt:ft055Now(),updatedAt:ft055Now(),roundsCompleted:0,history:[],coverage:{},characterCoverage:{},recentGames:[],currentPlan:null,originalOrder:[...original],workingOrder:[...original],gameDeck:[],recentRanges:[],lastOutcome:null,exploratorySincePolish:0,polishCount:0,pendingChanges:0,coverageGoal:p.coverage,readyToFinalize:false,forcePolish:false};
};
ft057WorkingIds=function(){return ft058Working();};

function ft058EnsureRuntime(){const r=ft055Runtime;if(!r)return;if(!r.mode)r.mode='tier';if(!r.intensity)r.intensity='normal';if(!Array.isArray(r.tierIds))r.tierIds=[String(r.tierId)];if(!Array.isArray(r.tierCounts))r.tierCounts=r.tierIds.map(id=>ft058ActualTier(id).length);if(!Array.isArray(r.originalOrder))r.originalOrder=ft058ActualCombined(r);if(!Array.isArray(r.workingOrder))r.workingOrder=[...r.originalOrder];r.characterCoverage ||= {};r.history ||= [];r.recentGames ||= [];r.gameDeck ||= [];r.exploratorySincePolish=Number(r.exploratorySincePolish)||0;r.polishCount=Number(r.polishCount)||0;r.coverageGoal=Number(r.coverageGoal)||ft058Profile().coverage;}

// ---------------- Director: rotación, cobertura e herencia ----------------
function ft058Shuffle(a){const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
function ft058ChooseGame(){
  ft058EnsureRuntime();const r=ft055Runtime,stats=ft058CoverageStats();if(r.forcePolish){r.forcePolish=false;return 'polish';}
  if(stats.ratio>=r.coverageGoal&&r.exploratorySincePolish>=3&&r.recentGames.at(-1)!=='polish')return 'polish';
  if(r.exploratorySincePolish>=3&&r.recentGames.at(-1)!=='polish'&&Math.random()<.24)return 'polish';
  const allowed=['mesa','bestworst','pivot','ab'],last=r.recentGames.at(-1);let deck=(r.gameDeck||[]).filter(x=>allowed.includes(x));if(!deck.length){deck=ft058Shuffle(allowed);if(deck[0]===last&&deck.length>1)[deck[0],deck[1]]=[deck[1],deck[0]];}const g=deck.shift();r.gameDeck=deck;return g||'mesa';
}
function ft058TakeRandom(arr,n){const a=ft058Shuffle(arr);return a.slice(0,Math.max(0,Math.min(a.length,n)));}
function ft058ReferenceIds(game){
  const o=ft055Runtime?.lastOutcome;if(!o)return [];const max=Math.max(1,Math.min(5,Number(ft058Profile().refs?.[game])||1)),perSide=1+Math.floor(Math.random()*max),best=ft058TakeRandom(o.bestIds||[],perSide),worst=ft058TakeRandom(o.worstIds||[],perSide);return [...new Set([...best,...worst])];
}
function ft058SelectCandidates(game){
  const pool=ft058TargetPool(),profile=ft058Profile(),cap=Math.max(5,Math.min(pool.length,Number(profile.sizes?.[game])||24)),refs=ft058ReferenceIds(game).filter(id=>pool.includes(String(id))),cool=new Set((ft055Runtime?.recentParticipants||[]).slice(-2).flat()),untouched=pool.filter(id=>ft058Coverage(id)===0&&!refs.includes(id)),touched=pool.filter(id=>ft058Coverage(id)>0&&!refs.includes(id));
  const out=[...refs];const need=cap-out.length;const preferred=[...untouched.filter(id=>!cool.has(id)),...untouched.filter(id=>cool.has(id)),...touched.filter(id=>!cool.has(id)).sort((a,b)=>ft058Coverage(a)-ft058Coverage(b)),...touched.filter(id=>cool.has(id)).sort((a,b)=>ft058Coverage(a)-ft058Coverage(b))];
  for(const id of preferred)if(out.length<cap&&!out.includes(id))out.push(id);
  // Conservar el orden provisional como base del minijuego; las referencias pueden venir de ambos extremos del juego anterior.
  const pos=new Map(ft058Working().map((id,i)=>[String(id),i]));return out.sort((a,b)=>(pos.get(String(a))??1e9)-(pos.get(String(b))??1e9)).slice(0,Math.max(2,cap));
}
function ft058PlanRange(ids){const full=ft058Working(),idx=ids.map(id=>full.indexOf(String(id))).filter(i=>i>=0);return {start:idx.length?Math.min(...idx):0,end:idx.length?Math.max(...idx):Math.max(0,ids.length-1)};}
ft055ChooseGame=function(){return ft058ChooseGame();};
ft055PlanNext=function(){
  if(!ft055Runtime)return null;ft058EnsureRuntime();const game=ft058ChooseGame(),ids=ft058SelectCandidates(game);if(ids.length<2)return null;const rg=ft058PlanRange(ids),roundId=`${ft055RunId}:${Date.now()}:${Math.random().toString(36).slice(2,7)}`;
  const p={roundId,game,start:rg.start,end:rg.end,ids,tierId:ft055Runtime.tierId,tierName:ft055Runtime.tierName,createdAt:ft055Now(),campaignSize:ft058TargetPool().length,mode:ft055Runtime.mode,intensity:ft055Runtime.intensity,limit:Number(ft058Profile()[game])||0};ft055Runtime.currentPlan=p;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft055Render();return p;
};
ft055ScopeMeta=function(p){return {runId:ft055RunId,roundId:p.roundId,game:p.game,tierId:p.tierId,ids:[...p.ids],start:p.start,end:p.end,sourceFullOrder:[...ft058Working()],createdAt:ft055Now(),mode:ft055Runtime.mode,intensity:ft055Runtime.intensity,limit:p.limit,tierIds:[...(ft055Runtime.tierIds||[])],tierCounts:[...(ft055Runtime.tierCounts||[])]};};


// ---------------- Lanzamiento de minijuegos (incluye A/B) ----------------
function ft058StartAB(p){
  const pg=ft030EnsurePreferenceGame(),r=ft055Runtime,split=ft058SplitWorking(r),candidateIds=[...p.ids],tierIds=r.mode==='tierfight'?[...r.tierIds]:[r.tierId],baseTierContents=Object.fromEntries(tierIds.map(id=>[id,[...(split[id]||[])]])),gameMode=r.mode==='tierfight'?'boundary':(Math.random()<.25?'recalibrate':'order'),allowTierChanges=r.mode==='tierfight',boundaryWindow=r.mode==='tierfight'?r.fightSize:10;
  const primaries=[...new Set(candidateIds.map(id=>String(ft030PrimaryId(id))))],ratingsSnap={};for(const id of primaries){const existed=Object.prototype.hasOwnProperty.call(pg.ratings,id);ratingsSnap[id]={existed,value:existed?ft058Clone(pg.ratings[id]):null};ft030Rating(id);}const pairSnap={};for(const [k,v] of Object.entries(pg.pairCounts||{})){const [a,b]=k.split('|');if(primaries.includes(a)&&primaries.includes(b))pairSnap[k]=v;}
  const s={schemaVersion:1,active:true,startedAt:ft055Now(),updatedAt:ft055Now(),scopeMode:'tier',gameMode,applyMode:'apply',allowTierChanges,boundaryWindow,tierIds,candidateIds,baseTierContents,decisions:0,targetDecisions:Number(ft058Profile().ab)||35,phase:'five',currentPair:null,history:[],sessionCounts:{},skips:0,mixScope:ft055ScopeMeta(p),mixRatingsSnapshot:ratingsSnap,mixPairSnapshot:pairSnap,mixPrimaryIds:primaries};pg.session=s;s.currentPair=ft030ChoosePair(s);ft049aHideAllPreferenceViews?.();ft030ShowGame();ft058DecorateAB();
}
function ft058DecorateAB(){setTimeout(()=>{const s=ft030EnsurePreferenceGame()?.session;if(!s?.mixScope)return;const title=document.querySelector('#pgSessionTitle');if(title)title.textContent=`A/B · ${s.gameMode==='recalibrate'?'Recalibrar':s.gameMode==='boundary'?'Tier Fight':'Ordenar'}`;const head=document.querySelector('#pgGamePanel .pg-game-header, #pgGamePanel .pg-session-header');if(head&&!head.querySelector('.ft055-mix-badge'))head.insertAdjacentHTML('beforeend','<span class="ft055-mix-badge">MIX</span>');},0);}

ft055LaunchPlan=function(){
  const p=ft055Runtime?.currentPlan;if(!p)return;if(p.game==='ab'){const active=ft030EnsurePreferenceGame()?.session;if(active?.mixScope?.roundId===p.roundId){ft049aHideAllPreferenceViews?.();ft030ShowGame();ft058DecorateAB();return;}if(active&&!active.mixScope){ft055Toast('Finaliza o cancela primero la sesión A/B manual.');return;}ft058StartAB(p);return;}
  const active=[['pivot',ft051Session?.()],['mesa',ft052Session?.()],['bestworst',ft053Session?.()],['polish',ft054Session?.()]].find(([,s])=>s?.mixScope?.roundId===p.roundId);if(active){active[0]==='pivot'?ft051ShowPivot?.():active[0]==='mesa'?ft052ShowMesa?.():active[0]==='bestworst'?ft053Show?.():ft054Show?.();ft055DecorateActiveGame?.();return;}
  const manual=ft055ActiveManualSession?.()||[];if(manual.length){ft055Toast('Antes de iniciar esta ronda Mix, finaliza o cancela la sesión manual activa: '+manual.join(', ')+'.');return;}const tier=ft055Tier(p.tierId),ids=p.ids.map(String),mixScope=ft055ScopeMeta(p);if(!tier||ids.length<2)return;
  if(p.game==='pivot'){const s={schemaVersion:FT051_SCHEMA,engine:FT051_ENGINE,active:true,tierId:String(p.tierId),tierName:ft055Runtime.tierName,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],queue:[ft051MakeSegment(ids)],current:null,decisions:0,pivotsStarted:0,completedPartitions:0,appliedPartitions:0,appliedAt:null,finished:false,finishedAt:null,lastAppliedOrder:[...ids],mixScope};ft051Root().session=s;ft051Root().lastRun=null;ft051AdvanceToNextSegment(s);ft051ShowPivot();ft055DecorateActiveGame();return;}
  if(p.game==='mesa'){const s={schemaVersion:FT052_SCHEMA,engine:FT052_ENGINE,active:true,tierId:String(p.tierId),tierName:ft055Runtime.tierName,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,tablesCompleted:0,appliedTables:0,appliedAt:null,lastAppliedOrder:[...ids],relations:[],finished:false,finishedAt:null,mixScope};ft052Root().session=s;ft052Root().lastRun=null;ft052StartFirstTable(s);ft052ShowMesa();ft055DecorateActiveGame();return;}
  if(p.game==='bestworst'){const s={schemaVersion:FT053_SCHEMA,engine:FT053_ENGINE,active:true,tierId:String(p.tierId),tierName:ft055Runtime.tierName,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],provisionalOrder:[...ids],seenCount:0,current:null,groupsCompleted:0,appliedGroups:0,lastAppliedOrder:[...ids],decisions:[],undoStack:[],finished:false,finishedAt:null,mixScope};ft053Root().session=s;ft053Root().lastRun=null;ft053StartFirstGroup(s);ft053Show();ft055DecorateActiveGame();return;}
  if(p.game==='polish'){const [leftIds,rightIds]=ft054SplitAlternating(ids),s={schemaVersion:FT054_SCHEMA,engine:FT054_ENGINE,active:true,tierId:String(p.tierId),tierName:ft055Runtime.tierName,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids],leftIds,rightIds,leftIndex:0,rightIndex:0,merged:[],decisions:[],comparisonsCompleted:0,finished:false,finishedAt:null,mixScope};ft054Root().session=s;ft054Root().lastRun=null;ft054Show();ft055DecorateActiveGame();}
};

// Mesa: los dos peores de la mesa anterior vuelven colocados al final.
const ft058BaseMesaNext=ft052StartNextTable;
ft052StartNextTable=function(s,previousOrder){if(!s?.mixScope)return ft058BaseMesaNext.apply(this,arguments);if(s.seenCount>=s.baseOrder.length){s.current=null;s.finished=true;s.finishedAt=gameNow();return false;}const anchors=(previousOrder||[]).slice(-Math.min(FT052_ANCHORS,(previousOrder||[]).length)),room=Math.max(1,FT052_TABLE_SIZE-anchors.length),newIds=s.baseOrder.slice(s.seenCount,s.seenCount+room);s.seenCount+=newIds.length;const newSet=new Set(newIds.map(String)),orderedNew=s.provisionalOrder.filter(id=>newSet.has(String(id))),initial=[...orderedNew,...anchors];s.current={ids:[...initial],order:[...initial],initialOrder:[...initial],anchors:[...anchors],newIds:[...newIds],selectedId:initial[0]||null,startedAt:gameNow()};return true;};

// Límites por aparición. Cada juego termina corto aunque queden candidatos sin recorrer.
function ft058FinishCappedSession(s){s.current=null;s.queue=[];s.finished=true;s.finishedAt=ft055Now();s.updatedAt=ft055Now();}
const ft058BaseMesaConfirm=ft052ConfirmTable;ft052ConfirmTable=function(){const s=ft052Session?.();const r=ft058BaseMesaConfirm.apply(this,arguments);if(s?.mixScope&&Number(s.tablesCompleted)>=Number(s.mixScope.limit||ft058Profile().mesa)&&!s.finished){ft058FinishCappedSession(s);ft052RenderMesa?.();}return r;};
const ft058BaseBWConfirm=ft053ConfirmGroup;ft053ConfirmGroup=function(){const s=ft053Session?.();const r=ft058BaseBWConfirm.apply(this,arguments);if(s?.mixScope&&Number(s.groupsCompleted)>=Number(s.mixScope.limit||ft058Profile().bestworst)&&!s.finished){ft058FinishCappedSession(s);ft053Render?.();}return r;};
const ft058BasePivotFinalize=ft051FinalizePartition;ft051FinalizePartition=function(s){const r=ft058BasePivotFinalize.apply(this,arguments);if(s?.mixScope&&Number(s.completedPartitions)>=Number(s.mixScope.limit||ft058Profile().pivot)&&!s.finished){ft058FinishCappedSession(s);ft051RenderPivot?.();}return r;};
const ft058BasePolishChoose=ft054Choose;ft054Choose=function(side){const s=ft054Session?.();const r=ft058BasePolishChoose.apply(this,arguments);if(s?.mixScope&&Number(s.decisions?.length)>=Number(s.mixScope.limit||ft058Profile().polish)&&!s.finished){s.mixForcedCap=true;s.finished=true;s.finishedAt=gameNow();s.updatedAt=gameNow();ft054Render?.();}return r;};
const ft058BasePolishProposed=ft054ProposedOrder;ft054ProposedOrder=function(s=ft054Session?.()){if(s?.mixScope&&s.mixForcedCap){const unresolved=new Set([...s.leftIds.slice(s.leftIndex),...s.rightIds.slice(s.rightIndex)]);return [...(s.merged||[]),...s.baseOrder.filter(id=>unresolved.has(String(id)))];}return ft058BasePolishProposed.apply(this,arguments);};

// Las sesiones delegadas por Mix no se persisten como sesiones manuales.
for(const n of ['queueSave','queueSave','queueSave','queueSave','ft030SaveQueued'])try{const base=globalThis[n];if(typeof base==='function'&&!base.ft058Wrapped){const w=function(...a){const s=n==='queueSave'?ft051Session?.():n==='queueSave'?ft052Session?.():n==='queueSave'?ft053Session?.():n==='queueSave'?ft054Session?.():ft030EnsurePreferenceGame?.()?.session;if(s?.mixScope)return;return base.apply(this,a);};w.ft058Wrapped=true;globalThis[n]=w;}}catch(_){}

function ft058Participants(game,s){const out=[];if(game==='mesa'){for(const r of s.relations||[])for(const pair of r.pairs||[])out.push(...pair);}else if(game==='bestworst'){for(const d of s.decisions||[])out.push(...(d.members||[]));}else if(game==='pivot'){if(Number(s.completedPartitions)>0)out.push(...(s.baseOrder||[]));}else if(game==='polish'){for(const d of s.decisions||[]){const a=s.leftIds?.[d.leftIndexBefore],b=s.rightIds?.[d.rightIndexBefore];if(a)out.push(a);if(b)out.push(b);}}return [...new Set(out.map(String))];}
function ft058Outcome(subset,game,participants=subset){const ps=new Set((participants||[]).map(String)),eligible=subset.filter(id=>ps.has(String(id))),src=eligible.length?eligible:subset,n=Math.min(5,Math.max(1,Math.floor(src.length/5)));return {game,members:[...src],bestIds:src.slice(0,n),worstIds:src.slice(-n),at:ft055Now()};}
function ft058RestoreAB(s){const pg=ft030EnsurePreferenceGame();for(const [id,x] of Object.entries(s.mixRatingsSnapshot||{})){if(x.existed)pg.ratings[id]=x.value;else delete pg.ratings[id];}const ps=new Set(s.mixPrimaryIds||[]);for(const k of Object.keys(pg.pairCounts||{})){const [a,b]=k.split('|');if(ps.has(a)&&ps.has(b))delete pg.pairCounts[k];}Object.assign(pg.pairCounts,s.mixPairSnapshot||{});}
function ft058CompleteRound(game,s,subset,participants=null){
  const members=(s.mixScope.ids||[]).map(String),current=ft058Working(),set=new Set(subset);if(subset.length!==members.length||!members.every(id=>set.has(String(id)))){ft055Toast('Mix detectó un resultado inconsistente y no aplicó la ronda provisional.');return false;}const next=ft055ReplaceRelative(current,members,subset);if(!ft057SameMembers(current,next)){ft055Toast('Mix detectó personajes duplicados o faltantes.');return false;}
  const d=ft057MaxMove(current,next);ft055Runtime.workingOrder=[...next];participants=(participants||ft058Participants(game,s)).map(String);ft055Runtime.lastOutcome=ft058Outcome(subset,game,participants);ft055Runtime.pendingChanges=ft057MaxMove(ft055Runtime.originalOrder,ft055Runtime.workingOrder).changed;ft055Runtime.recentParticipants=[...(ft055Runtime.recentParticipants||[]),participants].slice(-3);
  for(const id of participants)ft055Runtime.characterCoverage[String(id)]=ft058Coverage(id)+1;ft055Runtime.roundsCompleted=(Number(ft055Runtime.roundsCompleted)||0)+1;if(game==='polish'){ft055Runtime.polishCount=(Number(ft055Runtime.polishCount)||0)+1;ft055Runtime.exploratorySincePolish=0;}else ft055Runtime.exploratorySincePolish=(Number(ft055Runtime.exploratorySincePolish)||0)+1;
  const stats=ft058CoverageStats();ft055Runtime.history.push({round:ft055Runtime.roundsCompleted,game,count:participants.length,start:ft058PlanRange(members).start,end:ft058PlanRange(members).end,completedAt:ft055Now(),coverage:stats.touched});ft055Runtime.history=ft055Runtime.history.slice(-60);ft055Runtime.recentGames=[...(ft055Runtime.recentGames||[]),game].slice(-10);if(game==='polish'&&stats.ratio>=ft055Runtime.coverageGoal)ft055Runtime.readyToFinalize=true;else if(game!=='polish')ft055Runtime.readyToFinalize=false;ft055Runtime.currentPlan=null;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft055PlanNext();
  setTimeout(()=>{ft030SwitchMode?.('preference');ft055Show();ft055Toast(`Ronda enviada a Mix. ${d.changed} posiciones cambiaron en la vista provisional.`);},20);return true;
}
ft057FinishRound=function(game,s){if(!ft055Runtime||!s?.mixScope||s.mixScope.roundId!==ft055Runtime.currentPlan?.roundId)return false;if(!s.finished){ft055Toast('Termina primero esta ronda corta del minijuego.');return false;}const subset=game==='polish'?ft054ProposedOrder(s).map(String):(s.provisionalOrder||[]).map(String),participants=ft058Participants(game,s);ft057ClearGameSession(game,s);ft057CloseGameDialog(game);return ft058CompleteRound(game,s,subset,participants);};
function ft058FinishAB(){const s=ft030EnsurePreferenceGame()?.session;if(!s?.mixScope||s.mixScope.roundId!==ft055Runtime?.currentPlan?.roundId)return false;const data=ft030ResultData(s),combined=s.tierIds.flatMap(id=>(data.proposal[id]||[]).map(String)),memberSet=new Set(s.mixScope.ids.map(String)),currentMembers=ft058Working().filter(id=>memberSet.has(String(id))),participants=Object.keys(s.sessionCounts||{}).filter(id=>Number(s.sessionCounts[id])>0),pSet=new Set(participants),proposedParticipants=combined.filter(id=>pSet.has(String(id))),subset=proposedParticipants.length===participants.length?ft055ReplaceRelative(currentMembers,participants,proposedParticipants):currentMembers;ft058RestoreAB(s);ft030EnsurePreferenceGame().session=null;ft030ResultProposal=null;document.querySelector('#pgResultDialog')?.close();return ft058CompleteRound('ab',s,subset,participants);}

// Captura robusta: evita que listeners antiguos de Mesa/Pivot/Pulido guarden/reload antes de Mix.
function ft058InstallCommitCapture(){document.addEventListener('click',e=>{
  const sMesa=ft052Session?.(),sPivot=ft051Session?.(),sBW=ft053Session?.(),sPolish=ft054Session?.(),sAB=ft030EnsurePreferenceGame?.()?.session;
  if(e.target.closest('#ft052MesaPreviewApply')&&sMesa?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft057FinishRound('mesa',sMesa);return;}
  if(e.target.closest('#ft051PivotPreviewApply')&&sPivot?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft057FinishRound('pivot',sPivot);return;}
  if((e.target.closest('#ft053PreviewApply')||e.target.closest('#ft053PreviewFinish'))&&sBW?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft057FinishRound('bestworst',sBW);return;}
  if(e.target.closest('#ft054PreviewApply')&&sPolish?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft057FinishRound('polish',sPolish);return;}
  if(e.target.closest('#pgApplyResultBtn')&&sAB?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft058FinishAB();return;}
},true);}

// ---------------- Vista acumulada / guardado final ----------------
function ft058ActualMatchesStart(){const rt=ft055Runtime;if(!rt)return false;return ft055EqualOrder(ft058ActualCombined(rt),rt.originalOrder||[]);}
ft057RenderMixPreview=function(){
  if(!ft055Runtime)return;ft058EnsureRuntime();const before=ft055Runtime.originalOrder.map(String),after=ft058Working(),stats=ft057MaxMove(before,after),only=!!document.querySelector('#ft057MixOnlyChanges')?.checked,same=ft057SameMembers(before,after),sourceUnchanged=ft058ActualMatchesStart();const sub=document.querySelector('#ft057MixPreviewSubtitle');if(sub)sub.textContent=`${ft055Runtime.tierName} · ${ft055Runtime.roundsCompleted||0} juegos · ${ft058Profile().label}`;const box=document.querySelector('#ft057MixPreviewStats');if(box)box.innerHTML=`<div class="ft051-preview-stat"><strong>${before.length}</strong><span>personajes</span></div><div class="ft051-preview-stat"><strong>${stats.changed}</strong><span>posiciones distintas</span></div><div class="ft051-preview-stat"><strong>${stats.maxMove}</strong><span>mayor movimiento</span></div><div class="ft051-preview-stat"><strong>${ft055Runtime.polishCount||0}</strong><span>pulidos</span></div>`;const warn=document.querySelector('#ft057MixPreviewWarning');if(warn){warn.hidden=same&&sourceUnchanged;warn.textContent=!same?'No se puede aplicar: el orden provisional perdió o duplicó personajes.':!sourceUnchanged?'No se puede aplicar: la Tier List real cambió fuera de Mix desde que comenzó esta campaña.':'';}const br=stats.br,ar=stats.ar,aIds=only?before.filter(id=>br.get(id)!==ar.get(id)):before,bIds=only?after.filter(id=>br.get(id)!==ar.get(id)):after;const a=document.querySelector('#ft057MixOriginal'),b=document.querySelector('#ft057MixProposed');if(a)a.innerHTML=aIds.length?aIds.map(id=>ft057PreviewRow(id,br.get(id),br,ar)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';if(b)b.innerHTML=bIds.length?bIds.map(id=>ft057PreviewRow(id,ar.get(id),br,ar)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';const apply=document.querySelector('#ft057MixApply');if(apply){apply.disabled=!(same&&sourceUnchanged&&stats.changed>0);apply.textContent=ft055Runtime.readyToFinalize?'Aplicar Mix a la Tier List':'Aplicar ahora (campaña aún puede continuar)';}
};

// Re-enlaza el botón del diálogo porque v0.5.7 lo registró con una referencia vieja.

// ---------------- UI del director ----------------
function ft058ModeText(){const r=ft055Runtime;if(!r)return '';if(r.mode==='tierfight')return `Tier Fights · ${r.tierNames?.join(' ↔ ')} · ${r.fightSize}+${r.fightSize}`;if(r.mode==='section')return `Sección #${r.sectionStart+1}–#${r.sectionEnd+1}`;return 'Tier completo';}
function ft058GameText(g){return g==='ab'?'A/B':ft055GameLabel(g);}
function ft058HistoryHtml(){const h=(ft055Runtime?.history||[]).slice().reverse();return h.length?h.slice(0,10).map(x=>`<div class="ft055-history-row"><strong>#${x.round}</strong><span>${ft055Esc(ft058GameText(x.game))}<br><em>${x.count} personajes · cobertura ${x.coverage||0}</em></span><span>✓</span></div>`).join(''):'<div class="ft055-empty">Todavía no terminaste ningún juego Mix.</div>';}
ft055GameLabel=function(g){return g==='ab'?'A/B':g==='mesa'?'Mesa':g==='bestworst'?'Mejor / Peor':g==='pivot'?'Pivot Rush':g==='polish'?'Pulido Final':g;};
ft055GameIcon=function(g){return g==='ab'?'⚔️':g==='mesa'?'🧩':g==='bestworst'?'↕️':g==='pivot'?'🎯':g==='polish'?'✨':'🎲';};
ft055GameDescription=function(g){if(g==='ab')return 'Comparaciones rápidas. Normalmente usa vecinos (Ordenar) y ocasionalmente Recalibrar; en Tier Fights usa la frontera real de A/B.';if(g==='mesa')return 'Ordena unas pocas mesas y entrega el resultado al orden provisional de Mix.';if(g==='bestworst')return 'Detecta extremos con anclas heredadas y candidatos nuevos.';if(g==='pivot')return 'Usa pocos pivotes para separar rápidamente candidatos alrededor de referencias conocidas.';if(g==='polish')return 'Consolida el orden provisional. Después de un pulido, Mix puede seguir refinando.';return '';};
ft055RenderRun=function(){
  const run=document.querySelector('#ft055Run');if(!run||!ft055Runtime)return;ft058EnsureRuntime();
  const p=ft055Runtime.currentPlan,cs=ft058CoverageStats(),delta=ft057MaxMove(ft055Runtime.originalOrder,ft058Working());
  const pct=Math.round(cs.ratio*100),goal=Math.round((ft055Runtime.coverageGoal||1)*100),first=(Number(ft055Runtime.roundsCompleted)||0)===0;
  const canPolish=(Number(ft055Runtime.roundsCompleted)||0)>0&&p?.game!=='polish';
  let main='<section class="ft055-card"><h3>Preparando siguiente juego…</h3></section>';
  if(p){
    const unit=(p.game==='ab'||p.game==='polish')?'duelos':p.game==='mesa'?'mesas':p.game==='bestworst'?'grupos':'pivotes';
    const polishBtn=canPolish?'<button class="btn secondary" type="button" data-ft058-action="polish">'+(ft055Runtime.exploratorySincePolish>=3?'Jugar Pulido Final ahora':'Adelantar Pulido Final')+'</button>':'';
    const inherit=ft055Runtime.lastOutcome?'<div class="ft058-auto">Herencia activa: el juego puede reutilizar entre 1 y 5 personajes de cada extremo anterior y completar con candidatos nuevos.</div>':'';
    main='<section class="ft055-card '+(ft055Runtime.readyToFinalize?'ft058-ready':'')+'">'
      +'<div class="ft055-plan-head"><div><span class="ft055-game-chip">'+ft055GameIcon(p.game)+' '+ft055Esc(ft055GameLabel(p.game))+'</span>'
      +'<div class="ft055-range">'+p.ids.length+' candidatos<small>'+ft055Esc(ft055Runtime.tierName)+' · máximo de esta aparición: '+p.limit+' '+unit+'</small></div></div>'
      +'<span class="muted">Juego '+(Number(ft055Runtime.roundsCompleted)+1)+'</span></div>'
      +'<p style="margin-top:10px">'+ft055Esc(ft055GameDescription(p.game))+'</p><div class="ft055-thumbs">'+ft055Thumbs(p)+'</div>'
      +'<div class="ft058-actions"><button class="btn" type="button" data-ft055-action="play">'+(first?'Comenzar Mix':'Jugar siguiente juego')+'</button>'
      +'<button class="btn secondary" type="button" data-ft055-action="reroll">Cambiar juego / candidatos</button>'
      +'<button class="btn secondary" type="button" data-ft057-action="preview">Ver progreso acumulado</button>'+polishBtn+'</div>'+inherit
      +'<div class="ft057-unsaved"><strong>Provisional:</strong> los juegos actualizan Mix; la Tier List real se guarda una sola vez al finalizar.</div></section>';
  }
  run.innerHTML='<div class="ft056-progress"><div><strong>'+cs.touched+'/'+cs.total+'</strong><span>personajes que participaron al menos una vez · objetivo '+goal+'%</span></div><div class="ft056-bar"><i style="width:'+pct+'%"></i></div><b>'+pct+'%</b></div>'
    +'<div class="ft058-progress-meta"><span class="ft058-pill"><strong>'+ft058Profile().label+'</strong> · intensidad</span><span class="ft058-pill"><strong>'+ft058ModeText()+'</strong></span><span class="ft058-pill"><strong>'+(ft055Runtime.exploratorySincePolish||0)+'</strong> juegos desde último pulido</span><span class="ft058-pill"><strong>'+(ft055Runtime.polishCount||0)+'</strong> pulidos</span></div>'
    +'<div class="ft055-dashboard"><div class="ft055-main">'+main+'</div><aside class="ft055-side"><div class="ft055-stats"><div class="ft055-stat"><strong>'+(Number(ft055Runtime.roundsCompleted)||0)+'</strong><span>juegos acumulados</span></div><div class="ft055-stat"><strong>'+delta.changed+'</strong><span>posiciones provisionales cambiadas</span></div></div><section class="ft055-card"><h3>Historial de este start.bat</h3><div class="ft055-history">'+ft058HistoryHtml()+'</div><div class="ft057-mix-actions"><button class="btn secondary" type="button" data-ft057-action="preview">Vista previa Mix</button></div></section></aside></div>';
};
function ft058InstallActions(){document.addEventListener('click',e=>{const b=e.target.closest('[data-ft058-action="polish"]');if(!b)return;e.preventDefault();if(!ft055Runtime)return;ft055Runtime.forcePolish=true;ft055PlanNext();},true);}

function ft058EnsureHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;ft057EnsureHub?.();const card=document.querySelector('#ft055MixCard'),badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.5.8 · Mix Director';if(card){
  const tag=card.querySelector('.ft049a-game-tag'), summary=card.querySelector('p');
  if(tag)tag.textContent='EXPERIMENTAL · v0.5.8';
  if(summary)summary.textContent='Director acumulativo: Tier completo, sección o Tier Fights. A/B, Mesa, Mejor / Peor, Pivot Rush y Pulido Final comparten un único orden provisional.';const st=card.querySelector('#ft055HubStatus');if(st)st.textContent='Mix Director · cobertura + herencia + intensidades.';const b=card.querySelector('[data-ft055-open="mix"]');if(b)b.textContent='Abrir Mix Director';}const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Ahora:</strong> v0.5.8 convierte Mix en un <strong>director acumulativo</strong>. Cada juego aporta evidencia, hereda extremos del anterior y prioriza candidatos nuevos. A/B entra en la rotación y Tier Fights reutiliza su frontera real.';ft058SetBrand();
}
function ft058PatchPanel(){ft058InjectSetup();const panel=document.querySelector('#ft055Panel');if(panel){const chip=panel.querySelector('.pg-phase-chip');if(chip)chip.textContent='Mix · v0.5.8';const strong=panel.querySelector('.ft055-topbar strong');if(strong)strong.textContent='Mix Director · campaña acumulativa';const note=panel.querySelector('.ft055-note');if(note)note.innerHTML='<strong>v0.5.8:</strong> elige <strong>Tier completo</strong>, <strong>Sección</strong> o <strong>Tier Fights</strong>, y una intensidad. Cada minijuego hace una ronda corta, hereda referencias de los extremos anteriores y alimenta el mismo orden provisional. <strong>Normal garantiza que todos participen al menos una vez antes del cierre recomendado.</strong>';const start=document.querySelector('#ft055Start');if(start)start.textContent='Comenzar Mix';}const stop=document.querySelector('#ft055Stop');if(stop)stop.textContent='Finalizar / revisar Mix';}

function ft058PatchRender(){const base=ft055Render;ft055Render=function(){const r=base.apply(this,arguments);ft058PatchPanel();if(ft055Open&&ft055Runtime)ft055RenderRun();ft058SetBrand();return r;};}
function ft058PatchGamePreviewLabels(){const refresh=()=>{const ab=ft030EnsurePreferenceGame?.()?.session;if(ab?.mixScope){const apply=document.querySelector('#pgApplyResultBtn');if(apply){apply.hidden=false;apply.textContent='Enviar resultado a Mix';}}};const base=ft030OpenResult;if(typeof base==='function'&&!base.ft058Wrapped){const w=function(){const r=base.apply(this,arguments);refresh();return r;};w.ft058Wrapped=true;ft030OpenResult=w;}}

function ft058Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#ft055Panel')||typeof ft059ApplyMix!=='function'){if(attempt<180)setTimeout(()=>ft058Init(attempt+1),70);return;}
  ft058InjectStyle();ft058OwnBrand();ft058PatchPanel();ft058PatchRender();ft058InstallCommitCapture();ft058InstallActions();ft058PatchGamePreviewLabels();ft058EnsureRuntime();ft058EnsureHub();if(ft055Runtime&&!ft055Runtime.currentPlan)ft055PlanNext();if(ft055Open)ft055Render();
  document.addEventListener('tiermaker:view',event=>{if(event.detail.preference){ft058EnsureHub();ft058SetBrand();}});
  console.info('[Furry Tier Maker v0.5.8] Mix Director activo');
}
setTimeout(()=>ft058Init(),40);
