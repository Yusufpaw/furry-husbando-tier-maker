// ---------- Export image ----------
function openExportDialog(){
  const picker=$('#exportTierPicker'); picker.innerHTML='';
  for(const t of [...state.project.tiers].sort((a,b)=>a.order-b.order)){
    const label=document.createElement('label'); label.className='tier-pick';
    label.innerHTML=`<input type="checkbox" data-tier-id="${escapeHtml(t.id)}" checked><span class="tier-swatch" style="background:${escapeHtml(t.color)}"></span><span>${escapeHtml(t.name)}</span>`;
    picker.append(label);
  }
  $('#exportStatus').hidden=true;
  ftClearExportLinks();
  els.exportDialog.showModal();
  ftPreviewExport();
}
function selectedExportTiers(){
  const ids=new Set($$('#exportTierPicker input[type=checkbox]:checked').map(x=>x.dataset.tierId));
  return [...state.project.tiers].sort((a,b)=>a.order-b.order).filter(t=>ids.has(t.id));
}
// r6: exact width, independent columns, optional crop for small selections.
function ftExportConfiguredTop(id){
  // Read the same normalized settings used by the live TOP footer, without
  // calling its normalizer (export must not mutate project/game state).
  if(typeof FT030_MAIN_TIER_IDS==='undefined')return '';
  const tiers=[...(state.project.tiers||[])].sort((a,b)=>a.order-b.order).filter(t=>FT030_MAIN_TIER_IDS.includes(t.id));
  const i=tiers.findIndex(t=>t.id===id);if(i<0)return '';
  const limits=state.project.settings?.tierTopLimits||{};
  const start=i===0?1:Number(limits[tiers[i-1].id]||0)+1;
  const end=Number(limits[id]||start);
  return `TOP ${start.toLocaleString()}–${end.toLocaleString()}`;
}
function ftExportCardX(l,col){return l.startX+Math.floor(col*l.cardSpan/l.cols)+col*l.gap;}
function ftExportCardWidth(l,col){return Math.floor((col+1)*l.cardSpan/l.cols)-Math.floor(col*l.cardSpan/l.cols);}
function ftExportRowWidth(l,row){const n=Math.min(l.cols,row.ids.length);return n?ftExportCardX(l,n-1)+ftExportCardWidth(l,n-1):l.labelW;}
function calcExportLayout(width,tiers,opt){
  const margin=0,pad=0;
  const labelW=(opt.tierTitles||opt.tierColors||opt.tierCount||opt.tierTop)?Math.round(clamp(width*.115,180,340)):0;
  const gap=Math.max(3,Math.round(width/900));
  const cols=Math.round(clamp(Number(opt.columns)||16,10,40));
  const startX=labelW+(labelW?gap:0),cardSpan=width-startX-(cols-1)*gap;
  const cardW=Math.floor(cardSpan/cols),cardH=Math.round(cardSpan/cols*1.5);
  const base={requestedWidth:width,width,height:0,margin,labelW,gap,pad,cardW,cardH,cols,startX,cardSpan,crop:!!opt.crop};
  let y=0,right=labelW;const rows=[];
  for(const t of tiers){
    const ids=(state.project.tierContents[t.id]||[]).filter(id=>state.characterMap.has(id));
    if((opt.skipEmpty||!labelW)&&!ids.length)continue;
    const nRows=Math.max(1,Math.ceil(ids.length/cols));
    const h=ids.length?nRows*cardH+(nRows-1)*gap:Math.max(90,Math.round(cardH*.56));
    const row={tier:{...t},ids,y,height:h,topText:opt.tierTop?ftExportConfiguredTop(t.id):''};
    right=Math.max(right,ftExportRowWidth(base,row));rows.push(row);y+=h+gap;
  }
  return {...base,width:rows.length?(opt.crop?right:width):0,height:rows.length?y-gap:0,rows};
}
function wrapCanvasText(ctx,text,maxWidth){
  const words=String(text||'').split(/\s+/); const lines=[]; let line='';
  for(const word of words){const test=line?line+' '+word:word;if(ctx.measureText(test).width<=maxWidth||!line)line=test;else{lines.push(line);line=word;}} if(line)lines.push(line);return lines;
}
function drawCover(ctx,img,x,y,w,h){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;const scale=Math.max(w/iw,h/ih);const sw=w/scale,sh=h/scale;const sx=(iw-sw)/2,sy=(ih-sh)/2;ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);}
function drawContain(ctx,img,x,y,w,h){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;const scale=Math.min(w/iw,h/ih);const dw=iw*scale,dh=ih*scale;ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.decoding='async';img.onload=()=>resolve(img);img.onerror=reject;img.src=src;});}
function drawExportLabel(ctx,text,x,y,w,h){
  const inset=Math.max(1,Math.round(w*.024)),width=w-inset*2;
  let lines=wrapCanvasText(ctx,text,width);
  if(lines.length>1&&parseFloat(ctx.font.match(/[0-9.]+px/)[0])*2.25>h){
    ctx.font=ctx.font.replace(/[0-9.]+px/,(h/2.3)+'px');
    lines=wrapCanvasText(ctx,text,width);
  }
  const count=Math.min(2,lines.length);
  for(let i=0;i<count;i++){
    const line=lines[i]+(i===1&&lines.length>2?'…':'');
    ctx.fillText(line,x+w/2,y+(i+.5)*h/count,width);
  }
}
function exportRank(ctx,rank,x,y,w){
  if(!rank)return;
  ctx.save();
  const size=Math.max(6,Math.round(w*.10)),label='#'+rank;
  ctx.font='bold '+size+'px Arial';ctx.textBaseline='top';ctx.textAlign='left';
  ctx.fillStyle='rgba(0,0,0,.78)';ctx.fillRect(x+1,y+1,ctx.measureText(label).width+6,size+4);
  ctx.fillStyle='#fff';ctx.fillText(label,x+4,y+3);ctx.restore();
}
function drawCardExport(ctx,c,img,x,y,w,h,opt){
  ctx.save(); ctx.fillStyle='#20232b';ctx.fillRect(x,y,w,h);
  if(c.embeddedLabels){ drawContain(ctx,img,x,y,w,h); exportRank(ctx,opt.ranks?.get(c.id),x,y+Math.round(.19*h),w); ctx.restore(); return; }
  const topH=opt.franchises?Math.min(Math.floor(h*.25),Math.max(9,Math.round(h*.13))):0;
  const bottomH=opt.names?Math.min(Math.floor(h*.28),Math.max(10,Math.round(h*.16))):0;
  const imageY=y+topH, imageH=h-topH-bottomH;
  drawCover(ctx,img,x,imageY,w,imageH);
  exportRank(ctx,opt.ranks?.get(c.id),x,imageY,w);
  ctx.fillStyle='#0c0d10';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
  if(topH){ctx.fillStyle='#101114';ctx.fillRect(x,y,w,topH);ctx.fillStyle='#fff';ctx.font=`600 ${Math.max(5,Math.round(w*.075))}px Arial`;const text=c.franchise||c.category||'Unknown';drawExportLabel(ctx,text,x,y,w,topH);}
  if(bottomH){ctx.fillStyle='#101114';ctx.fillRect(x,y+h-bottomH,w,bottomH);ctx.fillStyle='#fff';ctx.font=`700 ${Math.max(5,Math.round(w*.08))}px Arial`;const text=c.name||(c.groupIndex?`Unknown #${c.groupIndex}`:'Unknown');drawExportLabel(ctx,text,x,y+h-bottomH,w,bottomH);}
  ctx.restore();
}
// Draw a row of cards at a time; the PNG path never allocates a mega-canvas.
function ftExportLabel(ctx,layout,row,opt){
  if(!layout.labelW)return;
  const {tier,y,height}=row,w=layout.labelW;
  ctx.fillStyle=opt.tierColors?tier.color:'#252831';ctx.fillRect(0,y,w,height);
  const count=opt.tierCount?row.ids.length.toLocaleString():'';
  const top=opt.tierTop?row.topText:'';
  const hasFooter=!!(count||top),inset=Math.max(4,Math.round(w*.035));
  const pillH=hasFooter?Math.min(Math.round(height*.35),Math.max(18,Math.round(w*.10))):0;
  const footerH=hasFooter?pillH+inset*2:0;
  const ink=opt.tierColors?'#151515':'#fff';
  ctx.save();ctx.beginPath();ctx.rect(0,y,w,height);ctx.clip();
  if(opt.tierTitles){
    const available=Math.max(1,height-footerH-inset*2);
    let fs=Math.max(10,Math.round(w*.09)),lines=[],lh=0;
    for(;fs>=6;fs--){ctx.font=`700 ${fs}px Arial`;lines=wrapCanvasText(ctx,tier.name,w-inset*2);lh=fs*1.15;if(lines.length*lh<=available)break;}
    ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
    const maxLines=Math.max(1,Math.floor(available/Math.max(1,lh)));
    if(lines.length>maxLines){lines=lines.slice(0,maxLines);lines[maxLines-1]+='…';}
    lines.forEach((line,i)=>ctx.fillText(line,w/2,y+inset+available/2+(i-(lines.length-1)/2)*lh,w-inset*2));
  }
  if(hasFooter){
    const cy=y+height-inset-pillH,usable=w-2*inset;
    function pill(text,x,pw){
      if(!text)return;ctx.fillStyle=opt.tierColors?'rgba(255,255,255,.42)':'#414651';
      ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(x,cy,pw,pillH,Math.min(pillH/2,9));else ctx.rect(x,cy,pw,pillH);ctx.fill();
      ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`700 ${Math.max(7,Math.min(Math.round(w*.068),pillH-4))}px Arial`;ctx.fillText(text,x+pw/2,cy+pillH/2,pw-4);
    }
    if(count&&top){const cw=Math.floor((usable-inset)*.34);pill(count,inset,cw);pill(top,inset+cw+inset,usable-cw-inset);}
    else if(count)pill(count,inset,Math.floor(usable*.42));
    else pill(top,inset,usable);
  }
  ctx.restore();
}
async function ftExportBands(layout,opt,onBand,onProgress){
  let done=0,missing=0;const total=layout.rows.reduce((n,r)=>n+r.ids.length,0);
  const canvas=document.createElement('canvas');canvas.width=layout.width;
  for(let r=0;r<layout.rows.length;r++){
    const row=layout.rows[r], count=Math.max(1,Math.ceil(row.ids.length/layout.cols));
    for(let k=0;k<count;k++){
      const offset=k*(layout.cardH+layout.gap), bandY=row.y+offset;
      const contentH=row.ids.length?layout.cardH:row.height;
      const after=(k+1<count||r+1<layout.rows.length)?layout.gap:0;
      canvas.height=contentH+after;
      const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
      if(!ctx)throw new Error('No se pudo crear el lienzo de exportación');
      ctx.fillStyle='#0e0f12';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.save();ctx.beginPath();ctx.rect(0,0,canvas.width,contentH+(k+1<count?after:0));ctx.clip();ctx.translate(0,-bandY);
      ftExportLabel(ctx,layout,row,opt);
      const ids=row.ids.slice(k*layout.cols,(k+1)*layout.cols);
      for(let j=0;j<ids.length;j++){
        const c=state.characterMap.get(ids[j]);const x=ftExportCardX(layout,j),cw=ftExportCardWidth(layout,j);
        try{if(!c)throw new Error('ID ausente');const img=await loadImage(mediaUrl(c));drawCardExport(ctx,c,img,x,bandY,cw,layout.cardH,opt);}catch{missing++;ctx.fillStyle='#331f25';ctx.fillRect(x,bandY,cw,layout.cardH);ctx.fillStyle='#fff';ctx.font='12px Arial';ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText('Imagen faltante',x+5,bandY+5,Math.max(1,cw-10));}
        done++;
      }
      ctx.restore();await onBand(canvas,bandY,ctx);onProgress(done,total);await nextFrame();
    }
  }
  if(done!==total)throw new Error('Conteo de personajes incompleto');
  canvas.width=canvas.height=1;
  return {done,total,missing};
}
const ftExportCrcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function ftExportChunk(type,data){
  const tag=new TextEncoder().encode(type), result=new Uint8Array(12+data.length), view=new DataView(result.buffer);
  view.setUint32(0,data.length);result.set(tag,4);result.set(data,8);let crc=0xffffffff;
  for(let i=4;i<8+data.length;i++)crc=ftExportCrcTable[(crc^result[i])&255]^(crc>>>8);
  view.setUint32(8+data.length,(crc^0xffffffff)>>>0);return result;
}
async function ftExportPng(layout,opt,onProgress){
  if(typeof CompressionStream==='undefined')throw new Error('PNG gigante requiere un navegador moderno con CompressionStream.');
  const header=new Uint8Array(13), hv=new DataView(header.buffer);hv.setUint32(0,layout.width);hv.setUint32(4,layout.height);header[8]=8;header[9]=6;
  const parts=[Uint8Array.of(137,80,78,71,13,10,26,10),ftExportChunk('IHDR',header)];
  const stream=new CompressionStream('deflate'), writer=stream.writable.getWriter(), reader=stream.readable.getReader();
  const consume=(async()=>{for(;;){const {value,done}=await reader.read();if(done)break;parts.push(ftExportChunk('IDAT',value));}})();
  // Observe a possible early rejection while the writer is still active.
  consume.catch(()=>{});
  let rowsWritten=0;
  try{
    const result=await ftExportBands(layout,opt,async(canvas,y,ctx)=>{
      if(y!==rowsWritten)throw new Error('Bandas PNG fuera de orden');
      const {width:w,height:h}=canvas, stride=w*4;
      const pixels=ctx.getImageData(0,0,w,h).data;
      // PNG filter 1 (Sub), RGBA 8-bit. Keeps each band memory bounded.
      const raw=new Uint8Array((stride+1)*h);
      for(let yy=0;yy<h;yy++){const p=yy*stride,q=yy*(stride+1);raw[q]=1;for(let x=0;x<stride;x++)raw[q+1+x]=pixels[p+x]-(x>=4?pixels[p+x-4]:0);}
      await writer.write(raw);rowsWritten+=h;
    },onProgress);
    if(rowsWritten!==layout.height)throw new Error('Altura PNG incompleta');
    await writer.close();await consume;parts.push(ftExportChunk('IEND',new Uint8Array()));
    return {blob:new Blob(parts,{type:'image/png'}),...result};
  }catch(e){try{await writer.abort(e);}catch{}try{await consume;}catch{}throw e;}
}
async function ftExportWebp(layout,opt,onProgress,quality){
  const canvas=document.createElement('canvas');canvas.width=layout.width;canvas.height=layout.height;
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('No se pudo crear el lienzo WebP');
  const result=await ftExportBands(layout,opt,async(band,y)=>{ctx.drawImage(band,0,y);},onProgress);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo codificar WebP; prueba PNG')), 'image/webp',quality));
  if(blob.type!=='image/webp')throw new Error('El navegador no produjo WebP; selecciona PNG.');
  canvas.width=canvas.height=1;
  return {blob,...result};
}
// Conservative application budget for a single WebP canvas, separate from the format limit.
const FT_WEBP_DIM=16383, FT_WEBP_AREA=64_000_000;
let ftExportBusy=false, ftExportUrls=[];
function ftClearExportLinks(){for(const url of ftExportUrls)URL.revokeObjectURL(url);ftExportUrls=[];$('#exportDownloads')?.replaceChildren();}
function ftExportInputs(){
  const tiers=selectedExportTiers(),format=$('#exportFormat').value;
  const width=Math.round(clamp(($('#exportWidthPreset').value==='custom'?Number($('#exportCustomWidth').value):Number($('#exportWidthPreset').value))||2560,800,8000));
  const opt={names:$('#exportNames').checked,franchises:$('#exportFranchises').checked,tierTitles:$('#exportTierTitles').checked,tierColors:$('#exportTierColors').checked,skipEmpty:$('#exportSkipEmpty').checked,tierCount:$('#exportTierCount').checked,tierTop:$('#exportTierTop').checked,columns:Number($('#exportColumns').value),crop:$('#exportCrop').checked};
  return {format,opt,layout:calcExportLayout(width,tiers,opt),split:$('#exportSplit').checked,quality:Number($('#exportQuality').value)/100};
}
function ftWebpIssues(l){const issues=[];if(l.width>FT_WEBP_DIM||l.height>FT_WEBP_DIM)issues.push('supera 16,383 px por dimensión (límite de WebP)');if(l.width*l.height>FT_WEBP_AREA)issues.push('supera el presupuesto preventivo de 64 MP de esta aplicación');return issues;}
// r5: pack complete tiers in order. No tier can span two files.
function ftSplitExport(l){
  const parts=[];let rows=[],height=0,right=0;
  function rowWidth(r){return l.crop?ftExportRowWidth(l,r):l.requestedWidth;}
  function finish(){if(!rows.length)return;parts.push({...l,width:right,height,rows});rows=[];height=0;right=0;}
  for(const row of l.rows){
    const w=rowWidth(row);
    if(ftWebpIssues({width:w,height:row.height}).length)throw new Error(`El tier «${row.tier.name}» no cabe completo en WebP (${w.toLocaleString()} × ${row.height.toLocaleString()} px). Usa PNG completo, reduce el ancho, aumenta las columnas o exporta una selección distinta. No se cortará el tier.`);
    let y=height+(rows.length?l.gap:0);
    if(rows.length&&ftWebpIssues({width:Math.max(right,w),height:y+row.height}).length){finish();y=0;}
    rows.push({...row,y});height=y+row.height;right=Math.max(right,w);
  }
  finish();return parts;
}
function ftPreviewExport(){
  if(ftExportBusy)return;
  const {format,layout,split}=ftExportInputs(),p=$('#exportPreview'),warn=$('#exportWarning'),btn=$('#runExportBtn'),detail=$('#exportPartPlan');
  const tooSmall=layout.cardW<32;
  const valid=layout.width>0&&layout.height>0,n=layout.rows.reduce((sum,r)=>sum+r.ids.length,0);
  p.textContent=valid?`Ancho solicitado: ${layout.requestedWidth.toLocaleString()} px · ${layout.cols} por fila · Tamaño real: ${layout.width.toLocaleString()} × ${layout.height.toLocaleString()} px · ${n.toLocaleString()} personajes · ${(layout.width*layout.height/1e6).toFixed(1)} MP`:'Selecciona al menos un tier con contenido exportable.';
  const issues=valid&&format==='webp'?ftWebpIssues(layout):[];
  $('#exportSplitWrap').hidden=format!=='webp';
  let blocked=false,warning=issues.length?`WebP: ${issues.join('; ')}. Selecciona PNG para una sola imagen completa o activa “Dividir WebP por tiers completos”.`:'';
  detail.replaceChildren();detail.hidden=true;
  if(valid&&format==='webp'&&split){
    try{const parts=ftSplitExport(layout);p.textContent+=` · ${parts.length} parte(s)`;
      for(let i=0;i<parts.length;i++){const part=parts[i],line=document.createElement('div'),first=part.rows[0].tier.name,last=part.rows.at(-1).tier.name,count=part.rows.reduce((sum,r)=>sum+r.ids.length,0);line.textContent=`Parte ${i+1}: ${first}${first!==last?' → '+last:''} · ${part.width.toLocaleString()} × ${part.height.toLocaleString()} px · ${count.toLocaleString()} personajes`;detail.append(line);}
      detail.hidden=false;if(issues.length)warning='La imagen completa supera los límites de WebP. Se exportará por tiers completos según el plan de partes.';
    }catch(e){blocked=true;warning=e.message;}
  }
  if(tooSmall){blocked=true;warning='Tarjetas demasiado estrechas (menos de 32 px). Aumenta el ancho o reduce las columnas.';}
  warn.hidden=!warning;warn.textContent=warning;
  $('#exportUsePng').hidden=format!=='webp'||tooSmall||(!issues.length&&!blocked);btn.disabled=!valid||blocked||(issues.length>0&&!split);
}
function ftAddExportLink(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);ftExportUrls.push(a.href);a.download=name;a.textContent=`Descargar ${name} (${(blob.size/1048576).toFixed(1)} MB)`;a.style.display='block';$('#exportDownloads').append(a);return a;}
async function runExportImage(){
  if(ftExportBusy)return;const {format,opt,layout,split,quality}=ftExportInputs();
  if(ft040ShowPositions())opt.ranks=displayRankMap();
  const status=$('#exportStatus');status.hidden=false;
  if(!layout.width||!layout.height){status.textContent='No hay contenido para exportar.';return;}
  if(layout.cardW<32){status.textContent='Aumenta el ancho o reduce las columnas (mínimo 32 px por tarjeta).';return;}
  if(format==='webp'&&ftWebpIssues(layout).length&&!split){ftPreviewExport();status.textContent='Selecciona PNG o divide WebP antes de continuar.';return;}
  ftClearExportLinks();ftExportBusy=true;$('#runExportBtn').disabled=true;
  const controls=$$('#exportImageForm input, #exportImageForm select, #exportImageForm button').filter(x=>x.id!=='runExportBtn');const disabled=controls.map(x=>x.disabled);controls.forEach(x=>x.disabled=true);
  try{
    const parts=format==='webp'&&split?ftSplitExport(layout):[layout];
    if(format==='webp'&&parts.some(l=>ftWebpIssues(l).length))throw new Error('Una parte supera el límite de WebP.');
    const expected=layout.rows.reduce((n,r)=>n+r.ids.length,0);let done=0,missing=0,bytes=0;const results=[];
    for(let i=0;i<parts.length;i++){
      const l=parts[i];status.textContent=`Preparando ${format.toUpperCase()} ${i+1}/${parts.length}: ${l.width} × ${l.height} px…`;await nextFrame();
      const progress=(n,total)=>{status.textContent=`Parte ${i+1}/${parts.length} · Renderizando ${(done+n).toLocaleString()} / ${expected.toLocaleString()} personajes…`;};
      const result=format==='webp'?await ftExportWebp(l,opt,progress,quality):await ftExportPng(l,opt,progress);
      done+=result.done;missing+=result.missing;bytes+=result.blob.size;results.push(result.blob);
    }
    if(done!==expected)throw new Error('Conteo de personajes incompleto; no se descargará.');
    const base=`furry-tierlist_${new Date().toISOString().slice(0,10)}`;
    const links=results.map((blob,i)=>ftAddExportLink(blob,`${base}${parts.length>1?`_parte-${String(i+1).padStart(2,'0')}-de-${parts.length}`:''}.${format}`));
    if(links.length===1)links[0].click();
    status.textContent=`Listo: ${done.toLocaleString()} / ${expected.toLocaleString()} personajes · ${parts.length} imagen(es) · ${(bytes/1048576).toFixed(1)} MB`+(missing?` · ${missing} imágenes faltantes (marcadas en la exportación)`:'')+(links.length>1?' · Descarga cada parte mediante los enlaces.':'');
    toast(missing?'Exportado con imágenes faltantes':'Exportación completa');
  }catch(e){console.error(e);status.textContent='Error: '+e.message+' · Prueba PNG, WebP dividido o menos tiers.';toast('No se pudo exportar la imagen');}
  finally{ftExportBusy=false;controls.forEach((x,i)=>x.disabled=disabled[i]);ftPreviewExport();}
}

