// FNIRSI IR40 link. See ../BLUETOOTH-NOTES.md for the message format.
(function(PM){
'use strict';
const SERVICE=0xee01,NOTIFY=0xee02,WRITE=0xee03;
const SIZE={0x01:1,0x11:1,0x12:2,0x14:4,0x24:4,0x64:4},SCALED=new Set([2,3,4,5,9]);
function decodeFrame(b){
  const out=[];let i=2;
  while(i<b.length){
    const s=b[i],p=b[i+1],n=SIZE[b[i+2]];i+=3;
    if(!n||i+n>b.length)throw Error('Unreadable message');
    let v=0;for(let k=0;k<n;k++)v=v*256+b[i+k];i+=n;
    out.push({s,p,v:s===2&&SCALED.has(p)?v/1000:v});
  }
  return out;
}
class Collector{
  constructor(){this.buf=[]}
  push(bytes){
    this.buf.push(...bytes);const frames=[];
    while(this.buf.length>=2){
      const total=2+this.buf[0]*256+this.buf[1];
      if(total>512){this.buf=[];break}
      if(this.buf.length<total)break;
      frames.push(this.buf.splice(0,total));
    }
    return frames;
  }
}
// onState('off'|'connecting'|'on'|'lost', message, {fresh}), onReading({mode, parts, result})
// The last used range finder is remembered. Where the system allows it, the app waits for it and connects by itself.
const KEEP='plan-maker-laser',rest=ms=>new Promise(r=>setTimeout(r,ms));
const saved=()=>{try{return JSON.parse(localStorage.getItem(KEEP))}catch{return null}},keep=v=>{try{v?localStorage.setItem(KEEP,JSON.stringify(v)):localStorage.removeItem(KEEP)}catch{}};
class RangeFinder{
  constructor(onState,onReading){this.onState=onState;this.onReading=onReading;this.device=null;this.last=0;this.wanted=false;this.turn=0;this.live=false}
  get supported(){return !!navigator.bluetooth}
  get native(){return !!navigator.bluetooth?.native}            // the Mac, iPhone and Android apps
  get name(){return (this.device?.name||saved()?.name||'').replace(/^fnirsi[\s_-]*/i,'')||'Range finder'}
  get remembers(){return !!saved()}
  async connect(any){
    globalThis.STshell?.auto(false);let d;
    try{
      d=await navigator.bluetooth.requestDevice(any?{acceptAllDevices:true,optionalServices:[SERVICE]}:{filters:[{namePrefix:'fnirsi'},{namePrefix:'FNIRSI'}],optionalServices:[SERVICE]});
    }catch(e){if(e.name!=='NotFoundError')this.onState('off',e.message);return}
    await this.use(d);
  }
  async use(d){
    const t=this.take(d);
    try{this.onState('connecting');await this.open(t);if(t===this.turn)this.onState('on','',{fresh:true})}
    catch(e){if(t!==this.turn)return;this.wanted=false;d.gatt.disconnect();this.onState('off','Could not connect. Turn the range finder off and on, close the FNIRSI app, then try again.')}
  }
  take(d){
    if(this.device&&this.device!==d)this.device.gatt.disconnect();
    this.device=d;this.wanted=true;d.ongattserverdisconnected=()=>{if(this.device===d)this.dropped()};return++this.turn;
  }
  // Called when the app opens: wait for the range finder used last time.
  async auto(){
    const k=saved(),b=navigator.bluetooth;if(!k||this.wanted||!b)return;
    if(globalThis.STshell){STshell.auto(true,k.name);return}      // the Windows app looks for it and calls seek()
    if(!b.getDevices||!(this.native||'watchAdvertisements'in(globalThis.BluetoothDevice?.prototype||{})))return;
    let d;try{d=(await b.getDevices({id:k.id})).find(x=>x.id===k.id)}catch(e){console.warn(e)}
    if(d&&!this.wanted)this.wait(d);
  }
  async seek(name){                                          // Windows app only
    if(this.wanted&&this.live)return;
    try{const d=await navigator.bluetooth.requestDevice({filters:[{name}],optionalServices:[SERVICE]}),t=this.take(d);await this.open(t);if(t===this.turn)this.onState('on','',{fresh:true})}catch(e){if(!this.live)this.wanted=false}
  }
  async wait(d){                                             // quiet: nothing shows until it is there
    const t=this.take(d),from=Date.now();
    while(t===this.turn&&this.wanted){
      try{
        if(!this.native&&d.watchAdvertisements)await this.heard(d);
        await this.open(t,true);if(t===this.turn)this.onState('on','',{fresh:true});return;
      }catch{}
      if(!this.native&&Date.now()-from>6e5){if(t===this.turn)this.wanted=false;return}
      await rest(this.native?1500:6000);
    }
  }
  async heard(d){const stop=new AbortController();try{await new Promise((r,j)=>{d.addEventListener('advertisementreceived',r,{once:true,signal:stop.signal});d.watchAdvertisements({signal:stop.signal}).catch(j)})}finally{stop.abort()}}
  async open(t,patient){
    const c=new Collector(),svc=await(await this.device.gatt.connect(patient?{patient}:undefined)).getPrimaryService(SERVICE);
    if(this.notify)this.notify.oncharacteristicvaluechanged=null;
    this.notify=await svc.getCharacteristic(NOTIFY);
    this.notify.oncharacteristicvaluechanged=e=>{
      const v=e.target.value;
      for(const f of c.push(new Uint8Array(v.buffer,v.byteOffset,v.byteLength)))this.receive(f);
    };
    await this.notify.startNotifications();
    this.quietUntil=Date.now()+1000;                 // the state reply can repeat an old measurement
    try{
      const w=await svc.getCharacteristic(WRITE),ask=Uint8Array.from([0,7,2,7,0x0e,0,0,0,0]);
      await(w.properties.write?w.writeValueWithResponse(ask):w.writeValueWithoutResponse(ask));
    }catch(e){console.warn('State request failed',e)}
    if(t!==this.turn)throw Error('Replaced');
    if(!this.device.gatt.connected)throw Error('Gone again');
    this.live=true;keep({id:this.device.id,name:this.device.name||''});
  }
  receive(frame){
    let g={};
    try{for(const r of decodeFrame(frame))if(r.s===2)g[r.p]=r.v}catch(e){console.warn(e);return}
    const now=Date.now();
    if(g[1]===undefined||!g[5]||now<this.quietUntil||now-this.last<500)return;
    this.last=now;this.onReading({mode:g[1],parts:[g[2]||0,g[3]||0,g[4]||0],result:g[5]});
  }
  async dropped(){
    if(!this.live)return;                                    // the attempt that failed reports it itself
    this.live=false;if(!this.wanted){this.onState('off');return}
    const t=++this.turn,from=Date.now();this.onState('lost');
    for(let i=0;Date.now()-from<15000&&t===this.turn&&this.wanted;i++){
      await rest(1000*Math.min(3,i+1));
      try{if(t===this.turn&&this.wanted){await this.open(t);if(t===this.turn)this.onState('on');return}}catch{}
    }
    if(t!==this.turn||!this.wanted)return;
    this.onState('off','Range finder switched off. '+(this.native?'It connects by itself when you turn it on.':'Turn it on to connect again.'));
    if(globalThis.STshell){this.wanted=false;this.auto()}else this.wait(this.device);
  }
  disconnect(){const on=this.live;this.wanted=false;this.live=false;this.turn++;keep(null);globalThis.STshell?.auto(false);this.device?.gatt.disconnect();this.onState('off')}
}
PM.ble={RangeFinder,Collector,decodeFrame};
})(globalThis.PM=globalThis.PM||{});
