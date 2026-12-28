// Furry Tier Maker v0.5.9 — estabilización de Mix + Pulido Final multi-contenedor.
// Esta versión NO añade minijuegos nuevos. Corrige UX/navegación/guardado y convierte
// Pulido Final en el cierre real de la campaña.

const FT059_VERSION='0.5.9';
const FT059_LABEL='v0.5.9 · local';
const FT059_POLISH_CONTAINERS={express:2,rapid:3,normal:4,extended:5,deep:6};

function ft059Esc(v=''){return typeof ft055Esc==='function'?ft055Esc(v):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function ft059SetBrand(){
  const sub=document.querySelector('.brand-sub');if(sub&&sub.textContent!==FT059_LABEL)sub.textContent=FT059_LABEL;
  
}
try{ft058SetBrand=ft059SetBrand;}catch(_){ }

function ft059InjectStyle(){
  if(document.querySelector('#ft059Style'))return;
  const s=document.createElement('style');s.id='ft059Style';s.textContent=`
    #ft049aPreferenceHub .ft049a-game-tag,#ft049aPreferenceHub .ft049a-version-badge{display:none!important}
    #ft049aPreferenceHub .ft049a-game-card-top{min-height:30px}
    .ft059-button-field{align-self:stretch!important}.ft059-button-field>select{display:none!important}
    .ft059-segment{display:grid;grid-template-columns:repeat(var(--ft059-cols,3),minmax(0,1fr));gap:6px;margin-top:6px}
    .ft059-segment button{min-height:39px;padding:8px 9px;border:1px solid #343b46;border-radius:10px;background:#11151b;color:var(--text);font-weight:850;font-size:10px;cursor:pointer}
    .ft059-segment button:hover{border-color:#765fc2;background:#1a1626}.ft059-segment button.active{border-color:#9f7cff;background:#241a3a;box-shadow:0 0 0 1px rgba(159,124,255,.2) inset}
    .ft059-segment button small{display:block;margin-top:2px;color:var(--muted);font-size:7px;font-weight:650}
    #ft055Setup{grid-template-columns:minmax(240px,1fr) minmax(300px,.8fr) minmax(430px,1.15fr) minmax(180px,.45fr)!important;align-items:start!important}
    #ft055Setup>.ft058-start-cell{grid-column:1/-1!important}
    #ft058Extra{align-self:start!important;min-height:62px;padding-top:0!important}.ft059-extra-title{display:block;min-height:14px;margin-bottom:6px;color:var(--muted);font-size:11px}
    #ft058Extra select,#ft058Extra input{min-height:40px}
    .ft059-final-card{border-color:#6b55a2!important;background:#171222!important}.ft059-final-card h3{font-size:20px;margin:0 0 7px}.ft059-final-card p{color:var(--muted);line-height:1.5}
    .ft059-polish-setup{display:grid;gap:6px;color:var(--muted);font-size:11px}.ft059-polish-buttons{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.ft059-polish-buttons button{padding:9px 7px;border:1px solid #343b46;border-radius:9px;background:#11151b;color:var(--text);cursor:pointer;font-weight:850}.ft059-polish-buttons button.active{border-color:#9f7cff;background:#241a3a}
    .ft059-polish-arena{max-width:1500px;width:100%;margin:16px auto 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:10px;align-items:stretch}
    .ft059-polish-lane{min-width:0;border:1px solid #303641;border-radius:14px;background:linear-gradient(180deg,#11151b,#0b0e13);padding:10px;display:grid;gap:8px;align-content:start}.ft059-polish-lane.empty{opacity:.48}
    .ft059-polish-head{display:flex;justify-content:space-between;gap:8px;align-items:center}.ft059-polish-head strong{font-size:11px}.ft059-polish-head span{font-size:8px;color:var(--muted)}
    .ft059-polish-pick{width:100%;padding:0;border:1px solid #3a414d;border-radius:11px;overflow:hidden;background:#11151b;color:var(--text);text-align:left;cursor:pointer}.ft059-polish-pick:hover{border-color:#9d84ef}.ft059-polish-pick img{width:100%;aspect-ratio:1/1;object-fit:cover;background:#07090d;display:block}.ft059-polish-meta{padding:8px}.ft059-polish-meta strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px}.ft059-polish-meta small{display:block;margin-top:2px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:8px}.ft059-polish-key{display:inline-flex;margin-top:7px;padding:3px 6px;border:1px solid #4a4358;border-radius:999px;color:#c9bafb;font-size:8px;font-weight:900}
    .ft059-polish-queue{display:flex;gap:4px;min-height:30px}.ft059-polish-q{width:30px;height:30px;border-radius:5px;object-fit:cover;opacity:.75}.ft059-polish-empty{display:grid;place-items:center;min-height:170px;color:var(--muted);font-size:9px;text-align:center}
    @media(max-width:1400px){#ft055Setup{grid-template-columns:1fr 1fr!important}#ft055Setup>.ft058-start-cell{grid-column:1/-1!important}.ft059-segment{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:720px){#ft055Setup{grid-template-columns:1fr!important}.ft059-segment,.ft059-polish-buttons{grid-template-columns:1fr 1fr!important}}
  `;document.head.append(s);
}

// ---------------------------------------------------------------------------
// Lobby limpio: sin badges de disponibilidad/experimental/versiones.
// ---------------------------------------------------------------------------
const ft059BaseEnsureHub=typeof ft058EnsureHub==='function'?ft058EnsureHub:null;
function ft059CleanHub(){
  const hub=document.querySelector('#ft049aPreferenceHub');if(!hub)return;
  hub.querySelectorAll('.ft049a-game-tag').forEach(x=>x.remove());
  const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.remove();
  const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Elige una herramienta individual o usa Mix para combinar minijuegos y construir un orden provisional antes de guardar.';
  const card=document.querySelector('#ft055MixCard');if(card){const h=card.querySelector('h2');if(h)h.textContent='Mix de minijuegos';const p=card.querySelector('p');if(p)p.textContent='Combina A/B, Mesa, Mejor / Peor, Pivot Rush y un Pulido Final de cierre sobre un único orden provisional.';const st=card.querySelector('#ft055HubStatus');if(st)st.textContent='Campaña acumulativa con cobertura, herencia y Tier Fights.';const b=card.querySelector('[data-ft055-open="mix"]');if(b)b.textContent='Abrir Mix';}
  const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>Mix:</strong> cada minijuego aporta información al mismo orden provisional. La Tier List real solo cambia al terminar el Pulido Final y confirmar el guardado.';
}
try{ft058EnsureHub=function(){if(ft059BaseEnsureHub)ft059BaseEnsureHub();ft059CleanHub();};}catch(_){ }

// ---------------------------------------------------------------------------
// Setup: Objetivo e Intensidad como botones; el select queda oculto por compatibilidad.
// ---------------------------------------------------------------------------
function ft059SyncSegment(selectId){
  const sel=document.querySelector('#'+selectId),box=document.querySelector(`[data-ft059-for="${selectId}"]`);if(!sel||!box)return;
  box.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.value===sel.value));
}
function ft059MakeSegment(selectId,items,cols){
  const sel=document.querySelector('#'+selectId);if(!sel)return;const label=sel.closest('label');if(!label)return;label.classList.add('ft059-button-field');
  let box=label.querySelector(`[data-ft059-for="${selectId}"]`);if(!box){box=document.createElement('div');box.className='ft059-segment';box.dataset.ft059For=selectId;box.style.setProperty('--ft059-cols',String(cols||items.length));box.innerHTML=items.map(x=>`<button type="button" data-value="${ft059Esc(x.value)}">${ft059Esc(x.label)}${x.note?`<small>${ft059Esc(x.note)}</small>`:''}</button>`).join('');label.append(box);box.addEventListener('click',e=>{const b=e.target.closest('button[data-value]');if(!b)return;e.preventDefault();if(sel.value===b.dataset.value)return;sel.value=b.dataset.value;sel.dispatchEvent(new Event('change',{bubbles:true}));try{ft058RefreshSetup();}catch(_){ }ft059RenderExtra();ft059SyncSegment(selectId);});}
  ft059SyncSegment(selectId);
}
function ft059RenderExtra(){
  const extra=document.querySelector('#ft058Extra'),mode=document.querySelector('#ft058CampaignMode')?.value||'tier',tierId=document.querySelector('#ft055Tier')?.value,total=ft058ActualTier(tierId).length;if(!extra)return;
  if(mode==='section'){
    const oldA=Number(document.querySelector('#ft058SectionStart')?.value)||1,oldB=Number(document.querySelector('#ft058SectionEnd')?.value)||total;
    extra.innerHTML=`<span class="ft059-extra-title">Sección (puestos)</span><span><input id="ft058SectionStart" type="number" min="1" max="${Math.max(1,total)}" value="${Math.min(Math.max(1,oldA),Math.max(1,total))}" style="width:48%;padding:10px;background:#0b0e13;color:var(--text);border:1px solid #383f4a;border-radius:9px"> <input id="ft058SectionEnd" type="number" min="1" max="${Math.max(1,total)}" value="${Math.min(Math.max(1,oldB),Math.max(1,total))}" style="width:48%;padding:10px;background:#0b0e13;color:var(--text);border:1px solid #383f4a;border-radius:9px"></span>`;
  }else if(mode==='tierfight'){
    const tiers=ft055Tiers(),i=tiers.findIndex(t=>String(t.id)===String(tierId)),lower=tiers[i+1],old=Number(document.querySelector('#ft058FightSize')?.value)||20;
    extra.innerHTML=`<span class="ft059-extra-title">Tier Fights · frontera</span><select id="ft058FightSize"><option ${old===10?'selected':''}>10</option><option ${old===20?'selected':''}>20</option><option ${old===30?'selected':''}>30</option><option ${old===40?'selected':''}>40</option><option ${old===50?'selected':''}>50</option></select><span class="ft057-setup-help">${lower?`${ft059Esc(ft055Tier(tierId)?.name||tierId)} ↔ ${ft059Esc(lower.name||lower.id)}`:'Elige un tier que tenga otro debajo.'}</span>`;
  }else{
    const prof=FT058_PROFILES[document.querySelector('#ft058Intensity')?.value||'normal']||FT058_PROFILES.normal;
    extra.innerHTML=`<span class="ft059-extra-title">Cobertura objetivo</span><span class="ft057-setup-help">${prof.coverage>=1?'100%: todos participan al menos una vez antes del Pulido Final automático.':'Cobertura parcial; algunos personajes pueden quedar fuera para mantener la sesión corta.'}</span>`;
  }
}
function ft059EnhanceSetup(){
  ft059MakeSegment('ft058CampaignMode',[
    {value:'tier',label:'Tier completo',note:'recorre todo el tier'},
    {value:'section',label:'Sección',note:'solo un tramo'},
    {value:'tierfight',label:'Tier Fights',note:'frontera entre tiers'}
  ],3);
  ft059MakeSegment('ft058Intensity',[
    {value:'express',label:'Express',note:'muy corta'},
    {value:'rapid',label:'Rápida',note:'ligera'},
    {value:'normal',label:'Normal',note:'100% cobertura'},
    {value:'extended',label:'Extendida',note:'más repeticiones'},
    {value:'deep',label:'Profunda',note:'máxima revisión'}
  ],5);
  ft059RenderExtra();
}

const ft059BasePatchPanel=typeof ft058PatchPanel==='function'?ft058PatchPanel:null;
try{ft058PatchPanel=function(){if(ft059BasePatchPanel)ft059BasePatchPanel();const panel=document.querySelector('#ft055Panel');if(panel){const chip=panel.querySelector('.pg-phase-chip');if(chip)chip.textContent='Mix';const strong=panel.querySelector('.ft055-topbar strong');if(strong)strong.textContent='Mix de minijuegos · campaña acumulativa';const note=panel.querySelector('.ft055-note');if(note)note.innerHTML='Elige <strong>Tier completo</strong>, <strong>Sección</strong> o <strong>Tier Fights</strong> y una intensidad. Los minijuegos alimentan el mismo orden provisional; <strong>Normal cubre a todos antes del cierre automático</strong>. Pulido Final es el cierre de la campaña.';}ft059EnhanceSetup();ft059PatchStopButton();ft059SetBrand();};}catch(_){ }

// ---------------------------------------------------------------------------
// Director: Normal/Extendida/Profunda no pueden saltar a Pulido antes de cobertura.
// El Pulido manual se desbloquea tras 3 juegos.
// ---------------------------------------------------------------------------
try{ft058ChooseGame=function(){
  ft058EnsureRuntime();const r=ft055Runtime,stats=ft058CoverageStats();
  if(r.campaignFinished)return null;
  if(r.forcePolish){r.forcePolish=false;return Number(r.roundsCompleted)>=3?'polish':null;}
  if(stats.ratio>=r.coverageGoal&&r.exploratorySincePolish>=3&&r.recentGames.at(-1)!=='polish')return 'polish';
  const allowed=['mesa','bestworst','pivot','ab'],last=r.recentGames.at(-1);let deck=(r.gameDeck||[]).filter(x=>allowed.includes(x));if(!deck.length){deck=ft058Shuffle(allowed);if(deck[0]===last&&deck.length>1)[deck[0],deck[1]]=[deck[1],deck[0]];}const g=deck.shift();r.gameDeck=deck;return g||'mesa';
};}catch(_){ }

try{ft055PlanNext=function(){
  if(!ft055Runtime)return null;ft058EnsureRuntime();if(ft055Runtime.campaignFinished){ft055Runtime.currentPlan=null;ft055SaveRuntime();ft055Render();return null;}
  const game=ft058ChooseGame();if(!game){ft055Render();return null;}
  const ids=game==='polish'?[...ft058TargetPool()]:ft058SelectCandidates(game);if(ids.length<2)return null;const rg=ft058PlanRange(ids),roundId=`${ft055RunId}:${Date.now()}:${Math.random().toString(36).slice(2,7)}`;
  const p={roundId,game,start:rg.start,end:rg.end,ids,tierId:ft055Runtime.tierId,tierName:ft055Runtime.tierName,createdAt:ft055Now(),campaignSize:ft058TargetPool().length,mode:ft055Runtime.mode,intensity:ft055Runtime.intensity,limit:Number(ft058Profile()[game])||0};ft055Runtime.currentPlan=p;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft055Render();return p;
};}catch(_){ }

// ---------------------------------------------------------------------------
// Navegación: cada juego ocupa su propia sección. Mix se oculta durante el juego.
// ---------------------------------------------------------------------------
function ft059HideMixPanel(){try{ft055Open=false;}catch(_){ }const p=document.querySelector('#ft055Panel');if(p)p.hidden=true;}
function ft059HideGamePanels(){
  try{ft051HidePivot?.();}catch(_){ }try{ft052HideMesa?.();}catch(_){ }try{ft053Hide?.();}catch(_){ }try{ft054Hide?.();}catch(_){ }
  const pg=document.querySelector('#pgGamePanel');if(pg)pg.hidden=true;
}
const ft059BaseLaunchPlan=typeof ft055LaunchPlan==='function'?ft055LaunchPlan:null;
try{ft055LaunchPlan=function(){
  const p=ft055Runtime?.currentPlan;if(!p)return;
  if(p.game==='polish'){
    const active=ft054Session?.();if(active?.mixScope?.roundId===p.roundId){ft054Show();return;}
    const manual=ft055ActiveManualSession?.()||[];if(manual.length){ft055Toast('Antes de iniciar Pulido Final, termina o cancela la sesión manual activa: '+manual.join(', ')+'.');ft055Show();return;}
    const count=FT059_POLISH_CONTAINERS[ft055Runtime.intensity]||4,s=ft059CreatePolishSession(p.tierId,p.ids,count,ft055ScopeMeta(p),ft055Runtime.tierName);ft054Root().session=s;ft054Root().lastRun=null;ft054Show();return;
  }
  return ft059BaseLaunchPlan?.apply(this,arguments);
};}catch(_){ }

// ---------------------------------------------------------------------------
// Pulido Final multi-contenedor (2..6). No autocompleta ningún contenedor.
// ---------------------------------------------------------------------------
function ft059SplitK(ids,k){const out=Array.from({length:k},()=>[]);(ids||[]).forEach((id,i)=>out[i%k].push(String(id)));return out;}
function ft059SelectedPolishCount(){const n=Number(document.querySelector('#ft059PolishCount')?.value)||4;return Math.max(2,Math.min(6,n));}
function ft059CreatePolishSession(tierId,ids,count,mixScope=null,tierName=null){
  const k=Math.max(2,Math.min(6,Number(count)||4)),containers=ft059SplitK(ids,k);
  return {schemaVersion:2,engine:'pulido-multiway-v2',active:true,tierId:String(tierId),tierName:tierName||gameTier(tierId)?.name||tierId,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids.map(String)],containers,indices:Array(k).fill(0),containerCount:k,merged:[],decisions:[],comparisonsCompleted:0,finished:false,finishedAt:null,mixScope};
}
try{ft054NewSession=function(tierId){
  const tier=gameTier(tierId),ids=(state?.project?.tierContents?.[tierId]||[]).map(String);if(!tier){ft030Toast('No pude encontrar ese tier.');return null;}if(ids.length<2){ft030Toast('Ese tier necesita al menos 2 personajes para usar Pulido Final.');return null;}
  const s=ft059CreatePolishSession(tierId,ids,ft059SelectedPolishCount(),null,tier.name||tier.id);ft054Root().session=s;ft054Root().lastRun=null;queueSave();return s;
};}catch(_){ }
function ft059IsMulti(s=ft054Session?.()){return !!(s&&Array.isArray(s.containers)&&Array.isArray(s.indices));}
const ft059BaseRemaining=typeof ft054Remaining==='function'?ft054Remaining:null;
const ft059BaseProposedOrder=typeof ft054ProposedOrder==='function'?ft054ProposedOrder:null;
const ft059BaseChoose=typeof ft054Choose==='function'?ft054Choose:null;
const ft059BaseUndo=typeof ft054UndoDecision==='function'?ft054UndoDecision:null;
const ft059BaseRenderStage=typeof ft054RenderStage==='function'?ft054RenderStage:null;
try{ft054Remaining=function(s=ft054Session?.()){if(!ft059IsMulti(s))return ft059BaseRemaining?ft059BaseRemaining(s):0;return s.containers.reduce((n,c,i)=>n+Math.max(0,c.length-(s.indices[i]||0)),0);};}catch(_){ }
try{ft054ProposedOrder=function(s=ft054Session?.()){if(!s)return [];if(!ft059IsMulti(s))return ft059BaseProposedOrder?ft059BaseProposedOrder(s):[...(s.merged||[])];const out=[...(s.merged||[])];if(s.finished)return out;const unresolved=new Set();s.containers.forEach((c,i)=>c.slice(s.indices[i]||0).forEach(id=>unresolved.add(String(id))));out.push(...s.baseOrder.filter(id=>unresolved.has(String(id))));return out;};}catch(_){ }
try{ft054Choose=function(which){
  const s=ft054Session?.();if(!s||s.finished)return;if(!ft059IsMulti(s))return ft059BaseChoose?ft059BaseChoose(which):undefined;let idx=typeof which==='number'?which:Number(String(which).replace(/^c/,''));if(!Number.isInteger(idx)||idx<0||idx>=s.containers.length)return;const pos=s.indices[idx]||0,id=s.containers[idx]?.[pos];if(!id)return;
  const decision={container:idx,id:String(id),indicesBefore:[...s.indices],at:gameNow()};s.merged.push(String(id));s.indices[idx]=pos+1;s.decisions.push(decision);s.comparisonsCompleted=s.decisions.length;s.updatedAt=gameNow();if(ft054Remaining(s)===0){s.finished=true;s.finishedAt=gameNow();}queueSave();ft054Render();
};}catch(_){ }
try{ft054UndoDecision=function(){const s=ft054Session?.();if(!s?.decisions?.length){ft030Toast('Todavía no hay una elección para deshacer.');return;}if(!ft059IsMulti(s))return ft059BaseUndo?ft059BaseUndo():undefined;const d=s.decisions.pop();s.indices=[...(d.indicesBefore||s.indices)];s.merged.pop();s.comparisonsCompleted=s.decisions.length;s.finished=false;s.finishedAt=null;s.updatedAt=gameNow();queueSave();ft054Render();};}catch(_){ }
function ft059PolishQueue(s,i){return (s.containers[i]||[]).slice((s.indices[i]||0)+1,(s.indices[i]||0)+4).map(id=>`<img class="ft059-polish-q" src="${ft059Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async">`).join('');}
function ft059PolishLane(s,i){const c=s.containers[i]||[],p=s.indices[i]||0,id=c[p],label=String.fromCharCode(65+i);if(!id)return `<section class="ft059-polish-lane empty"><div class="ft059-polish-head"><strong>CONTENEDOR ${label}</strong><span>vacío</span></div><div class="ft059-polish-empty">Este contenedor ya fue vaciado.</div></section>`;return `<section class="ft059-polish-lane"><div class="ft059-polish-head"><strong>CONTENEDOR ${label}</strong><span>${p+1} / ${c.length}</span></div><button type="button" class="ft059-polish-pick" data-ft054-choose="c${i}"><img src="${ft059Esc(gameMedia(id))}" alt="" decoding="async"><div class="ft059-polish-meta"><strong>${ft059Esc(gameName(id))}</strong><small>${ft059Esc(gameFranchise(id))}</small><span class="ft059-polish-key">${i+1} · colocar ahora</span></div></button><div class="ft059-polish-queue">${ft059PolishQueue(s,i)}</div></section>`;}
try{ft054RenderStage=function(s){
  const stage=document.querySelector('#ft054Stage');if(!stage)return;if(!ft059IsMulti(s))return ft059BaseRenderStage?ft059BaseRenderStage(s):undefined;
  if(s.finished){stage.innerHTML=`<div class="ft054-finished"><h2>Pulido Final completado ✓</h2><p>Vaciaste los <strong>${s.containerCount}</strong> contenedores y confirmaste las ${s.baseOrder.length} posiciones de <strong>${ft059Esc(s.tierName)}</strong>.</p><div class="ft054-finished-actions"><button class="btn secondary" type="button" data-ft054-action="undo">↶ Deshacer última elección</button><button class="btn" type="button" data-ft054-action="preview">Ver resultado final</button></div></div>`;return;}
  stage.innerHTML=`<div class="ft059-polish-arena">${s.containers.map((_,i)=>ft059PolishLane(s,i)).join('')}</div><div class="ft054-controls"><div class="ft054-help"><strong>¿Cuál debe ser el siguiente del ranking?</strong><br>Elige la carta frontal de cualquier contenedor. Ningún bloque se autocompleta: el Pulido termina solo cuando todos quedan vacíos.</div><div class="ft054-control-actions"><button class="btn secondary" type="button" data-ft054-action="undo" ${s.decisions.length?'':'disabled'}>↶ Deshacer</button></div></div>${ft054BuiltHtml(s)}`;
};}catch(_){ }
const ft059BasePolishRender=typeof ft054Render==='function'?ft054Render:null;
try{ft054Render=function(){const r=ft059BasePolishRender?.apply(this,arguments);const s=ft054Session?.();if(!ft054Open||!s||!ft059IsMulti(s))return r;const status=document.querySelector('#ft054Status');if(status)status.textContent=`${s.tierName} · ${s.containerCount} contenedores · ${s.decisions.length} posiciones confirmadas`;const p=document.querySelector('#ft054Progress');if(p)p.innerHTML=`<div><strong>${s.finished?'Pulido completado':`Posición ${s.decisions.length+1}`}</strong><span>${s.finished?`${s.baseOrder.length} personajes listos para revisar.`:`${s.merged.length} de ${s.baseOrder.length} colocados · ${ft054Remaining(s)} pendientes.`}</span></div><span>${s.containerCount} contenedores</span>`;ft054RenderStage(s);return r;};}catch(_){ }
function ft059PatchPolishSetup(){
  const setup=document.querySelector('#ft054Setup');if(!setup)return;if(!document.querySelector('#ft059PolishCountField')){const field=document.createElement('div');field.id='ft059PolishCountField';field.className='ft059-polish-setup';field.innerHTML=`<span>Contenedores</span><input id="ft059PolishCount" type="hidden" value="4"><div class="ft059-polish-buttons">${[2,3,4,5,6].map(n=>`<button type="button" data-ft059-polish-count="${n}" class="${n===4?'active':''}">${n}</button>`).join('')}</div>`;setup.insertBefore(field,document.querySelector('#ft054Start'));field.addEventListener('click',e=>{const b=e.target.closest('[data-ft059-polish-count]');if(!b)return;e.preventDefault();document.querySelector('#ft059PolishCount').value=b.dataset.ft059PolishCount;field.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));});}
  setup.style.gridTemplateColumns='minmax(240px,1fr) minmax(280px,.7fr) auto';const note=document.querySelector('#ft054Panel .ft054-note');if(note)note.innerHTML='<strong>Cómo funciona:</strong> el orden actual se reparte en varios contenedores conservando el orden interno de cada uno. En cada paso eliges cuál carta frontal debe entrar ahora al ranking. <strong>El juego no termina cuando un contenedor se vacía:</strong> continúa hasta vaciarlos todos. Nada toca la Tier List hasta la vista previa final.';const strong=document.querySelector('#ft054Panel .ft054-topbar strong');if(strong)strong.textContent='Fusionar varios órdenes sin empezar de cero';
}
function ft059PolishKeyboard(e){if(!ft054Open||document.querySelector('#ft054MergePreviewDialog')?.open||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;const s=ft054Session?.();if(!ft059IsMulti(s))return;const n=Number(e.key);if(n>=1&&n<=6&&n<=s.containerCount){e.preventDefault();e.stopImmediatePropagation();ft054Choose(n-1);}}

// Mix necesita contar las elecciones del Pulido multiway como participantes.
const ft059BaseParticipants=typeof ft058Participants==='function'?ft058Participants:null;
try{ft058Participants=function(game,s){if(game==='polish'&&ft059IsMulti(s))return [...new Set((s.decisions||[]).map(d=>String(d.id)))];return ft059BaseParticipants?ft059BaseParticipants(game,s):[];};}catch(_){ }

// ---------------------------------------------------------------------------
// Completar ronda: Pulido Final CIERRA la campaña. No genera otro juego.
// ---------------------------------------------------------------------------
try{ft058CompleteRound=function(game,s,subset,participants=null){
  const members=(s.mixScope.ids||[]).map(String),current=ft058Working(),set=new Set(subset);if(subset.length!==members.length||!members.every(id=>set.has(String(id)))){ft055Toast('Mix detectó un resultado inconsistente y no aplicó la ronda provisional.');return false;}const next=ft055ReplaceRelative(current,members,subset);if(!ft057SameMembers(current,next)){ft055Toast('Mix detectó personajes duplicados o faltantes.');return false;}
  const d=ft057MaxMove(current,next);ft055Runtime.workingOrder=[...next];participants=(participants||ft058Participants(game,s)).map(String);ft055Runtime.lastOutcome=ft058Outcome(subset,game,participants);ft055Runtime.pendingChanges=ft057MaxMove(ft055Runtime.originalOrder,ft055Runtime.workingOrder).changed;ft055Runtime.recentParticipants=[...(ft055Runtime.recentParticipants||[]),participants].slice(-3);
  for(const id of participants)ft055Runtime.characterCoverage[String(id)]=ft058Coverage(id)+1;ft055Runtime.roundsCompleted=(Number(ft055Runtime.roundsCompleted)||0)+1;if(game==='polish'){ft055Runtime.polishCount=(Number(ft055Runtime.polishCount)||0)+1;ft055Runtime.exploratorySincePolish=0;}else ft055Runtime.exploratorySincePolish=(Number(ft055Runtime.exploratorySincePolish)||0)+1;
  const stats=ft058CoverageStats();ft055Runtime.history.push({round:ft055Runtime.roundsCompleted,game,count:participants.length,start:ft058PlanRange(members).start,end:ft058PlanRange(members).end,completedAt:ft055Now(),coverage:stats.touched});ft055Runtime.history=ft055Runtime.history.slice(-60);ft055Runtime.recentGames=[...(ft055Runtime.recentGames||[]),game].slice(-10);ft055Runtime.currentPlan=null;ft055Runtime.updatedAt=ft055Now();
  if(game==='polish'){ft055Runtime.readyToFinalize=true;ft055Runtime.campaignFinished=true;}else ft055Runtime.readyToFinalize=false;
  ft055SaveRuntime();if(game!=='polish')ft055PlanNext();
  setTimeout(()=>{ft059HideGamePanels();ft030SwitchMode?.('preference');ft055Show();if(game==='polish'){ft055Toast('Pulido Final completado. Revisa y aplica el resultado para terminar Mix.');setTimeout(()=>ft057OpenMixPreview?.(),100);}else ft055Toast(`Ronda enviada a Mix. ${d.changed} posiciones cambiaron en la vista provisional.`);},20);return true;
};}catch(_){ }

// ---------------------------------------------------------------------------
// Render del director y botón de Pulido: solo desde el tercer juego.
// ---------------------------------------------------------------------------
try{ft055GameDescription=function(g){if(g==='ab')return 'Comparaciones rápidas con vecinos o recalibración; en Tier Fights trabaja la frontera entre tiers.';if(g==='mesa')return 'Ordena unas pocas mesas y entrega el resultado al orden provisional.';if(g==='bestworst')return 'Detecta extremos con anclas heredadas y candidatos nuevos.';if(g==='pivot')return 'Usa pocos pivotes para separar candidatos alrededor de referencias conocidas.';if(g==='polish')return 'Cierre de la campaña: fusiona todo el ámbito de Mix y confirma el orden final antes de guardar.';return '';};}catch(_){ }
try{ft055RenderRun=function(){
  const run=document.querySelector('#ft055Run');if(!run||!ft055Runtime)return;ft058EnsureRuntime();const p=ft055Runtime.currentPlan,cs=ft058CoverageStats(),delta=ft057MaxMove(ft055Runtime.originalOrder,ft058Working()),pct=Math.round(cs.ratio*100),goal=Math.round((ft055Runtime.coverageGoal||1)*100),first=(Number(ft055Runtime.roundsCompleted)||0)===0,finished=!!ft055Runtime.campaignFinished;
  let main='<section class="ft055-card"><h3>Preparando siguiente juego…</h3></section>';
  if(finished){main='<section class="ft055-card ft059-final-card"><h3>Campaña lista para guardar</h3><p>Pulido Final terminó. Revisa el orden acumulado y aplícalo a la Tier List real.</p><div class="ft058-actions"><button class="btn" type="button" data-ft057-action="preview">Revisar y aplicar cambios</button></div></section>';
  }else if(p){const unit=p.game==='ab'?'duelos':p.game==='polish'?'contenedores':p.game==='mesa'?'mesas':p.game==='bestworst'?'grupos':'pivotes',canPolish=(Number(ft055Runtime.roundsCompleted)||0)>=3&&p.game!=='polish',polishBtn=canPolish?'<button class="btn secondary" type="button" data-ft059-action="polish">Adelantar Pulido Final</button>':'',inherit=ft055Runtime.lastOutcome?'<div class="ft058-auto">Herencia activa: el juego puede reutilizar referencias de los extremos anteriores y completar con candidatos nuevos.</div>':'';
    main='<section class="ft055-card">'+`<div class="ft055-plan-head"><div><span class="ft055-game-chip">${ft055GameIcon(p.game)} ${ft059Esc(ft055GameLabel(p.game))}</span><div class="ft055-range">${p.ids.length} candidatos para este juego<small>${ft059Esc(ft055Runtime.tierName)} · ${p.game==='polish'?(FT059_POLISH_CONTAINERS[ft055Runtime.intensity]||4)+' contenedores':`máximo de esta aparición: ${p.limit} ${unit}`}</small></div></div><span class="muted">Juego ${Number(ft055Runtime.roundsCompleted)+1}</span></div>`+`<p style="margin-top:10px">${ft059Esc(ft055GameDescription(p.game))}</p><div class="ft055-thumbs">${ft055Thumbs(p)}</div><div class="ft058-actions"><button class="btn" type="button" data-ft055-action="play">${first?'Comenzar Mix':'Jugar siguiente juego'}</button>${p.game==='polish'?'':`<button class="btn secondary" type="button" data-ft055-action="reroll">Cambiar juego / candidatos</button>`}<button class="btn secondary" type="button" data-ft057-action="preview">Ver progreso acumulado</button>${polishBtn}</div>${inherit}<div class="ft057-unsaved"><strong>Provisional:</strong> los minijuegos actualizan Mix; la Tier List real solo se guarda después del Pulido Final.</div></section>`;
  }
  run.innerHTML=`<div class="ft056-progress"><div><strong>${cs.touched}/${cs.total}</strong><span>personajes que participaron al menos una vez · objetivo ${goal}%</span></div><div class="ft056-bar"><i style="width:${pct}%"></i></div><b>${pct}%</b></div><div class="ft058-progress-meta"><span class="ft058-pill"><strong>${ft058Profile().label}</strong> · intensidad</span><span class="ft058-pill"><strong>${ft058ModeText()}</strong></span><span class="ft058-pill"><strong>${ft055Runtime.polishCount||0}</strong> pulidos</span></div><div class="ft055-dashboard"><div class="ft055-main">${main}</div><aside class="ft055-side"><div class="ft055-stats"><div class="ft055-stat"><strong>${Number(ft055Runtime.roundsCompleted)||0}</strong><span>juegos acumulados</span></div><div class="ft055-stat"><strong>${delta.changed}</strong><span>posiciones provisionales cambiadas</span></div></div><section class="ft055-card"><h3>Historial de este start.bat</h3><div class="ft055-history">${ft058HistoryHtml()}</div><div class="ft057-mix-actions"><button class="btn secondary" type="button" data-ft057-action="preview">Vista previa Mix</button></div></section></aside></div>`;
};}catch(_){ }

// Pulido manual solo desde 3 rondas.
function ft059InstallPolishActionGuard(){document.addEventListener('click',e=>{const b=e.target.closest('[data-ft059-action="polish"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(!ft055Runtime)return;if(Number(ft055Runtime.roundsCompleted)<3){ft055Toast('Pulido Final se desbloquea después de 3 juegos.');return;}ft055Runtime.forcePolish=true;ft055PlanNext();},true);}

// ---------------------------------------------------------------------------
// Vista previa y guardado: no se puede aplicar antes del Pulido Final.
// Guardado verificado contra /api/project.
// ---------------------------------------------------------------------------
const ft059BaseRenderMixPreview=typeof ft057RenderMixPreview==='function'?ft057RenderMixPreview:null;
try{ft057RenderMixPreview=function(){if(ft059BaseRenderMixPreview)ft059BaseRenderMixPreview();if(!ft055Runtime)return;const apply=document.querySelector('#ft057MixApply'),back=document.querySelector('#ft057MixPreviewDialog .modal-actions.spread > button');if(apply){const done=!!ft055Runtime.campaignFinished;apply.textContent=done?'Aplicar cambios y finalizar Mix':'Completa Pulido Final para aplicar';if(!done)apply.disabled=true;}if(back)back.textContent=ft055Runtime.campaignFinished?'Volver a Mix':'Seguir campaña';};}catch(_){ }
let applyingMix=false;
async function ft059ApplyMix(){
  if(applyingMix)return;
  const session=ft055Runtime;
  if(!session?.campaignFinished)return ft055Toast('Cierra primero la campaña Mix.');
  const before=session.originalOrder.map(String), after=[...ft058Working()];
  if(!ft057SameMembers(before,after)||!ft058ActualMatchesStart())return ft057RenderMixPreview();
  const split=ft058SplitWorking(session,after);
  applyingMix=true;
  try{
    recordHistory('Mix');
    for(const id of session.tierIds)state.project.tierContents[id]=[...split[id]];
    // Persist the final order and campaign completion together.
    if(publicPreview)delete state.project.mixRuntime;
    await projectStore.save(state.project);
    const saved=publicPreview?state.project:await projectStore.load();
    const order=session.tierIds.flatMap(id=>saved.tierContents[id].map(String));
    if(!ft055EqualOrder(order,after))throw Error('El orden guardado no coincide.');
    if(session!==ft055Runtime)return;
    $('#ft057MixPreviewDialog')?.close();
    ft055ClearRuntime();
    finishGameChange();
  }catch(err){
    if(publicPreview&&session===ft055Runtime){
      state.project.mixRuntime=session;
      for(const id of session.tierIds)state.project.tierContents[id]=[...ft058SplitWorking(session,before)[id]];
      queueSave();
    }
    finishListChange();
    ft055Toast('Mix sin verificar. Revisa la lista y el guardado o pulsa Deshacer. '+err.message);
  }finally{applyingMix=false;}
}

function ft059PatchStopButton(){const old=document.querySelector('#ft055Stop');if(!old)return;if(old.dataset.ft059Owned){old.textContent=ft055Runtime?.campaignFinished?'Revisar y aplicar':'Finalizar con Pulido Final';return;}const n=old.cloneNode(true);n.dataset.ft059Owned='1';old.replaceWith(n);n.textContent=ft055Runtime?.campaignFinished?'Revisar y aplicar':'Finalizar con Pulido Final';n.addEventListener('click',()=>{if(!ft055Runtime)return;if(ft055Runtime.campaignFinished){ft057OpenMixPreview();return;}if(Number(ft055Runtime.roundsCompleted)<3){ft055Toast('Juega al menos 3 minijuegos antes de adelantar el Pulido Final.');return;}ft055Runtime.forcePolish=true;ft055PlanNext();});}

// Repara también la navegación de regreso a Mix tras cada ronda.
function ft059PatchShowMix(){const base=ft055Show;ft055Show=function(){ft059HideGamePanels();const r=base.apply(this,arguments);const setup=document.querySelector('#ft055Setup');if(setup)setup.hidden=!!ft055Runtime;ft059PatchStopButton();return r;};}

function ft059ResumeToast(){let ok=false;try{ok=sessionStorage.getItem('ft059MixAppliedToast')==='1';sessionStorage.removeItem('ft059MixAppliedToast');}catch(_){ }if(ok)setTimeout(()=>ft055Toast('Mix aplicado y verificado. La Tier List ya usa el orden final.'),180);}

function ft059AppendIdeaMarker(){/* Las ideas de v0.6.0 viven en PROJECT_CONTEXT.txt; sin lógica experimental en v0.5.9. */}

function ft059Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#ft055Panel')||typeof ft058Profile!=='function'){if(attempt<220)setTimeout(()=>ft059Init(attempt+1),70);return;}
  ft059InjectStyle();ft059PatchPolishSetup();ft059PatchShowMix();ft059InstallPolishActionGuard();window.addEventListener('keydown',ft059PolishKeyboard,true);ft059CleanHub();ft059EnhanceSetup();ft059PatchStopButton();ft059SetBrand();
  setTimeout(()=>{ft059CleanHub();ft059EnhanceSetup();ft059PatchPolishSetup();ft059SetBrand();},250);setTimeout(ft059SetBrand,900);setTimeout(ft059SetBrand,2400);
  document.addEventListener('tiermaker:view',event=>{if(event.detail.preference){ft059CleanHub();ft059SetBrand();}});
  ft059ResumeToast();console.info('[Furry Tier Maker v0.5.9] estabilización de Mix + Pulido Final multi-contenedor activo');
}
setTimeout(()=>ft059Init(),55);


// Furry Tier Maker v0.5.9 r1 — UX de teclado + Pulido Final con ventana de 3 + edición manual del provisional.
// Parche incremental sobre v0.5.9. No añade minijuegos nuevos.

const FT059R1_VERSION='0.5.9-r1';
const FT059R1_LABEL='v0.5.9 r1 · local';
let ft059r1EditProposal=false;

function ft059r1SetBrand(){
  const sub=document.querySelector('.brand-sub');
  if(sub&&sub.textContent!==FT059R1_LABEL)sub.textContent=FT059R1_LABEL;
  
}
try{ft059SetBrand=ft059r1SetBrand;}catch(_){ }

function ft059r1InjectStyle(){
  if(document.querySelector('#ft059r1Style'))return;
  const s=document.createElement('style');s.id='ft059r1Style';s.textContent=`
    .ft059r1-polish-stack{display:grid;gap:7px}
    .ft059r1-polish-card{display:grid;grid-template-columns:54px minmax(0,1fr) auto;align-items:center;gap:8px;width:100%;padding:6px;border:1px solid #343b46;border-radius:10px;background:#10141a;color:var(--text);text-align:left;cursor:pointer}
    .ft059r1-polish-card:hover{border-color:#9d84ef;background:#171322}
    .ft059r1-polish-card.primary{grid-template-columns:1fr;display:block;padding:0;overflow:hidden}
    .ft059r1-polish-card.primary img{width:100%;aspect-ratio:1/1;object-fit:cover;background:#07090d;display:block}
    .ft059r1-polish-card:not(.primary) img{width:54px;height:54px;object-fit:cover;border-radius:7px;background:#07090d}
    .ft059r1-polish-card .meta{min-width:0}.ft059r1-polish-card .meta strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}.ft059r1-polish-card .meta small{display:block;margin-top:2px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:8px}
    .ft059r1-polish-card .slot{font-size:8px;font-weight:900;color:#cbbdff;border:1px solid #4b435b;border-radius:999px;padding:3px 6px;white-space:nowrap}
    .ft059r1-window-note{font-size:8px;color:var(--muted);line-height:1.4}
    .ft059r1-edit-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
    .ft059r1-edit-tools .btn.active{border-color:#9f7cff;background:#241a3a}
    .ft059r1-proposal-row{grid-template-columns:44px 42px minmax(0,1fr) auto auto!important}
    .ft059r1-move-controls{display:flex;gap:3px}.ft059r1-move-controls button{width:27px;height:27px;padding:0;border:1px solid #434a57;border-radius:7px;background:#12161c;color:var(--text);font-weight:950;cursor:pointer}.ft059r1-move-controls button:hover:not(:disabled){border-color:#9f7cff;background:#241a3a}.ft059r1-move-controls button:disabled{opacity:.28;cursor:not-allowed}
    .ft059r1-kbd-hint{font-size:8px;color:var(--muted);margin-left:6px}
  `;document.head.append(s);
}

// ---------------------------------------------------------------------------
// Pulido Final: cada contenedor ofrece una ventana seleccionable de 3 cartas.
// Se puede sacar la 2.ª o 3.ª carta antes que la frontal; las demás permanecen.
// ---------------------------------------------------------------------------
function ft059r1EnsurePolishState(s){
  if(!s)return s;
  if(!s.taken||typeof s.taken!=='object')s.taken={};
  if(!Number.isInteger(s.windowSize))s.windowSize=3;
  if(!Array.isArray(s.indices))s.indices=Array(s.containers?.length||0).fill(0); // compatibilidad con v0.5.9
  return s;
}
function ft059r1RemainingInContainer(s,i){
  ft059r1EnsurePolishState(s);return (s.containers?.[i]||[]).filter(id=>!s.taken[String(id)]);
}
function ft059r1RemainingAll(s){return (s?.baseOrder||[]).filter(id=>!s?.taken?.[String(id)]);}

try{ft059CreatePolishSession=function(tierId,ids,count,mixScope=null,tierName=null){
  const k=Math.max(2,Math.min(6,Number(count)||4)),containers=ft059SplitK(ids,k);
  return {schemaVersion:3,engine:'pulido-window3-v3',active:true,tierId:String(tierId),tierName:tierName||gameTier(tierId)?.name||tierId,startedAt:gameNow(),updatedAt:gameNow(),baseOrder:[...ids.map(String)],containers,indices:Array(k).fill(0),containerCount:k,windowSize:3,taken:{},merged:[],decisions:[],comparisonsCompleted:0,finished:false,finishedAt:null,mixScope};
};}catch(_){ }

try{ft054Remaining=function(s=ft054Session?.()){
  if(!ft059IsMulti(s))return ft059BaseRemaining?ft059BaseRemaining(s):0;ft059r1EnsurePolishState(s);return Math.max(0,(s.baseOrder?.length||0)-(s.merged?.length||0));
};}catch(_){ }

try{ft054ProposedOrder=function(s=ft054Session?.()){
  if(!s)return [];if(!ft059IsMulti(s))return ft059BaseProposedOrder?ft059BaseProposedOrder(s):[...(s.merged||[])];ft059r1EnsurePolishState(s);const out=[...(s.merged||[])];if(s.finished)return out;out.push(...ft059r1RemainingAll(s));return out;
};}catch(_){ }

function ft059r1ParsePolishChoice(which){
  if(typeof which==='number')return {container:which,offset:0};
  const m=String(which||'').match(/^c(\d+)(?::(\d+))?$/);if(!m)return null;return {container:Number(m[1]),offset:Number(m[2]||0)};
}
try{ft054Choose=function(which){
  const s=ft054Session?.();if(!s||s.finished)return;if(!ft059IsMulti(s))return ft059BaseChoose?ft059BaseChoose(which):undefined;ft059r1EnsurePolishState(s);
  const pick=ft059r1ParsePolishChoice(which);if(!pick||!Number.isInteger(pick.container)||pick.container<0||pick.container>=s.containers.length)return;
  const visible=ft059r1RemainingInContainer(s,pick.container).slice(0,3),id=visible[pick.offset];if(!id)return;
  const decision={container:pick.container,offset:pick.offset,id:String(id),at:gameNow()};s.taken[String(id)]=true;s.merged.push(String(id));s.decisions.push(decision);s.comparisonsCompleted=s.decisions.length;s.updatedAt=gameNow();if(ft054Remaining(s)===0){s.finished=true;s.finishedAt=gameNow();}queueSave();ft054Render();
};}catch(_){ }

try{ft054UndoDecision=function(){
  const s=ft054Session?.();if(!s?.decisions?.length){ft030Toast('Todavía no hay una elección para deshacer.');return;}if(!ft059IsMulti(s))return ft059BaseUndo?ft059BaseUndo():undefined;ft059r1EnsurePolishState(s);const d=s.decisions.pop();delete s.taken[String(d.id)];s.merged.pop();s.comparisonsCompleted=s.decisions.length;s.finished=false;s.finishedAt=null;s.updatedAt=gameNow();queueSave();ft054Render();
};}catch(_){ }

function ft059r1PolishCard(s,i,id,offset){
  const primary=offset===0,meta=`<div class="meta"><strong>${ft059Esc(gameName(id))}</strong><small>${ft059Esc(gameFranchise(id))}</small></div><span class="slot">${offset===0?'Ahora':`Vista ${offset+1}`}</span>`;
  if(primary)return `<button type="button" class="ft059r1-polish-card primary" data-ft054-choose="c${i}:${offset}"><img src="${ft059Esc(gameMedia(id))}" alt="" decoding="async"><div class="ft059-polish-meta"><strong>${ft059Esc(gameName(id))}</strong><small>${ft059Esc(gameFranchise(id))}</small><span class="ft059-polish-key">${i+1} · frontal</span></div></button>`;
  return `<button type="button" class="ft059r1-polish-card" data-ft054-choose="c${i}:${offset}"><img src="${ft059Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async">${meta}</button>`;
}
function ft059PolishLane(s,i){
  const rem=ft059r1RemainingInContainer(s,i),label=String.fromCharCode(65+i);if(!rem.length)return `<section class="ft059-polish-lane empty"><div class="ft059-polish-head"><strong>CONTENEDOR ${label}</strong><span>vacío</span></div><div class="ft059-polish-empty">Este contenedor ya fue vaciado.</div></section>`;
  const visible=rem.slice(0,3);return `<section class="ft059-polish-lane"><div class="ft059-polish-head"><strong>CONTENEDOR ${label}</strong><span>${rem.length} pendientes</span></div><div class="ft059r1-polish-stack">${visible.map((id,o)=>ft059r1PolishCard(s,i,id,o)).join('')}</div><div class="ft059r1-window-note">Puedes escoger cualquiera de estas ${visible.length} cartas. Si adelantas la 2.ª o 3.ª, las anteriores permanecen disponibles.</div></section>`;
}
try{ft054RenderStage=function(s){
  const stage=document.querySelector('#ft054Stage');if(!stage)return;if(!ft059IsMulti(s))return ft059BaseRenderStage?ft059BaseRenderStage(s):undefined;ft059r1EnsurePolishState(s);
  if(s.finished){stage.innerHTML=`<div class="ft054-finished"><h2>Pulido Final completado ✓</h2><p>Vaciaste los <strong>${s.containerCount}</strong> contenedores usando ventanas de hasta <strong>3 cartas</strong> y confirmaste las ${s.baseOrder.length} posiciones de <strong>${ft059Esc(s.tierName)}</strong>.</p><div class="ft054-finished-actions"><button class="btn secondary" type="button" data-ft054-action="undo">↶ Deshacer última elección</button><button class="btn" type="button" data-ft054-action="preview">Ver resultado final</button></div></div>`;return;}
  stage.innerHTML=`<div class="ft059-polish-arena">${s.containers.map((_,i)=>ft059PolishLane(s,i)).join('')}</div><div class="ft054-controls"><div class="ft054-help"><strong>¿Cuál debe ser el siguiente del ranking?</strong><br>Cada contenedor deja visibles sus próximas <strong>3 cartas</strong>. Puedes adelantar una carta enterrada sin obligarte a sacar primero las que están delante. El Pulido termina únicamente cuando todos los contenedores quedan vacíos.</div><div class="ft054-control-actions"><button class="btn secondary" type="button" data-ft054-action="undo" ${s.decisions.length?'':'disabled'}>↶ Deshacer</button></div></div>${ft054BuiltHtml(s)}`;
};}catch(_){ }

function ft059r1PatchPolishText(){
  const note=document.querySelector('#ft054Panel .ft054-note');if(note)note.innerHTML='<strong>Cómo funciona:</strong> el orden actual se reparte en varios contenedores. Cada contenedor enseña una <strong>ventana de 3 cartas</strong>; puedes escoger cualquiera de esas tres como la siguiente posición, de modo que una carta no quede atrapada detrás de un orden provisional imperfecto. <strong>El juego continúa hasta vaciar todos los contenedores.</strong> Nada toca la Tier List hasta la vista previa final.';
  const info=document.querySelector('#ft054MergePreviewDialog .ft054-info');if(info)info.innerHTML='<strong>Qué significa:</strong> tus elecciones construyen el orden final usando ventanas de 3 cartas por contenedor. La vista de la derecha es el resultado completo que se enviará a Mix o se aplicará al tier en una sesión independiente.';
}

// ---------------------------------------------------------------------------
// Mix: las acciones de cierre se llaman “Concluir minijuego”.
// ---------------------------------------------------------------------------
function ft059r1GameSession(){
  if(typeof ft051Session==='function'){const s=ft051Session();if(s?.mixScope)return {game:'pivot',s};}
  if(typeof ft052Session==='function'){const s=ft052Session();if(s?.mixScope)return {game:'mesa',s};}
  if(typeof ft053Session==='function'){const s=ft053Session();if(s?.mixScope)return {game:'bestworst',s};}
  if(typeof ft054Session==='function'){const s=ft054Session();if(s?.mixScope)return {game:'polish',s};}
  return null;
}
function ft059r1PatchMixLabels(){
  const g=ft059r1GameSession();if(!g)return;
  const panel=g.game==='pivot'?'#ft051PivotPanel':g.game==='mesa'?'#ft052MesaPanel':g.game==='bestworst'?'#ft053Panel':'#ft054Panel';
  document.querySelectorAll(`${panel} [data-ft051-action="finish"],${panel} [data-ft052-action="finish"],${panel} [data-ft053-action="finish"],${panel} [data-ft054-action="preview"]`).forEach(b=>{if(g.s.finished)b.textContent='Vista previa de ronda → Mix';});
  const dlg=g.game==='pivot'?'#ft051PivotPreviewDialog':g.game==='mesa'?'#ft052MesaPreviewDialog':g.game==='bestworst'?'#ft053BestWorstPreviewDialog':'#ft054MergePreviewDialog';
  const d=document.querySelector(dlg);if(d?.open){const primary=[...d.querySelectorAll('.btn')].find(b=>!b.classList.contains('secondary')&&!b.hidden&&!b.disabled);if(primary)primary.textContent='Concluir minijuego';}
}

for(const [name,game] of [['ft051RenderPivot','pivot'],['ft052RenderMesa','mesa'],['ft053Render','bestworst'],['ft054Render','polish']]){
  try{const base=globalThis[name];if(typeof base==='function'&&!base.ft059r1Wrapped){const wrapped=function(){const r=base.apply(this,arguments);ft059r1PatchMixLabels();if(game==='polish')ft059r1PatchPolishText();return r;};wrapped.ft059r1Wrapped=true;globalThis[name]=wrapped;}}catch(_){ }
}
for(const name of ['ft051RenderPreview','ft052RenderPreview','ft053RenderPreview','ft054RenderPreview']){
  try{const base=globalThis[name];if(typeof base==='function'&&!base.ft059r1Wrapped){const wrapped=function(){const r=base.apply(this,arguments);ft059r1PatchMixLabels();return r;};wrapped.ft059r1Wrapped=true;globalThis[name]=wrapped;}}catch(_){ }
}

// ---------------------------------------------------------------------------
// Vista previa acumulada: edición manual del provisional con flechas ↑ / ↓.
// ---------------------------------------------------------------------------
function ft059r1EnsureEditButton(){
  const d=document.querySelector('#ft057MixPreviewDialog');if(!d)return;const tools=d.querySelector('.ft051-preview-tools');if(tools&&!document.querySelector('#ft059r1EditProposal')){const box=document.createElement('div');box.className='ft059r1-edit-tools';box.innerHTML='<button id="ft059r1EditProposal" type="button" class="btn secondary">Editar propuesta</button><span class="ft059r1-kbd-hint">↑/↓ mueve una posición · Enter confirma el botón principal · Backspace regresa</span>';tools.append(box);document.querySelector('#ft059r1EditProposal')?.addEventListener('click',()=>{ft059r1EditProposal=!ft059r1EditProposal;const only=document.querySelector('#ft057MixOnlyChanges');if(ft059r1EditProposal&&only)only.checked=false;ft057RenderMixPreview();});}
}
function ft059r1PreviewProposalRow(id,rank,beforeRank,afterRank,index,total){
  const a=beforeRank.get(String(id))||0,b=afterRank.get(String(id))||0,d=a-b,txt=!d?'sin cambio':d>0?`↑ ${d}`:`↓ ${Math.abs(d)}`,cls=!d?'same':d>0?'up':'down';
  const ctl=ft059r1EditProposal?`<span class="ft059r1-move-controls"><button type="button" data-ft059r1-move="up" data-id="${ft059Esc(id)}" ${index<=0?'disabled':''}>↑</button><button type="button" data-ft059r1-move="down" data-id="${ft059Esc(id)}" ${index>=total-1?'disabled':''}>↓</button></span>`:'';
  return `<div class="ft051-preview-row ${d?'changed':''} ${ft059r1EditProposal?'ft059r1-proposal-row':''}"><span class="ft051-preview-rank">#${Number(rank).toLocaleString()}</span><img src="${ft059Esc(ft055Media(id))}" alt="" loading="lazy" decoding="async"><span class="ft051-preview-meta"><strong>${ft059Esc(ft055Name(id))}</strong><small>${ft059Esc(ft055Franchise(id))}</small></span><span class="ft051-preview-move ${cls}">${txt}</span>${ctl}</div>`;
}
function ft059r1MoveProposal(id,dir){
  if(!ft055Runtime)return;const arr=[...ft055Runtime.workingOrder].map(String),i=arr.indexOf(String(id));if(i<0)return;const j=dir==='up'?i-1:i+1;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]];ft055Runtime.workingOrder=arr;ft055Runtime.pendingChanges=ft057MaxMove(ft055Runtime.originalOrder,arr).changed;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft057RenderMixPreview();
}

const ft059r1BaseMixPreview=typeof ft057RenderMixPreview==='function'?ft057RenderMixPreview:null;
try{ft057RenderMixPreview=function(){
  if(!ft055Runtime)return;if(ft059r1BaseMixPreview)ft059r1BaseMixPreview();ft059r1EnsureEditButton();
  const before=ft055Runtime.originalOrder.map(String),after=ft055Runtime.workingOrder.map(String),stats=ft057MaxMove(before,after),only=!!document.querySelector('#ft057MixOnlyChanges')?.checked,b=document.querySelector('#ft057MixProposed');
  const afterIds=only?after.filter(id=>stats.br.get(id)!==stats.ar.get(id)):after;if(b)b.innerHTML=afterIds.length?afterIds.map((id,idx)=>ft059r1PreviewProposalRow(id,stats.ar.get(id),stats.br,stats.ar,after.indexOf(id),after.length)).join(''):'<div class="ft044-vault-empty">No hay cambios visibles.</div>';
  const edit=document.querySelector('#ft059r1EditProposal');if(edit){edit.classList.toggle('active',ft059r1EditProposal);edit.textContent=ft059r1EditProposal?'Terminar edición':'Editar propuesta';}
  const apply=document.querySelector('#ft057MixApply');if(apply&&ft055Runtime.campaignFinished)apply.textContent='Aplicar cambios y finalizar Mix';
};}catch(_){ }

document.addEventListener('click',e=>{const b=e.target.closest('[data-ft059r1-move]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();ft059r1MoveProposal(b.dataset.id,b.dataset.ft059r1Move);},true);

// ---------------------------------------------------------------------------
// Teclado general r1.
// Enter = acción morada principal al cerrar rondas/diálogos.
// Backspace = regresar cuando no está reservado para una acción de deshacer.
// Pivot Rush: → también significa EMPATE/SIMILAR.
// ---------------------------------------------------------------------------
function ft059r1TypingTarget(e){return !!e.target?.closest?.('input,textarea,select,[contenteditable="true"]');}
function ft059r1OpenDialog(){return [...document.querySelectorAll('dialog[open]')].at(-1)||null;}
function ft059r1VisiblePrimary(root=document){return [...root.querySelectorAll('.btn:not(.secondary)')].find(b=>!b.hidden&&!b.disabled&&b.offsetParent!==null)||null;}
function ft059r1SafeBack(){
  const dlg=ft059r1OpenDialog();if(dlg){const close=[...dlg.querySelectorAll('button[value="cancel"],button.btn.secondary')].find(b=>!b.hidden&&!b.disabled);if(close){close.click();return true;}try{dlg.close();return true;}catch(_){ }}
  if(ft055Open&&document.querySelector('#ft055Panel')&&!document.querySelector('#ft055Panel').hidden){const back=document.querySelector('#ft055Back');if(back){back.click();return true;}}
  return false;
}
function ft059r1Keyboard(e){
  if(e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||ft059r1TypingTarget(e))return;const k=String(e.key||'').toLowerCase();
  // Pivot: flecha derecha = empate/similar, además de Espacio.
  if((k==='arrowright')&&typeof ft051PivotOpen!=='undefined'&&ft051PivotOpen&&!document.querySelector('#ft051PivotPreviewDialog')?.open){const s=ft051Session?.(),c=s?.current;if(c?.selectedId){e.preventDefault();e.stopImmediatePropagation();ft051Classify(c.selectedId,'similar');return;}}
  if(k==='enter'){
    const dlg=ft059r1OpenDialog();if(dlg){const primary=ft059r1VisiblePrimary(dlg);if(primary){e.preventDefault();e.stopImmediatePropagation();primary.click();return;}}
    const g=ft059r1GameSession();if(g?.s?.finished){const panel=document.querySelector(g.game==='pivot'?'#ft051PivotPanel':g.game==='mesa'?'#ft052MesaPanel':g.game==='bestworst'?'#ft053Panel':'#ft054Panel'),primary=panel&&ft059r1VisiblePrimary(panel);if(primary){e.preventDefault();e.stopImmediatePropagation();primary.click();return;}}
  }
  if(k==='backspace'){
    // Mejor/Peor y Pulido ya usan Backspace como deshacer; respetarlos durante juego activo.
    const g=ft059r1GameSession();if(g&&((g.game==='bestworst'&&g.s?.current)||(g.game==='polish'&&g.s?.decisions?.length&&!g.s.finished)))return;
    if(ft059r1SafeBack()){e.preventDefault();e.stopImmediatePropagation();return;}
  }
}
window.addEventListener('keydown',ft059r1Keyboard,true);

// ---------------------------------------------------------------------------
// v0.6.0: objetivo explícito de navegación casi completa por teclado.
// Solo se registra contexto; no se implementan los minijuegos nuevos en r1.
// ---------------------------------------------------------------------------
function ft059r1Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')){if(attempt<220)setTimeout(()=>ft059r1Init(attempt+1),70);return;}
  ft059r1InjectStyle();ft059r1PatchPolishText();ft059r1SetBrand();
  setTimeout(()=>{ft059r1PatchPolishText();ft059r1PatchMixLabels();ft059r1EnsureEditButton();ft059r1SetBrand();},250);setTimeout(ft059r1SetBrand,900);setTimeout(ft059r1SetBrand,2400);
  console.info('[Furry Tier Maker v0.5.9 r1] keyboard UX + Pulido ventana 3 + edición provisional activos');
}
setTimeout(()=>ft059r1Init(),75);


// Furry Tier Maker v0.5.9 r2 — estabilización de flujo/estado antes de v0.6.0.
// Parche incremental sobre v0.5.9 r1. No añade minijuegos nuevos.

const FT059R2_VERSION='0.5.9-r2';
const FT059R2_LABEL='v0.5.9 r2 · local';
let ft059r2FightSizePreference=20;
let ft059r2FocusNextMix=false;

function ft059r2Clone(v){try{return structuredClone(v);}catch(_){return JSON.parse(JSON.stringify(v));}}
function ft059r2SetBrand(){
  const sub=document.querySelector('.brand-sub');
  if(sub&&sub.textContent!==FT059R2_LABEL)sub.textContent=FT059R2_LABEL;
  
}

function ft059r2InjectStyle(){
  if(document.querySelector('#ft059r2Style'))return;
  const s=document.createElement('style');s.id='ft059r2Style';s.textContent=`
    .ft059r2-window-nav{display:grid;grid-template-columns:auto 1fr auto;gap:5px;align-items:center;margin-top:2px}
    .ft059r2-window-nav button{min-height:28px;padding:4px 7px;border:1px solid #3c4450;border-radius:7px;background:#11161d;color:var(--text);cursor:pointer;font-size:9px;font-weight:850}
    .ft059r2-window-nav button:disabled{opacity:.28;cursor:not-allowed}
    .ft059r2-window-nav span{text-align:center;color:var(--muted);font-size:8px}
    .ft059r2-window-tag{font-size:8px;font-weight:900;color:#cbbdff;border:1px solid #4b435b;border-radius:999px;padding:3px 6px;white-space:nowrap}
    .ft059r2-cancel-note{color:#bfaeff;font-size:8px;margin-top:6px}
  `;document.head.append(s);
}

// ---------------------------------------------------------------------------
// Pulido Final: ventana navegable de 3 por contenedor (1-3 -> 4-6 -> 7-9...).
// Navegar no altera el orden. Solo elegir una carta modifica el resultado.
// ---------------------------------------------------------------------------
function ft059r2EnsurePolishWindowState(s){
  if(!s)return s;
  if(typeof ft059r1EnsurePolishState==='function')ft059r1EnsurePolishState(s);
  const n=s.containers?.length||0;
  if(!Array.isArray(s.windowOffsets))s.windowOffsets=Array(n).fill(0);
  while(s.windowOffsets.length<n)s.windowOffsets.push(0);
  s.windowOffsets=s.windowOffsets.slice(0,n).map(x=>Math.max(0,Number(x)||0));
  return s;
}
function ft059r2ClampWindow(s,i){
  ft059r2EnsurePolishWindowState(s);const rem=ft059r1RemainingInContainer(s,i),size=Math.max(1,Number(s.windowSize)||3),max=Math.max(0,Math.floor(Math.max(0,rem.length-1)/size)*size);s.windowOffsets[i]=Math.min(max,Math.max(0,Number(s.windowOffsets[i])||0));return s.windowOffsets[i];
}
function ft059r2MovePolishWindow(i,dir){
  const s=ft054Session?.();if(!s||!ft059IsMulti(s))return;ft059r2EnsurePolishWindowState(s);const rem=ft059r1RemainingInContainer(s,i),size=Math.max(1,Number(s.windowSize)||3),cur=ft059r2ClampWindow(s,i),next=Math.max(0,Math.min(Math.max(0,Math.floor(Math.max(0,rem.length-1)/size)*size),cur+(dir>0?size:-size)));if(next===cur)return;s.windowOffsets[i]=next;s.updatedAt=gameNow();ft054Render();
}
function ft059r2PolishCard(s,i,id,absoluteIndex,slotIndex){
  const primary=slotIndex===0;
  if(primary)return `<button type="button" class="ft059r1-polish-card primary" data-ft054-choose="c${i}:${absoluteIndex}"><img src="${ft059Esc(gameMedia(id))}" alt="" decoding="async"><div class="ft059-polish-meta"><strong>${ft059Esc(gameName(id))}</strong><small>${ft059Esc(gameFranchise(id))}</small><span class="ft059-polish-key">${i+1} · elegir esta</span></div></button>`;
  return `<button type="button" class="ft059r1-polish-card" data-ft054-choose="c${i}:${absoluteIndex}"><img src="${ft059Esc(gameMedia(id))}" alt="" loading="lazy" decoding="async"><div class="meta"><strong>${ft059Esc(gameName(id))}</strong><small>${ft059Esc(gameFranchise(id))}</small></div><span class="ft059r2-window-tag">Elegir</span></button>`;
}
try{ft059PolishLane=function(s,i){
  ft059r2EnsurePolishWindowState(s);const rem=ft059r1RemainingInContainer(s,i),label=String.fromCharCode(65+i);if(!rem.length)return `<section class="ft059-polish-lane empty"><div class="ft059-polish-head"><strong>CONTENEDOR ${label}</strong><span>vacío</span></div><div class="ft059-polish-empty">Este contenedor ya fue vaciado.</div></section>`;
  const size=Math.max(1,Number(s.windowSize)||3),start=ft059r2ClampWindow(s,i),visible=rem.slice(start,start+size),end=Math.min(rem.length,start+visible.length),prev=start>0,next=end<rem.length;
  return `<section class="ft059-polish-lane"><div class="ft059-polish-head"><strong>CONTENEDOR ${label}</strong><span>${rem.length} pendientes</span></div><div class="ft059r1-polish-stack">${visible.map((id,o)=>ft059r2PolishCard(s,i,id,start+o,o)).join('')}</div><div class="ft059r2-window-nav"><button type="button" data-ft059r2-window="prev" data-container="${i}" ${prev?'':'disabled'}>← Anteriores</button><span>Mostrando ${start+1}–${end} de ${rem.length}</span><button type="button" data-ft059r2-window="next" data-container="${i}" ${next?'':'disabled'}>Siguientes →</button></div><div class="ft059r1-window-note">Puedes recorrer todo el contenedor sin modificarlo. Elegir una carta sí la coloca como siguiente del ranking.</div></section>`;
};}catch(_){ }

try{ft054Choose=function(which){
  const s=ft054Session?.();if(!s||s.finished)return;if(!ft059IsMulti(s))return ft059BaseChoose?ft059BaseChoose(which):undefined;ft059r2EnsurePolishWindowState(s);
  const pick=ft059r1ParsePolishChoice(which);if(!pick||!Number.isInteger(pick.container)||pick.container<0||pick.container>=s.containers.length)return;
  const rem=ft059r1RemainingInContainer(s,pick.container),absolute=Math.max(0,Number(pick.offset)||0),id=rem[absolute];if(!id)return;
  const decision={container:pick.container,offset:absolute,id:String(id),windowBefore:[...s.windowOffsets],at:gameNow()};s.taken[String(id)]=true;s.merged.push(String(id));s.decisions.push(decision);s.comparisonsCompleted=s.decisions.length;s.updatedAt=gameNow();ft059r2ClampWindow(s,pick.container);if(ft054Remaining(s)===0){s.finished=true;s.finishedAt=gameNow();}queueSave();ft054Render();
};}catch(_){ }

try{ft054UndoDecision=function(){
  const s=ft054Session?.();if(!s?.decisions?.length){ft030Toast('Todavía no hay una elección para deshacer.');return;}if(!ft059IsMulti(s))return ft059BaseUndo?ft059BaseUndo():undefined;ft059r2EnsurePolishWindowState(s);const d=s.decisions.pop();delete s.taken[String(d.id)];s.merged.pop();if(Array.isArray(d.windowBefore))s.windowOffsets=[...d.windowBefore];s.comparisonsCompleted=s.decisions.length;s.finished=false;s.finishedAt=null;s.updatedAt=gameNow();queueSave();ft054Render();
};}catch(_){ }

// ---------------------------------------------------------------------------
// Tier Fights: recordar la frontera elegida al cambiar de tier.
// Solo baja automáticamente si el nuevo par no soporta el tamaño elegido.
// ---------------------------------------------------------------------------
function ft059r2SupportedFightSize(tierId,wanted=ft059r2FightSizePreference){
  const allowed=[10,20,30,40,50],tiers=ft055Tiers?.()||[],i=tiers.findIndex(t=>String(t.id)===String(tierId)),lower=tiers[i+1];if(!lower)return Math.max(10,Number(wanted)||20);
  const a=ft058ActualTier(tierId).length,b=ft058ActualTier(lower.id).length,capacity=Math.min(a,b),target=Math.max(10,Number(wanted)||20),valid=allowed.filter(x=>x<=capacity);if(valid.includes(target))return target;if(capacity<10)return 10;return valid.filter(x=>x<=target).at(-1)||valid.at(-1)||10;
}
function ft059r2RenderFightExtra(){
  const extra=document.querySelector('#ft058Extra'),mode=document.querySelector('#ft058CampaignMode')?.value||'tier';if(!extra||mode!=='tierfight')return;const tierId=document.querySelector('#ft055Tier')?.value,tiers=ft055Tiers?.()||[],i=tiers.findIndex(t=>String(t.id)===String(tierId)),lower=tiers[i+1],wanted=Math.max(10,Number(ft059r2FightSizePreference)||20),chosen=ft059r2SupportedFightSize(tierId,wanted),cap=lower?Math.min(ft058ActualTier(tierId).length,ft058ActualTier(lower.id).length):0;
  extra.innerHTML=`<span class="ft059-extra-title">Tier Fights · frontera</span><select id="ft058FightSize">${[10,20,30,40,50].map(n=>`<option value="${n}" ${n===chosen?'selected':''} ${lower&&cap<n?'disabled':''}>${n}</option>`).join('')}</select><span class="ft057-setup-help">${lower?`${ft059Esc(ft055Tier(tierId)?.name||tierId)} ↔ ${ft059Esc(lower.name||lower.id)}${chosen!==wanted?` · ${wanted} no cabe aquí; se usa ${chosen}`:''}`:'Elige un tier que tenga otro debajo.'}</span>`;
}

// ---------------------------------------------------------------------------
// A/B: al contestar la última comparación, ir directo a vista previa.
// Se evita dibujar un duelo nuevo durante ~180 ms.
// ---------------------------------------------------------------------------
const ft059r2BaseABRender=typeof ft030RenderGame==='function'?ft030RenderGame:null;
try{ft030RenderGame=function(){
  const s=ft030EnsurePreferenceGame?.()?.session;if(s?.mixScope&&Number(s.decisions)>=Number(s.targetDecisions||Infinity)){const d=document.querySelector('#pgResultDialog');if(!d?.open)ft030OpenResult?.();return;}return ft059r2BaseABRender?.apply(this,arguments);
};}catch(_){ }
const ft059r2BaseABOpenResult=typeof ft030OpenResult==='function'?ft030OpenResult:null;
try{ft030OpenResult=function(){const d=document.querySelector('#pgResultDialog');if(d?.open)return;return ft059r2BaseABOpenResult?.apply(this,arguments);};}catch(_){ }

// ---------------------------------------------------------------------------
// Mesa: regresar a la mesa anterior sin contaminar el resultado provisional.
// ---------------------------------------------------------------------------
function ft059r2EnsureMesaUndo(s){if(s&&!Array.isArray(s.tableUndoStack))s.tableUndoStack=[];return s;}
const ft059r2BaseMesaConfirm=typeof ft052ConfirmTable==='function'?ft052ConfirmTable:null;
try{ft052ConfirmTable=function(){
  const s=ft052Session?.(),c=s?.current;if(s&&c){ft059r2EnsureMesaUndo(s);s.tableUndoStack.push({provisionalOrder:[...(s.provisionalOrder||[])],seenCount:Number(s.seenCount)||0,current:ft059r2Clone(c),tablesCompleted:Number(s.tablesCompleted)||0,relations:ft059r2Clone(s.relations||[]),finished:!!s.finished,finishedAt:s.finishedAt||null});if(s.tableUndoStack.length>80)s.tableUndoStack.shift();}
  return ft059r2BaseMesaConfirm?.apply(this,arguments);
};}catch(_){ }
function ft059r2UndoMesa(){
  const s=ft052Session?.();if(!s)return;ft059r2EnsureMesaUndo(s);if(!s.tableUndoStack.length){ft030Toast('Todavía no hay una mesa anterior para regresar.');return;}if(!s.mixScope&&Number(s.tablesCompleted)<=Number(s.appliedTables||0)){ft030Toast('No puedes regresar a una mesa que ya fue aplicada a la Tier List.');return;}const x=s.tableUndoStack.pop();s.provisionalOrder=[...x.provisionalOrder];s.seenCount=x.seenCount;s.current=ft059r2Clone(x.current);s.tablesCompleted=x.tablesCompleted;s.relations=ft059r2Clone(x.relations);s.finished=!!x.finished;s.finishedAt=x.finishedAt;s.updatedAt=gameNow();queueSave();ft052RenderMesa();
}
function ft059r2DecorateMesaUndo(){
  const s=ft052Session?.(),stage=document.querySelector('#ft052MesaStage');if(!s||!stage)return;ft059r2EnsureMesaUndo(s);const host=stage.querySelector('.ft052-table-footer-actions')||stage.querySelector('.ft052-mesa-finished .ft052-table-footer-actions');if(!host)return;let b=host.querySelector('[data-ft059r2-mesa-undo]');if(!b){host.insertAdjacentHTML('afterbegin','<button class="btn secondary" type="button" data-ft059r2-mesa-undo>← Mesa anterior</button>');b=host.querySelector('[data-ft059r2-mesa-undo]');}if(b)b.disabled=!s.tableUndoStack.length;
}
const ft059r2BaseMesaRender=typeof ft052RenderMesa==='function'?ft052RenderMesa:null;
try{ft052RenderMesa=function(){const r=ft059r2BaseMesaRender?.apply(this,arguments);ft059r2DecorateMesaUndo();return r;};}catch(_){ }

// ---------------------------------------------------------------------------
// Cancelación Mix: limpiar sesión temporal y preparar una ronda nueva SIN
// cobertura, historial ni cambios provisionales.
// ---------------------------------------------------------------------------
function ft059r2WorkCount(game,s){if(game==='ab')return Number(s?.decisions)||0;if(game==='pivot')return Number(s?.decisions)||0;if(game==='mesa')return Number(s?.tablesCompleted)||0;if(game==='bestworst')return Number(s?.groupsCompleted)||0;if(game==='polish')return Number(s?.decisions?.length)||0;return 0;}
function ft059r2ClearSessionRoot(game,s){
  try{if(game==='ab'){if(s)ft058RestoreAB?.(s);const pg=ft030EnsurePreferenceGame?.();if(pg)pg.session=null;try{ft030ResultProposal=null;}catch(_){ }document.querySelector('#pgResultDialog')?.close();}
  else if(game==='pivot'){const r=ft051Root?.();if(r){r.lastRun={tierId:s.tierId,tierName:s.tierName,finished:false,cancelled:true,mix:true,endedAt:gameNow()};r.session=null;}ft051HidePivot?.();document.querySelector('#ft051PivotPreviewDialog')?.close();}
  else if(game==='mesa'){const r=ft052Root?.();if(r){r.lastRun={tierId:s.tierId,tierName:s.tierName,finished:false,cancelled:true,mix:true,endedAt:gameNow()};r.session=null;}ft052HideMesa?.();document.querySelector('#ft052MesaPreviewDialog')?.close();}
  else if(game==='bestworst'){const r=ft053Root?.();if(r){r.lastRun={tierId:s.tierId,tierName:s.tierName,finished:false,cancelled:true,mix:true,endedAt:gameNow()};r.session=null;}ft053Hide?.();document.querySelector('#ft053BestWorstPreviewDialog')?.close();}
  else if(game==='polish'){const r=ft054Root?.();if(r){r.lastRun={tierId:s.tierId,tierName:s.tierName,finished:false,cancelled:true,mix:true,endedAt:gameNow()};r.session=null;}ft054Hide?.();document.querySelector('#ft054MergePreviewDialog')?.close();}}catch(_){ }
}
function ft059r2CancelMixRound(game,s){
  if(!s?.mixScope)return false;const work=ft059r2WorkCount(game,s);if(work>0&&!language.confirm(`Cancelar este minijuego de Mix?\n\nLas decisiones de esta ronda se descartarán y no contarán para cobertura ni historial.`))return true;ft059r2ClearSessionRoot(game,s);if(ft055Runtime?.currentPlan?.roundId===s.mixScope.roundId){ft055Runtime.currentPlan=null;ft055Runtime.updatedAt=ft055Now();ft055SaveRuntime();ft055PlanNext?.();}ft059r2FocusNextMix=true;setTimeout(()=>{ft030SwitchMode?.('preference');ft055Show?.();ft055Toast?.('Minijuego cancelado. Sus decisiones no se contaron en Mix.');ft059r2FocusPlayButton();},20);return true;
}

const ft059r2BasePivotCancel=typeof ft051CancelSession==='function'?ft051CancelSession:null;
try{ft051CancelSession=function(){const s=ft051Session?.();if(s?.mixScope)return ft059r2CancelMixRound('pivot',s);return ft059r2BasePivotCancel?.apply(this,arguments);};}catch(_){ }
const ft059r2BaseMesaCancel=typeof ft052CancelSession==='function'?ft052CancelSession:null;
try{ft052CancelSession=function(){const s=ft052Session?.();if(s?.mixScope)return ft059r2CancelMixRound('mesa',s);return ft059r2BaseMesaCancel?.apply(this,arguments);};}catch(_){ }
const ft059r2BaseBWCancel=typeof ft053CancelSession==='function'?ft053CancelSession:null;
try{ft053CancelSession=function(){const s=ft053Session?.();if(s?.mixScope)return ft059r2CancelMixRound('bestworst',s);return ft059r2BaseBWCancel?.apply(this,arguments);};}catch(_){ }
const ft059r2BasePolishCancel=typeof ft054CancelSession==='function'?ft054CancelSession:null;
try{ft054CancelSession=function(){const s=ft054Session?.();if(s?.mixScope)return ft059r2CancelMixRound('polish',s);return ft059r2BasePolishCancel?.apply(this,arguments);};}catch(_){ }

// Limpieza de sesiones Mix huérfanas. Una sesión manual real no se toca.
function ft059r2CleanOrphanMixSessions(){
  const plan=ft055Runtime?.currentPlan,run=String(ft055RunId||'');const valid=s=>!!(s?.mixScope&&plan&&String(s.mixScope.runId||'')===run&&String(s.mixScope.roundId||'')===String(plan.roundId||''));
  const roots=[['pivot',()=>ft051Root?.()],['mesa',()=>ft052Root?.()],['bestworst',()=>ft053Root?.()],['polish',()=>ft054Root?.()]];
  for(const [,get] of roots){try{const r=get();if(r?.session?.mixScope&&!valid(r.session))r.session=null;}catch(_){ }}
  try{const pg=ft030EnsurePreferenceGame?.();if(pg?.session?.mixScope&&!valid(pg.session)){ft058RestoreAB?.(pg.session);pg.session=null;}}catch(_){ }
}

// ---------------------------------------------------------------------------
// Regreso/undo: Backspace respeta el contexto del minijuego.
// ---------------------------------------------------------------------------
function ft059r2Keyboard(e){
  if(e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;if(String(e.key)!=='Backspace')return;
  const ab=ft030EnsurePreferenceGame?.()?.session;if(ab?.mixScope&&document.querySelector('#pgGamePanel')&&!document.querySelector('#pgGamePanel').hidden&&!document.querySelector('#pgResultDialog')?.open&&ab.history?.length){e.preventDefault();e.stopImmediatePropagation();ft030Undo?.();return;}
  const mesa=ft052Session?.();if(mesa?.mixScope&&typeof ft052MesaOpen!=='undefined'&&ft052MesaOpen&&!document.querySelector('#ft052MesaPreviewDialog')?.open&&mesa.tableUndoStack?.length){e.preventDefault();e.stopImmediatePropagation();ft059r2UndoMesa();return;}
  const pivot=ft051Session?.();if(pivot?.mixScope&&typeof ft051PivotOpen!=='undefined'&&ft051PivotOpen&&!document.querySelector('#ft051PivotPreviewDialog')?.open){const c=pivot.current,b=typeof ft051CurrentBatch==='function'?ft051CurrentBatch(pivot):[],answered=b.filter(id=>c?.classifications?.[id]);if(answered.length){e.preventDefault();e.stopImmediatePropagation();ft051UndoCurrentChoice?.();return;}}
}

// ---------------------------------------------------------------------------
// Mix UI: texto correcto + foco al volver del minijuego.
// ---------------------------------------------------------------------------
function ft059r2PatchMixText(){
  document.querySelectorAll('[data-ft055-action="play"]').forEach(b=>{if((Number(ft055Runtime?.roundsCompleted)||0)>0)b.textContent='Jugar siguiente minijuego';});
}
function ft059r2FocusPlayButton(){
  const b=document.querySelector('#ft055Panel:not([hidden]) [data-ft055-action="play"]');if(!b||b.disabled||b.offsetParent===null)return false;try{b.focus({preventScroll:true});}catch(_){b.focus();}ft059r2FocusNextMix=false;return true;
}
const ft059r2BaseRenderRun=typeof ft055RenderRun==='function'?ft055RenderRun:null;
try{ft055RenderRun=function(){const r=ft059r2BaseRenderRun?.apply(this,arguments);ft059r2PatchMixText();if(ft059r2FocusNextMix)setTimeout(ft059r2FocusPlayButton,0);return r;};}catch(_){ }
const ft059r2BaseCompleteRound=typeof ft058CompleteRound==='function'?ft058CompleteRound:null;
try{ft058CompleteRound=function(){ft059r2FocusNextMix=true;const r=ft059r2BaseCompleteRound?.apply(this,arguments);setTimeout(()=>{ft059r2PatchMixText();ft059r2FocusPlayButton();},50);return r;};}catch(_){ }

// ---------------------------------------------------------------------------
// Eventos de r2 (captura para adelantarnos a listeners heredados cuando hace falta).
// ---------------------------------------------------------------------------
function ft059r2InstallEvents(){
  document.addEventListener('change',e=>{
    if(e.target?.id==='ft058FightSize'){ft059r2FightSizePreference=Math.max(10,Number(e.target.value)||20);return;}
    if(e.target?.id==='ft055Tier'||e.target?.id==='ft058CampaignMode'){setTimeout(()=>{if((document.querySelector('#ft058CampaignMode')?.value||'tier')==='tierfight')ft059r2RenderFightExtra();},0);}
  },true);
  document.addEventListener('click',e=>{
    const nav=e.target.closest?.('[data-ft059r2-window]');if(nav){e.preventDefault();e.stopImmediatePropagation();ft059r2MovePolishWindow(Number(nav.dataset.container),nav.dataset.ft059r2Window==='next'?1:-1);return;}
    const mu=e.target.closest?.('[data-ft059r2-mesa-undo]');if(mu){e.preventDefault();e.stopImmediatePropagation();ft059r2UndoMesa();return;}
    const cancelPivot=e.target.closest?.('#ft051PivotCancel');if(cancelPivot){const s=ft051Session?.();if(s?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft059r2CancelMixRound('pivot',s);return;}}
    const cancelMesa=e.target.closest?.('#ft052MesaCancel');if(cancelMesa){const s=ft052Session?.();if(s?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft059r2CancelMixRound('mesa',s);return;}}
    const cancelBW=e.target.closest?.('#ft053Cancel');if(cancelBW){const s=ft053Session?.();if(s?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft059r2CancelMixRound('bestworst',s);return;}}
    const cancelPolish=e.target.closest?.('#ft054Cancel');if(cancelPolish){const s=ft054Session?.();if(s?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft059r2CancelMixRound('polish',s);return;}}
    const exit=e.target.closest?.('#pgExitBtn');if(exit){const s=ft030EnsurePreferenceGame?.()?.session;if(s?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft059r2CancelMixRound('ab',s);return;}}
    const discard=e.target.closest?.('#pgDiscardResultBtn');if(discard){const s=ft030EnsurePreferenceGame?.()?.session;if(s?.mixScope){e.preventDefault();e.stopImmediatePropagation();ft059r2CancelMixRound('ab',s);return;}}
  },true);
  window.addEventListener('keydown',ft059r2Keyboard,true);
}

function ft059r2Init(attempt=0){
  if(typeof state==='undefined'||!state?.project||!document.querySelector('#preferenceWorkspace')||typeof ft055RenderRun!=='function'){if(attempt<220)setTimeout(()=>ft059r2Init(attempt+1),70);return;}
  ft059r2InjectStyle();ft059r2CleanOrphanMixSessions();ft059r2InstallEvents();const existing=Number(document.querySelector('#ft058FightSize')?.value);if(existing)ft059r2FightSizePreference=existing;if((document.querySelector('#ft058CampaignMode')?.value||'tier')==='tierfight')ft059r2RenderFightExtra();ft059r2PatchMixText();ft059r2SetBrand();
  setTimeout(()=>{ft059r2CleanOrphanMixSessions();ft059r2PatchMixText();if((document.querySelector('#ft058CampaignMode')?.value||'tier')==='tierfight')ft059r2RenderFightExtra();ft059r2SetBrand();},250);setTimeout(ft059r2SetBrand,900);setTimeout(ft059r2SetBrand,2400);
  console.info('[Furry Tier Maker v0.5.9 r2] estabilización de sesiones + Tier Fights + Pulido profundo activa');
}
setTimeout(()=>ft059r2Init(),95);
