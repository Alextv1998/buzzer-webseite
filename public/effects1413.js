(function(root,factory){if(typeof module==='object')module.exports=factory();else root.Effects1413=factory();})(this,function(){
'use strict';
const names={reverse:'Rückwärts',pitch:'Tonhöhe',robot:'Roboter',echo:'Echo',hall:'Hall',phone:'Telefonfilter',water:'Unterwasser',distort:'Verzerrung',bass:'Bassverstärkung',bit:'8-Bit',stutter:'Stottern'};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function process(input,sr,opts={}){
 const fx=new Set(opts.effects||[]),a=clamp(Number(opts.amount)||0,0,100)/100,shift=clamp(Number(opts.pitch)||0,-12,12),out=Float32Array.from(input);let x=out;
 if(fx.has('reverse'))x.reverse();
 if(fx.has('pitch')&&shift){const factor=2**(shift/12),len=x.length,y=new Float32Array(len),win=new Float32Array(len),grain=Math.max(128,Math.round(sr*.045)),hop=Math.floor(grain/2);for(let pos=-hop;pos<len;pos+=hop){for(let j=0;j<grain;j++){const i=pos+j;if(i<0||i>=len)continue;const ix=clamp(pos+(j-grain/2)*factor+grain/2,0,len-1),k=Math.floor(ix),f=ix-k,w=.5-.5*Math.cos(2*Math.PI*j/(grain-1));y[i]+=(x[k]*(1-f)+x[Math.min(k+1,len-1)]*f)*w;win[i]+=w;}}for(let i=0;i<len;i++)y[i]/=win[i]||1;x=y;}
 let low=0,low2=0,held=0;const alp=(hz)=>1-Math.exp(-2*Math.PI*hz/sr);
 const step=Math.max(1,Math.round(1+a*8)),levels=Math.max(8,Math.round(256/(1+a*10))),slice=Math.max(1,Math.round(sr*.13)),repeat=Math.max(2,Math.round(2+a*3));
 for(let i=0;i<x.length;i++){
  let v=x[i];if(fx.has('stutter'))v=x[Math.floor(i/(slice*repeat))*(slice*repeat)+i%slice];
  if(fx.has('robot'))v=v*(1-a)+v*Math.sin(2*Math.PI*(35+65*a)*i/sr)*a;
  if(fx.has('phone')){low+=alp(400)*(v-low);low2+=alp(2800)*(v-low-low2);v=v*(1-a)+low2*a;}
  if(fx.has('water')){low+=alp(450)*(v-low);v=v*(1-a)+low*a;}
  if(fx.has('bass')){low+=alp(180)*(v-low);v+=low*a*1.6;}
  if(fx.has('distort'))v=Math.tanh(v*(1+12*a));
  if(fx.has('bit')){if(i%step===0)held=Math.round(v*levels)/levels;v=held;}
  x[i]=clamp(v,-1,1);
 }
 const dry=x.slice();for(let i=0;i<x.length;i++){let v=x[i];if(fx.has('echo')){const k=Math.round(sr*.24);if(i>=k)v+=dry[i-k]*.65*a;if(i>=2*k)v+=dry[i-2*k]*.3*a;}if(fx.has('hall'))for(const [d,g] of [[.031,.22],[.067,.18],[.113,.13],[.187,.09],[.293,.06]]){const k=Math.round(sr*d);if(i>=k)v+=dry[i-k]*g*a;}x[i]=clamp(v,-1,1);}
 return x;
}
function wav(channels,sr){const n=channels[0].length,c=channels.length,b=new ArrayBuffer(44+n*c*2),v=new DataView(b);const str=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j));};str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,c,true);v.setUint32(24,sr,true);v.setUint32(28,sr*c*2,true);v.setUint16(32,c*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,b.byteLength-44,true);for(let i=0;i<n;i++)for(let j=0;j<c;j++)v.setInt16(44+(i*c+j)*2,Math.round(clamp(channels[j][i],-1,1)*32767),true);return b;}
return {names,process,wav};
});
