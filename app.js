(() => {
"use strict";
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const W = 1000, H = 700;
const palettes = {
  neon: ["#ff4fd8","#55f6d2","#ffd166","#7b7dff","#ff6b6b","#b5ff5c","#55b8ff"],
  primary: ["#ff595e","#ffca3a","#8ac926","#1982c4","#6a4c93"],
  earth: ["#d08c60","#f2cc8f","#81b29a","#e07a5f","#6d597a","#b56576"],
  mono: ["#f4f4f5","#c4c8d5","#9298aa","#6c7385","#d9dce5"],
  random: []
};
const typeNames = {circle:"Círculo",ellipse:"Elipse",rect:"Rectángulo",triangle:"Triángulo",polygon:"Polígono irregular",line:"Línea",arc:"Arco",path:"Trazo libre"};
const tips = [
  "Busca una silueta interesante antes de añadir detalles. El azar es el punto de partida, no el resultado final.",
  "Combina una forma dominante con varias formas secundarias para crear jerarquía visual.",
  "Prueba una paleta limitada de tres colores para unificar una propuesta compleja.",
  "Las formas grandes suelen comunicar masa y función; las pequeñas pueden sugerir mecanismos o detalles.",
  "Gira algunas figuras y deja otras estables: el contraste entre direcciones genera ritmo.",
  "Al diseñar un prop, piensa primero en su uso, escala y modo de manipulación.",
  "Prueba la silueta en negro. Si se reconoce sin color ni detalles, la estructura funciona.",
  "Conserva las composiciones prometedoras antes de experimentar con nuevas variaciones."
];
let shapes = [], selectedId = null, nextId = 1, seed = 0, saved = [], undoStack = [], redoStack = [], tool = "select", drag = null, drawStart = null, silhouetteMode = false;
const mirror = {x:false, y:false};
let picked = new Set(), multi = false, refData = "";
const unit = s => s.grp ? shapes.filter(o=>o.grp===s.grp) : [s];
function selection(){const s=shapes.find(o=>o.id===selectedId);return !s?[]:picked.has(s.id)?shapes.filter(o=>picked.has(o.id)):[s];}
const withMirrors = list => [...new Set(list.flatMap(s=>group(s)))];
const maxId = () => Math.max(0,...shapes.map(s=>Math.max(s.id,s.gid||0,s.grp||0)));
const group = s => s.gid ? shapes.filter(o=>o.gid===s.gid) : [s];
const svg = $("artboard"), layer = $("shapesLayer");
const random = () => Math.random();
const rand = (min,max) => min + random()*(max-min);
const pick = arr => arr[Math.floor(random()*arr.length)];
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
function getPalette() {
  const p = $("palette").value;
  return palettes[p] && palettes[p].length ? palettes[p] : Array.from({length:12},()=>`hsl(${Math.floor(random()*360)} 90% 65%)`);
}
function getColor() { return pick(getPalette()); }
function randomType(mode) {
  const sets = {
    props:["rect","circle","ellipse","polygon","polygon","triangle","line","arc"],
    characters:["circle","ellipse","polygon","triangle","rect","arc"],
    architecture:["rect","rect","polygon","triangle","line","arc"],
    free:["circle","ellipse","rect","triangle","polygon","line","arc"]
  };
  return pick(sets[mode] || sets.free);
}
function makeShape(type, x, y, opts={}) {
  return {id:nextId++,type,x,y,scale:opts.scale ?? rand(.55,1.55),rotation:opts.rotation ?? rand(0,360),
    color:opts.color || getColor(),opacity:opts.opacity ?? 1,stroke:opts.stroke ?? Number($("strokeWidth").value),
    rx:opts.rx ?? rand(16,65),ry:opts.ry ?? rand(13,52),sides:opts.sides ?? Math.floor(rand(4,8)),
    irregularity:opts.irregularity ?? Number($("irregularity").value)/100, fill:opts.fill ?? $("fillShapes").checked, locked:opts.locked ?? false};
}
// Las copias reflejadas comparten gid; fx/fy indican hacia qué lado mira cada una.
function mirrored(s, ax, ay) {
  if (ax && Math.abs(s.x-W/2)<8 && ["circle","ellipse","rect","triangle","arc"].includes(s.type)) { s.x=W/2; s.rotation=0; ax=false; }
  if (ay && Math.abs(s.y-H/2)<8 && ["circle","ellipse","rect"].includes(s.type)) { s.y=H/2; s.rotation=0; ay=false; }
  const out=[s];
  if (ax||ay) { s.gid=s.id; s.js=s.id; }
  if (ax) out.push({...s,id:nextId++,x:W-s.x,fx:-1});
  if (ay) out.slice().forEach(o=>out.push({...o,id:nextId++,y:H-o.y,fy:-1}));
  return out;
}
function sync(s) {
  group(s).forEach(o=>{ if(o===s)return;
    const {id,fx,fy}=o, flipX=(fx||1)!==(s.fx||1), flipY=(fy||1)!==(s.fy||1);
    Object.assign(o,s,{id,fx,fy,x:flipX?W-s.x:s.x,y:flipY?H-s.y:s.y});
  });
}
const symAxes = () => { const v=$("symmetry").value; return [v==="horizontal"||v==="both", v==="vertical"||v==="both"]; };
function generate() {
  pushUndo(); shapes=[]; selectedId=null; nextId=1;
  const count=Number($("shapeCount").value), mode=$("mode").value, overlap=Number($("overlap").value)/100;
  const spread = 1 - overlap*.77;
  const cx = mode==="props" ? 500 : 500, cy=mode==="architecture"?390:350;
  const sx = 90 + spread*360, sy = 75 + spread*260;
  for(let i=0;shapes.length<count;i++){
    const type=randomType(mode);
    let x=clamp(cx+rand(-sx,sx),35,W-35), y=clamp(cy+rand(-sy,sy),35,H-35);
    if(mode==="characters" && random()<.55){x=clamp(cx+rand(-190,190),35,W-35);y=clamp(cy+rand(-245,245),35,H-35);}
    if(mode==="architecture" && random()<.65){x=clamp(cx+rand(-350,350),35,W-35);y=clamp(cy+rand(-220,220),35,H-35);}
    const s=makeShape(type,x,y);
    if($("symmetry").value==="radial"){
      const angle=(i/count)*Math.PI*2;
      const r=rand(65,Math.min(260,180+spread*90));
      s.x=clamp(cx+Math.cos(angle)*r,35,W-35);s.y=clamp(cy+Math.sin(angle)*r,35,H-35);
      s.rotation=(angle*180/Math.PI+rand(-40,40)+360)%360;
    }
    shapes.push(...mirrored(s,...symAxes()));
  }
  seed=Math.floor(random()*900000+100000);
  $("seedLabel").textContent="Semilla: "+seed;
  render(); updateStatus(); updateSelection();
}
function regenerateUnlocked() {
  if (!shapes.length) { generate(); return; }
  pushUndo();
  const locked = shapes.filter(s => s.locked);
  const target = Math.max(Number($("shapeCount").value), locked.length);
  shapes = locked.slice();
  const count = Math.max(0, target - locked.length);
  const mode = $("mode").value, overlap = Number($("overlap").value)/100;
  const spread = 1 - overlap*.77;
  const cx = 500, cy = mode === "architecture" ? 390 : 350;
  const sx = 90 + spread*360, sy = 75 + spread*260;
  for (let i=0; shapes.length<target; i++) {
    const type = randomType(mode);
    let x = clamp(cx + rand(-sx,sx),35,W-35), y = clamp(cy + rand(-sy,sy),35,H-35);
    if (mode === "characters" && random()<.55) { x=clamp(cx+rand(-190,190),35,W-35); y=clamp(cy+rand(-245,245),35,H-35); }
    if (mode === "architecture" && random()<.65) { x=clamp(cx+rand(-350,350),35,W-35); y=clamp(cy+rand(-220,220),35,H-35); }
    const sh = makeShape(type,x,y);
    if ($("symmetry").value === "radial") {
      const angle=(i/Math.max(1,count))*Math.PI*2, r=rand(65,Math.min(260,180+spread*90));
      sh.x=clamp(cx+Math.cos(angle)*r,35,W-35); sh.y=clamp(cy+Math.sin(angle)*r,35,H-35);
      sh.rotation=(angle*180/Math.PI+rand(-40,40)+360)%360;
    }
    shapes.push(...mirrored(sh,...symAxes()));
  }
  selectedId = locked.some(s=>s.id===selectedId) ? selectedId : null;
  seed = Math.floor(random()*900000+100000);
  $("seedLabel").textContent = "Semilla: "+seed;
  render(); updateStatus(); updateSelection();
}
function shapeMarkup(s) {
  const silhouetteColor = "#17191d";
  const silhouette = silhouetteMode;
  const common=`fill="${silhouette?(s.type==="line"||s.type==="arc"?"none":silhouetteColor):(s.fill?s.color+"2b":"none")}" stroke="${silhouette?silhouetteColor:s.color}" stroke-width="${silhouette?Math.max(7,s.stroke):s.stroke}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" class="shape-outline"`;
  let inner="";
  switch(s.type){
    case "path": {
      const d="M "+s.pts.map(p=>p.join(" ")).join(" L ")+(s.closed?" Z":"");
      const fill=silhouette?(s.closed||s.solid?silhouetteColor:"none"):(s.fill&&(s.closed||s.solid)?s.color+"2b":"none");
      inner=`<path d="${d}" ${common.replace(/fill="[^"]*"/,`fill="${fill}"`)}/>`; break;
    }
    case "circle": inner=`<circle cx="0" cy="0" r="${s.rx}" ${common}/>`; break;
    case "ellipse": inner=`<ellipse cx="0" cy="0" rx="${s.rx}" ry="${s.ry}" ${common}/>`; break;
    case "rect": inner=`<rect x="${-s.rx}" y="${-s.ry}" width="${s.rx*2}" height="${s.ry*2}" rx="${s.irregularity*8}" ${common}/>`; break;
    case "triangle": inner=`<polygon points="0,${-s.ry*1.2} ${s.rx},${s.ry} ${-s.rx},${s.ry}" ${common}/>`; break;
    case "polygon": {
      let pts=[];
      for(let i=0;i<s.sides;i++){const a=(i/s.sides)*Math.PI*2-Math.PI/2;const jitter=1+(randomSeeded((s.js??s.id)*100+i)-.5)*s.irregularity;pts.push(`${Math.cos(a)*s.rx*jitter},${Math.sin(a)*s.ry*jitter}`);}
      inner=`<polygon points="${pts.join(" ")}" ${common}/>`;break;
    }
    case "line": inner=`<path d="M ${-s.rx} ${-s.ry*.35} Q 0 ${s.ry*.4} ${s.rx} ${s.ry*.2}" fill="none" stroke="${silhouette?silhouetteColor:s.color}" stroke-width="${silhouette?Math.max(7,s.stroke):s.stroke}" stroke-linecap="round" vector-effect="non-scaling-stroke" class="shape-outline"/>`;break;
    case "arc": inner=`<path d="M ${-s.rx} 0 A ${s.rx} ${s.ry} 0 0 1 ${s.rx} 0" fill="none" stroke="${silhouette?silhouetteColor:s.color}" stroke-width="${silhouette?Math.max(7,s.stroke):s.stroke}" stroke-linecap="round" vector-effect="non-scaling-stroke" class="shape-outline"/>`;break;
  }
  return inner;
}
function randomSeeded(n){let x=Math.sin(n*12.9898+78.233)*43758.5453;return x-Math.floor(x);}
function render() {
  layer.innerHTML="";
  const sel=new Set(selection().map(s=>s.id));
  $("refImg").style.display=refData&&!silhouetteMode?"":"none";
  svg.classList.toggle("silhouette-mode", silhouetteMode);
  const bg=$("background").value;
  $("canvasBg").setAttribute("fill",silhouetteMode?"#f4f1e9":bg==="light"?"#f5f3ee":bg==="transparent"?"none":"#11131a");
  $("gridBg").setAttribute("opacity",silhouetteMode?"0":bg==="light"?".25":bg==="transparent"?"0":".55");
  $("silhouetteBtn").classList.toggle("active",silhouetteMode);
  $("silhouetteBtn").setAttribute("aria-pressed",String(silhouetteMode));
  $("silhouetteBtn").textContent=silhouetteMode?"◉ Silueta activada":"◐ Vista de silueta";
  $("statusText").textContent=silhouetteMode?`${shapes.length} figuras · Vista de silueta`:`${shapes.length} figuras · ${$("mode").selectedOptions[0].text.split(",")[0]}`;
  for(const s of shapes){
    const g=document.createElementNS(NS,"g");
    g.setAttribute("transform",`translate(${s.x} ${s.y}) scale(${s.fx||1} ${s.fy||1}) rotate(${s.rotation}) scale(${s.scale})`);
    g.setAttribute("opacity",s.opacity);
    g.setAttribute("data-id",s.id);
    g.setAttribute("class","shape"+(sel.has(s.id)?" selected":"")+(s.locked?" locked":""));
    g.innerHTML=shapeMarkup(s);
    if(s.id===selectedId && !silhouetteMode){
      const b=document.createElementNS(NS,"circle");b.setAttribute("cx","0");b.setAttribute("cy","0");b.setAttribute("r",Math.max(s.rx,s.ry)+9);b.setAttribute("fill","none");b.setAttribute("stroke","#ffffff77");b.setAttribute("stroke-width","1");b.setAttribute("stroke-dasharray","4 4");b.setAttribute("vector-effect","non-scaling-stroke");g.appendChild(b);
    }
    if(s.locked && !silhouetteMode){
      const badge=document.createElementNS(NS,"g");badge.setAttribute("class","lock-indicator");badge.setAttribute("transform",`translate(${Math.max(-s.rx,s.rx*.55)} ${-Math.max(s.ry,s.rx)*.75})`);badge.setAttribute("pointer-events","none");
      const dot=document.createElementNS(NS,"circle");dot.setAttribute("r","9");dot.setAttribute("fill","#171b24");dot.setAttribute("stroke",s.color);dot.setAttribute("stroke-width","1.5");
      const lock=document.createElementNS(NS,"path");lock.setAttribute("d","M -3 -1 V -3 A 3 3 0 0 1 3 -3 V -1 M -4 -1 H 4 V 4 H -4 Z");lock.setAttribute("fill","none");lock.setAttribute("stroke",s.color);lock.setAttribute("stroke-width","1.2");
      badge.append(dot,lock);g.appendChild(badge);
    }
    layer.appendChild(g);
  }
  $("emptyState").classList.toggle("hidden",shapes.length>0||tool==="draw"||tool==="pen"||mirror.x||mirror.y);
  drawOverlay();
}
function drawOverlay(preview="") {
  const line=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2fbf86" stroke-width="1.5" stroke-dasharray="8 6" vector-effect="non-scaling-stroke"/>`;
  $("overlay").innerHTML=(mirror.x?line(W/2,0,W/2,H):"")+(mirror.y?line(0,H/2,W,H/2):"")+preview;
}
function snapshot(){return JSON.stringify({shapes,selectedId,nextId});}
function restoreSnapshot(data){const prev=JSON.parse(data);shapes=prev.shapes;selectedId=prev.selectedId;nextId=prev.nextId;render();updateSelection();updateStatus();}
function pushUndo(){undoStack.push(snapshot());if(undoStack.length>50)undoStack.shift();redoStack=[];}
function undo(){if(!undoStack.length)return;redoStack.push(snapshot());restoreSnapshot(undoStack.pop());}
function redo(){if(!redoStack.length)return;undoStack.push(snapshot());restoreSnapshot(redoStack.pop());}
function updateStatus(){$("statusText").textContent=silhouetteMode?`${shapes.length} figuras · Vista de silueta`:`${shapes.length} figuras · ${$("mode").selectedOptions[0].text.split(",")[0]}`;}
function updateSelection(){
  const s=shapes.find(x=>x.id===selectedId);
  $("noSelection").classList.toggle("hidden",!!s);$("selectionControls").classList.toggle("hidden",!s);
  if(!s)return;
  $("selectedName").textContent=typeNames[s.type]||s.type;$("selectedId").textContent=`Figura #${String(s.id).padStart(2,"0")}`;
  $("selectedSwatch").style.background=s.color;$("shapeType").value=s.type;$("shapeColor").value=toHex(s.color);$("colorHex").textContent=toHex(s.color).toUpperCase();
  $("shapeSize").value=Math.round(s.scale*100);$("shapeSizeOut").textContent=Math.round(s.scale*100)+"%";
  const n=selection().length;if(n>1){$("selectedName").textContent=`${n} figuras`;$("selectedId").textContent="Los ajustes afectan a la última pulsada";}
  $("lockSelectedBtn").textContent=s.locked?"▣ Desbloquear figura":"▣ Bloquear figura";$("lockSelectedBtn").classList.toggle("active",s.locked);
  $("shapeRotation").value=Math.round(s.rotation)%360;$("shapeRotationOut").textContent=Math.round(s.rotation)+"°";
  $("shapeOpacity").value=Math.round(s.opacity*100);$("shapeOpacityOut").textContent=Math.round(s.opacity*100)+"%";
}
function toHex(color){if(color.startsWith("#"))return color.length===4?"#"+[...color.slice(1)].map(c=>c+c).join(""):color;return "#ff4fd8";}
function selected(){return shapes.find(x=>x.id===selectedId);}
let editing=false;
document.addEventListener("change",()=>editing=false);
function updateSelected(fn){const s=selected();if(!s)return;if(!editing){pushUndo();editing=true;}fn(s);sync(s);render();updateSelection();}
function pointFromEvent(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const m=svg.getScreenCTM();if(!m)return{x:0,y:0};const q=p.matrixTransform(m.inverse());return{x:q.x,y:q.y};}
// Ajusta al eje los puntos cercanos para que las dos mitades encajen.
function snap(p){return {x:mirror.x&&Math.abs(p.x-W/2)<10?W/2:clamp(p.x,0,W),y:mirror.y&&Math.abs(p.y-H/2)<10?H/2:clamp(p.y,0,H)};}
function buildDraft(end){
  if(drawStart.pts){
    const pts=drawStart.pts; if(pts.length<2)return null;
    const xs=pts.map(p=>p.x), ys=pts.map(p=>p.y);
    const x=(Math.min(...xs)+Math.max(...xs))/2, y=(Math.min(...ys)+Math.max(...ys))/2;
    const a=pts[0], b=pts[pts.length-1];
    const s=makeShape("path",x,y,{scale:1,rotation:0,color:drawStart.color,rx:Math.max(12,(Math.max(...xs)-x)),ry:Math.max(12,(Math.max(...ys)-y))});
    s.pts=pts.map(p=>[+(p.x-x).toFixed(1),+(p.y-y).toFixed(1)]);
    s.closed=pts.length>5&&Math.hypot(a.x-b.x,a.y-b.y)<18;
    s.solid=(mirror.x&&a.x===W/2&&b.x===W/2)||(mirror.y&&a.y===H/2&&b.y===H/2);
    return s;
  }
  const o=drawStart, type=$("drawType").value;
  let rx=Math.abs(end.x-o.x)/2, ry=Math.abs(end.y-o.y)/2;
  if(rx<3&&ry<3)return null;
  if(type==="circle")rx=ry=Math.max(rx,ry);
  return makeShape(type,(o.x+end.x)/2,(o.y+end.y)/2,{scale:1,rotation:0,irregularity:type==="polygon"?0:undefined,sides:6,color:o.color,rx:Math.max(4,rx),ry:Math.max(4,ry)});
}
svg.addEventListener("pointerdown",e=>{
  if(!e.isPrimary||e.button>0)return;
  const p=pointFromEvent(e), g=e.target.closest(".shape");
  if(tool==="draw"||tool==="pen"){
    drawStart={...snap(p),color:getColor()}; if(tool==="pen")drawStart.pts=[snap(p)];
    svg.setPointerCapture(e.pointerId);return;
  }
  const adding=multi||e.shiftKey||e.ctrlKey||e.metaKey;
  if(!g){if(!adding){selectedId=null;picked.clear();}render();updateSelection();return;}
  const id=Number(g.getAttribute("data-id")), hit=shapes.find(s=>s.id===id);
  if(tool==="delete"){removeShapes(unit(hit));return;}
  let ids=new Set(selection().map(s=>s.id));
  if(adding&&ids.has(id)){unit(hit).forEach(s=>ids.delete(s.id));picked=ids;selectedId=[...ids].pop()??null;render();updateSelection();return;}
  if(!ids.has(id)){if(!adding)ids=new Set();unit(hit).forEach(s=>ids.add(s.id));}
  picked=ids;selectedId=id;
  if(!hit.locked){
    // La figura pulsada y las de su mismo lado mandan; sus reflejos las siguen.
    const side=s=>Number((s.fx||1)===(hit.fx||1))+Number((s.fy||1)===(hit.fy||1))+(s===hit?3:0), done=new Set(), items=[];
    selection().sort((a,b)=>side(b)-side(a)).forEach(s=>{const k=s.gid||s.id;if(!s.locked&&!done.has(k)){done.add(k);items.push({id:s.id,x:s.x,y:s.y});}});
    drag={start:p,items,before:snapshot()};svg.setPointerCapture(e.pointerId);
  }
  render();updateSelection();
});
svg.addEventListener("pointermove",e=>{
  if(!e.isPrimary)return;
  const p=pointFromEvent(e);
  if(drag){
    const dx=p.x-drag.start.x, dy=p.y-drag.start.y;
    if(drag.before){if(Math.hypot(dx,dy)<2)return;undoStack.push(drag.before);if(undoStack.length>50)undoStack.shift();redoStack=[];drag.before=null;}
    drag.items.forEach(i=>{const s=shapes.find(o=>o.id===i.id);if(!s)return;s.x=clamp(i.x+dx,0,W);s.y=clamp(i.y+dy,0,H);sync(s);});render();
  }else if(drawStart){
    const q=snap(p);
    if(drawStart.pts){const l=drawStart.pts[drawStart.pts.length-1];if(Math.hypot(q.x-l.x,q.y-l.y)<3)return;drawStart.pts.push(q);}
    const keep=nextId, s=buildDraft(q); if(!s)return;
    const html=mirrored(s,mirror.x,mirror.y).map(m=>`<g transform="translate(${m.x} ${m.y}) scale(${m.fx||1} ${m.fy||1})">${shapeMarkup(m)}</g>`).join("");
    nextId=keep; drawOverlay(html);
  }
});
svg.addEventListener("pointerup",e=>{
  if(!e.isPrimary)return;
  if(drag){drag=null;updateSelection();}
  if(!drawStart)return;
  const before=snapshot(), keep=nextId, s=buildDraft(snap(pointFromEvent(e)));
  drawStart=null;
  if(!s){nextId=keep;drawOverlay();return;}
  undoStack.push(before);if(undoStack.length>50)undoStack.shift();redoStack=[];
  shapes.push(...mirrored(s,mirror.x,mirror.y));selectedId=null;render();updateSelection();updateStatus();
});
svg.addEventListener("pointercancel",()=>{drag=null;drawStart=null;drawOverlay();});
const toolIds={select:"selectTool",pan:"panTool",pen:"penTool",draw:"drawTool",delete:"deleteTool"};
function setTool(name){tool=name;Object.entries(toolIds).forEach(([k,id])=>{$(id).classList.toggle("active",k===name);$(id).setAttribute("aria-pressed",String(k===name));});svg.style.cursor=name==="draw"||name==="pen"?"crosshair":name==="delete"?"not-allowed":name==="pan"?"grab":"default";render();}
function toggleMirror(k){mirror[k]=!mirror[k];const b=$(k==="x"?"mirrorX":"mirrorY");b.classList.toggle("active",mirror[k]);b.setAttribute("aria-pressed",String(mirror[k]));render();}
$("penTool").onclick=()=>setTool("pen");$("mirrorX").onclick=()=>toggleMirror("x");$("mirrorY").onclick=()=>toggleMirror("y");
$("drawType").onchange=()=>setTool("draw");
document.addEventListener("keydown",e=>{
  if(e.target.matches("input,select,textarea"))return;
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&(k==="z"||k==="y")){e.preventDefault();(k==="y"||e.shiftKey)?redo():undo();}
  else if(e.ctrlKey||e.metaKey||e.altKey)return;
  else if(k==="delete"||k==="backspace")$("deleteSelectedBtn").click();
  else if(k==="v")toggleMirror("x");
  else if(k==="h")toggleMirror("y");
});
$("selectTool").onclick=()=>setTool("select");$("drawTool").onclick=()=>setTool("draw");$("deleteTool").onclick=()=>setTool("delete");
$("newBtn").onclick=generate;$("emptyGenerate").onclick=generate;$("undoBtn").onclick=undo;
$("regenBtn").onclick=regenerateUnlocked;$("redoBtn").onclick=redo;
$("lockSelectedBtn").onclick=()=>{const s=selected();if(!s)return;pushUndo();const v=!s.locked;withMirrors(selection()).forEach(o=>o.locked=v);render();updateSelection();};
$("lockAllBtn").onclick=()=>{if(!shapes.length)return;pushUndo();shapes.forEach(s=>s.locked=true);render();updateSelection();};
$("unlockAllBtn").onclick=()=>{if(!shapes.some(s=>s.locked))return;pushUndo();shapes.forEach(s=>s.locked=false);render();updateSelection();};
$("duplicateBtn").onclick=()=>{
  const s=selected();if(!s)return;pushUndo();
  const list=withMirrors(selection()), ids=new Map();
  const map=k=>k?(ids.has(k)||ids.set(k,nextId++),ids.get(k)):k;
  const copies=list.map(o=>({...structuredClone(o),id:nextId++,gid:map(o.gid),grp:map(o.grp),x:clamp(o.x+28*(o.fx||1),0,W),y:clamp(o.y+24*(o.fy||1),0,H),locked:false}));
  shapes.push(...copies);picked=new Set(copies.map(c=>c.id));selectedId=copies[list.indexOf(s)].id;render();updateSelection();updateStatus();
};
$("clearBtn").onclick=()=>{if(!shapes.length)return;pushUndo();shapes=[];selectedId=null;render();updateSelection();updateStatus();};
$("resetViewBtn").onclick=()=>{svg.setAttribute("viewBox","0 0 1000 700");$("canvasWrap").scrollTop=0;};
$("silhouetteBtn").onclick=()=>{silhouetteMode=!silhouetteMode;render();};
$("shapeType").onchange=e=>{editing=false;updateSelected(s=>s.type=e.target.value);editing=false;};
$("shapeColor").oninput=e=>updateSelected(s=>s.color=e.target.value);
$("randomColor").onclick=()=>{editing=false;updateSelected(s=>s.color=getColor());editing=false;};
$("shapeSize").oninput=e=>{updateSelected(s=>s.scale=Number(e.target.value)/100);$("shapeSizeOut").textContent=e.target.value+"%";};
$("shapeRotation").oninput=e=>{updateSelected(s=>s.rotation=Number(e.target.value));$("shapeRotationOut").textContent=e.target.value+"°";};
$("shapeOpacity").oninput=e=>{updateSelected(s=>s.opacity=Number(e.target.value)/100);$("shapeOpacityOut").textContent=e.target.value+"%";};
function reorder(front){if(!selected())return;pushUndo();const g=withMirrors(selection()),set=shapes.filter(o=>g.includes(o)),rest=shapes.filter(o=>!g.includes(o));shapes=front?[...rest,...set]:[...set,...rest];render();}
$("frontBtn").onclick=()=>reorder(true);$("backBtn").onclick=()=>reorder(false);
function removeShapes(list){if(!list.length)return;pushUndo();const gone=withMirrors(list);shapes=shapes.filter(s=>!gone.includes(s));if(!selected())selectedId=null;render();updateSelection();updateStatus();}
$("deleteSelectedBtn").onclick=()=>removeShapes(selection());
["shapeCount","overlap","strokeWidth","irregularity"].forEach(id=>$(id).addEventListener("input",()=>{
  $("shapeCountOut").textContent=$("shapeCount").value;
  $("overlapOut").textContent=$("overlap").value+"%";
  $("strokeOut").textContent=$("strokeWidth").value+" px";
  $("irregularityOut").textContent=$("irregularity").value+"%";
}));
["palette","background","fillShapes","strokeWidth","irregularity"].forEach(id=>$(id).addEventListener("change",()=>{
  if(shapes.length)pushUndo();
  shapes.filter(s=>!s.locked).forEach(s=>{if(id==="fillShapes")s.fill=$("fillShapes").checked;if(id==="strokeWidth")s.stroke=Number($("strokeWidth").value);if(id==="irregularity")s.irregularity=Number($("irregularity").value)/100;if(id==="palette")s.color=getColor();});
  shapes.forEach(s=>{if(s.gid&&!s.fx&&!s.fy)sync(s);});
  render();updateSelection();
}));
$("mode").onchange=()=>{updateStatus();};
function svgString(transparent=false){
  const clone=svg.cloneNode(true);
  clone.setAttribute("xmlns",NS);clone.setAttribute("width",W);clone.setAttribute("height",H);
  const bg=clone.querySelector("#canvasBg"),grid=clone.querySelector("#gridBg");
  if(transparent && !silhouetteMode){bg.setAttribute("fill","none");grid.setAttribute("opacity","0");}
  // Remove interactive selection marker for clean exports.
  clone.querySelector("#overlay").remove();clone.querySelector("#refImg").remove();clone.setAttribute("viewBox","0 0 1000 700");
  clone.querySelectorAll(".lock-indicator").forEach(n=>n.remove());
  clone.querySelectorAll('.shape.selected circle[stroke-dasharray]').forEach(n=>n.remove());
  clone.querySelectorAll(".shape").forEach(n=>n.classList.remove("selected","locked"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n`+new XMLSerializer().serializeToString(clone);
}
function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$("exportSvgBtn").onclick=()=>download(new Blob([svgString($("background").value==="transparent")],{type:"image/svg+xml;charset=utf-8"}),"forma-lab-composicion.svg");
$("exportPngBtn").onclick=()=>{
  const src=svgString($("background").value==="transparent" && !silhouetteMode);const blob=new Blob([src],{type:"image/svg+xml;charset=utf-8"});const url=URL.createObjectURL(blob);const img=new Image();
  img.onload=()=>{const c=document.createElement("canvas");c.width=2000;c.height=1400;const ctx=c.getContext("2d");if($("background").value==="transparent" && !silhouetteMode){ctx.clearRect(0,0,c.width,c.height);}else{ctx.fillStyle=silhouetteMode?"#f4f1e9":$("background").value==="light"?"#f5f3ee":"#11131a";ctx.fillRect(0,0,c.width,c.height);}ctx.drawImage(img,0,0,c.width,c.height);c.toBlob(png=>{if(png)download(png,"forma-lab-composicion.png");URL.revokeObjectURL(url);},"image/png");};
  img.onerror=()=>{URL.revokeObjectURL(url);alert("No fue posible exportar el PNG. Intenta exportar en SVG.");};img.src=url;
};
function renderPreview(idea){const svgText=idea.svg;return svgText.replace(/<\?xml[^>]*\?>/,"").replace(/width="1000" height="700"/,'width="100%" height="100%"');}
function refreshSaved(){
  try{localStorage.setItem("formaLabIdeas",JSON.stringify(saved));}catch{}
  const wrap=$("savedIdeas");wrap.innerHTML="";
  if(!saved.length){wrap.innerHTML='<p class="muted">Aún no hay ideas guardadas.</p>';return;}
  saved.forEach((idea,i)=>{
    const card=document.createElement("div");card.className="idea-card";
    const preview=document.createElement("div");preview.className="idea-preview";preview.innerHTML=renderPreview(idea);
    const meta=document.createElement("div");meta.className="idea-meta";meta.innerHTML=`<strong>${escapeHtml(idea.name)}</strong><small>${idea.count} figuras · ${idea.mode}</small>`;
    const actions=document.createElement("div");actions.className="idea-actions";
    const load=document.createElement("button");load.textContent="Abrir";load.title="Cargar composición";load.onclick=()=>loadIdea(i);
    const del=document.createElement("button");del.textContent="×";del.title="Eliminar idea";del.onclick=()=>{saved.splice(i,1);refreshSaved();};
    actions.append(load,del);card.append(preview,meta,actions);wrap.append(card);
  });
}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("saveBtn").onclick=()=>{
  if(!shapes.length){alert("Genera una composición antes de guardar.");return;}
  const name=prompt("Nombre para esta idea:",`Idea ${saved.length+1}`);if(name===null)return;
  saved.unshift({name:name.trim()||`Idea ${saved.length+1}`,count:shapes.length,mode:$("mode").selectedOptions[0].text,shapes:JSON.parse(JSON.stringify(shapes)),svg:svgString(true)});
  refreshSaved();
};
function loadIdea(i){pushUndo();const idea=saved[i];shapes=JSON.parse(JSON.stringify(idea.shapes));selectedId=null;picked.clear();nextId=maxId()+1;render();updateSelection();updateStatus();}
$("nextTip").onclick=()=>{$("tipText").textContent=pick(tips);};
$("mode").addEventListener("change",()=>{updateStatus();});
const view=()=>svg.getAttribute("viewBox").split(" ").map(Number);
function setView(x,y,w){w=clamp(w,125,W);const h=w*H/W;svg.setAttribute("viewBox",`${clamp(x,0,W-w)} ${clamp(y,0,H-h)} ${w} ${h}`);}
function zoom(f,c){const [x,y,w]=view(),r=svg.getBoundingClientRect(),p=pointFromEvent(c||{clientX:r.left+r.width/2,clientY:r.top+r.height/2}),nw=clamp(w/f,125,W),k=nw/w;setView(p.x-(p.x-x)*k,p.y-(p.y-y)*k,nw);}
function pan(dx,dy){const [x,y,w]=view(),m=svg.getScreenCTM();setView(x-dx/m.a,y-dy/m.d,w);}
$("zoomIn").onclick=()=>zoom(1.4);$("zoomOut").onclick=()=>zoom(1/1.4);$("panTool").onclick=()=>setTool("pan");
svg.addEventListener("wheel",e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e);},{passive:false});
// Dos dedos: pellizcar y desplazar. Un dedo o el ratón con «Mover vista» (o botón central) desplaza.
const fingers=new Map();let gesture=false;
const wrap=$("canvasWrap"), mid=()=>{const [a,b]=[...fingers.values()];return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};};
wrap.addEventListener("pointerdown",e=>{
  if(!svg.contains(e.target))return;
  if(e.isPrimary){fingers.clear();gesture=false;}
  fingers.set(e.pointerId,e);
  if(fingers.size>1||tool==="pan"||e.button===1){gesture=true;drag=null;drawStart=null;drawOverlay();e.stopPropagation();e.preventDefault();svg.setPointerCapture(e.pointerId);}
},true);
wrap.addEventListener("pointermove",e=>{
  const old=fingers.get(e.pointerId);if(!old)return;
  const before=fingers.size>1?mid():old;
  fingers.set(e.pointerId,e);
  if(!gesture)return;e.stopPropagation();
  const now=fingers.size>1?mid():e;
  if(fingers.size>1&&before.d)zoom(now.d/before.d,now);
  pan(now.clientX-before.clientX,now.clientY-before.clientY);
},true);
["pointerup","pointercancel"].forEach(t=>window.addEventListener(t,e=>fingers.delete(e.pointerId)));
$("resetViewBtn").onclick=()=>setView(0,0,W);

$("multiBtn").onclick=()=>{multi=!multi;$("multiBtn").classList.toggle("active",multi);$("multiBtn").setAttribute("aria-pressed",String(multi));if(multi)setTool("select");};
function setGroup(on){const list=withMirrors(selection());if(list.length<(on?2:1))return;pushUndo();const id=on?nextId++:0;list.forEach(s=>s.grp=id);picked=new Set(list.map(s=>s.id));render();updateSelection();}
$("groupBtn").onclick=()=>setGroup(true);$("ungroupBtn").onclick=()=>setGroup(false);
document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="g"&&!e.ctrlKey&&!e.metaKey&&!e.target.matches("input,select"))setGroup(!e.shiftKey);});

const settings=["mode","shapeCount","overlap","symmetry","palette","background","fillShapes","strokeWidth","irregularity"];
$("saveFileBtn").onclick=()=>{
  const data={app:"forma-lab",version:1,shapes,ref:refData,settings:Object.fromEntries(settings.map(id=>[id,$(id).type==="checkbox"?$(id).checked:$(id).value]))};
  download(new Blob([JSON.stringify(data)],{type:"application/json"}),"proyecto.formalab.json");
};
// Un archivo ajeno puede traer cualquier cosa: solo se admiten tipos, números y colores válidos.
function clean(s){
  const num=(v,d=0)=>Number.isFinite(v)?v:d;
  if(!typeNames[s.type])throw new Error("tipo");
  const o={type:s.type,color:/^(#[0-9a-f]{3,8}|hsl\([\d .%]+\))$/i.test(s.color)?s.color:"#ff4fd8",fill:!!s.fill,locked:!!s.locked,closed:!!s.closed,solid:!!s.solid};
  for(const k of ["id","x","y","scale","rotation","opacity","stroke","rx","ry","sides","irregularity"])o[k]=num(s[k],1);
  for(const k of ["gid","grp","js","fx","fy"])if(Number.isFinite(s[k]))o[k]=s[k];
  o.sides=clamp(o.sides,3,12);
  if(s.type==="path")o.pts=s.pts.map(p=>[num(p[0]),num(p[1])]);
  return o;
}
function setRef(src){refData=src;src?$("refImg").setAttribute("href",src):$("refImg").removeAttribute("href");render();}
$("openFileBtn").onclick=()=>$("projectInput").click();
$("projectInput").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  try{
    const data=JSON.parse(await file.text());if(data.app!=="forma-lab")throw new Error("formato");
    const next=data.shapes.map(clean);pushUndo();shapes=next;selectedId=null;picked.clear();nextId=maxId()+1;
    settings.forEach(id=>{const v=data.settings?.[id];if(v===undefined)return;$(id).type==="checkbox"?$(id).checked=!!v:$(id).value=v;});
    $("shapeCount").dispatchEvent(new Event("input"));
    setRef(/^data:image\//.test(data.ref)?data.ref:"");updateSelection();updateStatus();
  }catch{alert("No se pudo abrir: el archivo no es un proyecto válido de Forma Lab.");}
};
$("refBtn").onclick=()=>$("refInput").click();$("refClear").onclick=()=>setRef("");
$("refOpacity").oninput=e=>$("refImg").setAttribute("opacity",e.target.value/100);
$("refInput").onchange=e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>{const k=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=img.width*k;c.height=img.height*k;c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);setRef(c.toDataURL("image/png"));};
  img.onerror=()=>{URL.revokeObjectURL(url);alert("No se pudo leer la imagen. Prueba con PNG o JPG.");};
  img.src=url;
};
try{saved=JSON.parse(localStorage.getItem("formaLabIdeas"))||[];}catch{}
generate();undoStack=[];refreshSaved();setTool("select");
})();