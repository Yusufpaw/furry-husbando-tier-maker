const APP_VERSION=document.querySelector('.brand-version').dataset.version;
const PROJECT_SCHEMA_VERSION=1;
const publicPreview=document.documentElement.dataset.edition==='web-preview';
const editionLabel='v'+APP_VERSION+(publicPreview?(location.hostname==='yusufpaw.github.io'?'':' · vista previa'):' · local');
function mediaUrl(c){
  if(publicPreview)return './'+c.image;
  const path='/media/'+c.relativePath.split('/').map(encodeURIComponent).join('/');
  return c.contentHash?path+'?v='+encodeURIComponent(String(c.contentHash).slice(0,12)):path;
}
async function api(url, options={}) {
  const r = await fetch(url, {headers:{'Content-Type':'application/json', ...(options.headers||{})}, ...options});
  if (!r.ok) { let msg = `${r.status}`; try { msg=(await r.json()).error||msg; } catch{} throw new Error(msg); }
  return r.json();
}

// Serialize explicit writes and debounce UI edits. Each caller awaits its own snapshot.
let writeTail=Promise.resolve(), saveRevision=0, unsaved=false;
function queueSave(){
  commitHistory();
  unsaved=true;
  saveRevision++;
  setSave('Guardando cambios…','saving');
  clearTimeout(state.saveTimer);
  state.saveTimer=setTimeout(saveProject,420);
}
function persistList(project){
  commitHistory('Resultado de Preference Games');
  clearTimeout(state.saveTimer);
  state.saveTimer=null;
  const revision=++saveRevision;
  const body=JSON.stringify({...project,appVersion:APP_VERSION});
  state.saving=unsaved=true;
  setSave('Guardando cambios…','saving');
  const request=writeTail.then(()=>projectStore.write(body));
  writeTail=request.then(()=>{
    if(revision!==saveRevision)return;
    unsaved=state.saving=false;if(!publicPreview)refreshRanking();
    setSave(publicPreview&&!projectStore.primary()?'Modo temporal':'Todos los cambios guardados.','ok');
  },err=>{
    console.error(err);
    if(revision!==saveRevision)return;
    state.saving=false;
    setSave('Cambios sin guardar — Reintentar','error');
    toast('Cambios sin guardar. Pulsa el estado para reintentar.');
  });
  return request;
}
async function saveProject(){
  try{await projectStore.save(state.project);return true;}
  catch{return false;}
}
function protectPendingSave(event){
  if(!unsaved)return;
  if(state.saveTimer||!state.saving)saveProject();
  event.preventDefault();
  event.returnValue='';
}
async function loadCharacters(){const data=await projectStore.catalog();state.catalogRevision=data.catalogRevision;state.replacements=data.replacements||{};state.characters=data.characters||[];state.characterMap=new Map(state.characters.map(c=>[c.id,c]));language.protect(state.characters);fillFilters()}

// Public and local projects share one ordered save queue.
const projectStore = publicPreview ? {
  ...webLibrary(),save:persistList,
  catalog:async()=>{
    const data=await api('./data/characters.json',{cache:'no-cache'});
    return {...data,characters:data.characters.map(c=>({...c,source:'catalog'}))};
  }
} : {
  load: () => api('/api/project'),
  catalog: () => api('/api/characters'),
  save: persistList,
  write: body => api('/api/project',{method:'POST',body}),
  runtime: () => api('/api/runtime-session',{cache:'no-store'})
};


function needsLegacyTiers(project){
  return !project.tiers.length||/^0\.1\.[0-8](?:\D|$)/.test(project.appVersion||'');
}
function downloadProject(value=state.project){
  const data=value.format==='ftm-lists'?value:{...value,appVersion:APP_VERSION};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download='tiermaker-project_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

const jsonRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const nonemptyString=value=>typeof value==='string'&&value.trim().length>0;
const validKey=value=>nonemptyString(value)&&!Object.hasOwn(Object.prototype,value);
const stringList=value=>Array.isArray(value)&&value.every(nonemptyString);
const knownList=(value,test)=>value===undefined||test(value);
function validateRanking(project){
  if(!Array.isArray(project.tiers)||!jsonRecord(project.tierContents))throw Error('Formato no reconocido');
  const tiers=new Set(),orders=new Set(),members=new Set();
  for(const t of project.tiers){
    if(!jsonRecord(t)||!validKey(t.id)||!nonemptyString(t.name)||!/^#[a-f\d]{6}$/i.test(t.color)||
       ('restartRanking' in t && typeof t.restartRanking!=='boolean')||!Number.isSafeInteger(t.order)||t.order<0||tiers.has(t.id)||orders.has(t.order))throw Error('Categorías inválidas o duplicadas');
    tiers.add(t.id);
    orders.add(t.order);
  }
  for(const [tier,ids] of Object.entries(project.tierContents)){
    if(!tiers.has(tier)||!stringList(ids))throw Error('Clasificación inválida');
    for(const id of ids){
      if(members.has(id))throw Error('Personajes duplicados en la clasificación');
      members.add(id);
    }
  }
  for(const key of tiers)project.tierContents[key]??=[];
  return members;
}
function validLimits(limits){
  return jsonRecord(limits)&&Object.entries(limits).every(([key,value])=>validKey(key)&&Number.isSafeInteger(Number(value))&&Number(value)>0);
}
function archiveContains(project,id){return project.archive?.ids?.includes(id)}
function parseProjectBackup(text){
  const project=JSON.parse(text,(key,value)=>{
    if(key&&!validKey(key))throw Error('Formato no reconocido');
    return value;
  });
  if(!jsonRecord(project)||![undefined,PROJECT_SCHEMA_VERSION].includes(project.schemaVersion))throw Error('Formato no reconocido');
  const members=validateRanking(project);
  if(project.format!==undefined)throw Error('Formato no reconocido');
  const validId=id=>typeof id==='string'&&/^[a-f0-9]{16}$/.test(id);
  if([...members].some(id=>!validId(id))||project.tiers.some(t=>!/^[-a-z0-9_]+$/i.test(t.id)))throw Error('ID inválido');
  const ids=value=>Array.isArray(value)&&value.every(validId)&&new Set(value).size===value.length;
  const invalid=()=>{throw Error('Datos de minijuegos inválidos')};
  const run=project.mixRuntime;
  if(run&&(!jsonRecord(run)||run.schemaVersion!==1||!validKey(run.runId)||!Array.isArray(run.history)||
    !ids(run.originalOrder)||!ids(run.workingOrder)||run.originalOrder.length!==run.workingOrder.length||
    !run.workingOrder.every(id=>run.originalOrder.includes(id))||!stringList(run.tierIds)||
    (run.currentPlan&&!ids(run.currentPlan.ids))))invalid();
  const manual=project.manualGames;
  if(manual){
    const {manualLocation:l,manualIntruder:i}=manual;
    if(!jsonRecord(manual)||l&&(!ids(l.ids)||!ids(l.referenceOrder)||!Array.isArray(l.results))||
       i&&(!Array.isArray(i.groups)||!i.groups.every(ids)||!Array.isArray(i.selections)))invalid();
  }
  if(project.unavailable&&(!jsonRecord(project.unavailable)||Object.entries(project.unavailable).some(([id,ref])=>
      !validId(id)||members.has(id)||archiveContains(project,id)||!jsonRecord(ref)||!Number.isSafeInteger(ref.position)||ref.position<0||(!ref.archived&&!validKey(ref.tier)))))invalid();
  for(const key of ['priorityIds','catalogNotice'])if(!knownList(project[key],ids))invalid();
  if(!knownList(project.pausedGames,Array.isArray))invalid();
  const {settings,archive,variants,duplicateReview,preferenceGame:games}=project;
  if(settings!==undefined){
    if(!jsonRecord(settings)||
       !['collapsedTiers','selectedFranchises','selectedCompanies','selectedSpeciesFilters'].every(k=>knownList(settings[k],stringList))||
       !knownList(settings.tierTopLimits,validLimits)||
       !['topAdjustUndoHistory','towerUndoHistory'].every(k=>knownList(settings[k],Array.isArray)))throw Error('Preferencias inválidas');
  }
  const mapOfIds=value=>jsonRecord(value)&&Object.entries(value).every(([id,to])=>validId(id)&&validId(to)&&id!==to);
  if(archive!==undefined&&(!jsonRecord(archive)||!knownList(archive.ids,stringList)||
     !knownList(archive.duplicateOf,mapOfIds)||archive.ids?.some(id=>members.has(id)||!validId(id))||new Set(archive.ids||[]).size!==(archive.ids||[]).length))throw Error('Archivo de personajes inválido');
  if(variants!==undefined&&(!jsonRecord(variants)||!knownList(variants.primaryOf,mapOfIds)))throw Error('Variantes inválidas');
  if(duplicateReview!==undefined&&(!jsonRecord(duplicateReview)||
     !['ignoredPairs','resolvedPairs'].every(k=>knownList(duplicateReview[k],stringList))))throw Error('Revisión de duplicados inválida');
  if(games!==undefined){
    const runs=['tower','pivotRush','mesa','bestWorst','mergeBattle'];
    const session=value=>value==null||jsonRecord(value)&&['candidateIds','ids','orderIds'].every(k=>knownList(value[k],ids=>Array.isArray(ids)&&ids.every(validId)&&new Set(ids).size===ids.length));
    if(games.session){
      const s=games.session;
      if(!ids(s.candidateIds)||!stringList(s.tierIds)||!jsonRecord(s.baseTierContents)||
         !Object.values(s.baseTierContents).every(ids)||!Array.isArray(s.history)||
         s.currentPair&&(!ids(s.currentPair)||!s.currentPair.every(id=>s.candidateIds.includes(id))))invalid();
    }
    for(const key of runs){
      const s=games[key]?.session;
      if(s&&(key==='tower'?!validId(s.fighterId):!validKey(s.tierId)||!ids(s.baseOrder)))invalid();
    }

    const ratings=value=>jsonRecord(value)&&Object.values(value).every(jsonRecord);
    const pairCounts=value=>jsonRecord(value)&&Object.values(value).every(n=>Number.isSafeInteger(n)&&n>=0);
    if(!jsonRecord(games)||!knownList(games.ratings,ratings)||!knownList(games.pairCounts,pairCounts)||
       !session(games.session)||!knownList(games.completedSessions,v=>Array.isArray(v)&&v.every(jsonRecord))||
       !runs.every(k=>knownList(games[k],v=>jsonRecord(v)&&session(v.session)&&session(v.lastRun))))throw Error('Datos de minijuegos inválidos');
  }
  if(publicPreview)reconcileCatalog(project);
  normalizeProject(project);
  project.schemaVersion=PROJECT_SCHEMA_VERSION;
  project.appVersion=APP_VERSION;
  return project;
}
function bindProjectFiles(){
  $('#exportBtn').onclick=()=>publicPreview?projectStore.exportLists():downloadProject();
  $('#authorRanking').hidden=!publicPreview;
  $('#authorRanking').onclick=()=>loadAuthorRanking();
  $('#importInput').onchange=async event=>{
    const input=event.target,file=input.files[0];
    if(!file||!state.project||input.disabled)return;
    input.disabled=true;
    try{
      if(publicPreview){
        if(!projectStore.primary())return toast('Modo temporal');
        return await projectStore.importLists(await file.text());
      }
      const candidate=parseProjectBackup(await file.text());
      if(!canReplaceEmptyList(state.project,{replacingProject:true})){
        if(!language.confirm('¿Sustituir la lista activa?'))return;
        if(language.confirm('¿Descargar JSON antes de continuar?'))downloadProject();
      }
      if(!await saveProject())return;
      await api('/api/backup',{method:'POST',body:'{}'});
      state.project=candidate;
      clearDropSlot();
      quickPendingScope=null;
      ft035GroupDrag=null;
      ft035ClearSelection();
      normalizeBoundaryWindow();
      paintProject();
      resetHistory();
      ft031QueueSearchApply();
      if(await saveProject())toast('Proyecto importado y guardado');
    }catch(error){
      console.error(error);
      toast('JSON inválido: '+error.message);
    }finally{
      input.value='';
      input.disabled=false;
    }
  };
}

function rankingState(project){
  const tiers=[...project.tiers].sort((a,b)=>a.order-b.order).map(({id,name,color,order,restartRanking})=>({id,name,color,order,...(restartRanking===true?{restartRanking:true}:{})}));
  const limits=project.tierTopLimits||project.settings?.tierTopLimits||{};
  return {
    tiers,
    tierContents:Object.fromEntries(tiers.map(t=>[t.id,project.tierContents[t.id]||[]])),
    tierTopLimits:Object.fromEntries(tiers.filter(t=>Object.hasOwn(limits,t.id)).map(t=>[t.id,limits[t.id]]))
  };
}
function hasActiveListSession(p){
  const games=p.preferenceGame;
  return Boolean(p.mixRuntime||p.manualGames?.manualLocation||p.manualGames?.manualIntruder||
    games?.session||Object.values(games||{}).some(game=>game?.session));
}

function canReplaceEmptyList(p,{replacingProject=false}={}){
  if(Object.values(p.tierContents).some(ids=>ids.length)||Object.keys(p.unavailable||{}).length||
     hasActiveListSession(p))return false;
  const empty=value=>!value||(typeof value==='object'&&Object.values(value).every(empty));
  const recoverable=[p.archive,p.variants,p.duplicateReview,p.pausedGames];
  if(!recoverable.every(empty))return false;
  const games=p.preferenceGame||{};
  if(Object.values(games).some(game=>game?.lastRun))return false;
  if(!replacingProject)return true;
  return [games.ratings,games.pairCounts,games.completedSessions].every(empty)&&
    Object.values(games).every(game=>empty(game?.ratings)&&empty(game?.undoHistory));
}
async function loadAuthorRanking(newName=''){
  const button=$('#authorRanking');
  if(!state.project||button.disabled)return;
  button.disabled=true;
  const original=state.project;
  try{
    const response=await fetch('./data/author-ranking.json',{cache:'no-cache'});
    if(!response.ok)throw Error('Ranking del autor no disponible');
    const source=await response.json();
    if(source.schemaVersion!==1||!validLimits(source.tierTopLimits))throw Error('Formato no reconocido');
    validateRanking(source);
    const ranking=rankingState(source);
    for(const list of Object.values(ranking.tierContents)){
      for(let i=list.length-1;i>=0;i--){
        const character=state.characterMap.get(list[i]);
        if(!character||character.missing)list.splice(i,1);
      }
    }
    if(state.project!==original)return;
    const direct=!newName&&canReplaceEmptyList(original);
    if(projectStore.primary()&&!direct){
      const n=newName?1:await choose('Ranking del autor',['Lista actual','Guardar como lista nueva']);
      if(n<0)return;
      if(n===1){
        const {tierTopLimits,...data}=ranking;
        await projectStore.append([{name:newName||language.translate('Ranking del autor'),project:{...data,settings:{panelPosition:initialPanelPosition(),tierTopLimits}}}]);
        return;
      }
    }
    if(JSON.stringify(rankingState(state.project))===JSON.stringify(ranking)){
      toast('¡El ranking del autor ya está cargado!');
      return;
    }
    if(!direct&&!await projectStore.backupChoice('¿Sustituir tu clasificación por el ranking del autor? Puedes deshacer este cambio.'))return;
    const games=state.project.preferenceGame;
    const active=hasActiveListSession(state.project);
    if(active){
      if(!projectStore.primary())return language.alert('Las partidas activas pueden depender del orden anterior. Conserva la partida y abre el ranking en una lista nueva, o finalízala primero.');
      if(!language.confirm('Las sesiones activas quedarán en la copia anterior. Usa Recuperar copia anterior para reanudarlas en otra lista. ¿Continuar?'))return;
    }
    await projectStore.checkpoint();
    if(state.project!==original||(direct&&!canReplaceEmptyList(original)))return;
    const p=state.project, placed=new Set(Object.values(ranking.tierContents).flat());
    recordHistory('Ranking del autor');
    if(active){
      delete p.mixRuntime;delete p.manualGames;
      games.session=null;
      for(const g of Object.values(games))if(g?.session)g.session=null;
    }
    p.tiers=ranking.tiers;
    p.tierContents=ranking.tierContents;
    p.settings.tierTopLimits=ranking.tierTopLimits;
    p.archive.ids=p.archive.ids.filter(id=>!placed.has(id));
    for(const id of placed)delete p.archive.duplicateOf[id];
    quickPendingScope=null;
    paintProject();
    queueSave();
    if(active)await projectStore.change([],()=>{});
    toast('Ranking del autor cargado');
  }catch(error){
    console.error(error);
    toast('Ranking del autor no disponible');
  }finally{
    button.disabled=false;
  }
}
