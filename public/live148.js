/* SHOWLEX 1.4.10 – read-only live mirror of the actual player DOM. */
(function(){
'use strict';
const TAGS=new Set('main section article div header footer nav h1 h2 h3 h4 h5 h6 p span small strong b em i u s br hr button input textarea select option optgroup label details summary table thead tbody tfoot tr th td ol ul li dl dt dd progress meter figure figcaption img canvas video audio a time output fieldset legend mark pre code'.split(' '));
const ATTR=new Set('id class style hidden disabled type min max step placeholder title colspan rowspan width height role open checked selected multiple size maxlength autocomplete tabindex dir lang for'.split(' '));
const LIMIT=1200000, IMAGE=/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const safeImg=s=>typeof s==='string'&&s.length<=1000000&&IMAGE.test(s);
function safeStyle(s){return String(s||'').slice(0,8000).split(';').filter(v=>!/[\\@]|url\s*\(|expression\s*\(|behavior\s*:|-moz-binding/i.test(v)).join(';');}
function attrs(e){const a={};for(const {name,value} of e.attributes)if(ATTR.has(name)||/^aria-[a-z-]+$|^data-[a-z0-9-]+$/.test(name)){a[name]=name==='style'?safeStyle(value):value.slice(0,4000);}
 return a;
}
function picture(e){try{if(e.tagName==='IMG'&&safeImg(e.currentSrc||e.src))return e.currentSrc||e.src;
 const w=e.videoWidth||e.naturalWidth||e.width,h=e.videoHeight||e.naturalHeight||e.height;if(!w||!h)return '';
 const c=e.ownerDocument.createElement('canvas'),s=Math.min(1,960/w,960/h);c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));const ctx=c.getContext('2d');if(!ctx)return '';ctx.drawImage(e,0,0,c.width,c.height);const s64=c.toDataURL('image/webp',.82);return safeImg(s64)?s64:'';
 }catch{return '';}}
function capture(doc){
 const view=doc.getElementById('playerView'),win=doc.defaultView;if(!view||view.hidden||view.classList.contains('hidden'))return null;
 let count=0,budget=LIMIT-10000;
 function node(n,depth=0){
  if(depth>32||++count>4500||budget<0)return null;
  if(n.nodeType===3){const t=n.nodeValue.slice(0,20000);budget-=t.length*3+20;return {t};}
  if(n.nodeType!==1)return null;const tag=n.localName;if(!TAGS.has(tag))return null;
  const a=attrs(n),out={tag,a,c:[]};budget-=JSON.stringify(a).length*3+80;
  if(n.hidden||n.classList.contains('hidden')||win.getComputedStyle(n).display==='none'||win.getComputedStyle(n).visibility==='hidden'){a.hidden='';return out;}
  if(tag==='input'&&['password','file','hidden'].includes(n.type)){a.hidden='';a.type='text';return out;}
  if(tag==='input'||tag==='select'||tag==='textarea'){out.v=String(n.value||'').slice(0,20000);if(tag==='input')out.checked=n.checked;if(tag==='select'&&n.multiple)out.selected=[...n.options].map(x=>x.selected);budget-=out.v.length*3;}
  if(tag==='img'||tag==='canvas'||tag==='video'){const src=picture(n);if(src&&src.length<budget){out.image=src;budget-=src.length;}out.w=n.clientWidth||n.width||0;out.h=n.clientHeight||n.height||0;}
  if(n.scrollTop||n.scrollLeft)out.scroll=[n.scrollLeft,n.scrollTop];
  if(tag!=='textarea'&&tag!=='canvas'&&tag!=='video'&&tag!=='audio'){
   // Closed details only contain the shown summary; no hidden answers leak.
   const children=tag==='details'&&!n.open?[...n.children].filter(c=>c.localName==='summary'):[...n.childNodes];
   for(const c of children){const x=node(c,depth+1);if(x)out.c.push(x);}
  }
  return out;
 }
 const main=view.closest('main'),root={tag:'main',a:main?attrs(main):{class:'wrap'},c:[]};
 if(main)for(const e of main.children){if(e===view){root.c.push(node(view));break;}if(e.matches('.brand-title,#brandVersion,#connectionNotice,p')){const x=node(e);if(x)root.c.push(x);}}
 else root.c.push(node(view));
 const f={w:Math.max(240,Math.min(4096,win.innerWidth||800)),h:Math.max(180,Math.min(4096,win.innerHeight||600)),scroll:[win.scrollX||0,win.scrollY||0],body:attrs(doc.body),root};
 return JSON.stringify(f).length<=LIMIT?f:null;
}
function render(doc,f){
 if(!f||!f.root||!doc.body)return false;let count=0;const deferred=[];
 function setAttrs(e,a){for(const [k,v] of Object.entries(a||{})){if(typeof v!=='string'||(!ATTR.has(k)&&!/^aria-[a-z-]+$|^data-[a-z0-9-]+$/.test(k)))continue;if(k==='type'&&['password','file','hidden'].includes(v))continue;try{e.setAttribute(k,k==='style'?safeStyle(v):v.slice(0,4000));}catch{}}}
 function create(n,depth=0){if(!n||depth>32||++count>4500)return null;if(typeof n.t==='string')return doc.createTextNode(n.t.slice(0,20000));if(!TAGS.has(n.tag))return null;
  const visual=['canvas','video','img'].includes(n.tag),e=doc.createElement(visual?'img':n.tag==='audio'?'span':n.tag);setAttrs(e,n.a);
  if(visual){if(safeImg(n.image))e.src=n.image;else {e.alt=n.tag==='canvas'?'Zeichenfläche':n.tag==='video'?'Video':'Bild';}if(Number(n.w)>0)e.style.width=Math.min(4096,n.w)+'px';if(Number(n.h)>0)e.style.height=Math.min(4096,n.h)+'px';}
  for(const c of Array.isArray(n.c)?n.c:[]){const child=create(c,depth+1);if(child)e.append(child);}
  if(n.tag==='input'||n.tag==='textarea'||n.tag==='select'){if(typeof n.v==='string')e.value=n.v.slice(0,20000);if(n.tag==='input')e.checked=n.checked===true;if(n.tag==='select'&&Array.isArray(n.selected))for(let i=0;i<e.options.length;i++)e.options[i].selected=n.selected[i]===true;}
  if(Array.isArray(n.scroll))deferred.push(()=>{e.scrollLeft=Number(n.scroll[0])||0;e.scrollTop=Number(n.scroll[1])||0;});
  return e;
 }
 const root=create(f.root);if(!root)return false;for(const a of [...doc.body.attributes])doc.body.removeAttribute(a.name);setAttrs(doc.body,f.body);doc.body.replaceChildren(root);doc.body.inert=true;for(const cb of deferred)cb();try{doc.defaultView.scrollTo(Number(f.scroll?.[0])||0,Number(f.scroll?.[1])||0);}catch{}return true;
}
const captures=new WeakMap();
function frame(fr,record){
 let d;try{d=fr.contentDocument;}catch{return;}
 if(!d?.body||!d.getElementById('live148Mirror'))return;
 let cache=captures.get(fr);if(!cache||cache.doc!==d){
  cache={doc:d,at:0};captures.set(fr,cache);
  // Only trusted, local SHOWLEX styles are copied from the host application.
  for(const original of document.querySelectorAll('style,link[rel="stylesheet"]')){
   if(original.tagName==='STYLE'){const e=d.createElement('style');e.textContent=original.textContent;d.head.append(e);}
   else{try{const u=new URL(original.href,location.href);if(u.origin!==location.origin)continue;const e=d.createElement('link');e.rel='stylesheet';e.href=u.href;d.head.append(e);}catch{}}
  }
 }
 const shell=fr.parentElement,indicator=shell?.previousElementSibling;
 const f=record?.frame;const fresh=f&&Date.now()-record.at<5500;
 if(indicator)indicator.textContent=fresh?'● LIVE · schreibgeschützt':'Warte auf Live-Bild …';
 if(!fresh){if(cache.at!==0||!d.body.firstChild){d.body.replaceChildren();cache.at=0;}fr.style.visibility='hidden';if(shell)shell.style.height='96px';return;}
 const width=Math.max(240,Math.min(4096,Number(f.w)||800)),height=Math.max(180,Math.min(4096,Number(f.h)||600)),maxWidth=shell?.clientWidth||width,scale=Math.min(1,maxWidth/width,640/height);
 fr.style.width=width+'px';fr.style.height=height+'px';fr.style.transform='scale('+scale+')';fr.style.visibility='visible';if(shell)shell.style.height=Math.max(1,height*scale)+'px';
 if(cache.at!==record.at){if(render(d,f))cache.at=record.at;}
}
window.showlexLive148={capture,render,frame};
if(window.isPreview145)return;
let active=false,lease=0,last='',lastAt=0;
socket.on('live-capture148',p=>{active=p?.active===true;lease=Date.now()+4500;if(!active){last='';lastAt=0;}else tick();});
socket.on('disconnect',()=>{active=false;last='';});
function tick(){
 if(!active||Date.now()>lease||role!=='player'||!sessionReady||!socket.connected)return;
 try{const f=capture(document);if(!f)return;const s=JSON.stringify(f),now=Date.now();if(s===last&&now-lastAt<1800)return;last=s;lastAt=now;rawEmit('player-live-frame148',f);}catch{}
}
setInterval(tick,250);
})();
