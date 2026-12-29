// Furry Tier Maker v0.1.4 enhancements
// Keeps v0.1.1 data compatible while adding archives/duplicates, history,
// franchise focus, random picker, progress stats and discovery mode.

const ftBaseNormalizeProject = normalizeProject;
const ftBaseApplySettings = applySettings;
const ftBaseSelectCharacter = selectCharacter;
const ftBaseRenderDetail = renderDetail;
const ftBaseRemoveFromAll = removeFromAll;

state.discoveryRevealed = false;

function syncDetailLargeButton(){
  const b=$('#openDetailBtn');
  if(b) b.disabled=!state.characterMap.get(state.selectedCharacterId);
}
function floatingDiscoveryText(c){
  const hidden=!!state.project?.settings?.discoveryMode && !state.discoveryRevealed;
  return hidden ? {name:'???',franchise:c.embeddedLabels?'La imagen ya contiene información visual':'Modo descubrimiento'} : {name:displayName(c),franchise:c.franchise||c.rawGroup||c.category||'Franquicia desconocida'};
}
function syncFloatingDetail(){
  const box=$('#floatingDetail');
  if(!box || !state.project) return;
  const enabled=!!state.project.settings.floatingDetailEnabled;
  box.hidden=!enabled;
  const btn=$('#floatingDetailBtn');
  if(btn) btn.textContent=`Flotante: ${enabled?'ON':'OFF'}`;
  if(!enabled) return;
  const c=state.characterMap.get(state.selectedCharacterId);
  const img=$('#floatingDetailImage');
  if(!c){
    img?.removeAttribute('src');
    $('#floatingDetailName').textContent='Selecciona un personaje';
    $('#floatingDetailFranchise').textContent='—';
    return;
  }
  img.src=mediaUrl(c);
  img.alt=c.name||c.rawLabel||'Personaje';
  const info=floatingDiscoveryText(c);
  $('#floatingDetailName').textContent=info.name;
  $('#floatingDetailFranchise').textContent=info.franchise;
}
function showViewerFacts(c){
  const hide=state.project.settings.discoveryMode&&!state.discoveryRevealed;
  $('#detailLightboxName').textContent=hide?'???':displayName(c);
  $('#detailLightboxFranchise').textContent=hide?'':characterFacts(c);
  $('#detailLightboxImage').alt=hide?'???':displayName(c);
}
function openDetailLarge(){
  const c=state.characterMap.get(state.selectedCharacterId);
  if(!c)return;
  const img=$('#detailLightboxImage');
  img.src=mediaUrl(c);
  img.alt=c.name||c.rawLabel||'Personaje';
  showViewerFacts(c);
  const dlg=$('#detailLightbox');
  dlg.showModal();
  requestAnimationFrame(()=>img.focus?.());
}

function archiveState() {
  state.project.archive ||= {ids:[], duplicateOf:{}};
  state.project.archive.ids ||= [];
  state.project.archive.duplicateOf ||= {};
  return state.project.archive;
}
function archivedSet(){ return new Set(archiveState().ids || []); }
function isArchived(id){ return archivedSet().has(id); }
function activeCharacters(){ const a=archivedSet(); return state.characters.filter(c=>!c.missing && !a.has(c.id)); }
function activeCharacterCount(){ return activeCharacters().length; }
normalizeProject = function(p=state.project){
  ftBaseNormalizeProject(p);
  
  p.archive ||= {ids:[],duplicateOf:{}};
  p.archive.ids = [...new Set((p.archive.ids||[]).filter(id=>state.characterMap.has(id)))];
  p.archive.duplicateOf ||= {};
  const aset=new Set(p.archive.ids);
  for(const [k,v] of Object.entries(p.archive.duplicateOf)){
    if(!aset.has(k) || !state.characterMap.has(v) || aset.has(v) || k===v) delete p.archive.duplicateOf[k];
  }
  for(const tid of Object.keys(p.tierContents||{})) p.tierContents[tid]=(p.tierContents[tid]||[]).filter(id=>!aset.has(id));
  p.settings=Object.assign({
    archiveCollapsed:true,
    discoveryMode:false,
    floatingDetailEnabled:false,
    floatingDetailX:null,
    floatingDetailY:null
  },p.settings||{});
};

applySettings = function(){
  ftBaseApplySettings();
  const s=state.project.settings;
  const body=$('#archiveBody'), chev=$('#archiveChevron');
  if(body) body.hidden=!!s.archiveCollapsed;
  if(chev) chev.textContent=s.archiveCollapsed?'▸':'▾';
  const d=$('#discoveryToggleBtn'); if(d) d.textContent=`Descubrimiento: ${s.discoveryMode?'ON':'OFF'}`;
  const floatBox=$('#floatingDetail');
  if(floatBox){
    floatBox.hidden=!s.floatingDetailEnabled;
    if(Number.isFinite(Number(s.floatingDetailX))) floatBox.style.left=`${Number(s.floatingDetailX)}px`;
    if(Number.isFinite(Number(s.floatingDetailY))) floatBox.style.top=`${Number(s.floatingDetailY)}px`;
  }
  const floatBtn=$('#floatingDetailBtn'); if(floatBtn) floatBtn.textContent=`Flotante: ${s.floatingDetailEnabled?'ON':'OFF'}`;
  syncFloatingDetail();
};

selectCharacter = function(id, rerenderCards=false){
  if(state.selectedCharacterId!==id) state.discoveryRevealed=false;
  ftBaseSelectCharacter(id,rerenderCards);
};

renderDetail = function(){
  const c=state.characterMap.get(state.selectedCharacterId);
  if(!c){ ftBaseRenderDetail(); const rb=$('#revealDetailBtn'); if(rb) rb.hidden=true; syncDetailLargeButton(); syncFloatingDetail(); return; }
  const discovery=!!state.project?.settings?.discoveryMode && !state.discoveryRevealed;
  if(!discovery){
    ftBaseRenderDetail();
    const rb=$('#revealDetailBtn'); if(rb) rb.hidden=true; syncDetailLargeButton(); syncFloatingDetail();
    return;
  }
  els.detailImage.src=mediaUrl(c); els.detailImage.alt='Personaje en modo descubrimiento';
  els.detailName.textContent='???';
  els.detailFranchise.textContent=c.embeddedLabels?'La imagen ya contiene información visual':'Modo descubrimiento · pulsa Revelar';
  if(els.detailEditBtn)els.detailEditBtn.disabled=false;
  const rb=$('#revealDetailBtn'); if(rb) rb.hidden=false; syncDetailLargeButton(); syncFloatingDetail();
};

removeFromAll = function(id){
  ftBaseRemoveFromAll(id);
  const a=archiveState();
  a.ids=a.ids.filter(x=>x!==id);
  delete a.duplicateOf[id];
};

function archiveCharacter(id, primaryId=null, {history=true,defer=false}={}){
  if(!state.characterMap.has(id)) return;
  if(history) recordHistory('Archivar repetido');
  ftBaseRemoveFromAll(id);
  const a=archiveState();
  if(!a.ids.includes(id)) a.ids.push(id);
  if(primaryId && primaryId!==id && state.characterMap.has(primaryId) && !isArchived(primaryId)) a.duplicateOf[id]=primaryId;
  else if(!a.duplicateOf[id]) delete a.duplicateOf[id];
  if(!defer){render();queueSave();}
}
function restoreArchived(id,{history=true}={}){
  if(!isArchived(id)) return;
  if(history) recordHistory('Restaurar repetido');
  const a=archiveState(); a.ids=a.ids.filter(x=>x!==id); delete a.duplicateOf[id];
  render(); queueSave();
}

function currentFranchise(){ return ''; }

function discoveryCard(card,c){
  if(!state.project.settings.discoveryMode || c.embeddedLabels) return card;
  card.querySelectorAll('.card-label').forEach(x=>x.remove());
  card.classList.remove('with-labels');
  card.title='Modo descubrimiento';
  return card;
}

function renderArchive(){
  const a=archiveState(), grid=$('#archiveGrid'), count=$('#archiveCount');
  if(!grid||!count)return;
  const chars=a.ids.map(id=>state.characterMap.get(id)).filter(c=>c&&!c.missing);
  count.textContent=chars.length.toLocaleString();
  grid.innerHTML='';
  for(const c of chars){
    const card=cardFor(c); card.classList.add('archived-card');
    const primary=a.duplicateOf[c.id]&&state.characterMap.get(a.duplicateOf[c.id]);
    if(primary) card.title+=`\nPrincipal: ${primary.name||primary.rawLabel||primary.originalFileName}`;
    const restore=document.createElement('button'); restore.className='archive-restore'; restore.type='button'; restore.textContent='↩'; restore.title='Restaurar a Sin clasificar';
    restore.onclick=e=>{e.stopPropagation();restoreArchived(c.id)}; card.append(restore);
    grid.append(card);
  }
}

renderUncat = function({incremental=false,archiveChanged=true}={}){
  const all=filteredUncat(), visible=all.slice(0,state.visibleLimit);
  if((!state.selectedCharacterId || isArchived(state.selectedCharacterId)) && visible[0]) state.selectedCharacterId=visible[0].id;
  if(!incremental)els.uncatGrid.replaceChildren();
  const cards=new Map(visible.map(c=>[c.id,c]));
  reconcileCards(els.uncatGrid,[...cards.keys()],id=>discoveryCard(cardFor(cards.get(id)),cards.get(id)));
  els.uncatGrid.querySelector('.character-card.selected')?.classList.remove('selected');
  els.uncatGrid.querySelector('.character-card[data-id="'+CSS.escape(state.selectedCharacterId||'')+'"]')?.classList.add('selected');
  const placed=allPlacedIds(), selected=ft021SelectedSet();
  const total=activeCharacters().filter(c=>!placed.has(c.id)&&(!selected||characterFranchises(c).some(f=>selected.has(f)))).length;
  els.uncatCount.textContent=all.length.toLocaleString()+' visibles · '+total.toLocaleString()+' sin clasificar'+(selected?' en selección':'');
  els.collapsedCount.textContent='('+total.toLocaleString()+')';
  $('#quickClearScope').hidden=!quickPendingScope;
  els.loadMore.hidden=visible.length>=all.length;
  els.loadMore.textContent='Cargar más ('+(all.length-visible.length).toLocaleString()+' restantes)';
  if(archiveChanged)renderArchive();
  renderDetail();
};

function progressNumbers(franchise=''){
  const archived=archivedSet();
  const valid=state.characters.filter(c=>!c.missing&&!archived.has(c.id) && (!franchise || (c.franchise||'')===franchise));
  const activeIds=new Set(valid.map(c=>c.id));
  let classified=0;
  for(const id of allPlacedIds()) if(activeIds.has(id)) classified++;
  return {total:valid.length,classified,uncategorized:Math.max(0,valid.length-classified),archived:archiveState().ids.length};
}

renderStats = function(){
  syncTierWelcome();
  const p=progressNumbers();
  els.stats.textContent=p.total.toLocaleString();
  const pct=p.total?Math.round(p.classified/p.total*100):0;
  const ps=$('#progressSummary'); if(ps) ps.textContent=`${p.classified.toLocaleString()} clasificados · ${p.uncategorized.toLocaleString()} pendientes · ${pct}%`;
};



function displayName(c){return c.name||(c.groupIndex?`Unknown #${c.groupIndex}`:c.rawLabel||c.originalFileName||'Unknown');}
function primaryDisplay(id){
  const c=state.characterMap.get(id); if(!c)return '';
  return `${displayName(c)} — ${c.franchise||c.category||'Sin franquicia'} — ${prettySource(c.source)} ::${c.id}`;
}
function parsePrimaryInput(v){ const m=String(v||'').match(/::([a-f0-9]{16})\s*$/i); return m?m[1]:null; }

function showStatsDialog(){
  const a=archiveState(), p=progressNumbers();
  const active=activeCharacters();
  const identified=active.filter(c=>publicPreview?hasDescriptiveName(c):c.identified).length;
  const review=publicPreview?active.length-identified:active.filter(c=>c.needsReview).length;
  const pct=p.total?Math.round(p.classified/p.total*100):0;
  const tierRows=[...state.project.tiers].sort((x,y)=>x.order-y.order).map(t=>{
    const n=(state.project.tierContents[t.id]||[]).filter(id=>!isArchived(id)&&state.characterMap.has(id)).length;
    return `<div class="stats-tier-row"><span class="tier-swatch" style="background:${escapeHtml(t.color)}"></span><span>${escapeHtml(t.name)}</span><strong>${n}</strong></div>`;
  }).join('');
  const sources=[...new Set(active.map(c=>c.source))].map(src=>[src,active.filter(c=>c.source===src).length]).sort((a,b)=>b[1]-a[1]);
  $('#statsContent').innerHTML=`
    <div class="stats-cards">
      <div><strong>${p.total.toLocaleString()}</strong><span>Activos</span></div>
      <div><strong>${p.classified.toLocaleString()}</strong><span>Clasificados</span></div>
      <div><strong>${p.uncategorized.toLocaleString()}</strong><span>Sin clasificar</span></div>
      <div><strong>${a.ids.length.toLocaleString()}</strong><span>Repetidos archivados</span></div>
      <div><strong>${identified.toLocaleString()}</strong><span>${publicPreview?'Con nombre descriptivo':'Identificados'}</span></div>
      <div><strong>${review.toLocaleString()}</strong><span>${publicPreview?'Sin nombre descriptivo':'Por revisar'}</span></div>
    </div>
    <div class="stats-progress"><div style="width:${pct}%"></div></div><div class="muted">Progreso general: ${pct}%</div>
    <h3>Por tier</h3><div class="stats-tier-list">${tierRows}</div>
    <h3>Por fuente</h3><div class="stats-source-list">${sources.map(([s,n])=>`<div><span>${escapeHtml(prettySource(s))}</span><strong>${n}</strong></div>`).join('')}</div>`;
  $('#statsDialog').showModal();
}

function scrollUncatCardIntoView(id){
  const card=els.uncatGrid?.querySelector(`.character-card[data-id="${CSS.escape(id)}"]`);
  if(!card || !els.uncatGrid) return;
  const grid=els.uncatGrid;
  const cr=card.getBoundingClientRect(), gr=grid.getBoundingClientRect();
  const target=grid.scrollTop + (cr.top-gr.top) - Math.max(0,(gr.height-cr.height)/2);
  grid.scrollTo({top:Math.max(0,target),behavior:'smooth'});
}
function pickRandom(){
  const all=filteredUncat(); if(!all.length){toast('No hay personajes pendientes con los filtros actuales');return;}
  const c=all[Math.floor(Math.random()*all.length)];
  const idx=all.findIndex(x=>x.id===c.id); if(idx>=state.visibleLimit){state.visibleLimit=Math.ceil((idx+1)/240)*240;renderUncat();}
  selectCharacter(c.id);
  setTimeout(()=>scrollUncatCardIntoView(c.id),60);
  toast('Personaje al azar seleccionado');
}

function bindFloatingDetail(){
  const box=$('#floatingDetail'), handle=$('#floatingDetailHandle');
  if(!box||!handle)return;
  let dragging=false,dx=0,dy=0;
  handle.addEventListener('pointerdown',e=>{
    if(e.target.closest('button'))return;
    dragging=true; const r=box.getBoundingClientRect(); dx=e.clientX-r.left; dy=e.clientY-r.top;
    handle.setPointerCapture?.(e.pointerId); document.body.style.userSelect='none'; e.preventDefault();
  });
  window.addEventListener('pointermove',e=>{
    if(!dragging)return;
    const r=box.getBoundingClientRect();
    const x=clamp(e.clientX-dx,8,Math.max(8,window.innerWidth-r.width-8));
    const y=clamp(e.clientY-dy,76,Math.max(76,window.innerHeight-r.height-8));
    box.style.left=`${x}px`; box.style.top=`${y}px`;
  });
  const stop=()=>{
    if(!dragging)return; dragging=false; document.body.style.userSelect='';
    const r=box.getBoundingClientRect(); state.project.settings.floatingDetailX=Math.round(r.left); state.project.settings.floatingDetailY=Math.round(r.top); queueSave();
  };
  window.addEventListener('pointerup',stop); window.addEventListener('pointercancel',stop);
}

function bindEnhancements(){
  setupDropzone($('#archiveGrid'),'__archived');
  $('#archiveToggleBtn').addEventListener('click',()=>{state.project.settings.archiveCollapsed=!state.project.settings.archiveCollapsed;applySettings();queueSave();});
  bindHistory();
  $('#statsBtn').addEventListener('click',showStatsDialog);
  $('#randomBtn').addEventListener('click',pickRandom);
  $('#discoveryToggleBtn').addEventListener('click',()=>{state.project.settings.discoveryMode=!state.project.settings.discoveryMode;state.discoveryRevealed=false;render();queueSave();});
  $('#revealDetailBtn').addEventListener('click',()=>{state.discoveryRevealed=true;renderDetail();});
  $('#openDetailBtn').addEventListener('click',openDetailLarge);
  $('#detailImage').addEventListener('dblclick',openDetailLarge);
  $('#floatingDetailBtn').addEventListener('click',()=>{state.project.settings.floatingDetailEnabled=!state.project.settings.floatingDetailEnabled;applySettings();syncFloatingDetail();queueSave();});
  $('#floatingDetailClose').addEventListener('click',()=>{state.project.settings.floatingDetailEnabled=false;applySettings();queueSave();});
  $('#floatingDetailImage').addEventListener('dblclick',openDetailLarge);
  bindFloatingDetail();
  updateHistoryButtons();
}

// Data loading starts after all classic scripts have registered.
bindEnhancements();
