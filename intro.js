// Opening: a CAD cursor draws the SP mark as one wall line, the walls get their thickness, the red door is dragged into place.
(function(PM){
'use strict';
const WALL=[[93,270.75],[188.5,270.75],[188.5,198.5],[124.5,198.5],[124.5,139.25],[316.25,139.25],[316.25,23.5],[23.5,23.5],[23.5,247.5]];
const D='M'+WALL.map(p=>p.join(' ')).join('L'),DOOR='M0 247.25h93v47H0z';
const mark=ink=>`<path d="${D}" fill="none" stroke="${ink||'#000'}" stroke-width="47" stroke-miterlimit="8"/><path d="${DOOR}" fill="#e62a32"/>`;
const A=x=>`M${x} 95.5 ${x+54.2} 0h17.6l54.2 95.5h-25L${x+63} 27.2 ${x+25} 95.5z`,C=x=>`M${x+101.3} 10.75H${x+47.75}a37 37 0 0 0 0 74H${x+101.3}`,E=x=>`M${x+86} 10.75H${x+10.75}V84.75H${x+86}M${x+10.75} 47.75H${x+79}`,P=(x,w)=>`M${x+10.75} 95.5V10.75H${x+w-30.35}a19.6 19.6 0 0 1 0 39.2H${x+10.75}`;
const word=`<path d="M98 10.75H29.2a18.45 18.45 0 0 0 0 36.9H74.9a18.55 18.55 0 0 1 0 37.1H2${P(124,96)}${C(344)}${E(467)}M573 10.75H665.3M619 10.75V95.5${P(686,95.5)}${C(920)}${E(1043)}" fill="none" stroke="#000" stroke-width="21.5" stroke-miterlimit="8"/><path d="${A(214.3)}${A(794.2)}M734.6 58h25l25.4 37.5h-25z"/>`;
PM.logo={line:`<svg class="logo" viewBox="0 0 1500 294.25" role="img" aria-label="Space Trace">${mark()}<g transform="translate(420 110) scale(.92)">${word}</g></svg>`};

const box=document.querySelector('#intro');if(!box)return;
const once='plan-maker-intro';let seen=false;try{seen=!!(sessionStorage.getItem(once)||sessionStorage.getItem('plan-maker-open'));sessionStorage.setItem(once,'1')}catch{}
if(seen){box.remove();return}
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
box.innerHTML=`<svg viewBox="-420 -150 1180 780" aria-hidden="true"><defs><pattern id="ig" width="47" height="47" patternUnits="userSpaceOnUse"><path d="M47 0H0V47" fill="none" stroke="#e7e7e5" stroke-width="1"/></pattern><clipPath id="iw"><rect x="-10" y="-10" height="120" width="0"/></clipPath></defs>
<rect class="g" x="-1400" y="-1100" width="3140" height="2700" fill="url(#ig)"/><path class="wall" d="${D}" fill="none" stroke="#000" stroke-width="2.5" stroke-miterlimit="8" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/><g class="dots"></g>
<path class="gap" d="${DOOR}" fill="none" stroke="#e62a32" stroke-width="1.6" stroke-dasharray="7 5" opacity="0"/><path class="door" d="${DOOR}" fill="#e62a32" opacity="0"/>
<g transform="translate(-134.5 372) scale(.54)" clip-path="url(#iw)">${word}</g>
<g class="cur" stroke="#000" stroke-width="1.6" fill="none"><path class="x" d="M-1500 0H-9M9 0H1700M0-1200V-9M0 9V1700" stroke="#9b9b98" stroke-width="1"/><rect class="x" x="-9" y="-9" width="18" height="18"/><path class="p" d="M0 0V26L6.6 20 11 30.500 15.500 28.500 11.200 18.500H20z" fill="#fff" stroke-width="2" stroke-linejoin="round" opacity="0"/><text class="x" x="16" y="-14" stroke="none" fill="#5e5e5e" font-size="17" font-family="Helvetica Neue,Helvetica,Arial,sans-serif"></text></g></svg>`;
const q=s=>box.querySelector(s),wall=q('.wall'),cur=q('.cur'),door=q('.door'),gap=q('.gap'),txt=q('text'),clip=q('#iw rect'),dots=q('.dots'),xs=box.querySelectorAll('.x'),arrow=q('.p');
const len=[0];for(let i=1;i<WALL.length;i++)len.push(len[i-1]+Math.hypot(WALL[i][0]-WALL[i-1][0],WALL[i][1]-WALL[i-1][1]));const all=len.at(-1);
const ease=t=>t<.5?4*t*t*t:1-(2-2*t)**3/2,out=t=>1-(1-t)**3,part=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
const T={draw:1500,thick:[1500,1900],door:[1750,2450],word:[2300,2800],end:3250};
let gone=false,start=0,shown=0;
const leave=()=>{if(gone)return;gone=true;box.classList.add('out');setTimeout(()=>box.remove(),calm?0:280)};
function frame(now){
  if(gone)return;start||=now;const t=calm?T.word[1]:now-start,n=WALL.length-1;
  const u=part(t,120,T.draw)*n,i=Math.min(n-1,Math.floor(u)),k=ease(Math.min(1,u-i)),a=WALL[i],b=WALL[i+1],p=[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],d=len[i]+(len[i+1]-len[i])*k;
  wall.setAttribute('stroke-dashoffset',1-d/all);
  for(;shown<=i;shown++)dots.insertAdjacentHTML('beforeend',`<rect x="${WALL[shown][0]-5}" y="${WALL[shown][1]-5}" width="10" height="10" fill="#fff" stroke="#e62a32" stroke-width="2"/>`);
  const w=out(part(t,...T.thick));wall.setAttribute('stroke-width',2.5+44.5*w);dots.setAttribute('opacity',1-part(t,T.thick[0],T.thick[0]+150));
  const m=ease(part(t,T.door[0]+80,T.door[1])),from=[-210,150],at=[from[0]*(1-m),from[1]*(1-m)],on=part(t,...[T.door[0],T.door[0]+120]);
  door.setAttribute('opacity',on);door.setAttribute('transform',`translate(${at})`);gap.setAttribute('opacity',on*(1-part(m,.96,1)));
  const swap=t>T.thick[0]+60;xs.forEach(e=>e.setAttribute('opacity',swap?0:1));arrow.setAttribute('opacity',swap?on*(1-part(t,T.door[1]+80,T.door[1]+260)):0);
  cur.setAttribute('transform',swap?`translate(${46+at[0]} ${270+at[1]})`:`translate(${p})`);txt.textContent=Math.round(Math.hypot(p[0]-a[0],p[1]-a[1])*2)+' cm';
  clip.setAttribute('width',1150*out(part(t,...T.word)));q('.g').setAttribute('opacity',1-part(t,T.word[0],T.word[1]));
  if(t<T.end&&!calm)requestAnimationFrame(frame);else setTimeout(leave,calm?700:0);
}
box.addEventListener('pointerdown',leave);addEventListener('keydown',leave,{once:true});requestAnimationFrame(frame);setTimeout(leave,4500);
})(globalThis.PM=globalThis.PM||{});
