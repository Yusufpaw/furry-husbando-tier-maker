// One geometry calculation serves the preview and the committed order.
const dropCardSelector='.character-card:not(.ft031-search-hidden):not(.ft045-meta-hidden):not([hidden]):not(.dragging)';
let insertionGeometry=null, insertionMarker=null, insertionFrame=0, pendingInsertion=null;

function dropRows(zone,moving){
  const box=zone.getBoundingClientRect();
  if(insertionGeometry?.zone===zone && insertionGeometry.moving===moving &&
      insertionGeometry.width===box.width && insertionGeometry.height===box.height){
    return {box,rows:insertionGeometry.rows};
  }
  const ids=new Set(moving), rows=[];
  for(const card of zone.querySelectorAll(dropCardSelector)){
    if(ids.has(card.dataset.id))continue;
    const r=card.getBoundingClientRect();
    if(!r.width||!r.height)continue;
    const geometry={id:card.dataset.id,left:r.left-box.left,right:r.right-box.left,top:r.top-box.top,bottom:r.bottom-box.top};
    let row=rows.at(-1);
    if(!row||Math.abs(row.top-geometry.top)>3){
      row={top:geometry.top,bottom:geometry.bottom,cards:[]};
      rows.push(row);
    }
    row.cards.push(geometry);
    row.bottom=Math.max(row.bottom,geometry.bottom);
  }
  insertionGeometry={zone,moving,width:box.width,height:box.height,rows};
  return {box,rows};
}

function dropSlot(zone,moving,x,y){
  const {box,rows}=dropRows(zone,moving);
  const cards=rows.flatMap(row=>row.cards);
  if(!cards.length)return {box,ids:[],anchor:null,after:false};
  const localX=x-box.left, localY=y-box.top;
  if(localY<rows[0].top)return {box,ids:cards,anchor:cards[0],after:false};
  if(localY>rows.at(-1).bottom)return {box,ids:cards,anchor:cards.at(-1),after:true};
  const index=rows.findIndex((row,i)=>i===rows.length-1||localY<=(row.bottom+rows[i+1].top)/2);
  const row=rows[index];
  const anchor=row.cards.find(card=>localX<(card.left+card.right)/2);
  return {box,ids:cards,anchor:anchor||row.cards.at(-1),after:!anchor};
}

function dropIndex(slot,destination,original,moving){
  const {anchor,after,ids}=slot;
  const old=original.indexOf(moving[0]);
  const contiguous=old>=0&&moving.every((id,i)=>id===original[old+i]);
  if(contiguous&&ids.length){
    const visibleIndex=ids.findIndex(card=>card===anchor)+(after?1:0);
    const preceding=new Set(original.slice(0,old));
    if(visibleIndex===ids.filter(card=>preceding.has(card.id)).length)return old;
  }
  if(anchor){
    const index=destination.indexOf(anchor.id);
    if(index>=0)return index+(after?1:0);
  }
  return contiguous?old:destination.length;
}

function paintDropSlot(zone,moving,x,y){
  const slot=dropSlot(zone,moving,x,y);
  const {box,anchor,after}=slot;
  if(!insertionMarker){
    insertionMarker=document.createElement('div');
    insertionMarker.className='drop-insertion-marker';
    insertionMarker.setAttribute('aria-hidden','true');
    document.body.append(insertionMarker);
  }
  const lineX=anchor?box.left+(after?anchor.right:anchor.left):box.left+9;
  const scroller=zone.closest('#uncategorizedPanel');
  const clip=scroller?.getBoundingClientRect();
  const top=Math.max(clip?.top||0,box.top+(anchor?anchor.top:6));
  const bottom=Math.min(clip?.bottom||innerHeight,box.top+(anchor?anchor.bottom:box.height-6));
  insertionMarker.hidden=bottom<=top;
  insertionMarker.style.transform='translate3d('+Math.round(lineX-1)+'px,'+Math.round(top)+'px,0)';
  insertionMarker.style.height=Math.max(0,bottom-top)+'px';
}

function previewDropSlot(zone,moving,x,y){
  if(!zone||zone.dataset.tier?.startsWith('__')){
    clearDropSlot();
    return;
  }
  pendingInsertion={zone,moving,x,y};
  if(!insertionFrame)insertionFrame=requestAnimationFrame(()=>{
    insertionFrame=0;
    if(!pendingInsertion)return;
    const {zone,moving,x,y}=pendingInsertion;
    paintDropSlot(zone,moving,x,y);
  });
}

function clearDropSlot(){
  pendingInsertion=insertionGeometry=null;
  if(insertionFrame)cancelAnimationFrame(insertionFrame);
  insertionFrame=0;
  if(insertionMarker)insertionMarker.hidden=true;
}

window.addEventListener('resize',()=>{insertionGeometry=null;});
