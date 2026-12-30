(function(PM){
'use strict';
const G=PM.geo,D=PM.draw,$=s=>document.querySelector(s),view=$('#view'),panel=$('#panel'),dlg=$('#dlg');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const KEY='plan-maker';
const NAMES=['Living room','Dining room','Kitchen','Bedroom','Master bedroom','Bathroom','Toilet','Hall','Sit-out','Balcony','Store','Work area','Study','Stairs','Office'];
const small=matchMedia('(max-width:820px)'),tiny=matchMedia('(max-width:599px)');

// ---- State ----
let plans=[],plan,sel=null,field=null,tool='Select',draft=null,typing=false,pick=null,link='off';
let cam={x:0,y:0,k:60},undo=[],redo=[],shot=null,shotTimer=0,sized=false,chip={},focusText=false;
const S=p=>[(p[0]-cam.x)*cam.k,(p[1]-cam.y)*cam.k],W=(x,y)=>[x/cam.k+cam.x,y/cam.k+cam.y];
const room=()=>sel&&plan.rooms.find(r=>r.id===sel.room);
const item=()=>sel&&plan.items.find(i=>i.id===sel.item);
const host=()=>room()||item(),opening=()=>sel?.kind==='opening'?host()?.openings.find(o=>o.id===sel.id):null;
const fmt=m=>G.fmt(m,plan.unit),fmtA=a=>G.fmtArea(a,plan.unit);
const exists=()=>sel&&(sel.kind==='opening'?!!opening():sel.kind==='item'?!!item():sel.kind==='diag'?!!room()?.diags[sel.i]:!!room());

function load(){
  let d={};try{d=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){console.warn(e)}
  for(const p of d.plans||[])try{plans.push(G.clean(p))}catch(e){console.warn(e)}
  if(!plans.length)plans=[G.newPlan('My plan')];
  plan=plans.find(p=>p.id===d.current)||plans[0];
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify({plans,current:plan.id}))}
  catch(e){toast('This plan could not be saved on this device. Use Export, then Backup file, to keep it.')}
}
let before=null;
const begin=()=>{before=JSON.stringify(plan)};
function commit(){
  const now=JSON.stringify(plan);
  if(before&&before!==now){undo.push(before);if(undo.length>100)undo.shift();redo=[];plan.updated=Date.now();save()}
  before=null;render();
}
const edit=fn=>{begin();fn();commit()};
function step(from,to){
  if(!from.length)return;to.push(JSON.stringify(plan));
  const p=JSON.parse(from.pop());plans[plans.findIndex(x=>x.id===plan.id)]=p;plan=p;
  if(!exists())select(null,true);
  draft=null;pick=null;typing=false;save();render();
}
function openPlan(p){plan=p;undo=[];redo=[];sel=field=draft=pick=null;typing=false;setTool('Select');save();fit()}

function select(s,quiet){
  sel=s;typing=false;pick=null;const i=s?.kind==='item'?item():null;
  field=!s?null:s.kind==='wall'?'len':s.kind==='room'?'height':s.kind==='diag'?'diag':s.kind==='opening'?'pos':i&&(i.type==='wall'||i.type==='line')?'ilen':i&&G.isBox(i)?'iw':null;
  if(!quiet)render();
}
function setTool(t){tool=t;draft=null;pick=null;if(t!=='Select')select(null,true);render()}

// ---- Tools ----
const TOOLS={
  Select:{d:'M6 4l12 8-5.5 1.2L10 19z'},
  Wall:{b:'M3 18H12V6H21',two:1,tip:'Tap both ends of the wall',chips:()=>[.1,.15,.23].map(fmt)},
  Room:{d:'M4 6H20V18H4z',chips:()=>['Rectangle','Corners']},
  Door:{d:'M6 18V6A12 12 0 0 1 18 18',b:'M2 18H6M18 18H22',tip:'Tap a wall',chips:()=>['Single','Double','Sliding']},
  Window:{d:'M6 9H18V15H6zM6 12H18',b:'M2 12H6M18 12H22',tip:'Tap a wall',chips:()=>[.9,1.2,1.5].map(fmt)},
  Line:{d:'M4 19L20 5',two:1,tip:'Tap both ends',chips:()=>['Thin','Thick','Dashed']},
  'Centre line':{d:'M2 12H9M11.5 12H12.5M15 12H22M12 4V8M12 16V20',tip:()=>chip['Centre line']?'Tap both ends':'Tap a wall',chips:()=>['Middle of wall','Free']},
  Dimension:{d:'M4 12H20M4 7V17M20 7V17M2.5 13.5L5.5 10.5M18.5 13.5L21.5 10.5',two:1,tip:'Tap two points to measure between'},
  Grid:{d:'M8 11V22M16 11V22M8 4a3.5 3.5 0 1 0 .01 0M16 4a3.5 3.5 0 1 0 .01 0',tip:'Tap to place',chips:()=>['A, B, C','1, 2, 3','From walls']},
  Section:{d:'M12 4a5 5 0 1 0 .01 0M12 14V22',b:'M7 5H17',two:1,tip:'Tap both ends of the cut'},
  Text:{d:'M5 6H19M12 6V19',tip:'Tap to place',chips:()=>['Note','Level']},
  Column:{d:'M8 8H16V16H8zM9 15L15 9',tip:'Tap to place',chips:()=>[.23,.3,.45].map(fmt)},
  Stairs:{d:'M4 6H20V18H4zM8 6V18M12 6V18M16 6V18',tip:'Tap to place'},
  Furniture:{d:'M5 11V6H19V11M3 11H7V15H17V11H21V19H3z',tip:'Tap to place',chips:()=>Object.keys(G.PIECES)},
  Offset:{d:'M4 17V7H14M9 20V12H20',tip:'Tap beside a line, on the side for the copy',chips:()=>[.1,.23,.5,1].map(fmt)},
  Trim:{d:'M4 12H10M14 12H20M12 4V20',tip:'Tap the piece of line to remove'},
};
const isTwo=()=>TOOLS[tool].two||(tool==='Centre line'&&chip[tool]===1),ch=()=>chip[tool]||0;
const RAIL=['Select','Wall','Door','Window'],EXTRA=['Room','Line','Centre line','Dimension','Grid','Section','Text'];
const GROUPS=[['Build',['Wall','Room','Door','Window','Column','Stairs','Furniture']],['Lines',['Line','Centre line','Offset','Trim']],['Annotate',['Dimension','Grid','Section','Text']]];
const icon=t=>`<svg viewBox="0 0 24 24" aria-hidden="true">${t.d?`<path d="${t.d}"/>`:''}${t.b?`<path class="b" d="${t.b}"/>`:''}</svg>`;
const toolBtn=(n,extra)=>`<button class="tool ${extra?'extra':''}" data-a="tool" data-t="${n}" aria-pressed="${tool===n}">${icon(TOOLS[n])}${n}</button>`;
function rail(){
  const order=['Select','Wall','Room','Door','Window',...EXTRA.slice(1)],shown=tiny.matches?RAIL:order;
  $('#rail').innerHTML=order.map(n=>toolBtn(n,!RAIL.includes(n))).join('')+`<button class="tool" data-a="more" aria-pressed="${!shown.includes(tool)}">${icon({b:'M3.5 12H6.5M10.5 12H13.5M17.5 12H20.5'})}More</button>`;
}
function add(i,keep){
  const o={id:G.uid(),...i};edit(()=>{plan.items.push(o);if(keep!==false)select({kind:'item',item:o.id},true)});return o;
}
function twoPoint(a,b){
  draft=null;if(Math.hypot(a[0]-b[0],a[1]-b[1])<.03){render();return}
  if(tool==='Wall')add({type:'wall',a,b,thick:[.1,.15,.23][ch()],openings:[]});
  else if(tool==='Line')add({type:'line',a,b,style:['thin','thick','dashed'][ch()]});
  else if(tool==='Centre line')add({type:'line',a,b,style:'centre'});
  else if(tool==='Dimension')add({type:'dim',a,b});
  else{const n=plan.items.filter(i=>i.type==='section').length;add({type:'section',a,b,label:String.fromCharCode(65+n%26),flip:false})}
}
// The wall under a point: a room wall or a free wall.
function wallAt(p){
  let best=null,bd=Math.max(26/cam.k,.12);
  for(const h of G.hosts(plan))for(let w=0;w<(h.pts?h.pts.length:1);w++){
    const e=G.hostEdge(h,{wall:w}),t=G.hostThick(h,plan)/2,q=c=>[c[0]+e.out[0]*t,c[1]+e.out[1]*t],d=G.segDist(p,q(e.a),q(e.b));
    if(d<bd){bd=d;best={h,w,e,t,s:(p[0]-e.a[0])*e.u[0]+(p[1]-e.a[1])*e.u[1]}}
  }
  return best;
}
function putOpening(h,wall,type,at,style='single',width){
  edit(()=>{
    const L=G.hostEdge(h,{wall}).len,w=Math.min(width||(type==='door'?{single:.9,double:1.5,sliding:1.8}[style]:1.2),L*.9);
    const o={id:G.uid(),type,...(h.pts?{wall}:{}),style,pos:at==null?(L-w)/2:at-w/2,width:w,height:type==='door'?2.1:1.2,sill:type==='door'?0:.9,right:false,outward:false};
    h.openings.push(o);G.fitOpening(h,o);select({kind:'opening',[h.pts?'room':'item']:h.id,id:o.id},true);
  });
}
function lineAt(p,own){                                 // nearest line to a point; own: only lines that can be edited
  let best=null,bd=24/cam.k;const t=(a,b,i)=>{const d=G.segDist(p,a,b);if(d<bd){bd=d;best={a,b,i}}};
  for(const i of plan.items)if(i.type==='wall'||i.type==='line')t(i.a,i.b,i);
  if(!own)for(const r of plan.rooms)r.pts.forEach((c,k)=>t(c,r.pts[(k+1)%r.pts.length]));
  return best;
}
function placeAt(p){
  if(tool==='Door'||tool==='Window'){
    const w=wallAt(p);if(!w){toast('Tap on a wall to place it.');return}
    putOpening(w.h,w.w,tool.toLowerCase(),w.s,tool==='Door'?['single','double','sliding'][ch()]:'single',tool==='Window'?[.9,1.2,1.5][ch()]:0);
  }else if(tool==='Centre line'){
    const w=wallAt(p);if(!w){toast('Tap on a wall to run a centre line through it.');return}
    const q=s=>[w.e.a[0]+w.e.u[0]*s+w.e.out[0]*w.t,w.e.a[1]+w.e.u[1]*s+w.e.out[1]*w.t];add({type:'line',style:'centre',a:q(-.6),b:q(w.e.len+.6)});
  }else if(tool==='Grid'){
    const ax=ch()===1?'h':'v',k=ax==='v'?0:1,near=G.gridFromWalls(plan).filter(g=>g.axis===ax&&Math.abs(g.at-p[k])<18/cam.k)[0];add({type:'grid',axis:ax,at:near?near.at:p[k]});
  }else if(tool==='Text'){focusText=true;add({type:'text',p,s:ch()?'+0.00':'Note',level:!!ch()})}
  else if(tool==='Column'){const w=[.23,.3,.45][ch()];add({type:'column',p:snap(p),w,l:w,rot:0})}
  else if(tool==='Stairs')add({type:'stairs',p,w:1,l:3,rot:0,steps:12});
  else if(tool==='Furniture'){const n=Object.keys(G.PIECES)[ch()],[w,l]=G.PIECES[n];add({type:'furniture',piece:n,p,w,l,rot:0})}
  else if(tool==='Offset'){
    const l=lineAt(p);if(!l){toast('Tap close to a line or wall.');return}
    const o=G.offset(l.i||{type:'line',style:'thin',a:l.a,b:l.b},p,[.1,.23,.5,1][ch()]);delete o.id;add(o);
  }else if(tool==='Trim'){
    const l=lineAt(p,true);if(!l){toast('Tap a line that you drew.');return}
    if(l.i.openings?.length){toast('Delete the doors and windows in this wall first.');return}
    const k=G.trim(plan,l.i,p);if(!k){toast('Nothing crosses this line, so there is nothing to trim to.');return}
    edit(()=>{plan.items=plan.items.filter(i=>i!==l.i).concat(k);select(null,true)});
  }
}

// ---- Values that the laser or the keyboard can fill ----
const num=(o,k)=>({get:()=>({v:o()[k]}),set:v=>{o()[k]=v}});
const FIELDS={
  len:{get:()=>{const w=room().walls[sel.i];return{v:G.wallLength(room(),sel.i),guess:!w.len}},set:v=>{room().walls[sel.i].len=v;G.solve(room())}},
  height:num(room,'height'),
  diag:{get:()=>{const r=room(),d=r.diags[sel.i];return{v:d.len||Math.hypot(r.pts[d.a][0]-r.pts[d.b][0],r.pts[d.a][1]-r.pts[d.b][1]),guess:!d.len}},set:v=>{room().diags[sel.i].len=v;G.solve(room())}},
  pos:num(opening,'pos'),width:num(opening,'width'),oheight:num(opening,'height'),sill:num(opening,'sill'),
  ilen:{get:()=>{const i=item();return{v:Math.hypot(i.a[0]-i.b[0],i.a[1]-i.b[1])}},set:v=>{const i=item(),l=Math.hypot(i.a[0]-i.b[0],i.a[1]-i.b[1]);i.b=[0,1].map(k=>i.a[k]+(i.b[k]-i.a[k])*v/l);(i.openings||[]).forEach(o=>G.fitOpening(i,o))}},
  ithick:num(item,'thick'),iw:num(item,'w'),il:num(item,'l'),
};
const LIMIT={ithick:[.01,2],iw:[.05,50],il:[.05,50]};
function setValue(v){
  const [lo,hi]=LIMIT[field]||[field==='pos'||field==='sill'?0:.001,200];
  if(!(v>=lo&&v<=hi)){toast(`Enter a length from ${fmt(lo)} to ${fmt(hi)}.`);return}
  const f=field,r=room(),s=sel;begin();FIELDS[f].set(v);
  if(s.kind==='opening'){
    const o=opening(),asked=o[{pos:'pos',width:'width',oheight:'height',sill:'sill'}[f]];G.fitOpening(host(),o);
    if(f==='pos'&&o.pos<asked-.001)toast('Moved in so the opening fits this wall.');
    if(f==='width'&&o.width<asked-.001)toast('Limited to the length of this wall.');
    field={pos:'width',width:'oheight',oheight:o.type==='window'?'sill':null,sill:null}[f];
  }else if(s.kind==='wall'){
    shot={room:r.id,i:s.i};clearTimeout(shotTimer);shotTimer=setTimeout(()=>{shot=null;redraw()},450);
    const n=G.nextUnmeasured(r,s.i);
    if(n>=0)select({kind:'wall',room:r.id,i:n},true);
    else{select({kind:'room',room:r.id},true);toast(`${r.name} measured: ${fmtA(G.area(r.pts))}`)}
    if(G.crosses(r.pts))toast('Two walls now cross. Check the last measurement, or press Undo.');
  }else if(s.kind==='diag')select({kind:'room',room:r.id},true);
  else if(f==='iw')field='il';
  else if(f!=='ilen')field=null;
  typing=false;commit();keepVisible();
}
const box=r=>r.pts.length===4&&r.walls.every(w=>w.axis);
function onReading({mode,parts,result}){
  if(navigator.userActivation?.hasBeenActive!==false)navigator.vibrate?.(30);
  if(dlg.open||draft){toast(fmt(result)+' received. Finish this step first, then measure again.');return}
  if(mode===1){toast(`Angle ${result.toFixed(1)}° received. Angles are not used in plans.`);return}
  if(mode===3||mode===4){                              // area and volume carry the separate readings
    const[a,b,h]=parts;if(!(a>0&&b>0))return;
    begin();let r=room();
    if(r&&box(r)&&r.walls.every(w=>!w.len)){r.walls[0].len=r.walls[2].len=a;r.walls[1].len=r.walls[3].len=b;G.solve(r)}
    else{r=addRoom([[0,0],[a,0],[a,b],[0,b]],true);r.walls.forEach((w,i)=>{w.len=i%2?b:a})}
    if(mode===4&&h>0)r.height=h;
    tool='Select';select({kind:'room',room:r.id},true);commit();fit();toast(`${r.name} added: ${fmt(a)} by ${fmt(b)}`);return;
  }
  if(!sel||!field){toast(fmt(result)+' received. Select a wall to use it.');return}
  setValue(result);
}

// ---- Editing ----
function roomName(){let i=plan.rooms.length+1;while(plan.rooms.some(r=>r.name==='Room '+i))i++;return'Room '+i}
function addRoom(pts,place){
  const r=G.makeRoom(pts,roomName());
  if(place){const b=G.bounds(plan);if(b)G.move(r,b[2]-r.pts[0][0],b[1]+plan.wall-r.pts[0][1])}
  else{const[dx,dy]=G.snapRoom(r,plan,.25);G.move(r,dx,dy)}
  plan.rooms.push(r);return r;
}
function finishRoom(pts){
  draft=null;tool='Select';
  if(Math.abs(G.area(pts))<.05){toast('That room is too small. Draw it a little bigger.');render();return}
  if(G.crosses(pts)){toast('The walls cross each other. Draw the corners in order around the room.');render();return}
  begin();const r=addRoom(pts);select({kind:'wall',room:r.id,i:0},true);commit();keepVisible();
}
function pickCorner(i){
  const r=room();
  if(pick.length===0){pick=[i];render();return}
  const a=pick[0],n=r.pts.length;
  if(a===i){pick=[];render();return}
  if(Math.abs(a-i)===1||Math.abs(a-i)===n-1){toast('Those corners share a wall. Pick two that face each other.');return}
  edit(()=>{
    let k=r.diags.findIndex(d=>(d.a===a&&d.b===i)||(d.a===i&&d.b===a));
    if(k<0)k=r.diags.push({a,b:i,len:null})-1;
    select({kind:'diag',room:r.id,i:k},true);
  });
}
const ACTIONS={
  live:e=>{field=e.dataset.f;typing=false;render()},
  type:e=>{field=e.dataset.f;typing=true;render();const i=panel.querySelector('.meas input');i.focus();i.select()},
  room:e=>select({kind:'room',room:e.dataset.id}),
  wall:e=>select({kind:'wall',room:sel.room,i:+e.dataset.i}),
  opening:e=>select({kind:'opening',room:sel.room,item:sel.item,id:e.dataset.id}),
  diag:e=>select({kind:'diag',room:sel.room,i:+e.dataset.i}),
  close:()=>select(null),
  toroom:()=>select({kind:'room',room:sel.room}),
  towall:()=>select(room()?{kind:'wall',room:sel.room,i:opening().wall}:{kind:'item',item:sel.item}),
  measure:()=>{const n=G.nextUnmeasured(room(),-1);select({kind:'wall',room:sel.room,i:Math.max(n,0)})},
  clear:()=>edit(()=>{room().walls[sel.i].len=null;G.solve(room());field='len'}),
  door:()=>putOpening(host(),sel.i||0,'door'),window:()=>putOpening(host(),sel.i||0,'window'),
  hinge:()=>edit(()=>{opening().right=!opening().right}),swing:()=>edit(()=>{opening().outward=!opening().outward}),
  delopening:()=>edit(()=>{const h=host(),o=opening();h.openings=h.openings.filter(x=>x!==o);select(h.pts?{kind:'wall',room:h.id,i:o.wall}:{kind:'item',item:h.id},true)}),
  deldiag:()=>edit(()=>{const r=room();r.diags.splice(sel.i,1);G.solve(r);select({kind:'room',room:r.id},true)}),
  delroom:()=>{const n=room().name;edit(()=>{plan.rooms=plan.rooms.filter(r=>r.id!==sel.room);select(null,true)});toast(n+' deleted. Press Undo to bring it back.')},
  delitem:()=>{edit(()=>{plan.items=plan.items.filter(i=>i.id!==sel.item);select(null,true)});toast('Deleted. Press Undo to bring it back.')},
  delgrid:()=>edit(()=>{plan.items=plan.items.filter(i=>i.type!=='grid');select(null,true)}),
  rotate:()=>edit(()=>{const i=item();i.rot=((i.rot||0)+90)%360}),turn:()=>edit(()=>{const i=item();i.rot=((i.rot||0)+15)%360}),
  flip:()=>edit(()=>{item().flip=!item().flip}),
  pickdiag:()=>{tool='Select';pick=[];field=null;render()},
  tool:e=>{if(dlg.open)dlg.close();if(e.dataset.c)chip[e.dataset.t]=+e.dataset.c;setTool(e.dataset.t)},
  more:()=>show(`<div class="head"><h2>Tools</h2><button class="link" data-d="close">Close</button></div>${GROUPS.map(([h,l])=>`<h3>${h}</h3><div class="grid4">${l.map(n=>toolBtn(n)).join('')}</div>`).join('')}`),
  chip:e=>{const i=+e.dataset.i;
    if(tool==='Grid'&&i===2){const g=G.gridFromWalls(plan);if(!g.length){toast('Draw a room first. The grid follows its walls.');return}edit(()=>{plan.items=plan.items.filter(x=>x.type!=='grid').concat(g)});setTool('Select');fit();return}
    chip[tool]=i;draft=null;render()},
  cancel:()=>{if(draft){draft=null;render()}else{pick=null;setTool('Select')}},
  back:()=>{draft.pts.pop();if(!draft.pts.length)draft=null;render()},
  finish:()=>finishRoom(draft.pts),
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&ACTIONS[b.dataset.a])ACTIONS[b.dataset.a](b)});
panel.addEventListener('change',e=>{
  const t=e.target,v=t.value.trim();
  if(t.dataset.show){edit(()=>{plan.show[t.dataset.show]=t.checked});return}
  if(t.id==='rname'){if(v)edit(()=>{room().name=v.slice(0,60)});else render()}
  if(t.id==='itext'){if(v)edit(()=>{item().s=v.slice(0,60)});else render()}
  if(t.id==='ilabel'){if(v)edit(()=>{item().label=v.slice(0,3)});else render()}
  if(t.id==='istyle')edit(()=>{item().style=v});
  if(t.id==='isteps'){const n=Math.round(+v);if(n>=1&&n<=60)edit(()=>{item().steps=n});else{toast('Enter from 1 to 60 steps.');render()}}
  if(t.id==='unit')edit(()=>{plan.unit=v});
  if(t.id==='thick'){const m=G.parse(v,plan.unit);if(m>=.01&&m<=2)edit(()=>{plan.wall=m});else{toast('Enter a wall thickness, for example '+fmt(.15)+'.');render()}}
});
panel.addEventListener('submit',e=>{e.preventDefault();const v=G.parse(e.target.elements.v.value,plan.unit);if(Number.isFinite(v))setValue(v);else toast('Enter a length, for example '+fmt(3.45)+'.')});

// ---- Side panel ----
function meas(f,label,big,hint=true){
  const live=field===f,{v,guess}=FIELDS[f].get(),none=v==null,s=none?'Not measured':(guess?'≈ ':'')+fmt(v),c=`meas ${live?'live':''} ${big?'big':''} ${s.length>9?'long':''}`;
  if(live&&typing)return`<form class="${c}"><label class="cap" for="v">${label}</label><div class="in"><input id="v" name="v" autocomplete="off" inputmode="${plan.unit==='ft'?'text':'decimal'}" value="${none?'':esc(fmt(v).replace(/ m?m$/,''))}"><button class="pri">Set</button></div></form>`;
  return`<div class="${c}"><div class="cap">${label}</div><div class="in"><button class="val ${guess||none?'guess':''}" data-a="live" data-f="${f}" aria-pressed="${live}">${s}</button><button class="out" data-a="type" data-f="${f}">Type</button></div>${live&&hint?`<p class="hint">${link==='on'?'Press the laser button to set this.':'Connect the laser to set this, or type it.'}</p>`:''}</div>`;
}
const head=(t,a='close',l='Close')=>`<div class="head"><h2>${t}</h2><button class="link" data-a="${a}">${l}</button></div>`;
const li=(a,attr,l,r)=>`<li><button class="item" data-a="${a}" ${attr}><span>${l}</span><span>${r}</span></button></li>`;
const fact=(l,r)=>`<li><div class="item"><span>${l}</span><span>${r}</span></div></li>`;
const openList=l=>l.length?`<ul class="list">${l.map(o=>li('opening',`data-id="${esc(o.id)}"`,o.type==='door'?'Door':'Window',fmt(o.width))).join('')}</ul>`:'';
const addOpen='<button data-a="door">Add door</button><button data-a="window">Add window</button>';
const layers=()=>`<div class="sec layers"><h3>Show on the drawing</h3>${[['shade','Shadows'],['centre','Centre lines'],['dims','Grid and dimensions'],['furniture','Furniture'],['contours','Site contours']].map(([k,n])=>`<label>${n}<input type="checkbox" data-show="${k}" ${plan.show[k]?'checked':''}></label>`).join('')}</div>`;
function warning(r){
  const m=G.mismatch(r);if(m<.004)return'';
  return`<p class="warn">These measurements do not fit together. The drawing is off by up to ${fmt(m)}. ${r.diags.some(d=>d.len)?'Measure the walls and diagonals again.':'If the corners are not square, measure a diagonal. If they are, measure the walls again.'}</p>`;
}
function planHTML(){
  const total=plan.rooms.reduce((s,x)=>s+G.area(x.pts),0);
  const set=`<div class="row"><div class="field"><label for="unit">Units</label><select id="unit"><option value="m">Metres</option><option value="mm">Millimetres</option><option value="ft">Feet and inches</option></select></div><div class="field"><label for="thick">Room walls</label><input id="thick" value="${esc(fmt(plan.wall))}" autocomplete="off"></div></div>`;
  if(!plan.rooms.length&&!plan.items.length)return`<div class="head"><h2>Draw your first room</h2></div><p class="note">Sketch the rough shape. Each wall takes its true length when you measure it.</p><div class="row"><button class="pri" data-a="tool" data-t="Room" data-c="0">Rectangle</button><button data-a="tool" data-t="Room" data-c="1">Other shape</button></div>${set}`;
  return`<div class="head"><h2>${plan.rooms.length} ${plan.rooms.length===1?'room':'rooms'}</h2><strong>${fmtA(total)}</strong></div>${plan.rooms.length?`<ul class="list">${plan.rooms.map((x,i)=>{const left=x.walls.filter(w=>!w.len).length;return li('room',`data-id="${esc(x.id)}"`,`<span class="no">${i+1}</span>${esc(x.name)}`,left?`${left} to measure`:fmtA(G.area(x.pts)))}).join('')}</ul>`:''}${set}${layers()}`;
}
function itemHTML(){
  const i=item(),del='<button class="link del" data-a="delitem">Delete</button>',rot='<div class="row"><button data-a="rotate">Turn 90°</button><button data-a="turn">Turn 15°</button></div>',drag='<p class="note">Drag it on the plan to move it.</p>';
  if(i.type==='wall')return head('Wall')+meas('ilen','Length',true)+`<div class="row">${addOpen}</div>`+meas('ithick','Thickness')+openList(i.openings)+drag+del;
  if(i.type==='line')return head(i.style==='centre'?'Centre line':'Line')+meas('ilen','Length',true)+`<div class="field"><label for="istyle">Style</label><select id="istyle">${[['thin','Thin'],['thick','Thick'],['dashed','Dashed'],['centre','Centre line']].map(([v,n])=>`<option value="${v}" ${v===i.style?'selected':''}>${n}</option>`).join('')}</select></div>`+drag+del;
  if(i.type==='dim')return head('Dimension')+`<ul class="list">${fact('Length',fmt(Math.hypot(i.a[0]-i.b[0],i.a[1]-i.b[1])))}</ul>`+drag+del;
  if(i.type==='grid')return head('Grid line '+D.gridNames(plan).get(i.id))+'<p class="note">Drag it to move it. The letters and numbers stay in order.</p><div class="row"><button data-a="delgrid">Delete whole grid</button></div>'+del;
  if(i.type==='section')return head('Section '+esc(i.label))+`<div class="field"><label for="ilabel">Letter</label><input id="ilabel" maxlength="3" autocomplete="off" value="${esc(i.label)}"></div><div class="row"><button data-a="flip">Look the other way</button></div>`+del;
  if(i.type==='text')return head(i.level?'Level':'Text')+`<div class="field"><label for="itext">${i.level?'Height, for example +0.45':'Words on the plan'}</label><input id="itext" maxlength="60" autocomplete="off" value="${esc(i.s)}"></div>`+drag+del;
  return head(i.type==='furniture'?i.piece:i.type==='stairs'?'Stairs':'Column')+meas('iw','Width')+meas('il',i.type==='furniture'?'Depth':'Length')+(i.type==='stairs'?`<div class="field"><label for="isteps">Steps</label><input id="isteps" inputmode="numeric" autocomplete="off" value="${i.steps}"></div>`:'')+rot+drag+del;
}
function panelHTML(){
  if(!exists()){return small.matches&&tool!=='Select'?'':planHTML()}
  const r=room(),wide=small.matches?'':layers();
  if(sel.kind==='item')return itemHTML()+wide;
  if(sel.kind==='wall'){
    const n=r.walls.length,w=r.walls[sel.i],next=G.nextUnmeasured(r,sel.i);
    return head(`${esc(r.name)}, wall ${sel.i+1} of ${n}`,'toroom','Room')+meas('len','Length, inside the room',true)+warning(r)+
      `<div class="row">${addOpen}${small.matches?`<button class="pri" data-a="wall" data-i="${(sel.i+1)%n}">Next wall</button>`:''}</div>`+
      (small.matches?'':`<div class="row"><button class="pri" data-a="wall" data-i="${(sel.i+1)%n}">Next wall</button></div>`)+
      openList(r.openings.filter(o=>o.wall===sel.i))+(w.len?`<button class="link" data-a="clear">Clear this measurement</button>`:'')+wide;
  }
  if(sel.kind==='opening'){
    const o=opening(),d=o.type==='door';
    return head(d?'Door':'Window','towall','Wall')+meas('pos','From the left corner'+(r?', facing the wall from inside':''))+meas('width','Width')+meas('oheight','Height')+(d?'':meas('sill','Sill height from the floor'))+
      (d&&o.style!=='sliding'?`<div class="row">${o.style==='single'?'<button data-a="hinge">Other hinge</button>':''}<button data-a="swing">Other side</button></div>`:'')+`<p class="note">Drag it along the wall to move it.</p><button class="link del" data-a="delopening">Delete ${o.type}</button>`;
  }
  if(sel.kind==='diag')return head('Diagonal','toroom',esc(r.name))+meas('diag','Corner to corner',true)+warning(r)+`<p class="note">Once this is measured, the corners follow your measurements instead of staying square.</p><button class="link del" data-a="deldiag">Delete diagonal</button>`;
  const left=r.walls.filter(w=>!w.len).length;
  return head(esc(r.name))+warning(r)+
    `<div class="row"><button class="${left?'pri':''}" data-a="measure">${left?`Measure ${left} ${left===1?'wall':'walls'}`:'Check walls'}</button>${r.pts.length>3?'<button data-a="pickdiag">Add diagonal</button>':''}</div>`+
    meas('height','Ceiling height')+
    `<div class="field"><label for="rname">Room name</label><input id="rname" list="names" maxlength="60" autocomplete="off" value="${esc(r.name)}"><datalist id="names">${NAMES.map(x=>`<option>${x}</option>`).join('')}</datalist></div>
    <ul class="list">${fact('Area',fmtA(G.area(r.pts)))}${fact('Perimeter',fmt(G.perimeter(r)))}${r.diags.map((d,i)=>li('diag',`data-i="${i}"`,`Diagonal ${d.a+1} to ${d.b+1}`,d.len?fmt(d.len):'Not measured')).join('')}</ul>
    <p class="note">Drag the room on the plan to place it. It snaps to the rooms beside it.</p><button class="link del" data-a="delroom">Delete room</button>`+wide;
}

// ---- Drawing ----
function drawView(){
  const c=view.getContext('2d'),{width:w,height:h}=view.getBoundingClientRect(),z=Math.min(2.5,devicePixelRatio||1);if(!w||!h)return;
  if(view.width!==Math.round(w*z)||view.height!==Math.round(h*z)){view.width=Math.round(w*z);view.height=Math.round(h*z)}
  const m=cam.k*z;c.setTransform(m,0,0,m,-cam.x*m,-cam.y*m);
  D.paint(c,plan,[cam.x,cam.y,cam.x+w/cam.k,cam.y+h/cam.k],cam.k,ges?.type==='move'&&plan.show.shade?{shade:'flat'}:{});
  c.setTransform(z,0,0,z,0,0);c.lineCap='butt';
  const RED='#e0122d',line=(p,col,lw,dash=[],close)=>{c.beginPath();p.forEach((q,i)=>{const s=S(q);i?c.lineTo(...s):c.moveTo(...s)});if(close)c.closePath();c.strokeStyle=col;c.lineWidth=lw;c.setLineDash(dash);c.stroke();c.setLineDash([])};
  const dot=(p,r=5,f=RED,s='#fff')=>{c.beginPath();c.arc(...S(p),r,0,7);c.fillStyle=f;c.fill();c.strokeStyle=s;c.lineWidth=2;c.stroke()};
  const pill=(p,s,a=0)=>{c.save();c.translate(...p);c.rotate(a);c.font='bold 13px "Helvetica Neue",Helvetica,Arial,sans-serif';const t=c.measureText(s).width+14;c.fillStyle=RED;c.fillRect(-t/2,-10,t,20);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='alphabetic';c.fillText(s,0,4.7);c.restore()};
  const beam=(a,b,s,n)=>{line([a,b],RED,3);dot(a);dot(b);const p=S(a),q=S(b);let t=Math.atan2(q[1]-p[1],q[0]-p[0]);while(t>Math.PI/2-.01)t-=Math.PI;while(t<-Math.PI/2-.01)t+=Math.PI;pill([(p[0]+q[0])/2-n[0]*19,(p[1]+q[1])/2-n[1]*19],s,t)};
  for(const r of plan.rooms)r.diags.forEach((d,i)=>{const on=sel?.kind==='diag'&&sel.room===r.id&&sel.i===i;line([r.pts[d.a],r.pts[d.b]],on?RED:'#777',on?2.5:1,[5,5])});
  const r=room(),i=item();
  if(sel?.kind==='room'&&r)line(r.pts,RED,1.5,[7,5],true);
  if(sel?.kind==='wall'&&r){const e=G.edge(r,sel.i);beam(e.a,e.b,(r.walls[sel.i].len?'':'≈ ')+fmt(G.wallLength(r,sel.i)),e.out)}
  if(sel?.kind==='opening'&&opening())line(G.openingShape(host(),opening(),G.hostThick(host(),plan)).rect,RED,2.5,[],true);
  if(sel?.kind==='item'&&i){
    if(G.isSeg(i)){const e=G.hostEdge({pts:[i.a,i.b]},{wall:0});if(i.type==='wall'||i.type==='line')beam(i.a,i.b,fmt(e.len),e.out);else{line([i.a,i.b],RED,2);dot(i.a);dot(i.b)}}
    else if(G.isBox(i))line(G.boxPts(i),RED,2,[],true);
    else if(i.type==='grid'){const f=D.gridFrame(plan),q=74/cam.k;line(i.axis==='v'?[[i.at,f[1]-q+12/cam.k],[i.at,f[3]+30/cam.k]]:[[f[0]-q+12/cam.k,i.at],[f[2]+30/cam.k,i.at]],RED,2)}
    else{const p=S(i.p);c.strokeStyle=RED;c.lineWidth=2;c.beginPath();c.arc(...p,16,0,7);c.stroke()}
  }
  if(shot){const q=plan.rooms.find(x=>x.id===shot.room);if(q){const e=G.edge(q,shot.i);line([e.a,e.b],RED,4)}}
  if(pick&&r)r.pts.forEach((p,k)=>dot(p,9,pick.includes(k)?RED:'#fff',pick.includes(k)?'#fff':'#000'));
  if(draft?.two){const b=draft.b||draft.next;if(b){line([draft.a,b],RED,2.5);dot(b);const n=G.hostEdge({pts:[draft.a,b]},{wall:0});if(n.len>.05)pill([(S(draft.a)[0]+S(b)[0])/2,(S(draft.a)[1]+S(b)[1])/2-18],fmt(n.len))}dot(draft.a)}
  else if(draft){
    line(draft.pts,'#000',3,[],draft.rect);
    if(!draft.rect){if(draft.next)line([draft.pts.at(-1),draft.next],'#000',2,[6,6]);draft.pts.forEach((p,k)=>dot(p,k?5:9,k===0&&draft.pts.length>2?RED:'#000'))}
  }
}
let frame=0;const redraw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;drawView()})};
function options(){
  const cancel='<button data-a="cancel">Cancel</button>';
  if(pick)return`<div><strong>${pick.length?'Now tap the opposite corner':'Tap one corner of the diagonal'}</strong>${cancel}</div>`;
  if(tool==='Select')return'';
  const t=TOOLS[tool],chips=t.chips?t.chips().map((n,i)=>`<button data-a="chip" data-i="${i}" aria-pressed="${ch()===i}">${n}</button>`).join(''):'';
  let tip=typeof t.tip==='function'?t.tip():t.tip,extra='';
  if(tool==='Room'){
    if(!ch())tip='Drag the rough shape';
    else if(!draft)tip='Tap the first corner';
    else return`<div><strong>${draft.pts.length<3?'Tap the next corner':'Tap the first corner to close'}</strong><button data-a="back">Undo corner</button>${draft.pts.length>2?'<button class="pri" data-a="finish">Close room</button>':''}</div>`;
  }
  if(draft?.two){tip='Now tap the other end';extra=cancel;return`<div><strong>${tip}</strong>${extra}</div>`}
  return`<div class="tooltip"><strong>${tip}</strong>${chips?`<span class="chips">${chips}</span>`:''}<button class="done" data-a="cancel">Done</button></div>`;
}
function render(){
  $('#planname').textContent=plan.name;document.title=plan.name+' - Plan Maker';
  $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length;$('#export').disabled=!G.bounds(plan);
  view.classList.toggle('draw',tool!=='Select'||!!pick);view.setAttribute('aria-label',`Floor plan with ${plan.rooms.length} ${plan.rooms.length===1?'room':'rooms'}`);
  rail();const o=options(),box=$('#opts');if(box.dataset.o!==o){const x=box.querySelector('.chips')?.scrollLeft||0;box.dataset.o=o;box.innerHTML=o;const n=box.querySelector('.chips');if(n)n.scrollLeft=x}
  const top=panel.scrollTop,was=panel.dataset.k,k=JSON.stringify([sel,plan.id]);panel.innerHTML=panelHTML();panel.dataset.k=k;panel.scrollTop=was===k?top:0;
  const u=$('#unit');if(u)u.value=plan.unit;
  if(focusText){focusText=false;const t=$('#itext');if(t){t.focus();t.select()}}
  redraw();
}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),4200)}


function fit(){
  const b=G.bounds(plan),{width:w,height:h}=view.getBoundingClientRect();
  if(!b){cam={k:60,x:-w/120,y:-h/120};redraw();return}
  const g=a=>plan.show.dims&&plan.items.some(i=>i.type==='grid'&&i.axis===a),sec=plan.items.some(i=>i.type==='section')?30:0,l=g('h')?100:36,t=(g('v')?100:36)+sec,r=w>560&&!small.matches?70:36,d=44+sec;
  cam.k=Math.max(4,Math.min(160,(w-l-r)/Math.max(.5,b[2]-b[0]),(h-t-d)/Math.max(.5,b[3]-b[1])));
  cam.x=(b[0]+b[2])/2-(l+w-r)/2/cam.k;cam.y=(b[1]+b[3])/2-(t+h-d)/2/cam.k;redraw();
}
function keepVisible(){                                // a real length can push the room off screen
  const r=room();if(!r)return;const{width,height}=view.getBoundingClientRect();
  if(r.pts.some(p=>{const[x,y]=S(p);return x<14||y<14||x>width-14||y>height-14}))fit();
}
function zoom(f,x,y){
  const{width,height}=view.getBoundingClientRect();x??=width/2;y??=height/2;
  const p=W(x,y);cam.k=Math.max(4,Math.min(600,cam.k*f));cam.x=p[0]-x/cam.k;cam.y=p[1]-y/cam.k;redraw();
}

// ---- Touch, pen and mouse ----
const ptr=new Map();let ges=null;
const at=e=>{const b=view.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
function itemDist(i,p){
  if(G.isSeg(i)){if(i.type==='line'&&i.style==='centre'&&!plan.show.centre||i.type==='dim'&&!plan.show.dims)return Infinity;return Math.max(0,G.segDist(p,i.a,i.b)-(i.type==='wall'?i.thick/2:0))}
  if(G.isBox(i))return i.type==='furniture'&&!plan.show.furniture?Infinity:G.inside(p,G.boxPts(i))?0:Infinity;
  if(i.type==='grid'){
    if(!plan.show.dims&&!plan.show.centre)return Infinity;const f=D.gridFrame(plan),q=74/cam.k,v=i.axis==='v',c=v?[i.at,f[1]-q]:[f[0]-q,i.at];
    return Math.min(Math.max(0,Math.hypot(p[0]-c[0],p[1]-c[1])-10/cam.k),v?G.segDist(p,c,[i.at,f[3]]):G.segDist(p,c,[f[2],i.at]));
  }
  return Math.max(0,Math.hypot(p[0]-i.p[0],p[1]-i.p[1])-8/cam.k);
}
function hit(x,y){
  const p=W(x,y),near=px=>px/cam.k;let best=null,bd=Infinity;
  for(const h of G.hosts(plan))for(const o of h.openings){const t=G.hostThick(h,plan),m=G.openingShape(h,o,t).mid,d=G.segDist(p,...m);if(d<Math.max(near(14),t/2)&&d<bd){bd=d;best={kind:'opening',[h.pts?'room':'item']:h.id,id:o.id}}}
  if(best)return best;
  for(const i of plan.items)if(!G.isBox(i)){const d=itemDist(i,p)+(i.type==='grid'||i.style==='centre'?near(5):0);if(d<near(16)&&d<bd){bd=d;best={kind:'item',item:i.id}}}
  for(const r of plan.rooms)r.walls.forEach((_,i)=>{const e=G.edge(r,i),d=G.segDist(p,e.a,e.b)-(sel?.room===r.id?near(3):0);if(d<near(18)&&d<bd){bd=d;best={kind:'wall',room:r.id,i}}});
  if(best)return best;
  const b=plan.items.findLast(i=>G.isBox(i)&&itemDist(i,p)===0);if(b)return{kind:'item',item:b.id};
  const r=plan.rooms.findLast(r=>G.inside(p,r.pts));return r?{kind:'room',room:r.id}:null;
}
function snapCorner(p){
  const l=draft?.pts.at(-1);if(!l)return p;
  const f=draft.pts[0],dx=p[0]-l[0],dy=p[1]-l[1],q=[...p],t=14/cam.k;
  if(Math.abs(p[0]-f[0])<t)q[0]=f[0];if(Math.abs(p[1]-f[1])<t)q[1]=f[1];
  if(Math.abs(dy)<Math.abs(dx)*.22)q[1]=l[1];else if(Math.abs(dx)<Math.abs(dy)*.22)q[0]=l[0];
  return q;
}
// Snaps to corners and line ends, then keeps lines straight, then lands on walls.
function snap(p,from){
  const segs=G.segments(plan),t=16/cam.k;let best=null,bd=t;
  const ends=[...segs.flat(),...plan.rooms.flatMap(r=>G.outer(r,plan.wall))];
  for(const c of ends){const d=Math.hypot(c[0]-p[0],c[1]-p[1]);if(d<bd){bd=d;best=c}}
  if(best)return[...best];
  let q=[...p],ax=-1;
  if(from){const dx=Math.abs(p[0]-from[0]),dy=Math.abs(p[1]-from[1]);if(dy<dx*.15){q[1]=from[1];ax=0}else if(dx<dy*.15){q[0]=from[0];ax=1}}
  bd=12/cam.k;let r=q;
  for(const[a,b]of segs){
    let c;
    if(ax>=0){const n=b[1-ax]-a[1-ax];if(Math.abs(n)<1e-9)continue;const s=(q[1-ax]-a[1-ax])/n;if(s<-.001||s>1.001)continue;c=[...q];c[ax]=a[ax]+(b[ax]-a[ax])*s}
    else{const x=b[0]-a[0],y=b[1]-a[1],s=((q[0]-a[0])*x+(q[1]-a[1])*y)/(x*x+y*y);if(s<0||s>1)continue;c=[a[0]+x*s,a[1]+y*s]}
    const d=Math.hypot(c[0]-q[0],c[1]-q[1]);if(d<bd){bd=d;r=c}
  }
  return r;
}
function grab(p){                                      // what a drag would move
  if(tool!=='Select'||pick)return null;
  if(sel?.kind==='opening'&&opening()&&G.segDist(p,...G.openingShape(host(),opening(),G.hostThick(host(),plan)).mid)<26/cam.k)return'opening';
  if(sel?.kind==='item'&&item()&&itemDist(item(),p)<24/cam.k)return'item';
  if(room()&&sel.kind!=='opening'&&G.inside(p,room().pts))return'room';
  return null;
}
view.addEventListener('pointerdown',e=>{
  if(e.button>1)return;view.setPointerCapture(e.pointerId);const q=at(e);ptr.set(e.pointerId,q);
  if(document.activeElement?.closest?.('#panel'))document.activeElement.blur();
  if(ptr.size===2){
    if(ges?.type==='move'&&before){const p=JSON.parse(before);plans[plans.indexOf(plan)]=p;plan=p;before=null}
    if(draft?.rect||draft?.b)draft=null;
    const[a,b]=[...ptr.values()];ges={type:'pinch',d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};redraw();return;
  }
  if(ptr.size>2)return;
  const g=e.button?null:grab(W(...q));
  ges={type:e.button?'pan':tool==='Room'&&!ch()?'rect':isTwo()?'two':g?'maybe':'pan',g,q,last:q,far:false};
});
view.addEventListener('pointermove',e=>{
  const q=at(e);
  if(!ptr.has(e.pointerId)){if(draft&&!draft.rect){draft.next=draft.two?snap(W(...q),draft.a):snapCorner(W(...q));redraw()}return}
  ptr.set(e.pointerId,q);if(!ges)return;
  if(ges.type==='pinch'){
    if(ptr.size<2)return;const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    cam.x-=(m[0]-ges.m[0])/cam.k;cam.y-=(m[1]-ges.m[1])/cam.k;zoom(d/(ges.d||1),...m);ges.d=d;ges.m=m;return;
  }
  if(!ges.far&&Math.hypot(q[0]-ges.q[0],q[1]-ges.q[1])<7)return;
  ges.far=true;
  if(ges.type==='maybe'){begin();ges.type='move';ges.pts=room()?.pts.map(p=>[...p]);ges.pos=opening()?.pos;ges.a=W(...ges.q)}
  if(ges.type==='pan'){cam.x-=(q[0]-ges.last[0])/cam.k;cam.y-=(q[1]-ges.last[1])/cam.k}
  if(ges.type==='rect'){const a=W(...ges.q),b=W(...q);draft={rect:true,pts:[a,[b[0],a[1]],b,[a[0],b[1]]]}}
  if(ges.type==='two'){const a=draft?.two&&!ges.own?draft.a:(ges.own=true,snap(W(...ges.q)));draft={two:true,a,b:snap(W(...q),a)}}
  if(ges.type==='move'){
    const d=[(q[0]-ges.q[0])/cam.k,(q[1]-ges.q[1])/cam.k];
    if(ges.g==='room'){const r=room();r.pts=ges.pts.map(p=>[p[0]+d[0],p[1]+d[1]]);G.move(r,...G.snapRoom(r,plan,12/cam.k))}
    if(ges.g==='item')G.moveItem(item(),(q[0]-ges.last[0])/cam.k,(q[1]-ges.last[1])/cam.k);
    if(ges.g==='opening'){const o=opening(),u=G.hostEdge(host(),o).u;o.pos=ges.pos+d[0]*u[0]+d[1]*u[1];G.fitOpening(host(),o)}
  }
  ges.last=q;redraw();
});
function up(e){
  if(!ptr.delete(e.pointerId))return;const g=ges;
  if(g?.type==='pinch'){if(!ptr.size)ges=null;return}
  if(ptr.size)return;ges=null;if(!g)return;
  if(e.type==='pointercancel'){if(g.type==='move')commit();if(draft?.rect||draft?.b){draft=null;render()}return}
  if(g.type==='move'){commit();return}
  if(g.type==='rect'){const p=g.far&&draft?draft.pts:(()=>{const[x,y]=W(...g.q);return[[x,y],[x+4,y],[x+4,y+3],[x,y+3]]})();finishRoom(p);return}
  if(g.type==='two'){
    if(g.far&&draft?.b){twoPoint(draft.a,draft.b);return}
    const p=W(...g.q);if(draft?.two)twoPoint(draft.a,snap(p,draft.a));else{select(null,true);draft={two:true,a:snap(p)};render()}
    return;
  }
  if(g.far){redraw();return}
  const p=W(...g.q);
  if(pick){const i=room().pts.findIndex(c=>{const s=S(c);return Math.hypot(s[0]-g.q[0],s[1]-g.q[1])<26});if(i>=0)pickCorner(i);return}
  if(tool==='Room'){
    if(!draft){draft={pts:[p]};render();return}
    const s=S(draft.pts[0]);
    if(draft.pts.length>2&&Math.hypot(s[0]-g.q[0],s[1]-g.q[1])<24){finishRoom(draft.pts);return}
    const c=snapCorner(p),l=S(draft.pts.at(-1)),n=S(c);if(Math.hypot(l[0]-n[0],l[1]-n[1])<8)return;
    draft.pts.push(c);draft.next=null;render();return;
  }
  if(tool!=='Select'){placeAt(p);return}
  select(hit(...g.q));
}
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
view.addEventListener('wheel',e=>{
  e.preventDefault();const q=at(e);
  if(e.ctrlKey||e.metaKey||(e.deltaMode===0&&Math.abs(e.deltaY)>=100&&!e.deltaX))zoom(Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.008),...q);
  else{cam.x+=e.deltaX/cam.k;cam.y+=e.deltaY/cam.k;redraw()}
},{passive:false});
document.addEventListener('keydown',e=>{
  if(dlg.open)return;const typingNow=/INPUT|SELECT/.test(e.target.tagName),z=(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z';
  if(e.key==='Escape'){if(typing){typing=false;render()}else if(draft||tool!=='Select'||pick)ACTIONS.cancel();else select(null);return}
  if(typingNow)return;
  if(z){e.preventDefault();e.shiftKey?step(redo,undo):step(undo,redo)}
  if((e.key==='Delete'||e.key==='Backspace')&&exists()){e.preventDefault();({item:ACTIONS.delitem,opening:ACTIONS.delopening,diag:ACTIONS.deldiag,room:ACTIONS.delroom})[sel.kind]?.()}
});

// ---- Dialogs, files ----
function show(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal()}
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
function plansDialog(){
  show(`<div class="head"><h2>Plans</h2><button class="link" data-d="close">Close</button></div>
  <form class="field" id="ren"><label for="pn">Name of this plan</label><div class="meas"><input id="pn" maxlength="60" autocomplete="off" value="${esc(plan.name)}"><button>Rename</button></div></form>
  <ul class="list">${[...plans].sort((a,b)=>b.updated-a.updated).map(p=>`<li><button class="item" data-d="open" data-id="${esc(p.id)}" ${p===plan?'aria-current="true"':''}><span>${esc(p.name)}</span><span>${p===plan?'Open now':p.rooms.length+(p.rooms.length===1?' room':' rooms')}</span></button><button class="link del" data-d="del" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">Delete</button></li>`).join('')}</ul>
  <div class="row"><button class="pri" data-d="new">New plan</button><button data-d="import">Open backup file</button></div>`);
}
function exportDialog(){
  const left=plan.rooms.reduce((s,r)=>s+r.walls.filter(w=>!w.len).length,0);
  show(`<div class="head"><h2>Export</h2><button class="link" data-d="close">Close</button></div>
  ${left?`<p class="warn">${left} ${left===1?'wall is':'walls are'} not measured yet. Those lengths are marked with ~ in the files.</p>`:''}
  <ul class="list">${[['pdf','PDF drawing','To scale, for printing'],['png','Picture','PNG, for sharing'],['dxf','DXF drawing','AutoCAD and SketchUp'],['json','Backup file','Open it on another device']].map(([k,a,b])=>`<li><button class="item" data-d="${k}"><span>${a}</span><span>${b}</span></button></li>`).join('')}</ul>`);
}
async function give(data,ext,type){
  const name=(plan.name.replace(/[\\/:*?"<>|\x00-\x1f]+/g,' ').trim()||'plan')+'.'+ext,file=new File([data],name,{type});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
  toast(name+' saved to your downloads.');
}
const DLG={
  close:()=>dlg.close(),
  open:b=>{dlg.close();openPlan(plans.find(p=>p.id===b.dataset.id))},
  new:()=>{let i=plans.length+1;while(plans.some(p=>p.name==='Plan '+i))i++;const p=G.newPlan('Plan '+i);p.unit=plan.unit;p.wall=plan.wall;p.show={...plan.show};plans.push(p);dlg.close();openPlan(p)},
  del:b=>{const p=plans.find(x=>x.id===b.dataset.id);show(`<div class="head"><h2>Delete ${esc(p.name)}?</h2></div><p>This removes the plan and its ${p.rooms.length} ${p.rooms.length===1?'room':'rooms'} from this device. It cannot be undone.</p><div class="row"><button data-d="keep">Keep plan</button><button class="del" data-d="really" data-id="${esc(p.id)}">Delete plan</button></div>`)},
  keep:plansDialog,
  really:b=>{plans=plans.filter(p=>p.id!==b.dataset.id);if(!plans.length)plans=[G.newPlan('My plan')];if(!plans.includes(plan))openPlan(plans[0]);else save();plansDialog()},
  import:()=>$('#file').click(),
  pdf:()=>{dlg.close();give(PM.out.pdf(plan,new Date(),PM.out.backdrop(plan)).bytes,'pdf','application/pdf')},
  png:async()=>{dlg.close();try{give(await PM.out.png(plan),'png','image/png')}catch(e){console.warn(e);toast('The picture could not be made. Try the PDF instead.')}},
  dxf:()=>{dlg.close();give(PM.out.dxf(plan),'dxf','application/dxf')},
  json:()=>{dlg.close();give(JSON.stringify(plan),'json','application/json')},
  search:()=>{dlg.close();finder.connect(false)},all:()=>{dlg.close();finder.connect(true)},off:()=>{dlg.close();finder.disconnect()},
};
dlg.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(b)DLG[b.dataset.d](b)});
dlg.addEventListener('submit',e=>{e.preventDefault();const v=$('#pn').value.trim();if(v){plan.name=v;plan.updated=Date.now();save();render();dlg.close()}});
$('#file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const p=G.clean(JSON.parse(await f.text()));p.id=G.uid();plans.push(p);dlg.close();openPlan(p);toast(p.name+' opened.')}
  catch(err){dlg.close();toast('That file could not be opened. Choose a Plan Maker backup file, ending in .json.')}
});

// ---- Laser ----
const finder=new PM.ble.RangeFinder((s,msg)=>{
  link=s;const b=$('#link'),t={off:'Connect laser',connecting:'Connecting',on:'Laser connected',lost:'Reconnecting'}[s];
  b.dataset.state=s;b.lastElementChild.textContent=t;b.setAttribute('aria-label',t);b.title=t;
  if(msg)toast(msg);if(!typing&&!ges)render();
},onReading);
function linkDialog(){
  if(link==='on'||link==='lost')show(`<div class="head"><h2>Laser connected</h2><button class="link" data-d="close">Close</button></div><p>Select a wall, then press the button on the range finder. The wall takes that length and the next wall is selected.</p><p>Area mode adds a whole rectangle room from its two readings. Volume mode adds the ceiling height too.</p><button data-d="off">Disconnect</button>`);
  else if(!finder.supported)show(`<div class="head"><h2>Bluetooth is not available here</h2><button class="link" data-d="close">Close</button></div><p>Open Plan Maker in Google Chrome on an Android phone, Android tablet, Mac or Windows computer. Safari, iPhone and iPad browsers cannot connect to the laser.</p><p>You can still draw here and type the lengths.</p>`);
  else show(`<div class="head"><h2>Connect the laser</h2><button class="link" data-d="close">Close</button></div><p>Turn on the range finder and its Bluetooth, and close the FNIRSI app.</p><div class="row"><button class="pri" data-d="search">Find range finder</button><button data-d="all">Show all devices</button></div>`);
}
$('#link').onclick=linkDialog;small.addEventListener('change',render);tiny.addEventListener('change',render);$('#plans').onclick=plansDialog;$('#export').onclick=exportDialog;
$('#undo').onclick=()=>step(undo,redo);$('#redo').onclick=()=>step(redo,undo);
$('#zin').onclick=()=>zoom(1.3);$('#zout').onclick=()=>zoom(1/1.3);$('#fit').onclick=fit;
$('#link').setAttribute('aria-label','Connect laser');

load();render();
new ResizeObserver(()=>{if(!sized){sized=true;fit()}else{keepVisible();redraw()}}).observe($('#stage'));
if(location.protocol.startsWith('http')){
  const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l);
  navigator.serviceWorker?.register('sw.js').catch(e=>console.warn(e));
}
PM.app={onReading,toScreen:S,get plan(){return plan},get sel(){return sel}};
})(globalThis.PM=globalThis.PM||{});
