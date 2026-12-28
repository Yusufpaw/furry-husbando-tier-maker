// Furry Tier Maker v0.6.4-r1 — ajustes de Ubicación + director Mix.
// Capa incremental sobre v0.6.1 r1. Mantiene intacto el hotfix de arranque de r1.
(() => {
  'use strict';

  const VERSION='0.6.4-r1';
  const LABEL=editionLabel;
  const baseSelectCandidates=selectMixCandidates;
  const baseLaunchPlan=typeof ft055LaunchPlan==='function'?ft055LaunchPlan:null;
  const baseHideAll=typeof ft060HideAll==='function'?ft060HideAll:null;
  const baseManualSessions=typeof ft055ActiveManualSession==='function'?ft055ActiveManualSession:null;
  const baseGameLabel=ft060GameLabel;
  const baseGameIcon=ft060GameIcon;
  const baseGameDescription=ft060GameDescription;
  const baseRenderRun=typeof ft055RenderRun==='function'?ft055RenderRun:null;

  let manualIntruder=null;
  let manualLocation=null;
  let manualIntruderOpen=false;
  let locationOpen=false;
  let locationMode='manual';
  let locationCursor=0;

  const esc=ft030Esc;
  const now=()=>new Date().toISOString();
  const tiers=()=>typeof ft055Tiers==='function'?ft055Tiers():[];
  const tierIds=id=>(state?.project?.tierContents?.[id]||[]).map(String);
  const tier=id=>tiers().find(t=>String(t.id)===String(id))||null;
  const name=id=>typeof ft055Name==='function'?ft055Name(id):String(id);
  const franchise=id=>typeof ft055Franchise==='function'?ft055Franchise(id):'';
  const media=id=>typeof ft055Media==='function'?ft055Media(id):'';
  const toast=msg=>typeof ft055Toast==='function'?ft055Toast(msg):console.log(msg);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const uniq=a=>[...new Set((a||[]).map(String))];

  function setBrand(){
    const sub=document.querySelector('.brand-version');
    if(sub&&sub.textContent!==LABEL)sub.textContent=LABEL;
    
  }
  function ownBrand(){
    try{ft056StopLegacyBrandObservers?.();}catch(_){ }
    for(const n of ['ft051SetBrand','ft052SetBrand','ft053SetBrand','ft054SetBrand','ft055SetBrand','ft057SetBrand','ft058SetBrand','ft059SetBrand','ft059r1SetBrand','ft059r2SetBrand','ft060SetBrand','ft061SetBrand']){
      try{if(typeof globalThis[n]==='function')globalThis[n]=setBrand;}catch(_){ }
    }
    setBrand();
  }

  function injectStyle(){
    if(document.querySelector('#ft061r2Style'))return;
    const s=document.createElement('style');s.id='ft061r2Style';s.textContent=`
      .ft061r2-panel{display:grid;gap:14px;padding:18px 22px;border:1px solid var(--border);border-radius:18px;background:rgba(20,22,28,.96);box-shadow:0 18px 55px rgba(0,0,0,.28)}.ft061r2-panel[hidden]{display:none!important}
      .ft061r2-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.ft061r2-top>div:first-child{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.ft061r2-actions{display:flex;gap:7px;flex-wrap:wrap}
      .ft061r2-setup{display:grid;grid-template-columns:minmax(180px,1.2fr) minmax(100px,.55fr) minmax(100px,.55fr) minmax(220px,1.5fr) auto;gap:9px;align-items:end;padding:14px;border:1px solid #303641;border-radius:14px;background:#0f1217}.ft061r2-setup label{display:grid;gap:5px;color:var(--muted);font-size:9px;font-weight:800}.ft061r2-setup select,.ft061r2-setup input{width:100%;min-height:40px;padding:8px 10px;border:1px solid #383f4a;border-radius:9px;background:#0b0e13;color:var(--text);font:inherit}
      .ft061r2-note{padding:10px 12px;border:1px solid #3b334b;border-radius:10px;background:#15111d;color:#cfc5e8;font-size:9px;line-height:1.5}
      .ft061r2-intruder-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px;margin-top:12px}.ft061r2-intruder-card{padding:0;overflow:hidden;border:1px solid #343b46;border-radius:11px;background:#11151b;color:var(--text);text-align:left;cursor:pointer}.ft061r2-intruder-card.selected{outline:3px solid #a77cff;outline-offset:-3px}.ft061r2-intruder-card img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#07090d}.ft061r2-intruder-card span{display:block;padding:8px}.ft061r2-intruder-card strong,.ft061r2-intruder-card small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft061r2-intruder-card small{margin-top:2px;color:var(--muted);font-size:8px}
      .ft061r2-stage{padding:15px;border:1px solid #303641;border-radius:14px;background:#0f1217}.ft061r2-stage h2{margin:0 0 6px}.ft061r2-stage p{margin:0}
      .ft061r2-location-shell{display:grid;grid-template-columns:minmax(190px,290px) minmax(0,1fr);gap:16px;align-items:start}.ft061r2-focus-card{overflow:hidden;border:1px solid #4a3d62;border-radius:14px;background:#11151b}.ft061r2-focus-card img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#07090d}.ft061r2-focus-card div{padding:10px}.ft061r2-focus-card strong{display:block;font-size:14px}.ft061r2-focus-card small{display:block;margin-top:3px;color:var(--muted);font-size:9px}
      .ft061r2-ref-track{display:grid;gap:9px}.ft061r2-refs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px;align-items:stretch}.ft061r2-ref{min-width:0;overflow:hidden;border:1px solid #343b46;border-radius:10px;background:#11151b}.ft061r2-ref img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#07090d}.ft061r2-ref div{padding:7px}.ft061r2-ref b,.ft061r2-ref span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ft061r2-ref b{font-size:9px}.ft061r2-ref span{margin-top:2px;color:var(--muted);font-size:7px}
      .ft061r2-gaps{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}.ft061r2-gap{min-height:52px;padding:7px;border:1px dashed #4a5260;border-radius:9px;background:#10141a;color:var(--text);cursor:pointer;font-size:8px;line-height:1.25}.ft061r2-gap.selected,.ft061r2-gap:hover{border-style:solid;border-color:#a77cff;background:#1b1528}.ft061r2-gap strong{display:block;font-size:10px}.ft061r2-zone-box{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1px solid #494052;border-radius:10px;background:#15111d}.ft061r2-zone-box strong{font-size:11px}
      .ft061r2-exact{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:7px}.ft061r2-exact button{min-height:56px;padding:8px;border:1px solid #343b46;border-radius:9px;background:#11151b;color:var(--text);text-align:left;cursor:pointer}.ft061r2-exact button:hover{border-color:#a77cff}.ft061r2-exact b,.ft061r2-exact span{display:block}.ft061r2-exact span{margin-top:3px;color:var(--muted);font-size:8px}
      .ft061r2-result-list{display:grid;gap:7px;margin-top:10px}.ft061r2-result{display:grid;grid-template-columns:42px minmax(140px,1fr) minmax(140px,1fr) auto;gap:9px;align-items:center;padding:8px;border:1px solid #343b46;border-radius:9px;background:#11151b}.ft061r2-result img{width:42px;height:42px;border-radius:7px;object-fit:cover}.ft061r2-result small{display:block;color:var(--muted);font-size:8px}.ft061r2-shift{font-weight:900}.ft061r2-shift.up{color:#8ee6b2}.ft061r2-shift.down{color:#ff9ca8}.ft061r2-shift.same{color:var(--muted)}
      .ft061r2-preview-list{display:grid;gap:8px;max-height:58vh;overflow:auto;margin-top:12px;padding-right:3px}.ft061r2-preview-row{display:grid;grid-template-columns:52px minmax(170px,1fr) minmax(150px,1fr) minmax(150px,1fr);gap:9px;align-items:center;padding:9px;border:1px solid #343b46;border-radius:10px;background:#11151b}.ft061r2-preview-row img{width:52px;height:52px;object-fit:cover;border-radius:8px}.ft061r2-preview-meta strong,.ft061r2-preview-meta small{display:block}.ft061r2-preview-meta small{margin-top:3px;color:var(--muted);font-size:8px}.ft061r2-preview-row label{display:grid;gap:4px;color:var(--muted);font-size:8px}.ft061r2-preview-row select,.ft061r2-preview-row input{min-height:36px;padding:7px 8px;border:1px solid #383f4a;border-radius:8px;background:#0b0e13;color:var(--text)}
      .ft061r2-keyhint{margin-top:10px;color:#aeb5c1;font-size:9px;line-height:1.55}.ft061r2-keyhint kbd{display:inline-block;min-width:23px;padding:2px 6px;margin:0 2px;border:1px solid #414856;border-bottom-width:2px;border-radius:6px;background:#151a22;color:#fff;text-align:center;font:inherit;font-weight:900}
      #ft061r2IntruderPreviewDialog,#ft061r2LocationPreviewDialog{width:min(920px,95vw);max-width:none}
      @media(max-width:960px){.ft061r2-setup{grid-template-columns:1fr 1fr}.ft061r2-setup label:first-child,.ft061r2-setup label:nth-child(4),.ft061r2-setup .btn{grid-column:1/-1}.ft061r2-location-shell{grid-template-columns:1fr}.ft061r2-focus-card{max-width:300px}.ft061r2-preview-row{grid-template-columns:52px 1fr}.ft061r2-preview-row label{grid-column:1/-1}.ft061r2-refs{grid-template-columns:repeat(5,minmax(100px,1fr));overflow-x:auto}.ft061r2-gaps{grid-template-columns:repeat(3,1fr)}}
      @media(max-width:620px){.ft061r2-setup{grid-template-columns:1fr}.ft061r2-setup>*{grid-column:1!important}.ft061r2-gaps{grid-template-columns:repeat(2,1fr)}.ft061r2-result{grid-template-columns:42px 1fr}.ft061r2-result>*:nth-child(n+3){grid-column:2}.ft061r2-preview-row{grid-template-columns:44px 1fr}.ft061r2-preview-row img{width:44px;height:44px}}
      @media(prefers-reduced-motion:no-preference){.ft061r2-stage{animation:ft061r2In .16s ease-out}@keyframes ft061r2In{from{opacity:.45;transform:translateY(3px)}to{opacity:1;transform:none}}}
    `;document.head.append(s);
  }

  function ensureUi(){
    const ws=document.querySelector('#preferenceWorkspace')||document.body;
    if(!document.querySelector('#ft061r2ManualIntruderPanel')){
      const el=document.createElement('section');el.id='ft061r2ManualIntruderPanel';el.className='ft061r2-panel';el.hidden=true;el.innerHTML=`
        <div class="ft061r2-top"><div><span class="pg-phase-chip">El Intruso</span><strong>Diagnóstico individual</strong><span id="ft061r2IntruderStatus" class="muted"></span></div><div class="ft061r2-actions"><button class="btn secondary" type="button" data-ft061r2-home>← Preference Games</button><button id="ft061r2IntruderCancel" class="btn secondary" type="button" hidden>Cancelar diagnóstico</button></div></div>
        <div id="ft061r2IntruderSetup" class="ft061r2-setup">
          <label>Tier a revisar<select id="ft061r2IntruderTier"></select></label><label>Desde puesto<input id="ft061r2IntruderStart" type="number" min="1" value="1"></label><label>Hasta puesto<input id="ft061r2IntruderEnd" type="number" min="1" value="30"></label><div class="ft061r2-note">El Intruso toma grupos cercanos de la zona elegida. Si la zona es enorme, reparte hasta 5 grupos a lo largo del rango para no mostrar una sesión interminable.</div><button id="ft061r2IntruderStartBtn" class="btn" type="button">Comenzar Intruso</button>
        </div><div id="ft061r2IntruderStage" class="ft061r2-stage" hidden></div>`;ws.append(el);
    }
    if(!document.querySelector('#ft061r2LocationPanel')){
      const el=document.createElement('section');el.id='ft061r2LocationPanel';el.className='ft061r2-panel';el.hidden=true;el.innerHTML=`
        <div class="ft061r2-top"><div><span class="pg-phase-chip">Ubicación</span><strong>Encontrar la zona correcta con referencias</strong><span id="ft061r2LocationStatus" class="muted"></span></div><div class="ft061r2-actions"><button id="ft061r2LocationBack" class="btn secondary" type="button">← Preference Games</button><button id="ft061r2LocationCancel" class="btn secondary" type="button" hidden>Cancelar diagnóstico</button></div></div>
        <div id="ft061r2LocationSetup" class="ft061r2-setup">
          <label>Tier / selección<select id="ft061r2LocationTier"></select></label><label>Desde puesto<input id="ft061r2LocationStart" type="number" min="1" value="1"></label><label>Hasta puesto<input id="ft061r2LocationEnd" type="number" min="1" value="1"></label><label>Personaje dudoso<select id="ft061r2LocationCandidate"></select></label><button id="ft061r2LocationStartBtn" class="btn" type="button">Comenzar Ubicación</button>
        </div><div id="ft061r2LocationStage" class="ft061r2-stage" hidden></div>`;ws.append(el);
    }
    if(!document.querySelector('#ft061r2IntruderPreviewDialog')){
      document.body.insertAdjacentHTML('beforeend',`<dialog id="ft061r2IntruderPreviewDialog" class="modal"><form method="dialog"><div class="dialog-head-row"><div><h2>Vista previa · El Intruso</h2><div id="ft061r2IntruderPreviewSub" class="muted">Ajusta tier y puesto solamente si quieres corregir al sospechoso.</div></div><button class="btn secondary" value="cancel">Cerrar</button></div><div id="ft061r2IntruderPreviewList" class="ft061r2-preview-list"></div><div class="modal-actions spread"><button value="cancel" class="btn secondary">Seguir sin aplicar</button><button id="ft061r2IntruderApply" type="button" class="btn">Aplicar ajustes seleccionados</button></div></form></dialog>`);
    }
    if(!document.querySelector('#ft061r2LocationPreviewDialog')){
      document.body.insertAdjacentHTML('beforeend',`<dialog id="ft061r2LocationPreviewDialog" class="modal"><form method="dialog"><div class="dialog-head-row"><div><h2>Vista previa · Ubicación</h2><div id="ft061r2LocationPreviewSub" class="muted">La referencia propone una zona; tú decides el puesto final antes de tocar la Tier List.</div></div><button class="btn secondary" value="cancel">Cerrar</button></div><div id="ft061r2LocationPreviewList" class="ft061r2-preview-list"></div><div class="modal-actions spread"><button value="cancel" class="btn secondary">Seguir sin aplicar</button><button id="ft061r2LocationApply" type="button" class="btn">Aplicar ubicación</button></div></form></dialog>`);
    }
    fillManualTierSelects();
  }

  function tierOptions(selected=''){
    return tiers().map(t=>{const id=String(t.id),n=tierIds(id).length;return `<option value="${esc(id)}" ${id===String(selected)?'selected':''}>${esc(t.name||id)} · ${n}</option>`;}).join('');
  }
  function fillManualTierSelects(){
    for(const id of ['ft061r2IntruderTier','ft061r2LocationTier']){
      const sel=document.getElementById(id);if(!sel)return;const old=sel.value;sel.innerHTML=tierOptions(old);if(old&&[...sel.options].some(o=>o.value===old))sel.value=old;
    }
    syncIntruderRange();syncLocationRange(false,true);
  }
  function syncIntruderRange(){
    const sel=document.querySelector('#ft061r2IntruderTier'),a=document.querySelector('#ft061r2IntruderStart'),b=document.querySelector('#ft061r2IntruderEnd');if(!sel||!a||!b)return;const n=tierIds(sel.value).length;a.max=b.max=Math.max(1,n);a.value=clamp(Number(a.value)||1,1,Math.max(1,n));b.value=clamp(Number(b.value)||Math.min(30,n),Number(a.value),Math.max(Number(a.value),n));
  }
  function syncLocationRange(preserveCandidate=true,resetBounds=false){
    const sel=document.querySelector('#ft061r2LocationTier'),a=document.querySelector('#ft061r2LocationStart'),b=document.querySelector('#ft061r2LocationEnd'),c=document.querySelector('#ft061r2LocationCandidate');if(!sel||!a||!b||!c)return;const ids=tierIds(sel.value),n=ids.length,old=preserveCandidate?c.value:'';a.max=b.max=Math.max(1,n);if(resetBounds){a.value=1;b.value=Math.max(1,n);}else{a.value=clamp(Number(a.value)||1,1,Math.max(1,n));b.value=clamp(Number(b.value)||Math.max(1,n),Number(a.value),Math.max(Number(a.value),n));}const start=Number(a.value)-1,end=Number(b.value);const scope=ids.slice(start,end);c.innerHTML=scope.map(id=>`<option value="${esc(id)}">#${ids.indexOf(id)+1} · ${esc(name(id))}${franchise(id)?` · ${esc(franchise(id))}`:''}</option>`).join('');if(old&&scope.includes(old))c.value=old;
  }

  // -----------------------------------------------------------------------
  // Hub: Pasarela se retira y el hueco pasa a Ubicación (diagnóstico).
  // -----------------------------------------------------------------------
  function categorizeHub(){
    ft060EnsureIntruderCard();
    const hub=document.querySelector('#ft049aPreferenceHub'),grid=hub?.querySelector('.ft049a-game-grid');if(!grid)return;
    let locationCard=document.querySelector('#locationGameCard');
    if(!locationCard){
      locationCard=document.createElement('article');
      locationCard.id='locationGameCard';
      locationCard.className='ft049a-game-card primary';
      locationCard.innerHTML='<div class="ft049a-game-icon">📍</div><h2>Ubicación</h2><p>Encuentra la zona sugerida para un personaje mediante referencias del ranking.</p><div class="ft049a-game-status">Individual y Mix</div><div class="ft049a-game-actions"><button class="btn" type="button" data-ft061r2-open="location">Abrir Ubicación</button><button class="btn secondary" type="button" data-ft061r2-info="location">Cómo funciona</button></div>';
      grid.append(locationCard);
    }
    const intr=document.querySelector('#ft060IntruderCard');
    if(intr){const p=intr.querySelector('p');if(p)p.textContent='Detecta quién no encaja en grupos cercanos. Puede jugarse por separado o recibir prioridad temprana en Mix para generar sospechosos, sin forzar la primera ronda.';const st=intr.querySelector('.ft049a-game-status');if(st)st.textContent='Individual + Mix temprano · v0.6.4-r1';const act=intr.querySelector('.ft049a-game-actions');if(act)act.innerHTML='<button class="btn" type="button" data-ft061r2-open="intruder">Abrir El Intruso</button><button class="btn secondary" type="button" data-ft061r2-info="intruder">Cómo funciona</button>';}
    grid.querySelectorAll('.ft060-hub-section').forEach(x=>x.remove());
    const cards=[...grid.querySelectorAll('.ft049a-game-card')],by=t=>cards.find(c=>language.source(c.querySelector('h2'))===t),mix=document.querySelector('#ft055MixCard'),polish=by('Convergencia')||by('Pulido Final');
    if(mix){const p=mix.querySelector('p');if(p)p.textContent='Campaña acumulativa: El Intruso tiene prioridad temprana sin ser obligatorio; Ubicación aparece después cuando ya existen señales de anomalía.';}
    const groups=[['Mix / campañas',[mix]],['Juegos base',[by('A/B'),by('Mesa'),by('Mejor / Peor')]],['Enfoque / refinamiento',[by('Pivot Rush'),by('Torre')]],['Dudas / diagnóstico',[intr,locationCard]],['Juegos de cierre',[polish]]];
    for(const [label,list] of groups){const valid=list.filter(Boolean);if(!valid.length)continue;const h=document.createElement('div');h.className='ft060-hub-section';h.textContent=label;grid.append(h);for(const c of valid)grid.append(c);}
    const hero=hub.querySelector('.ft049a-hub-hero p');if(hero)hero.textContent='Juegos base para construir orden y herramientas de diagnóstico para encontrar anomalías. Intruso detecta quién está raro; Ubicación averigua dónde encaja.';
    if(polish)polish.querySelector('h2').textContent='Convergencia';
    const note=hub.querySelector('.ft049a-foundation-note');if(note)note.innerHTML='<strong>v0.6.4-r1:</strong> <strong>Ubicación</strong> usa referencias reales del ranking y sólo entra tarde en Mix cuando ya hay dudosos. Intruso y Ubicación también pueden jugarse de forma individual con vista previa editable. Ubicación individual abre por defecto el tier completo.';
    const badge=hub.querySelector('.ft049a-version-badge');if(badge)badge.textContent='v0.6.4-r1 · Diagnóstico';
  }

  // -----------------------------------------------------------------------
  // Intruso individual.
  // -----------------------------------------------------------------------
  function intruderGroups(ids){
    ids=ids.map(String);if(ids.length<=30){const out=[];for(let i=0;i<ids.length;i+=6){const g=ids.slice(i,i+6);if(g.length>=3)out.push(g);}return out;}
    const out=[],used=new Set(),centers=[.08,.29,.5,.71,.92].map(x=>Math.round((ids.length-1)*x));
    for(const center of centers){let a=clamp(center-3,0,Math.max(0,ids.length-6));const g=ids.slice(a,a+6).filter(id=>!used.has(id));if(g.length>=3){g.forEach(id=>used.add(id));out.push(g);}}
    return out;
  }
  function showManualIntruder(){
    ft049aHideAllPreferenceViews?.();manualIntruderOpen=true;locationOpen=false;const p=document.querySelector('#ft061r2ManualIntruderPanel');if(p)p.hidden=false;renderManualIntruder();
  }
  function rememberManual(){
    if(!publicPreview)return;
    const p=state.project;
    if(!manualLocation&&!manualIntruder&&!p.manualGames)return;
    if(manualLocation||manualIntruder)p.manualGames={manualLocation,manualIntruder};
    else delete p.manualGames;
    queueSave();
  }
  function renderManualIntruder(){
    rememberManual();
    const setup=document.querySelector('#ft061r2IntruderSetup'),stage=document.querySelector('#ft061r2IntruderStage'),cancel=document.querySelector('#ft061r2IntruderCancel'),status=document.querySelector('#ft061r2IntruderStatus');if(!setup||!stage)return;
    setup.hidden=!!manualIntruder;stage.hidden=!manualIntruder;if(cancel)cancel.hidden=!manualIntruder;
    if(!manualIntruder){if(status)status.textContent=' · elige una zona';syncIntruderRange();return;}
    const s=manualIntruder;if(status)status.textContent=` · grupo ${Math.min(s.groupIndex+1,s.groups.length)} de ${s.groups.length}`;
    if(s.finished){const hits=s.selections.filter(x=>x.id);stage.innerHTML=`<h2>Diagnóstico terminado</h2><p class="muted">${hits.length?`Marcaste ${hits.length} posible${hits.length===1?'':'s'} anomalía${hits.length===1?'':'s'}. Revisa dónde están antes de aplicar cualquier cambio.`:'No encontraste intrusos en los grupos revisados.'}</p><div class="ft061r2-result-list">${hits.map(x=>resultRow(x.id,`Grupo ${x.group+1}`,'Sospechoso')).join('')||'<div class="ft055-empty">La muestra quedó estable.</div>'}</div><div class="ft060-intruder-actions"><button class="btn secondary" type="button" data-ft061r2-intruder="undo" ${s.selections.length?'':'disabled'}>← Grupo anterior</button><button class="btn" type="button" data-ft061r2-intruder="preview">Ver vista previa</button></div><div class="ft061r2-keyhint"><kbd>Enter</kbd> vista previa · <kbd>Backspace</kbd> grupo anterior</div>`;return;}
    const g=s.groups[s.groupIndex]||[];s.cursor=clamp(Number(s.cursor)||0,0,Math.max(0,g.length-1));stage.innerHTML=`<h2>¿Quién no encaja en este grupo?</h2><p class="muted">Busca una anomalía de posición, no necesariamente al personaje que menos te guste.</p><div class="ft061r2-intruder-grid">${g.map((id,i)=>`<button class="ft061r2-intruder-card ${i===s.cursor?'selected':''}" type="button" data-ft061r2-intruder-id="${esc(id)}"><img src="${esc(media(id))}" alt=""><span><strong>${esc(name(id))}</strong><small>${esc(franchise(id))}</small></span></button>`).join('')}</div><div class="ft060-intruder-actions"><button class="btn secondary" type="button" data-ft061r2-intruder="undo" ${s.selections.length?'':'disabled'}>← Grupo anterior</button><button class="btn secondary" type="button" data-ft061r2-intruder="none">Ninguno: el grupo encaja</button></div><div class="ft061r2-keyhint"><kbd>A</kbd><kbd>D</kbd>/<kbd>←</kbd><kbd>→</kbd> mover · <kbd>Enter</kbd> marcar · <kbd>S</kbd>/<kbd>↓</kbd> ninguno · <kbd>Backspace</kbd> volver</div>`;
  }
  function startManualIntruder(){
    const tid=document.querySelector('#ft061r2IntruderTier')?.value||'',all=tierIds(tid),a=clamp(Number(document.querySelector('#ft061r2IntruderStart')?.value)||1,1,Math.max(1,all.length)),b=clamp(Number(document.querySelector('#ft061r2IntruderEnd')?.value)||all.length,a,Math.max(a,all.length)),scope=all.slice(a-1,b),groups=intruderGroups(scope);if(groups.length<1){toast('Esa zona necesita al menos 3 personajes para El Intruso.');return;}
    manualIntruder={tierId:tid,tierName:tier(tid)?.name||tid,scopeStart:a-1,scopeEnd:b-1,groups,groupIndex:0,selections:[],cursor:0,finished:false,startedAt:now()};renderManualIntruder();
  }
  function manualIntruderChoose(id){const s=manualIntruder;if(!s||s.finished)return;const g=s.groups[s.groupIndex]||[];if(id&&!g.includes(String(id)))return;s.selections.push({group:s.groupIndex,id:id?String(id):null});s.groupIndex++;s.cursor=0;if(s.groupIndex>=s.groups.length)s.finished=true;renderManualIntruder();}
  function manualIntruderUndo(){const s=manualIntruder;if(!s?.selections?.length)return;const d=s.selections.pop();s.groupIndex=d.group;s.cursor=0;s.finished=false;renderManualIntruder();}
  function cancelManualIntruder(ask=true){if(!manualIntruder)return;if(ask&&manualIntruder.selections.length&&!language.confirm('Cancelar El Intruso individual?\n\nLas marcas de esta sesión se perderán.'))return;manualIntruder=null;renderManualIntruder();}
  function openIntruderPreview(){
    const s=manualIntruder;if(!s?.finished)return;const hits=uniq(s.selections.filter(x=>x.id).map(x=>x.id)),list=document.querySelector('#ft061r2IntruderPreviewList'),apply=document.querySelector('#ft061r2IntruderApply'),sub=document.querySelector('#ft061r2IntruderPreviewSub');if(!list)return;
    if(sub)sub.textContent=hits.length?`${s.tierName} · ${hits.length} sospechoso${hits.length===1?'':'s'} · nada cambia hasta pulsar Aplicar`:'No se detectaron anomalías en esta sesión.';
    list.innerHTML=hits.length?hits.map(id=>previewAdjustRow(id,'Intruso')).join(''):'<div class="ft055-empty">No hay personajes que ajustar. Puedes cerrar esta vista y probar otra zona.</div>';if(apply)apply.disabled=!hits.length;document.querySelector('#ft061r2IntruderPreviewDialog')?.showModal();
  }

  // -----------------------------------------------------------------------
  // Ubicación: búsqueda jerárquica con referencias reales.
  // -----------------------------------------------------------------------
  function showManualLocation(preselectId=null){
    locationMode='manual';
    ft049aHideAllPreferenceViews?.();manualIntruderOpen=false;locationOpen=true;const p=document.querySelector('#ft061r2LocationPanel');if(p)p.hidden=false;const back=document.querySelector('#ft061r2LocationBack');if(back)back.textContent='← Preference Games';if(!manualLocation){syncLocationRange(false,true);if(preselectId){const found=tiers().find(t=>tierIds(t.id).includes(String(preselectId)));if(found){const tid=String(found.id),all=tierIds(tid),idx=all.indexOf(String(preselectId));document.querySelector('#ft061r2LocationTier').value=tid;document.querySelector('#ft061r2LocationStart').value=Math.max(1,idx-14);document.querySelector('#ft061r2LocationEnd').value=Math.min(all.length,idx+16);syncLocationRange(false);document.querySelector('#ft061r2LocationCandidate').value=String(preselectId);}}}renderLocation();
  }
  function startManualLocation(){
    const tid=document.querySelector('#ft061r2LocationTier')?.value||'',all=tierIds(tid),a=clamp(Number(document.querySelector('#ft061r2LocationStart')?.value)||1,1,Math.max(1,all.length)),b=clamp(Number(document.querySelector('#ft061r2LocationEnd')?.value)||all.length,a,Math.max(a,all.length)),candidate=String(document.querySelector('#ft061r2LocationCandidate')?.value||''),scope=all.slice(a-1,b);if(scope.length<3||!scope.includes(candidate)){toast('Elige una zona de al menos 3 personajes y un candidato dentro de ella.');return;}
    manualLocation={mode:'manual',tierId:tid,tierName:tier(tid)?.name||tid,scopeStart:a-1,scopeEnd:b-1,referenceOrder:[...scope],ids:[candidate],candidateIndex:0,results:[],current:null,finished:false,startedAt:now()};beginLocationCandidate(manualLocation);renderLocation();
  }
  function mixLocationSession(){return ft055Runtime?.locationSession||null;}
  function activeLocationSession(){return locationMode==='mix' ? mixLocationSession() : manualLocation;}
  function beginLocationCandidate(s){
    const id=s.ids[s.candidateIndex];if(!id){s.finished=true;s.current=null;return;}const order=s.referenceOrder.map(String),currentRank=order.indexOf(String(id))+1,refPool=order.filter(x=>String(x)!==String(id));s.current={id:String(id),currentRank,refPool,low:0,high:refPool.length,step:0};locationCursor=0;
  }
  function locationAnchors(c){
    const lo=clamp(c.low,0,c.refPool.length),hi=clamp(c.high,lo,c.refPool.length),itemLo=clamp(lo,0,Math.max(0,c.refPool.length-1)),itemHi=clamp(Math.max(itemLo,hi-1),0,Math.max(0,c.refPool.length-1));if(!c.refPool.length)return [];
    const count=Math.min(5,itemHi-itemLo+1),idx=[];for(let i=0;i<count;i++){const x=count===1?itemLo:Math.round(itemLo+(itemHi-itemLo)*(i/(count-1)));if(!idx.includes(x))idx.push(x);}return idx.map(i=>({index:i,id:c.refPool[i]}));
  }
  function gapBounds(c,anchors,gap){
    if(!anchors.length)return {low:c.low,high:c.high};if(gap<=0)return {low:c.low,high:Math.min(c.high,anchors[0].index)};if(gap>=anchors.length)return {low:Math.max(c.low,anchors.at(-1).index+1),high:c.high};return {low:Math.max(c.low,anchors[gap-1].index+1),high:Math.min(c.high,anchors[gap].index)};
  }
  function zoneDisplay(s,c,low=c.low,high=c.high){const off=s.mode==='manual'?s.scopeStart:0;return {low:off+low+1,high:off+high+1};}
  function referenceRank(s,id){if(s.mode==='manual')return tierIds(s.tierId).indexOf(String(id))+1;return s.referenceOrder.indexOf(String(id))+1;}
  function exactSlotLabel(c,p){const before=p>0?c.refPool[p-1]:null,after=p<c.refPool.length?c.refPool[p]:null;if(!before)return `Antes de ${name(after)}`;if(!after)return `Después de ${name(before)}`;return `Entre ${name(before)} y ${name(after)}`;}
  function locationResult(s,c,low,high){
    const z=zoneDisplay(s,c,low,high),mid=Math.round((z.low+z.high)/2),current=s.mode==='manual'?tierIds(s.tierId).indexOf(c.id)+1:c.currentRank;return {id:c.id,currentRank:current,zoneLow:z.low,zoneHigh:z.high,suggestedRank:mid,steps:c.step+1,tierId:s.mode==='manual'?s.tierId:null};
  }
  function finishCurrentLocation(low,high){
    const s=activeLocationSession(),c=s?.current;if(!s||!c)return;s.results.push(locationResult(s,c,low,high));s.candidateIndex++;if(s.candidateIndex>=s.ids.length){s.finished=true;s.current=null;}else beginLocationCandidate(s);if(s.mode==='mix')ft055SaveRuntime?.();renderLocation();
  }
  function chooseGap(gap){const s=activeLocationSession(),c=s?.current;if(!s||s.finished)return;const a=locationAnchors(c),b=gapBounds(c,a,Number(gap));if(b.high<b.low)return;c.low=b.low;c.high=b.high;c.step++;locationCursor=0;if(c.low===c.high){finishCurrentLocation(c.low,c.high);return;}renderLocation();}
  function acceptZone(){const s=activeLocationSession(),c=s?.current;if(!s||s.finished)return;finishCurrentLocation(c.low,c.high);}
  function chooseExact(p){const s=activeLocationSession(),c=s?.current;if(!s||s.finished)return;p=clamp(Number(p),c.low,c.high);finishCurrentLocation(p,p);}
  function undoLocationCandidate(){const s=activeLocationSession();if(!s)return;if(s.current&&s.current.step>0){beginLocationCandidate(s);renderLocation();return;}if(!s.results.length)return;const last=s.results.pop();s.candidateIndex=Math.max(0,s.candidateIndex-1);s.finished=false;beginLocationCandidate(s);if(s.current&&s.current.id!==last.id){s.candidateIndex=s.ids.indexOf(last.id);beginLocationCandidate(s);}if(s.mode==='mix')ft055SaveRuntime?.();renderLocation();}

  function renderLocation(){
    rememberManual();
    const setup=document.querySelector('#ft061r2LocationSetup'),stage=document.querySelector('#ft061r2LocationStage'),cancel=document.querySelector('#ft061r2LocationCancel'),status=document.querySelector('#ft061r2LocationStatus');if(!setup||!stage)return;const s=activeLocationSession();setup.hidden=!!s;stage.hidden=!s;if(cancel)cancel.hidden=!s;
    if(!s){if(status)status.textContent=' · elige personaje y zona';syncLocationRange();return;}
    if(status)status.textContent=` · ${Math.min(s.candidateIndex+1,s.ids.length)} de ${s.ids.length}${s.mode==='mix'?' · Mix':' · individual'}`;
    if(s.finished){stage.innerHTML=`<h2>Ubicación terminada</h2><p class="muted">${s.mode==='mix'?'Estas zonas son diagnóstico: no moverán personajes automáticamente. Mix usará las discrepancias para priorizar próximas comparaciones.':'Revisa la zona estimada y decide el tier/puesto final antes de aplicar.'}</p><div class="ft061r2-result-list">${s.results.map(r=>locationSummaryRow(r)).join('')}</div><div class="ft060-intruder-actions"><button class="btn secondary" type="button" data-ft061r2-location="undo" ${s.results.length?'':'disabled'}>← Revisar anterior</button><button class="btn" type="button" data-ft061r2-location="${s.mode==='mix'?'finish-mix':'preview'}">${s.mode==='mix'?'Enviar diagnóstico a Mix':'Ver vista previa'}</button></div><div class="ft061r2-keyhint"><kbd>Enter</kbd> ${s.mode==='mix'?'enviar diagnóstico':'vista previa'} · <kbd>Backspace</kbd> revisar anterior</div>`;return;}
    const c=s.current,anchors=locationAnchors(c),z=zoneDisplay(s,c),n=c.high-c.low;
    if(n<=3){const slots=[];for(let p=c.low;p<=c.high;p++)slots.push(`<button type="button" data-ft061r2-exact="${p}"><b>Puesto ${zoneDisplay(s,c,p,p).low}</b><span>${esc(exactSlotLabel(c,p))}</span></button>`);stage.innerHTML=`<div class="ft061r2-location-shell">${focusCard(c.id,c.currentRank,s)}<div class="ft061r2-ref-track"><h2>Último ajuste: elige el hueco exacto</h2><p class="muted">Ya redujimos la búsqueda a ${slots.length} posibilidad${slots.length===1?'':'es'} dentro de la selección.</p><div class="ft061r2-exact">${slots.join('')}</div><div class="ft061r2-zone-box"><span>Zona actual <strong>#${z.low}${z.low===z.high?'':`–#${z.high}`}</strong></span>${n>0?'<button class="btn secondary" type="button" data-ft061r2-location="accept-zone">Aceptar esta zona sin afinar más</button>':''}</div><div class="ft061r2-keyhint"><kbd>Backspace</kbd> reiniciar este personaje</div></div></div>`;return;}
    const gaps=[];for(let i=0;i<=anchors.length;i++){const b=gapBounds(c,anchors,i),dz=zoneDisplay(s,c,b.low,b.high),label=i===0?'Por encima':i===anchors.length?'Por debajo':'Entre referencias';gaps.push(`<button type="button" class="ft061r2-gap ${i===locationCursor?'selected':''}" data-ft061r2-gap="${i}"><strong>${label}</strong>#${dz.low}${dz.low===dz.high?'':`–#${dz.high}`}</button>`);}
    stage.innerHTML=`<div class="ft061r2-location-shell">${focusCard(c.id,c.currentRank,s)}<div class="ft061r2-ref-track"><h2>¿Entre qué referencias encaja?</h2><p class="muted">Las referencias salen de toda la selección elegida, no solamente de los candidatos de esta ronda. Cada respuesta hace zoom sobre esa zona.</p><div class="ft061r2-refs">${anchors.map(a=>`<div class="ft061r2-ref"><img src="${esc(media(a.id))}" alt=""><div><b>#${referenceRank(s,a.id)} · ${esc(name(a.id))}</b><span>${esc(franchise(a.id))}</span></div></div>`).join('')}</div><div class="ft061r2-gaps">${gaps.join('')}</div><div class="ft061r2-zone-box"><span>Buscando dentro de <strong>#${z.low}–#${z.high}</strong></span>${c.step>=1&&n<=8?'<button class="btn secondary" type="button" data-ft061r2-location="accept-zone">Aceptar esta zona</button>':''}</div><div class="ft061r2-keyhint"><kbd>A</kbd><kbd>D</kbd>/<kbd>←</kbd><kbd>→</kbd> elegir hueco · <kbd>Enter</kbd> confirmar · <kbd>Backspace</kbd> reiniciar personaje</div></div></div>`;
  }
  function focusCard(id,currentRank,s){const rank=s.mode==='manual'?tierIds(s.tierId).indexOf(String(id))+1:currentRank;return `<div class="ft061r2-focus-card"><img src="${esc(media(id))}" alt=""><div><strong>${esc(name(id))}</strong><small>${esc(franchise(id))}</small><small>Posición actual: #${rank>0?rank:'?'}${s.mode==='manual'?` · ${esc(s.tierName)}`:' · selección Mix'}</small></div></div>`;}
  function locationSummaryRow(r){const mid=Math.round((r.zoneLow+r.zoneHigh)/2),d=(Number(r.currentRank)||0)-mid,cls=!d?'same':d>0?'up':'down',txt=!d?'≈ misma zona':d>0?`↑ aprox. ${d}`:`↓ aprox. ${Math.abs(d)}`;return `<div class="ft061r2-result"><img src="${esc(media(r.id))}" alt=""><span><strong>${esc(name(r.id))}</strong><small>${esc(franchise(r.id))}</small></span><span><strong>Actual #${r.currentRank}</strong><small>Zona detectada #${r.zoneLow}${r.zoneLow===r.zoneHigh?'':`–#${r.zoneHigh}`}</small></span><span class="ft061r2-shift ${cls}">${txt}</span></div>`;}
  function resultRow(id,left,right){const loc=findCharacter(id);return `<div class="ft061r2-result"><img src="${esc(media(id))}" alt=""><span><strong>${esc(name(id))}</strong><small>${esc(franchise(id))}</small></span><span><strong>${esc(left)}</strong><small>${loc?`${esc(loc.tierName)} · #${loc.rank}`:'Sin ubicación'}</small></span><span class="ft061r2-shift same">${esc(right)}</span></div>`;}

  // -----------------------------------------------------------------------
  // Mix: Intruso con prioridad temprana (no forzado); Ubicación tardía y sólo con anomalías.
  // -----------------------------------------------------------------------
  function suspectScore(id){const r=ft055Runtime||{},d=Number(r.doubtScores?.[id]||0),m=Number(r.movementScores?.[id]||0),cov=Math.max(0,Number(r.characterCoverage?.[id]||0)),st=Number(r.stableScores?.[id]||0);return d*22+(m/(1+cov*.55))*3+(typeof ft060Instability==='function'?ft060Instability(id):0)-st;}
  function locationSuspects(){
    const pool=(typeof ft058TargetPool==='function'?ft058TargetPool():[]).map(String),r=ft055Runtime||{};const rows=pool.map(id=>({id,score:suspectScore(id),d:Number(r.doubtScores?.[id]||0),m:Number(r.movementScores?.[id]||0),cov:Number(r.characterCoverage?.[id]||0)})).filter(x=>x.d>0||(x.cov>0&&x.m>=3)||(x.cov>=2&&x.score>=8));rows.sort((a,b)=>b.score-a.score);const size={express:4,rapid:5,normal:6,extended:7,deep:8}[r.intensity]||6;return rows.slice(0,size).map(x=>x.id);
  }
  function locationEligible(){const r=ft055Runtime;if(!r)return false;const rounds=Number(r.roundsCompleted)||0;if(rounds<2||r.recentGames?.at(-1)==='location')return false;const suspects=locationSuspects();if(!suspects.length)return false;if(rounds>=3)return true;return suspects.some(id=>Number(r.doubtScores?.[id]||0)>=2||suspectScore(id)>=18);}
  function chooseGame(){
    if(typeof ft058EnsureRuntime==='function')ft058EnsureRuntime();const r=ft055Runtime;if(!r||r.campaignFinished)return null;if(ft060TargetReached())return null;const rounds=Number(r.roundsCompleted)||0,recent=r.recentGames||[];
    const allowed=['mesa','bestworst','pivot','ab','intruder'];if(locationEligible())allowed.push('location');const last=recent.at(-1),prev=recent.at(-2);let deck=(r.gameDeck||[]).filter(x=>allowed.includes(x)&&x!=='runway');
    if(!deck.length){
      deck=typeof ft058Shuffle==='function'?ft058Shuffle([...allowed]):[...allowed].sort(()=>Math.random()-.5);
      // Intruso conserva prioridad temprana, pero deja de ser obligatorio. En un mazo nuevo
      // de las dos primeras rondas tiene ~45% de probabilidad de abrir; si el usuario pulsa
      // Cambiar juego/candidatos, el siguiente elemento del mazo ya será otro juego.
      if(rounds<2&&!recent.includes('intruder')&&deck.includes('intruder')){
        if(Math.random()<.45){deck=deck.filter(x=>x!=='intruder');deck.unshift('intruder');}
        else if(deck[0]==='intruder'){const j=deck.findIndex(x=>x!=='intruder');if(j>0)[deck[0],deck[j]]=[deck[j],deck[0]];}
      }
      if(deck.length>1&&deck[0]===last)[deck[0],deck[1]]=[deck[1],deck[0]];
    }
    let g=deck.shift()||'mesa';if(g==='location'&&!locationEligible()){g=deck.shift()||'mesa';}if(g===last&&g===prev&&deck.length){deck.push(g);g=deck.shift();}r.gameDeck=deck;return g;
  }
  function selectCandidates(game){if(game==='location')return locationSuspects();return baseSelectCandidates?baseSelectCandidates(game):[];}
  function planNext(){
    if(!ft055Runtime)return null;ft058EnsureRuntime?.();if(ft055Runtime.campaignFinished){ft055Runtime.currentPlan=null;ft055SaveRuntime?.();ft055Render?.();return null;}const game=chooseGame();if(!game){ft055Runtime.currentPlan=null;ft055SaveRuntime?.();ft055Render?.();return null;}const ids=selectCandidates(game);if(ids.length<2&&game!=='location')return null;if(game==='location'&&!ids.length){ft055Runtime.gameDeck=(ft055Runtime.gameDeck||[]).filter(x=>x!=='location');return planNext();}const rg=typeof ft058PlanRange==='function'?ft058PlanRange(ids):{start:0,end:ids.length-1},roundId=`${ft055RunId}:${Date.now()}:${Math.random().toString(36).slice(2,7)}`,limit=game==='ab'?18:game==='mesa'?4:game==='bestworst'?5:game==='pivot'?2:0,p={roundId,game,start:rg.start,end:rg.end,ids,tierId:ft055Runtime.tierId,tierName:ft055Runtime.tierName,createdAt:ft055Now?.()||now(),campaignSize:ft058TargetPool?.().length||ids.length,mode:ft055Runtime.mode,intensity:ft055Runtime.intensity,limit};ft055Runtime.currentPlan=p;ft055Runtime.updatedAt=ft055Now?.()||now();ft055SaveRuntime?.();ft055Render?.();return p;
  }
  function startMixLocation(p){
    ensureUi();const candidates=locationSuspects().filter(id=>p.ids.includes(id));const referenceOrder=(ft058TargetPool?.()||ft058Working?.()||[]).map(String);if(!candidates.length||referenceOrder.length<3){ft055Show();toast('Mix ya no encuentra suficientes anomalías para Ubicación; prepararé otro juego.');ft055Runtime.currentPlan=null;ft055SaveRuntime?.();planNext();return;}const meta=ft055ScopeMeta?.(p)||{runId:ft055RunId,roundId:p.roundId,game:'location',tierId:p.tierId,ids:[]};meta.ids=[...referenceOrder];meta.candidateIds=[...candidates];ft055Runtime.locationSession={mode:'mix',roundId:p.roundId,mixScope:meta,referenceOrder,ids:candidates,candidateIndex:0,results:[],current:null,finished:false,startedAt:ft055Now?.()||now()};beginLocationCandidate(ft055Runtime.locationSession);ft055SaveRuntime?.();showMixLocation();
  }
  function showMixLocation(){locationMode='mix';manualIntruderOpen=false;locationOpen=true;ft059HideMixPanel?.();ft059HideGamePanels?.();document.querySelector('#ft060IntruderPanel')?.setAttribute('hidden','');const p=document.querySelector('#ft061r2LocationPanel');if(p)p.hidden=false;const back=document.querySelector('#ft061r2LocationBack');if(back)back.textContent='← Mix';renderLocation();}
  function finishMixLocation(){
    const s=mixLocationSession();if(!s?.finished)return;ft055Runtime.locationSignals ||= {};for(const r of s.results){const mid=(r.zoneLow+r.zoneHigh)/2,diff=Math.abs(Number(r.currentRank)-mid),outside=Number(r.currentRank)<r.zoneLow||Number(r.currentRank)>r.zoneHigh;ft055Runtime.locationSignals[r.id]={zoneLow:r.zoneLow,zoneHigh:r.zoneHigh,currentRank:r.currentRank,at:ft055Now?.()||now()};if(outside){const bump=Math.min(2.5,.5+diff/Math.max(5,s.referenceOrder.length*.08));ft055Runtime.doubtScores[r.id]=Number(ft055Runtime.doubtScores?.[r.id]||0)+bump;ft055Runtime.movementScores[r.id]=Number(ft055Runtime.movementScores?.[r.id]||0)+Math.min(10,diff);}else ft055Runtime.stableScores[r.id]=Number(ft055Runtime.stableScores?.[r.id]||0)+.5;}
    const members=[...s.referenceOrder],participants=[...s.ids];const ok=ft058CompleteRound('location',s,members,participants);if(!ok)return;ft055Runtime.locationSession=null;ft055SaveRuntime();locationOpen=false;document.querySelector('#ft061r2LocationPanel').hidden=true;toast('Ubicación enviada a Mix como diagnóstico. No movió personajes directamente; las anomalías detectadas ganaron prioridad.');
  }
  function cancelMixLocation(){const s=mixLocationSession();if(!s)return;if(s.results.length&&!language.confirm('Cancelar Ubicación?\n\nEl diagnóstico de esta ronda se descartará.'))return;ft055Runtime.locationSession=null;ft055Runtime.currentPlan=null;ft055SaveRuntime?.();locationOpen=false;document.querySelector('#ft061r2LocationPanel').hidden=true;planNext();setTimeout(()=>{ft030SwitchMode?.('preference');ft055Show?.();},20);}

  // -----------------------------------------------------------------------
  // Previews editables y aplicación individual.
  // -----------------------------------------------------------------------
  function findCharacter(id){id=String(id);for(const t of tiers()){const a=tierIds(t.id),i=a.indexOf(id);if(i>=0)return {tierId:String(t.id),tierName:t.name||t.id,index:i,rank:i+1};}return null;}
  function previewAdjustRow(id,source,result=null){const loc=findCharacter(id),selected=loc?.tierId||tiers()[0]?.id||'',suggest=result?clamp(Number(result.suggestedRank)||loc?.rank||1,1,Math.max(1,tierIds(selected).length)):loc?.rank||1,extra=result?`Zona sugerida #${result.zoneLow}${result.zoneLow===result.zoneHigh?'':`–#${result.zoneHigh}`}`:`Detectado por ${source}`;return `<div class="ft061r2-preview-row" data-ft061r2-adjust-id="${esc(id)}"><img src="${esc(media(id))}" alt=""><span class="ft061r2-preview-meta"><strong>${esc(name(id))}</strong><small>${esc(franchise(id))}</small><small>Actual: ${loc?`${esc(loc.tierName)} · #${loc.rank}`:'sin ubicación'} · ${esc(extra)}</small>${source==='Intruso'?`<button class="btn secondary" type="button" data-ft061r2-send-location="${esc(id)}" style="margin-top:6px">Analizar con Ubicación</button>`:''}</span><label>Tier destino<select data-ft061r2-target-tier>${tierOptions(selected)}</select></label><label>Puesto destino<input data-ft061r2-target-pos type="number" min="1" value="${suggest}"></label></div>`;}
  function openLocationPreview(){const s=manualLocation;if(!s?.finished)return;const list=document.querySelector('#ft061r2LocationPreviewList'),sub=document.querySelector('#ft061r2LocationPreviewSub');if(sub)sub.textContent=`${s.tierName} · diagnóstico por referencias · nada cambia hasta Aplicar`;list.innerHTML=s.results.map(r=>previewAdjustRow(r.id,'Ubicación',r)).join('');document.querySelector('#ft061r2LocationPreviewDialog')?.showModal();}
  function collectAdjustments(dialogId){return [...document.querySelectorAll(`#${dialogId} [data-ft061r2-adjust-id]`)].map(row=>({id:String(row.dataset.ft061r2AdjustId),tierId:String(row.querySelector('[data-ft061r2-target-tier]')?.value||''),pos:Number(row.querySelector('[data-ft061r2-target-pos]')?.value)||1})).filter(x=>x.id&&x.tierId);}
  let applyingAdjustments=false;
  async function applyAdjustments(dialogId,label){
    if(applyingAdjustments)return;
    const dialog=document.getElementById(dialogId);
    const button=dialog.querySelector('button[id$="Apply"]');
    const ops=collectAdjustments(dialogId);
    if(!ops.length)return;
    const original=state.project.tierContents;
    const valid=new Set(tiers().map(t=>String(t.id)));
    const ids=new Set(ops.map(op=>op.id));
    if(ids.size!==ops.length||ops.some(op=>!valid.has(op.tierId)||!findCharacter(op.id))){
      toast('La clasificación cambió o hay un destino inválido. Revisa el diagnóstico.');
      return;
    }
    const next=Object.fromEntries(Object.entries(original).map(([id,order])=>[id,order.filter(character=>!ids.has(String(character)))]));
    for(const {id,tierId,pos} of ops){
      const order=next[tierId];
      order.splice(clamp(Math.round(pos)-1,0,order.length),0,id);
    }
    const changed=Object.keys(next).some(id=>!sameIds(original[id],next[id]));
    applyingAdjustments=true;
    button.disabled=true;
    try{
      if(changed){
        recordHistory(label);
        state.project.tierContents=next;
        renderPlacementChange({tiers:state.project.tiers,tierContents:original,archive:archiveState()});
      }
      if(publicPreview&&state.project.manualGames){
        state.project.manualGames[dialogId==='ft061r2IntruderPreviewDialog'?'manualIntruder':'manualLocation']=null;
        queueSave();
      }
      if(changed||unsaved)await projectStore.save(state.project);
      if(dialogId==='ft061r2IntruderPreviewDialog')manualIntruder=null;
      else manualLocation=null;
      manualIntruderOpen=locationOpen=false;
      dialog.close();
      ft030SwitchMode('tier');
      toast(label+' · diagnóstico finalizado');
    }catch(error){
      toast('Ajustes pendientes de guardar. '+error.message);
    }finally{
      applyingAdjustments=false;
      button.disabled=false;
    }
  }

  function gameLabel(g){if(g==='location')return 'Ubicación';if(g==='runway')return 'Ubicación';return baseGameLabel(g) || (g);}
  function gameIcon(g){if(g==='location'||g==='runway')return '📍';return baseGameIcon(g) || ('🎲');}
  function gameDescription(g){if(g==='location'||g==='runway')return 'Diagnóstico tardío: toma personajes cuya posición ya parece anómala y encuentra su zona probable usando referencias reales de toda la selección.';return baseGameDescription(g) || ('');}

  function migrateRuntime(){if(!ft055Runtime)return;let changed=false;if(ft055Runtime.currentPlan?.game==='runway'){ft055Runtime.currentPlan=null;changed=true;}if(ft055Runtime.runwaySession){ft055Runtime.runwaySession=null;changed=true;}if(Array.isArray(ft055Runtime.gameDeck)){const n=ft055Runtime.gameDeck.filter(x=>x!=='runway');if(n.length!==ft055Runtime.gameDeck.length){ft055Runtime.gameDeck=n;changed=true;}}if(changed){ft055SaveRuntime?.();setTimeout(()=>{if(ft055Runtime&&!ft055Runtime.currentPlan&&!ft055Runtime.campaignFinished)planNext();},80);}}

  function patchRuntime(){
    try{ft058ChooseGame=chooseGame;ft055ChooseGame=chooseGame;ft058SelectCandidates=selectCandidates;ft055PlanNext=planNext;}catch(_){ }
    ft055LaunchPlan=function(){
      const plan=ft055Runtime?.currentPlan;
      if(!plan)return;
      const active=ft055ActiveManualSession();
      if(active.length){
        ft055Show();
        toast('Finaliza o cancela primero la sesión manual activa: '+active.join(', ')+'.');
        return;
      }
      if(plan.game!=='location')return baseLaunchPlan();
      if(ft055Runtime.locationSession?.roundId===plan.roundId)showMixLocation();
      else startMixLocation(plan);
    };
    try{ft060GameLabel=gameLabel;ft055GameLabel=gameLabel;ft060GameIcon=gameIcon;ft055GameIcon=gameIcon;ft060GameDescription=gameDescription;ft055GameDescription=gameDescription;}catch(_){ }
    try{ft060CategorizeHub=categorizeHub;}catch(_){ }
    ft055ActiveManualSession=function(){const a=baseManualSessions?baseManualSessions():[];if(manualIntruder&&!manualIntruder.finished)a.push('El Intruso');if(manualLocation&&!manualLocation.finished)a.push('Ubicación');return [...new Set(a)];};
    if(baseHideAll)ft060HideAll=function(){const r=baseHideAll.apply(this,arguments);const p=document.querySelector('#ft061r2LocationPanel');if(p)p.hidden=true;locationOpen=false;return r;};
    if(baseRenderRun)ft055RenderRun=function(){const r=baseRenderRun.apply(this,arguments);if(ft055Runtime?.currentPlan?.game==='location'){const f=document.querySelector('#ft055Run .ft060-family');if(f)f.textContent='Dudas / diagnóstico';}return r;};
  }

  function patchNavigation(){
    if(typeof ft049aHideAllPreferenceViews==='function'&&!ft049aHideAllPreferenceViews.ft061r2Wrapped){const base=ft049aHideAllPreferenceViews;const wrapped=function(){const r=base.apply(this,arguments);for(const id of ['ft061r2ManualIntruderPanel','ft061r2LocationPanel']){const el=document.getElementById(id);if(el)el.hidden=true;}manualIntruderOpen=false;locationOpen=false;return r;};wrapped.ft061r2Wrapped=true;ft049aHideAllPreferenceViews=wrapped;}
  }

  function installEvents(){
    document.addEventListener('change',e=>{if(e.target?.id==='ft061r2IntruderTier'){syncIntruderRange();return;}if(e.target?.id==='ft061r2LocationTier'){syncLocationRange(false,true);return;}if(['ft061r2LocationStart','ft061r2LocationEnd'].includes(e.target?.id)){syncLocationRange();return;}if(e.target?.matches?.('[data-ft061r2-target-tier]')){const row=e.target.closest('[data-ft061r2-adjust-id]'),input=row?.querySelector('[data-ft061r2-target-pos]'),n=tierIds(e.target.value).length;if(input){input.max=Math.max(1,n+1);input.value=clamp(Number(input.value)||1,1,Math.max(1,n+1));}}},true);
    document.addEventListener('click',e=>{
      const open=e.target.closest?.('[data-ft061r2-open]')?.dataset.ft061r2Open;if(open){e.preventDefault();if(open==='intruder')showManualIntruder();else if(open==='location')showManualLocation();return;}
      const info=e.target.closest?.('[data-ft061r2-info]')?.dataset.ft061r2Info;if(info){e.preventDefault();toast(info==='intruder'?'El Intruso busca anomalías en grupos cercanos. En individual, al final obtienes una vista previa editable de los sospechosos; en Mix aparece temprano y sólo aumenta su nivel de duda.':'Ubicación no puntúa gustos: compara un personaje dudoso contra referencias reales de toda la selección, hace zoom por zonas y termina con una vista previa. En Mix sólo aparece después de reunir evidencia.');return;}
      if(e.target.closest?.('[data-ft061r2-home]')){e.preventDefault();manualIntruder=null;manualLocation=null;rememberManual();ft049aShowHub?.();categorizeHub();return;}
      if(e.target.closest?.('#ft061r2IntruderStartBtn')){e.preventDefault();startManualIntruder();return;}
      if(e.target.closest?.('#ft061r2IntruderCancel')){e.preventDefault();cancelManualIntruder(true);return;}
      const iid=e.target.closest?.('[data-ft061r2-intruder-id]')?.dataset.ft061r2IntruderId;if(iid){e.preventDefault();manualIntruderChoose(iid);return;}
      const ia=e.target.closest?.('[data-ft061r2-intruder]')?.dataset.ft061r2Intruder;if(ia){e.preventDefault();if(ia==='none')manualIntruderChoose(null);else if(ia==='undo')manualIntruderUndo();else if(ia==='preview')openIntruderPreview();return;}
      if(e.target.closest?.('#ft061r2LocationStartBtn')){e.preventDefault();startManualLocation();return;}
      if(e.target.closest?.('#ft061r2LocationCancel')){e.preventDefault();const s=activeLocationSession();if(s?.mode==='mix')cancelMixLocation();else{if(manualLocation?.results.length&&!language.confirm('Cancelar Ubicación?\n\nEl diagnóstico de esta sesión se descartará.'))return;manualLocation=null;renderLocation();}return;}
      if(e.target.closest?.('#ft061r2LocationBack')){e.preventDefault();const s=activeLocationSession();if(s?.mode==='mix'){cancelMixLocation();return;}manualLocation=null;rememberManual();ft049aShowHub?.();categorizeHub();return;}
      const gap=e.target.closest?.('[data-ft061r2-gap]')?.dataset.ft061r2Gap;if(gap!=null){e.preventDefault();chooseGap(Number(gap));return;}
      const exact=e.target.closest?.('[data-ft061r2-exact]')?.dataset.ft061r2Exact;if(exact!=null){e.preventDefault();chooseExact(Number(exact));return;}
      const la=e.target.closest?.('[data-ft061r2-location]')?.dataset.ft061r2Location;if(la){e.preventDefault();if(la==='accept-zone')acceptZone();else if(la==='undo')undoLocationCandidate();else if(la==='preview')openLocationPreview();else if(la==='finish-mix')finishMixLocation();return;}
      const send=e.target.closest?.('[data-ft061r2-send-location]')?.dataset.ft061r2SendLocation;if(send){e.preventDefault();document.querySelector('#ft061r2IntruderPreviewDialog')?.close();manualIntruder=null;rememberManual();showManualLocation(send);return;}
      if(e.target.closest?.('#ft061r2IntruderApply')){e.preventDefault();applyAdjustments('ft061r2IntruderPreviewDialog','El Intruso');return;}
      if(e.target.closest?.('#ft061r2LocationApply')){e.preventDefault();applyAdjustments('ft061r2LocationPreviewDialog','Ubicación');return;}
    },true);
    window.addEventListener('keydown',e=>{
      if(els.workspace.hidden===false||document.querySelector('dialog[open]'))return;
      if(e.defaultPrevented||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
      if(manualIntruderOpen&&manualIntruder){const s=manualIntruder,k=String(e.key).toLowerCase();if(k==='backspace'){e.preventDefault();e.stopImmediatePropagation();if(s.selections.length)manualIntruderUndo();else cancelManualIntruder(false);return;}if(s.finished&&k==='enter'){e.preventDefault();e.stopImmediatePropagation();openIntruderPreview();return;}if(!s.finished&&(k==='a'||e.key==='ArrowLeft'||k==='d'||e.key==='ArrowRight')){e.preventDefault();e.stopImmediatePropagation();const g=s.groups[s.groupIndex]||[],d=(k==='a'||e.key==='ArrowLeft')?-1:1;s.cursor=(Number(s.cursor||0)+d+g.length)%g.length;renderManualIntruder();return;}if(!s.finished&&k==='enter'){e.preventDefault();e.stopImmediatePropagation();manualIntruderChoose((s.groups[s.groupIndex]||[])[s.cursor]);return;}if(!s.finished&&(k==='s'||e.key==='ArrowDown')){e.preventDefault();e.stopImmediatePropagation();manualIntruderChoose(null);return;}}
      if(locationOpen&&activeLocationSession()){const s=activeLocationSession(),k=String(e.key).toLowerCase();if(k==='backspace'){e.preventDefault();e.stopImmediatePropagation();undoLocationCandidate();return;}if(s.finished&&k==='enter'){e.preventDefault();e.stopImmediatePropagation();s.mode==='mix'?finishMixLocation():openLocationPreview();return;}const c=s.current;if(!c)return;if(c.high-c.low>3){const a=locationAnchors(c),max=a.length;if(k==='a'||e.key==='ArrowLeft'||k==='d'||e.key==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();locationCursor=(locationCursor+((k==='a'||e.key==='ArrowLeft')?-1:1)+max+1)%(max+1);renderLocation();return;}if(k==='enter'){e.preventDefault();e.stopImmediatePropagation();chooseGap(locationCursor);return;}}}
    },true);
    document.addEventListener('tiermaker:view',event=>{if(event.detail.preference){categorizeHub();setBrand();}});
  }

  function resumeToast(){try{const msg=sessionStorage.getItem('ft061r2AppliedToast');sessionStorage.removeItem('ft061r2AppliedToast');if(msg)setTimeout(()=>toast(msg),180);}catch(_){ }}

  function init(attempt=0){
    if(typeof state==='undefined'||!state?.project||!document.querySelector('#ft049aPreferenceHub')){if(attempt<240)setTimeout(()=>init(attempt+1),70);return;}
    if(publicPreview&&state.project.manualGames)({manualLocation,manualIntruder}=state.project.manualGames);
    injectStyle();ensureUi();patchNavigation();patchRuntime();migrateRuntime();installEvents();categorizeHub();ownBrand();resumeToast();
    setTimeout(()=>{fillManualTierSelects();categorizeHub();setBrand();},350);setTimeout(setBrand,1400);setTimeout(setBrand,3200);
    console.info('[Furry Tier Maker v0.6.4-r1] ajustes de Ubicación y director Mix activos');
  }
  setTimeout(()=>init(),360);
})();
