const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  characters: [],
  characterMap: new Map(),
  project: null,
  draggedId: null,
  selectedCharacterId: null,
  visibleLimit: 240,
  saveTimer: null,
  saving: false,
};

const els = {
  workspace: $('#workspace'), tiers: $('#tiers'), uncatPanel: $('#uncategorizedPanel'), uncatGrid: $('#uncatGrid'), uncatCount: $('#uncatCount'), collapsedCount: $('#collapsedCount'),
  search: $('#searchInput'), source: $('#sourceFilter'), category: $('#categoryFilter'), franchise: $('#franchiseFilter'), identity: $('#identityFilter'), loadMore: $('#loadMoreBtn'),
  saveState: $('#saveState'), stats: $('#catalogStats'), tierDialog: $('#tierDialog'), toast: $('#toast'),
  panelResizer: $('#panelResizer'), detailPreview: $('#detailPreview'), detailImage: $('#detailImage'), detailName: $('#detailName'), detailFranchise: $('#detailFranchise'), detailToggleBtn: $('#detailToggleBtn'),
  exportDialog: $('#exportImageDialog')
};

function toast(msg) { els.toast.textContent = msg; els.toast.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(()=>els.toast.hidden=true,3000); }
function setSave(text, cls='') { els.saveState.textContent=text; els.saveState.className='save-state '+cls;
  let note=document.querySelector('#saveNote');
  if(!note){note=document.createElement('span');note.id='saveNote';els.saveState.after(note)}
  note.textContent=cls==='saving'?'Espera a que se guarden los cambios antes de cerrar esta pestaña.':'';
  if(cls==='error'&&state.project){
    const b=document.createElement('button');b.textContent='JSON';b.onclick=()=>downloadProject();note.append(b);
  } }
function escapeHtml(s='') { return String(s).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
function prettySource(s) { return ({'furry-husbandos-gigalist':'Furry Husbandos','male-furry-thoughts':'Male Furry Thoughts','custom':'Mis imágenes'})[s] || s; }
function clamp(v,min,max){return Math.max(min,Math.min(max,v));}
function nextFrame(){return new Promise(r=>requestAnimationFrame(()=>r()));}
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}

function allPlacedIds() {
  const s = new Set();
  for (const ids of Object.values(state.project.tierContents || {})) for (const id of ids) s.add(id);
  return s;
}

function normalizeProject(p=state.project) {
  p.tiers ||= [];
  p.tierContents ||= {};
  for (const t of p.tiers) p.tierContents[t.id] ||= [];
  p.settings ||= {};
  if(!['right','bottom'].includes(p.settings.panelPosition))p.settings.panelPosition=initialPanelPosition();
  p.settings = Object.assign({
    panelCollapsed:false, cardSize:96, labelMode:'auto', panelWidth:360, detailPreviewEnabled:true, bottomPanelHeight:310, bottomDetailWidth:320, bottomPanelCompact:false
  }, p.settings || {});
  p.settings.detailPreviewHeight = clamp(Number(p.settings.detailPreviewHeight)||430,240,900);
  p.settings.panelWidth = clamp(Number(p.settings.panelWidth)||360,280,900);
  for (const [tierId, ids] of Object.entries(p.tierContents)) {
    p.tierContents[tierId] = ids.filter((id,i,a)=>state.characterMap.has(id) && a.indexOf(id)===i);
  }
  const seen = new Set();
  for (const t of [...p.tiers].sort((a,b)=>a.order-b.order)) {
    p.tierContents[t.id] = p.tierContents[t.id].filter(id => !seen.has(id) && seen.add(id));
  }
}

function applySettings() {
  const s = state.project.settings;
  document.documentElement.style.setProperty('--detail-preview-h',`${s.detailPreviewHeight}px`);
  document.documentElement.style.setProperty('--base-card', (s.cardSize||96)+'px');
  document.documentElement.style.setProperty('--panel-w', `${s.panelWidth || 360}px`);
  applyPanelSettings();
}

function selectCharacter(id, rerenderCards=false) {
  if (!state.characterMap.has(id)) return;
  state.selectedCharacterId = id;
  renderDetail();
  if (rerenderCards) render();
  else {
    $$('.character-card.selected').forEach(x=>x.classList.remove('selected'));
    $$(`.character-card[data-id="${CSS.escape(id)}"]`).forEach(x=>x.classList.add('selected'));
  }
}

function characterFacts(c){
  const row=(label,values,show=x=>x)=>{
    const items=[...new Set(values.flat().filter(x=>typeof x==='string'&&x.trim()).map(show))];
    return language.translate(label)+': '+(items.join(' · ')||'—');
  };
  return [
    row('Franquicia',[c.franchise,c.franchises]),
    row('Estudio / compañía',[c.studios,c.companies]),
    row('Especie',[c.species],language.taxonomy),
    row('Grupo de especie',[c.speciesGroup],language.taxonomy),
    row('Categoría',[c.category],language.category)
  ].join('\n');
}
document.addEventListener('tiermaker:language',()=>{
  if(!state.project)return;
  renderDetail();
  const c=state.characterMap.get(state.selectedCharacterId);
  if(c&&$('#detailLightbox').open)showViewerFacts(c);
});
function renderDetail() {
  const c = state.characterMap.get(state.selectedCharacterId);
  if (!c) {
    els.detailImage.removeAttribute('src');
    els.detailName.textContent = 'Selecciona un personaje';
    els.detailFranchise.textContent = '—';
    if(els.detailEditBtn)els.detailEditBtn.disabled = true;
    return;
  }
  els.detailImage.src = mediaUrl(c);
  els.detailImage.alt = c.name || c.rawLabel || 'Personaje';
  els.detailName.textContent = c.name || (c.groupIndex ? `Unknown #${c.groupIndex}` : c.rawLabel || 'Unknown');
  els.detailFranchise.textContent = characterFacts(c);
  if(els.detailEditBtn)els.detailEditBtn.disabled = false;
}

function cardFor(c,{open=null}={}) {
  const card=document.createElement(open?'button':'div');
  const embedded=Boolean(c.embeddedLabels);
  const showLabels=!embedded && (open || state.project.settings.labelMode!=='never');
  card.className='character-card';
  card.classList.toggle('with-labels',Boolean(showLabels));
  card.classList.toggle('embedded-labels',embedded);
  card.classList.toggle('missing-card',Boolean(c.missing));
  card.classList.toggle('selected',!open&&state.selectedCharacterId===c.id);
  card.draggable=!open&&!c.missing;
  card.dataset.id=c.id;
  const name=c.name||c.rawLabel||(c.groupIndex?'Unknown #'+c.groupIndex:'Unknown');
  const franchise=c.franchise||c.franchises?.[0]||c.companies?.[0]||c.studios?.[0]||c.category||'Unknown';
  card.title=[name,franchise,c.relativePath].filter(Boolean).join('\n');
  if(c.needsReview)card.insertAdjacentHTML('beforeend','<span class="review-dot" title="Por revisar"></span>');
  const img=new Image();
  img.loading='lazy';img.decoding='async';img.src=mediaUrl(c);img.alt=name;
  if(showLabels)card.insertAdjacentHTML('beforeend', '<span class="card-label top">'+escapeHtml(franchise)+'</span>');
  card.append(img);
  if(showLabels)card.insertAdjacentHTML('beforeend', '<span class="card-label bottom">'+escapeHtml(name)+'</span>');
  if(open){
    card.type='button';
    card.classList.add('quick-card');
    card.setAttribute('aria-label',name);
    card.onclick=()=>open(c.id);
    return card;
  }
  window.attachCardEditor?.(card,c);
  card.addEventListener('click', e => { if (!e.target.closest('.card-edit')) selectCharacter(c.id); });
  card.addEventListener('dragstart', e => { state.draggedId=c.id; selectCharacter(c.id); card.classList.add('dragging'); e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',c.id); });
  card.addEventListener('dragend', () => { state.draggedId=null; card.classList.remove('dragging'); document.querySelectorAll('.drag-over').forEach(x=>x.classList.remove('drag-over')); });
  bindWheelFriendlyCharacterDrag(card,()=>c.id);
  return card;
}

function setupDropzone(el, tierId) {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drag-over'); e.dataTransfer.dropEffect='move'; });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('drag-over'); });
  el.addEventListener('drop', e => {
    e.preventDefault(); el.classList.remove('drag-over');
    const id = e.dataTransfer.getData('text/plain') || state.draggedId; if (!id) return;
    moveCharacter(id, tierId, e.clientX, e.clientY, el);
  });
}

function removeFromAll(id) { for (const k of Object.keys(state.project.tierContents)) state.project.tierContents[k] = state.project.tierContents[k].filter(x=>x!==id); }
function renderUncat() {
  const all = filteredUncat(); const visible=all.slice(0,state.visibleLimit);
  if (!state.selectedCharacterId && visible[0]) state.selectedCharacterId=visible[0].id;
  els.uncatGrid.innerHTML=''; visible.forEach(c=>els.uncatGrid.append(cardFor(c)));
  const totalUncat=state.characters.filter(c=>!allPlacedIds().has(c.id)&&!c.missing).length;
  els.uncatCount.textContent=`${all.length.toLocaleString()} visibles · ${totalUncat.toLocaleString()} sin clasificar`;
  els.collapsedCount.textContent=`(${totalUncat.toLocaleString()})`;
  els.loadMore.hidden=visible.length>=all.length; els.loadMore.textContent=`Cargar más (${(all.length-visible.length).toLocaleString()} restantes)`;
  renderDetail();
}

function renderStats() { const valid=state.characters.filter(c=>!c.missing); els.stats.textContent=valid.length.toLocaleString(); }
function paintProject(){ applySettings(); renderTiers(); renderUncat(); renderStats(); updateHistoryButtons(); }
function render(){ normalizeProject(); paintProject(); }



let mainView='tier';
let tierScrollPosition=0;
function setMainView(view){
  const previous=mainView;
  if(previous==='tier'&&view!=='tier')tierScrollPosition=window.scrollY;
  mainView=view;
  const preference=view==='preference';
  els.workspace.hidden=view!=='tier';
  $('#quickWorkspace').hidden=view!=='quick';
  $('#preferenceWorkspace').hidden=!preference;
  for(const [name,id] of [['tier','tierListTab'],['quick','quickStartTab'],['preference','preferenceGameTab']]){
    const tab=document.getElementById(id);
    tab.classList.toggle('active',name===view);
    if(name===view)tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  document.body.classList.toggle('preference-mode',preference);
  document.body.dataset.view=view;
  if(previous!==view)window.scrollTo(0,view==='tier'?tierScrollPosition:0);
  if(view==='tier'){
    ft031QueueSearchApply();
    ft041ScheduleTierRefresh();
  }else if(view==='quick')refreshQuickStatus();
  queueMicrotask(()=>{
    if(mainView===view)document.dispatchEvent(new CustomEvent('tiermaker:view',{detail:{preference,view}}));
  });
}

function bind() {
  els.saveState.addEventListener('click',()=>{if(unsaved&&!state.saving)saveProject();});
  setupDropzone(els.uncatGrid,'__uncategorized'); bindPanelResizer();
  [els.search,els.source,els.category,els.franchise,els.identity].forEach(el=>el.addEventListener(el.tagName==='INPUT'?'input':'change',()=>{state.visibleLimit=240;renderUncat()}));
  els.loadMore.onclick=()=>{state.visibleLimit+=240;renderUncat()};
  $('#expandTiers').onclick=()=>setAllCollapsed(false);
  $('#collapseTiers').onclick=()=>setAllCollapsed(true);
  $('#addTierBtn').onclick=()=>newTier();
  bindPanelControls();

  bindProjectFiles();

  $('#exportImageBtn').onclick=openExportDialog; $('#runExportBtn').onclick=runExportImage;
  $('#exportFormat').onchange=()=>{$('#exportQualityWrap').hidden=$('#exportFormat').value!=='webp'};
  $('#exportWidthPreset').onchange=()=>{$('#exportCustomWidthWrap').hidden=$('#exportWidthPreset').value!=='custom'};
  $('#exportQuality').oninput=()=>{$('#exportQualityValue').textContent=$('#exportQuality').value+'%'};
  $('#exportSelectAll').onclick=()=>{$$('#exportTierPicker input[type=checkbox]').forEach(x=>x.checked=true);ftPreviewExport();};$('#exportSelectNone').onclick=()=>{$$('#exportTierPicker input[type=checkbox]').forEach(x=>x.checked=false);ftPreviewExport();};
  $('#exportImageForm').addEventListener('change',ftPreviewExport);$('#exportCustomWidth').addEventListener('input',ftPreviewExport);$('#exportColumns').addEventListener('input',ftPreviewExport);$('#exportColumns').addEventListener('change',()=>{$('#exportColumns').value=Math.round(clamp(Number($('#exportColumns').value)||16,10,40));ftPreviewExport();});
  $('#exportUsePng').onclick=()=>{$('#exportFormat').value='png';$('#exportFormat').onchange();ftPreviewExport();};
  els.exportDialog.addEventListener('cancel',e=>{if(ftExportBusy)e.preventDefault();});els.exportDialog.addEventListener('close',ftClearExportLinks);
  $('#saveTierBtn').onclick=e=>{e.preventDefault();const id=$('#tierId').value.trim();const name=$('#tierName').value.trim();const color=$('#tierColor').value;if(!name)return; if(id){const t=state.project.tiers.find(x=>x.id===id);t.name=name;t.color=color;if($('#restartRanking').checked)t.restartRanking=true;else delete t.restartRanking}else{let base=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'tier';let nid=base,n=2;while(state.project.tiers.some(t=>t.id===nid))nid=`${base}-${n++}`;state.project.tiers.push({id:nid,name,color,order:state.project.tiers.length,...($('#restartRanking').checked?{restartRanking:true}:{})});state.project.tierContents[nid]=[]}els.tierDialog.close();render();queueSave()};
  $('#moveTierUpBtn').onclick=()=>moveTier(-1); $('#moveTierDownBtn').onclick=()=>moveTier(1);
  $('#deleteTierBtn').onclick=()=>{const id=$('#tierId').value;const t=state.project.tiers.find(x=>x.id===id);if(!t)return;if(!language.confirm(`Eliminar "${t.name}"? Sus personajes volverán a Sin clasificar.`))return;delete state.project.tierContents[id];state.project.tiers=state.project.tiers.filter(x=>x.id!==id).map((x,i)=>({...x,order:i}));els.tierDialog.close();render();queueSave()};

  window.addEventListener('beforeunload',protectPendingSave);
}

async function init(){try{await loadCharacters();const p=await projectStore.load();const initialDock=!['right','bottom'].includes(p.settings?.panelPosition);state.project=p;normalizeProject();state.project.appVersion=APP_VERSION;setupTierInteractions();render();ft031QueueSearchApply();ft045UpdateButtons();ft045QueueFilter();resetHistory();if(publicPreview)projectStore.start();setSave(publicPreview&&!projectStore.primary()?'Modo temporal':'Todos los cambios guardados.','ok');if(initialDock)queueSave()}catch(e){console.error(e);setSave('Error','error');toast('No se pudo iniciar: '+e.message)}}
bind();
document.addEventListener('DOMContentLoaded',init,{once:true});
