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
// onState('off'|'connecting'|'on'|'lost', message), onReading({mode, parts, result})
class RangeFinder{
  constructor(onState,onReading){this.onState=onState;this.onReading=onReading;this.device=null;this.last=0;this.wanted=false}
  get supported(){return !!navigator.bluetooth}
  async connect(any){
    let d;
    try{
      d=await navigator.bluetooth.requestDevice(any?{acceptAllDevices:true,optionalServices:[SERVICE]}:{filters:[{namePrefix:'fnirsi'},{namePrefix:'FNIRSI'}],optionalServices:[SERVICE]});
    }catch(e){if(e.name!=='NotFoundError')this.onState('off',e.message);return}
    if(this.device&&this.device!==d){this.wanted=false;this.device.gatt.disconnect()}
    this.device=d;this.wanted=true;
    d.ongattserverdisconnected=()=>{if(this.device===d)this.dropped()};
    try{await this.open()}catch(e){this.wanted=false;if(d.gatt.connected)d.gatt.disconnect();this.onState('off','Could not connect. Turn the range finder off and on, close the FNIRSI app, then try again.')}
  }
  async open(){
    this.onState('connecting');
    const c=new Collector(),svc=await(await this.device.gatt.connect()).getPrimaryService(SERVICE);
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
    this.onState('on');
  }
  receive(frame){
    let g={};
    try{for(const r of decodeFrame(frame))if(r.s===2)g[r.p]=r.v}catch(e){console.warn(e);return}
    const now=Date.now();
    if(g[1]===undefined||!g[5]||now<this.quietUntil||now-this.last<500)return;
    this.last=now;this.onReading({mode:g[1],parts:[g[2]||0,g[3]||0,g[4]||0],result:g[5]});
  }
  async dropped(){
    if(!this.wanted){this.onState('off');return}
    if(this.retrying)return;
    this.retrying=true;this.onState('lost');
    for(let i=0;i<5&&this.wanted;i++){
      await new Promise(r=>setTimeout(r,1000*(i+1)));
      try{if(this.wanted){await this.open();this.retrying=false;return}}catch{}
    }
    this.retrying=false;if(this.wanted){this.wanted=false;this.onState('off','Range finder disconnected. Turn it on and connect again.')}
  }
  disconnect(){this.wanted=false;if(this.device?.gatt.connected)this.device.gatt.disconnect();else this.onState('off')}
}
PM.ble={RangeFinder,Collector,decodeFrame};
})(globalThis.PM=globalThis.PM||{});
