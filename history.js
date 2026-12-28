// Session history only. Never hydrate undo from old TOP/Tower recovery data.
const HISTORY_LIMIT=50;
const timeline = {owner:null, current:null, label:null, undo:[], redo:[]};
function readList(){
  const {tiers,tierContents,archive,variants,duplicateReview,settings}=state.project;
  return JSON.stringify({tiers,tierContents,archive,variants,duplicateReview,limits:settings.tierTopLimits});
}
function resetHistory(){
  timeline.owner=state.project;
  timeline.current=readList();
  timeline.label=null;
  timeline.undo.length=timeline.redo.length=0;
  updateHistoryButtons();
}
function updateHistoryButtons(){
  for(const [id,stack,name,key] of [
    ['#undoBtn',timeline.undo,'Deshacer','Ctrl+Z'],
    ['#redoBtn',timeline.redo,'Rehacer','Ctrl+Y / Ctrl+Shift+Z']
  ]){
    const button=$(id), action=stack.at(-1);
    if(!button)continue;
    button.disabled=!action;
    button.title=name+(action?' · '+action.label:'')+' ('+key+')';
    button.setAttribute('aria-label',button.title);
  }
}
// Mutations end at queueSave or direct persistence. Ignore no-ops and game votes.
function commitHistory(fallback='Cambiar clasificación'){
  if(!state.project)return;
  if(timeline.owner!==state.project)return resetHistory();
  const after=readList(), before=timeline.current;
  const label=timeline.label||fallback;
  timeline.label=null;
  if(before===after)return;
  timeline.undo.push({before,after,label});
  if(timeline.undo.length>HISTORY_LIMIT)timeline.undo.shift();
  timeline.redo.length=0;
  timeline.current=after;
  updateHistoryButtons();
}
function recordHistory(label){
  commitHistory();
  timeline.label=label;
}
function stepHistory(back){
  commitHistory();
  const {undo,redo}=timeline;
  const from=back?undo:redo, to=back?redo:undo;
  const action=from.at(-1);
  if(!action)return;
  const raw=back?action.before:action.after;
  const {tiers,tierContents,archive,variants,duplicateReview,limits}=JSON.parse(raw);
  const before=placementState();
  Object.assign(state.project,{tiers,tierContents,archive,variants,duplicateReview});
  state.project.settings.tierTopLimits=limits;
  to.push(from.pop());
  renderPlacementChange(before);
  timeline.current=readList();
  updateHistoryButtons();
  queueSave();
  toast((back?'Deshecho: ':'Rehecho: ')+action.label);
}
function undoProject(){stepHistory(true)}
function redoProject(){stepHistory(false)}
function finishListChange(){
  $('#topAdjustDialog')?.close();
  render();
  ft030DecorateTopFooters();
}
function finishGameChange(resume){
  finishListChange();
  if(resume)resume();
  else ft030SwitchMode('tier');
  toast('Resultado aplicado a la lista');
}
function bindHistory(){
  $('#undoBtn').addEventListener('click',undoProject); $('#redoBtn').addEventListener('click',redoProject);
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||!(e.ctrlKey||e.metaKey))return;
    if(els.workspace.hidden||document.querySelector('dialog[open]'))return;
    if(e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    if(e.key.toLowerCase()==='z'&&!e.shiftKey){e.preventDefault();undoProject();}
    else if(e.key.toLowerCase()==='y'||(e.key.toLowerCase()==='z'&&e.shiftKey)){e.preventDefault();redoProject();}
  });
  // Capture project-structure edits before the v0.1.1 handlers mutate the project.
  ['#saveTierBtn','#deleteTierBtn','#moveTierUpBtn','#moveTierDownBtn'].forEach(sel=>$(sel)?.addEventListener('click',()=>recordHistory('Editar tiers'),true));
}
