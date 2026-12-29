function bindPanelResizer(){
  let active=false;
  const onMove=e=>{
    if(!active || state.project.settings.panelPosition!=='right') return;
    const max=Math.min(900,window.innerWidth*0.65);
    const w=clamp(window.innerWidth-e.clientX,280,max);
    state.project.settings.panelWidth=Math.round(w);
    document.documentElement.style.setProperty('--panel-w',`${w}px`);
  };
  const stop=()=>{if(!active)return;active=false;els.panelResizer.classList.remove('resizing');document.body.style.userSelect='';queueSave();};
  els.panelResizer.addEventListener('pointerdown',e=>{if(state.project.settings.panelPosition!=='right')return;active=true;els.panelResizer.classList.add('resizing');document.body.style.userSelect='none';els.panelResizer.setPointerCapture?.(e.pointerId);e.preventDefault();});
  window.addEventListener('pointermove',onMove); window.addEventListener('pointerup',stop); window.addEventListener('pointercancel',stop);
}



function bindDetailHeightResizer(){
  const handle=$('#detailHeightResizer'), box=$('#detailPreview'); if(!handle||!box)return;
  let active=false,startY=0,startH=0;
  handle.addEventListener('pointerdown',e=>{
    active=true;startY=e.clientY;startH=box.getBoundingClientRect().height;handle.classList.add('resizing');
    handle.setPointerCapture?.(e.pointerId); document.body.style.userSelect='none'; e.preventDefault();
  });
  window.addEventListener('pointermove',e=>{
    if(!active)return;
    const max=Math.max(300,Math.min(900,window.innerHeight*.70));
    const next=clamp(startH+(e.clientY-startY),240,max);
    state.project.settings.detailPreviewHeight=Math.round(next);
    document.documentElement.style.setProperty('--detail-preview-h',`${Math.round(next)}px`);
  });
  const stop=()=>{if(!active)return;active=false;handle.classList.remove('resizing');document.body.style.userSelect='';queueSave();};
  window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);
  handle.addEventListener('dblclick',()=>{state.project.settings.detailPreviewHeight=430;applySettings();queueSave();toast('Altura de detalle restablecida');});
}

// ----- True large viewer with zoom -----
const zoomState={mode:'fit',value:1,panning:false,startX:0,startY:0,startLeft:0,startTop:0};
function viewerEls(){return {dlg:$('#detailLightbox'),canvas:$('#detailLightboxCanvas'),stage:$('#detailLightboxStage'),img:$('#detailLightboxImage'),label:$('#zoomLabel')}}
function fitZoom(){
  const {canvas,img,label}=viewerEls(); if(!canvas||!img)return;
  zoomState.mode='fit';canvas.dataset.zoomMode='fit';canvas.classList.remove('pannable','panning');
  img.style.removeProperty('width');img.style.removeProperty('height');
  if(label)label.textContent='Ajustar';
  requestAnimationFrame(()=>{canvas.scrollLeft=0;canvas.scrollTop=0;});
}
function fixedZoom(value,{center=true}={}){
  const {canvas,img,label}=viewerEls();if(!canvas||!img||!img.naturalWidth)return;
  value=clamp(Number(value)||1,.5,8);zoomState.mode='fixed';zoomState.value=value;canvas.dataset.zoomMode='fixed';canvas.classList.add('pannable');
  const prevW=img.getBoundingClientRect().width||img.naturalWidth;const prevH=img.getBoundingClientRect().height||img.naturalHeight;
  const cx=canvas.scrollLeft+canvas.clientWidth/2, cy=canvas.scrollTop+canvas.clientHeight/2;
  const rx=prevW?cx/prevW:.5, ry=prevH?cy/prevH:.5;
  img.style.setProperty('width',`${Math.max(1,Math.round(img.naturalWidth*value))}px`,'important');
  img.style.setProperty('height','auto','important');
  if(label)label.textContent=`${Math.round(value*100)}%`;
  requestAnimationFrame(()=>{
    if(center){
      const nw=img.getBoundingClientRect().width, nh=img.getBoundingClientRect().height;
      canvas.scrollLeft=Math.max(0,nw*rx-canvas.clientWidth/2);canvas.scrollTop=Math.max(0,nh*ry-canvas.clientHeight/2);
    }
  });
}
function prepareLargeViewer(){
  const {img,canvas}=viewerEls();if(!img||!canvas)return;
  const applyDefault=()=>{
    // TierMaker tiles are intentionally tiny. Open them enlarged enough to inspect.
    if(img.naturalWidth<=360 || img.naturalHeight<=480) fixedZoom(3,{center:false}); else fitZoom();
    requestAnimationFrame(()=>{canvas.scrollLeft=Math.max(0,(canvas.scrollWidth-canvas.clientWidth)/2);canvas.scrollTop=Math.max(0,(canvas.scrollHeight-canvas.clientHeight)/2);});
  };
  if(img.complete&&img.naturalWidth)applyDefault();else img.addEventListener('load',applyDefault,{once:true});
}
function openSelectedLarge(){
  const c=state.characterMap.get(state.selectedCharacterId);if(!c)return;
  // Existing v0.1.4 function fills title/src and opens the dialog.
  openDetailLarge();
  prepareLargeViewer();
}
function bindZoomViewer(){
  const {dlg,canvas,img}=viewerEls();if(!dlg||!canvas||!img)return;
  $('#zoomFitBtn').onclick=fitZoom;$('#zoom100Btn').onclick=()=>fixedZoom(1);$('#zoom200Btn').onclick=()=>fixedZoom(2);$('#zoom300Btn').onclick=()=>fixedZoom(3);$('#zoom400Btn').onclick=()=>fixedZoom(4);
  $('#zoomInBtn').onclick=()=>fixedZoom(zoomState.mode==='fit'?1.5:zoomState.value+.5);$('#zoomOutBtn').onclick=()=>fixedZoom(zoomState.mode==='fit'?1:zoomState.value-.5);
  canvas.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();fixedZoom((zoomState.mode==='fit'?1.5:zoomState.value)+(e.deltaY<0?.25:-.25));},{passive:false});
  canvas.addEventListener('pointerdown',e=>{
    if(zoomState.mode!=='fixed' || e.button!==0)return;zoomState.panning=true;zoomState.startX=e.clientX;zoomState.startY=e.clientY;zoomState.startLeft=canvas.scrollLeft;zoomState.startTop=canvas.scrollTop;canvas.classList.add('panning');canvas.setPointerCapture?.(e.pointerId);e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{if(!zoomState.panning)return;canvas.scrollLeft=zoomState.startLeft-(e.clientX-zoomState.startX);canvas.scrollTop=zoomState.startTop-(e.clientY-zoomState.startY);});
  const stop=()=>{zoomState.panning=false;canvas.classList.remove('panning');};canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
  img.addEventListener('dblclick',()=>{if(zoomState.mode==='fit')fixedZoom(3);else fitZoom();});
  const obs=new MutationObserver(()=>{if(dlg.open)prepareLargeViewer();});obs.observe(dlg,{attributes:true,attributeFilter:['open']});
  dlg.addEventListener('close',()=>fitZoom());
}

function bindDetailViewer(){
  bindDetailHeightResizer(); bindZoomViewer();


  // Existing buttons already open the dialog; this listener only upgrades the zoom state.
  $('#openDetailBtn')?.addEventListener('click',()=>setTimeout(prepareLargeViewer,0));
  $('#floatingDetailImage')?.addEventListener('dblclick',()=>setTimeout(prepareLargeViewer,0));
}

document.addEventListener('DOMContentLoaded',bindDetailViewer,{once:true});

const panelDefaults={bottomPanelHeight:310,bottomDetailWidth:320};

function panelLimits(key){
  if(key==='bottomPanelHeight'){
    const max=Math.max(120,Math.min(Math.floor(innerHeight*.64),innerHeight-190));
    return [Math.min(180,max),max];
  }
  const max=Math.max(180,Math.min(640,Math.floor(innerWidth*.52),innerWidth-280));
  return [Math.min(200,max),max];
}

function syncPanelDimensions(){
  if(!state.project)return;
  const settings=state.project.settings;
  for(const [key,variable,id] of [
    ['bottomPanelHeight','--dock-height','bottomHeightHandle'],
    ['bottomDetailWidth','--dock-detail-width','bottomDetailHandle']
  ]){
    const [min,max]=panelLimits(key);
    const value=clamp(Math.round(Number(settings[key]))||panelDefaults[key],min,max);
    els.workspace.style.setProperty(variable,value+'px');
    const handle=document.getElementById(id);
    handle.setAttribute('aria-valuemin',min);
    handle.setAttribute('aria-valuemax',max);
    handle.setAttribute('aria-valuenow',value);
  }
}

function applyPanelSettings(){
  const s=state.project.settings;
  const bottom=s.panelPosition==='bottom';
  const shown=!s.panelCollapsed;
  const compact=bottom&&s.bottomPanelCompact;
  els.workspace.classList.toggle('panel-right',shown&&!bottom);
  els.workspace.classList.toggle('panel-bottom',shown&&bottom);
  els.workspace.classList.toggle('panel-collapsed',!shown);
  els.workspace.classList.toggle('dock-compact',shown&&compact);
  els.workspace.classList.toggle('dock-with-detail',shown&&bottom&&!compact&&s.detailPreviewEnabled);
  els.uncatPanel.hidden=!shown;
  els.panelResizer.hidden=!shown||bottom;
  els.detailPreview.hidden=!s.detailPreviewEnabled;
  $('#pendingPane').hidden=compact;
  $('#expandPanelBtn').hidden=shown;
  $('#bottomHeightHandle').hidden=!shown||!bottom||compact;
  $('#bottomDetailHandle').hidden=!shown||!bottom||compact||!s.detailPreviewEnabled;
  $('#resetPanelSizeBtn').hidden=!bottom||compact;
  $('#panelPositionBtn').textContent=bottom?'Panel: abajo':'Panel: derecha';
  $('#collapsePanelBtn').textContent=!shown||compact?'Expandir panel':'Contraer panel';
  $('#collapsePanelBtn').setAttribute('aria-expanded',String(shown&&!compact));
  els.detailToggleBtn.textContent=s.detailPreviewEnabled?'Detalle: ON':'Detalle: OFF';
  syncPanelDimensions();
}

function changePanelSettings(update){
  if(!state.project)return;
  Object.assign(state.project.settings,update);
  applySettings();
  queueSave();
}

function bindDockResize(id,key,axis,sign){
  const handle=document.getElementById(id);
  let drag=null;
  handle.addEventListener('pointerdown',event=>{
    if(!state.project||event.button!==0)return;
    drag={pointer:event.pointerId,start:event[axis],size:Number(handle.getAttribute('aria-valuenow'))};
    handle.setPointerCapture?.(event.pointerId);
    handle.classList.add('resizing');
    event.preventDefault();
  });
  function resize(value){
    state.project.settings[key]=clamp(Math.round(value),...panelLimits(key));
    syncPanelDimensions();
  }
  window.addEventListener('pointermove',event=>{
    if(drag?.pointer===event.pointerId)resize(drag.size+sign*(event[axis]-drag.start));
  });
  function stopDockResize(event){
    if(!drag || (event.pointerId!=null&&drag.pointer!==event.pointerId))return;
    drag=null;
    handle.classList.remove('resizing');
    queueSave();
  }
  for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,stopDockResize);
  handle.addEventListener('lostpointercapture',stopDockResize);
  handle.addEventListener('keydown',event=>{
    const steps=axis==='clientX'?{ArrowLeft:-12,ArrowRight:12}:{ArrowUp:12,ArrowDown:-12};
    if(!(event.key in steps)&&!['Home','End'].includes(event.key))return;
    event.preventDefault();
    const [min,max]=panelLimits(key);
    resize(event.key==='Home'?min:event.key==='End'?max:Number(handle.getAttribute('aria-valuenow'))+steps[event.key]);
    queueSave();
  });
}

function bindPanelControls(){
  $('#panelPositionBtn').onclick=()=>{
    if(!state.project)return;
    const panelPosition=state.project.settings.panelPosition==='right'?'bottom':'right';
    changePanelSettings({panelPosition,panelCollapsed:false});
  };
  $('#collapsePanelBtn').onclick=()=>{
    if(!state.project)return;
    const settings=state.project.settings;
    if(settings.panelCollapsed)changePanelSettings({panelCollapsed:false,bottomPanelCompact:false});
    else if(settings.panelPosition==='bottom')changePanelSettings({bottomPanelCompact:!settings.bottomPanelCompact});
    else changePanelSettings({panelCollapsed:true});
  };
  $('#closePanelBtn').onclick=()=>changePanelSettings({panelCollapsed:true});
  $('#expandPanelBtn').onclick=()=>changePanelSettings({panelCollapsed:false,bottomPanelCompact:false});
  $('#resetPanelSizeBtn').onclick=()=>changePanelSettings(panelDefaults);
  els.detailToggleBtn.onclick=()=>{if(state.project)changePanelSettings({detailPreviewEnabled:!state.project.settings.detailPreviewEnabled});};
  bindDockResize('bottomHeightHandle','bottomPanelHeight','clientY',-1);
  bindDockResize('bottomDetailHandle','bottomDetailWidth','clientX',1);
  window.addEventListener('resize',syncPanelDimensions,{passive:true});
}

function dragScrollAt(x,y,direction=0){
  const dock=els.uncatPanel.getBoundingClientRect();
  const inPanel=x>=dock.left&&x<=dock.right&&y>=dock.top&&y<=dock.bottom;
  let container=null;
  let top=Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ft036-topbar-h'))+56||120;
  let bottom=innerHeight;
  if(inPanel){
    const hit=document.elementFromPoint(x,y);
    container=hit?.closest('#uncatGrid,#pendingPane,#detailPreview');
    if(!container)return false;
    if(container.id==='uncatGrid'&&container.scrollHeight<=container.clientHeight)container=$('#pendingPane');
    const rect=container.getBoundingClientRect();
    top=Math.max(dock.top,rect.top);
    bottom=Math.min(dock.bottom,rect.bottom);
  }else if(els.workspace.classList.contains('panel-bottom')){
    bottom=Math.min(innerHeight,dock.top);
  }
  const edge=Math.min(65,(bottom-top)/4);
  let amount=direction;
  if(!amount&&edge>0){
    if(y<top+edge)amount=-Math.min(22,Math.ceil((top+edge-y)/4));
    else if(y>bottom-edge)amount=Math.min(22,Math.ceil((y-bottom+edge)/4));
  }
  if(!amount)return false;
  if(container){
    const previous=container.scrollTop;
    container.scrollTop+=amount;
    if(previous===container.scrollTop&&container.id==='uncatGrid'){
      const pane=$('#pendingPane'), prior=pane.scrollTop;
      pane.scrollTop+=amount;
      return prior!==pane.scrollTop;
    }
    return previous!==container.scrollTop;
  }
  const previous=window.scrollY;
  window.scrollBy(0,amount);
  return window.scrollY!==previous;
}

// Appearance belongs to this browser, independently of project undo and exports.
function bindAppearance(){
  const dialog=$('#appearance'), sliders=Array.from(dialog.querySelectorAll('input'));
  const fit=dialog.querySelector('[name=imageFit]');
  const key=(document.documentElement.dataset.edition?new URL('.',location.href).pathname:'')+'ft.appearance.v1';
  function apply(values){
    const next={};
    for(const el of sliders){
      el.value=Number(values?.[el.name])||100;
      next[el.name]=Number(el.value);
      el.nextElementSibling.value=el.value+'%';
      document.documentElement.style.setProperty('--scale-'+el.name,String(el.value/100));
    }
    fit.value=values?.imageFit==='cover-top'?'cover-top':'contain';
    next.imageFit=fit.value;
    document.documentElement.dataset.imageFit=fit.value;
    try{if(!publicPreview||projectStore.primary())localStorage.setItem(key,JSON.stringify(next))}catch{}
  }
  let initial;
  try{initial=JSON.parse(localStorage.getItem(key))}catch{}
  apply(initial);
  dialog.oninput=()=>apply(Object.fromEntries(new FormData(dialog.querySelector('form'))));
  $('#appearanceBtn').onclick=()=>dialog.showModal();
  $('#resetAppearance').onclick=()=>apply({});
}
document.addEventListener('DOMContentLoaded',bindAppearance,{once:true});


function initialPanelPosition(){
  const scale=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale-ui'))||1;
  return document.documentElement.clientWidth/scale>=1200?'right':'bottom';
}

// Native modal top layer supplies inert background, focus containment and Escape.
(()=>{
  const origins=new WeakMap();
  const blocked=d=>document.body.inert||d.ariaBusy==='true'||(d.id==='exportImageDialog'&&ftExportBusy)
    ||state.saving||(!d.classList.contains('list-choice')&&document.querySelector('#importInput:disabled'));
  document.addEventListener('beforetoggle',e=>{
    const d=e.target;
    if(!(d instanceof HTMLDialogElement)||e.newState!=='open')return;
    origins.set(d,document.activeElement);
    d.setAttribute('closedby','closerequest');
    d.returnValue='';
    const title=d.querySelector('h1,h2,h3');
    if(title&&!d.hasAttribute('aria-labelledby')&&!d.hasAttribute('aria-label')){
      if(!title.id)title.id='heading-'+crypto.randomUUID();
      d.setAttribute('aria-labelledby',title.id);
    }
  },true);
  document.addEventListener('cancel',e=>{
    if(e.target instanceof HTMLDialogElement&&blocked(e.target))e.preventDefault();
  },true);
  document.addEventListener('close',e=>{
    const origin=origins.get(e.target);
    if(!origin)return;
    origins.delete(e.target);
    if(document.activeElement===document.body)
      (origin.isConnected&&origin!==document.body?origin:document.querySelector('dialog:modal button, #tierListTab'))?.focus({preventScroll:true});
  },true);
  window.addEventListener('keydown',e=>{
    if(!e.target.closest?.('dialog:modal'))return;
    if(e.key==='Escape'&&blocked(e.target.closest('dialog')))e.preventDefault();
    if(e.key==='Escape'||(!e.target.matches('input,select,textarea,[contenteditable]')&&/^(?:[aAdDzZyY]|ArrowLeft|ArrowRight|Backspace|Enter| )$/.test(e.key)))e.stopImmediatePropagation();
  },true);
  {
    let down;
    const outside=e=>{
      const d=e.target;
      if(!d.matches?.('dialog:modal'))return null;
      const r=d.getBoundingClientRect();
      return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom?d:null;
    };
    window.addEventListener('pointerdown',e=>down=outside(e),true);
    window.addEventListener('click',e=>{
      const d=down;down=null;
      if(!d||outside(e)!==d||!e.detail)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(!blocked(d)&&d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();
    },true);
  }
})();

