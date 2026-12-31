// The range finder card: comes up when the laser connects, turning as a 3D picture. Drag to turn it.
// device.webp holds 60 views, 6 degrees apart, rendered from device/range-finder.blend.
(function(PM){
'use strict';
const N=60,COLS=10,W=360,H=420,FRONT=0;
let sheet=null,box=null,angle=0,speed=0,goal=null,raf=0,last=0,hold=null,timer=0,state='';
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const load=()=>sheet||=new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>{sheet=null;j(Error('Picture of the range finder not loaded'))};i.src='device.webp'});
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function make(){
  box=document.createElement('section');box.id='found';box.setAttribute('role','status');box.hidden=true;
  box.innerHTML='<button class="icon" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h2></h2><canvas width="'+W+'" height="'+H+'" role="img" aria-label="Laser range finder. Drag to turn it."></canvas><p></p>';
  document.body.append(box);box.querySelector('button').onclick=hide;
  const c=box.querySelector('canvas');
  c.addEventListener('pointerdown',e=>{hold={x:e.clientX,a:angle,t:e.timeStamp};goal=null;speed=0;clearTimeout(timer);try{c.setPointerCapture(e.pointerId)}catch{}});
  c.addEventListener('pointermove',e=>{if(!hold)return;const a=hold.a+(e.clientX-hold.x)*.9,dt=Math.max(8,e.timeStamp-hold.t);speed=(a-angle)/dt*16;angle=a;hold.t=e.timeStamp;draw()});
  for(const t of['pointerup','pointercancel'])c.addEventListener(t,()=>{if(!hold)return;hold=null;run();if(state==='on')leaveIn(5000)});
}
let picture=null;
function draw(){
  if(!picture)return;const c=box.querySelector('canvas').getContext('2d'),i=((Math.round(angle/360*N)+FRONT)%N+N)%N;
  c.clearRect(0,0,W,H);c.drawImage(picture,i%COLS*W,Math.floor(i/COLS)*H,W,H,0,0,W,H);
}
function run(){cancelAnimationFrame(raf);last=0;raf=requestAnimationFrame(step)}
function step(t){
  if(box.hidden)return;const dt=last?Math.min(3,(t-last)/16.7):1;last=t;
  if(!hold){
    if(goal){goal.t=Math.min(1,goal.t+dt/goal.n);const k=1-(1-goal.t)**3;angle=goal.a+(goal.b-goal.a)*k;if(goal.t===1)goal=null}
    else if(state==='connecting')angle+=2.2*dt;
    else{angle+=speed*dt;speed*=.94**dt;if(Math.abs(speed)<.05)return draw()}
  }
  draw();raf=requestAnimationFrame(step);
}
const leaveIn=ms=>{clearTimeout(timer);timer=setTimeout(hide,ms)};
function hide(){clearTimeout(timer);cancelAnimationFrame(raf);if(box&&!box.hidden){box.classList.remove('up');const b=box;setTimeout(()=>{if(!b.classList.contains('up'))b.hidden=true},calm()?0:320)}}
// what: 'connecting' keeps turning, 'on' settles with the screen to the front, 'fail' closes
function show(what,name){
  if(what==='fail'){hide();return}
  if(!box)make();const fresh=box.hidden||!box.classList.contains('up');state=what;
  box.querySelector('h2').innerHTML=esc(name||'Range finder');box.dataset.state=what;
  box.querySelector('p').textContent=what==='on'?'Connected. Press its button to measure.':'Connecting';
  load().then(i=>{picture=i;draw()}).catch(e=>console.warn(e));
  if(fresh){box.hidden=false;box.offsetWidth;box.classList.add('up');angle=what==='on'?-400:-140}
  if(what==='on'){const turn=Math.ceil((angle+(fresh?300:120))/360)*360;goal=calm()?null:{a:angle,b:turn,t:0,n:fresh?95:60};if(calm())angle=turn;leaveIn(5200)}else clearTimeout(timer);
  speed=0;run();
}
PM.card={show,hide,get angle(){return angle},get up(){return!!box&&!box.hidden&&box.classList.contains('up')}};
})(globalThis.PM=globalThis.PM||{});
