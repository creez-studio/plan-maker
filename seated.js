// People who sit: solid figures instead of cards, so they stay as they are on the chair when the view turns.
// A body is modelled from soft shapes, then carved with the inked side view, so from the side it is that drawing.
(function(PM){
'use strict';
const S=2.3,H=Math.hypot,made=new Map();
// c: chains of [across, forward, up, radius]; e: soft balls [x, y, z, rx, ry, rz]; centimetres
const both=f=>[f(1),f(-1)];
const base=o=>{const w=o.w||1,s=o.s||[-3,98],h=o.h,k=o.k||1;return{
  c:[[[-14.5*w,s[0],s[1]-4*k,5*k],[-8*w,s[0],s[1]-.5*k,5.4*k],[0,s[0],s[1]+1.5*k,6*k],[8*w,s[0],s[1]-.5*k,5.4*k],[14.5*w,s[0],s[1]-4*k,5*k]],[[0,s[0]+1,s[1]+4,5*k],[0,h[0]-2,h[1]-5,4.6*k]],...(o.c||[])],
  e:[[0,s[0]-1,s[1]-15*k,14*w,12*k,16*k],[0,s[0]-1,(s[1]+50)/2-4,11.5*w,12*k,16*k],[0,-2,53,14.5*w,14*k,10*k],[0,h[0],h[1]+1,7.6*k*(o.hk||1),11*k*(o.hk||1),13*k*(o.hk||1)],...(o.e||[])]}};
const leg=(x,a,b,c,t=14,k=1)=>[[[8.6*k*Math.sign(x),0,a,8.6*k],[x,(b[0])*.5,(a+b[1])/2+.6,8*k],[x,b[0],b[1],6.6*k],[x*1.03,(b[0]*2+c[0])/3,(b[1]*2+c[1])/3,5.8*k],[x*1.06,c[0],c[1],4.5*k]],[[x*1.06,c[0]-1,c[1]-4.6*k,4.2*k],[x*1.1,c[0]+t*.6,c[1]-6*k,4*k],[x*1.12,c[0]+t,c[1]-6.6*k,2.8*k]]];
const arm=(s,a,b,c,h,x=[17,21,12,8],k=1)=>[[[(x[0]-1.5)*s,a[0],a[1]-4*k,4.6*k],[(x[0]+x[1])/2*s,(a[0]+b[0])/2,(a[1]+b[1])/2,4.2*k],[x[1]*s,b[0],b[1],3.5*k],[x[2]*s,c[0],c[1],2.5*k],[x[3]*s,h[0],h[1],3*k]]];
const arms=(...a)=>both(s=>arm(s,...a)).flat();
const L1=[[37,54],[41,9]],L2=[[33,51],[50,10]];
const POSE={
  Sit:()=>base({h:[1,121],c:[...leg(10,51,...L1),...leg(-10,49,...L2),...arms([-1,97],[2,74],[22,64],[29,62])]}),
  SitW:()=>base({w:.84,h:[0,118],s:[-3,95],c:[...leg(6,46,[42,50],[41,10],13,.8),...leg(-5,45,[44,46],[53,10],13,.8),...arms([-1,95],[5,74],[23,65],[30,64],[14.5,18.5,9,5],.85)],e:[[0,-12,131,5,5,5],[0,22,50,16,28,12]]}),
  SitPhone:()=>base({h:[5,117],s:[-2,96],c:[...leg(10,51,[37,54],[39,9]),...leg(-10,49,...L2),...arms([1,95],[9,74],[21,83],[25,88],[17,21,9,4])],e:[[0,27,91,4.4,5,9]]}),
  SitRead:()=>base({w:.88,h:[4,118],s:[-3,95],c:[...leg(10,51,[37,55],[42,9]),...leg(-10,49,[34,50],[30,9]),...arms([-1,95],[7,72],[22,76],[28,79],[15,19,12,10],.9)],e:[[0,-4,106,8.4,7,17]],b:[[0,29,84,12.5,9,15]]}),
  SitType:()=>base({h:[4,121],s:[-1,99],c:[...leg(10,51,[37,54],[36,9]),...leg(-10,49,[33,51],[47,10]),...arm(1,[1,98],[8,77],[34,78],[42,79],[17,21,13,11]),...arm(-1,[4,98],[14,79],[38,82],[46,83],[17,21,13,11])]}),
  SitTalk:()=>base({h:[0,121],s:[-4,98],c:[...leg(6,51,[36,58],[58,31],12),...leg(-9.6,49,[33,50],[36,9]),...arm(-1,[-4,97],[-1,74],[17,62],[24,61]),...arm(1,[2,98],[18,84],[31,97],[35,103],[17,24,27,28])],e:[[0,0,127,10,11,10]]}),
  SitKid:()=>base({w:.7,k:.8,h:[1,99],hk:1.24,s:[-2,79],c:[...leg(7,51,[25,54],[26,25],10,.72),...leg(-7,49,[24,50],[34,26],10,.72),...arms([-1,79],[4,64],[17,60],[22,59],[12,15,8,6],.7)]}),
  Recline:()=>({c:[[[-14.5,-39,80,5],[-7,-40,82,5.6],[7,-40,82,5.6],[14.5,-39,80,5]],[[0,-42,84,5.4],[0,-46,93,4.8]],...[1,-1].flatMap(s=>[[[8.6*s,-12,50,9],[10*s,18,s>0?64:52,7],[10.6*s,s>0?42:46,s>0?44:38,4.8]],[[10.6*s,s>0?43:47,s>0?42:37,4.4],[11.4*s,s>0?52:56,s>0?52:47,3]]]),...both(s=>arm(s,[-40,82],[-23,66],[-6,66],[1,66],[17,22,18,14])).flat()],e:[[0,-40,72,13.5,14,15],[0,-26,58,11.5,15,13],[0,-14,49,14.5,14,11],[0,-48,98,8,13,12.5]]}),
  Pianist:()=>base({w:.84,h:[9,117],s:[3,93],c:[...leg(6,46,[37,50],[41,10],13,.8),...leg(-6,45,[34,46],[27,10],13,.8),...arm(1,[2,94],[13,77],[36,79],[44,80],[14.5,20,19,18],.85),...arm(-1,[6,95],[20,80],[42,84],[50,84],[14.5,20,19,18],.85)],e:[[0,-4,130,5,5,5],[0,20,46,16,27,14]]}),
};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4};
function mesh(key){                                     // triangles as [across, forward, up] in metres
  if(made.has(key))return made.get(key);
  const p=POSE[key](),rings=PM.people.INK[key].map(r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]/10,r[2*i+1]/10])),all=rings.flat(),y0=Math.min(...all.map(q=>q[0]))-4,y1=Math.max(...all.map(q=>q[0]))+4,z0=Math.min(...all.map(q=>q[1]))-4,z1=Math.max(...all.map(q=>q[1]))+4,X=34,nx=Math.ceil(2*X/S)+1,ny=Math.ceil((y1-y0)/S)+1,nz=Math.ceil((z1-z0)/S)+1;
  const side=new Float32Array(ny*nz);
  for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){const y=y0+j*S,z=z0+k*S;let d=1e9,inn=false;for(const r of rings)for(let i=0,n=r.length;i<n;i++){const a=r[i],b=r[(i+1)%n],u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((y-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)));d=Math.min(d,H(y-a[0]-t*u,z-a[1]-t*v));if((a[1]>z)!==(b[1]>z)&&y<a[0]+(z-a[1])/(b[1]-a[1])*(b[0]-a[0]))inn=!inn}side[j*nz+k]=inn?-d:d}
  const segs=p.c.flatMap(c=>c.slice(1).map((b,i)=>{const a=c[i];return[...a,b[0]-a[0],b[1]-a[1],b[2]-a[2],b[3]-a[3],(b[0]-a[0])**2+(b[1]-a[1])**2+(b[2]-a[2])**2||1]}));
  const f=new Float32Array(nx*ny*nz).fill(9),id=(i,j,k)=>(i*ny+j)*nz+k;
  for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){const s=side[j*nz+k];if(s>2.6*S)continue;const y=y0+j*S,z=z0+k*S;
    for(let i=0;i<nx;i++){const x=-X+i*S;let d=1e3;
      for(const g of segs){const t=Math.max(0,Math.min(1,((x-g[0])*g[4]+(y-g[1])*g[5]+(z-g[2])*g[6])/g[8]));d=smin(d,H(x-g[0]-g[4]*t,y-g[1]-g[5]*t,z-g[2]-g[6]*t)-g[3]-g[7]*t,3)}
      for(const e of p.e){const u=(x-e[0])/e[3],v=(y-e[1])/e[4],w=(z-e[2])/e[5],q=H(u,v,w);d=smin(d,(q-1)*Math.min(e[3],e[4],e[5]),4)}
      for(const e of p.b||[])d=Math.min(d,Math.max(Math.abs(x)-e[3],Math.abs(y-e[1])-e[4],Math.abs(z-e[2])-e[5]));
      if(z>62||y<24)d=smin(d,Math.abs(x)-2.6,2);          // a thin core, so nothing of the drawing is lost
      f[id(i,j,k)]=Math.max(d-1,s)}}
  // surface nets: one point in every cell the surface passes through
  const at=new Int32Array(nx*ny*nz).fill(-1),v=[],tri=[];
  for(let i=0;i<nx-1;i++)for(let j=0;j<ny-1;j++)for(let k=0;k<nz-1;k++){let n=0,a=0,b=0,c=0,m=0;const q=[];for(let t=0;t<8;t++){const w=f[id(i+(t&1),j+(t>>1&1),k+(t>>2))];q.push(w);if(w<0)m++}if(!m||m===8)continue;
    for(let t=0;t<8;t++)for(const e of[1,2,4])if(!(t&e)&&(q[t]<0)!==(q[t|e]<0)){const g=q[t]/(q[t]-q[t|e]);a+=(t&1)+(e===1?g:0);b+=(t>>1&1)+(e===2?g:0);c+=(t>>2)+(e===4?g:0);n++}at[id(i,j,k)]=v.length;v.push([(-X+(i+a/n)*S)/100,(y0+(j+b/n)*S)/100,(z0+(k+c/n)*S)/100])}
  const quad=(a,b,c,d)=>{if(a<0||b<0||c<0||d<0)return;tri.push(a,b,c,a,c,d)};
  for(let i=1;i<nx-1;i++)for(let j=1;j<ny-1;j++)for(let k=1;k<nz-1;k++){const w=f[id(i,j,k)]<0;
    if(w!==(f[id(i+1,j,k)]<0))quad(at[id(i,j-1,k-1)],at[id(i,j,k-1)],at[id(i,j,k)],at[id(i,j-1,k)]);
    if(w!==(f[id(i,j+1,k)]<0))quad(at[id(i-1,j,k-1)],at[id(i,j,k-1)],at[id(i,j,k)],at[id(i-1,j,k)]);
    if(w!==(f[id(i,j,k+1)]<0))quad(at[id(i-1,j-1,k)],at[id(i,j-1,k)],at[id(i,j,k)],at[id(i-1,j,k)])}
  const o=new Float32Array(tri.length*3);tri.forEach((t,i)=>o.set(v[t],i*3));made.set(key,o);return o;
}
PM.seated={mesh,has:k=>Object.hasOwn(POSE,k)};
})(globalThis.PM=globalThis.PM||{});
