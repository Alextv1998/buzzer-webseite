/* SHOWLEX Broadcast-Studio — shared schema and presets */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Studio60=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const themes=[
 ['original','SHOWLEX Original','#081222','#142b49','#f97316','#315b89','Arial','solid','diagonal',100],
 ['prime','Prime Time','#071426','#172c48','#f5ce75','#9b7940','Georgia','solid','lights',100],
 ['night','Game Night','#10254a','#234d85','#ff9f1c','#38bdf8','Trebuchet MS','solid','circles',100],
 ['stakes','High Stakes','#160b10','#38171f','#ef4444','#9f2538','Arial','double','embers',100],
 ['retro','Retro TV','#30251e','#544030','#f0c36b','#b47b43','Georgia','bulbs','lights',100],
 ['festival','Music Festival','#160e2b','#39234e','#ff7b32','#8b5cf6','Arial','solid','waves',100],
 ['glass','Glass Studio','#10182e','#394764','#d9e8ff','#8197bd','Arial','solid','orbs',60],
 ['esports','Esports','#101914','#24362c','#a3e635','#4d725a','monospace','glow','hexagons',100]
].map(([id,name,bg,panel,accent,border,font,frame,pattern,opacity])=>({id,name,bg,panel,accent,border,text:'#ffffff',font,frame,pattern,opacity,radius:20,effects:80,teamColors:true}));
const types=[
 ['players','Spielernamen / Karten',1],['avatars','Spieleravatare',1],['teams','Teams / Logos',1],['ratings','Wertungen',1],['ranking','Rangliste',1],['status','Spielerstatus',1],['webcam','Webcam-Rahmen',1],
 ['game','Spielname und Regeln',1],['question','Fragen und Aufgaben',1],['options','Antwortmöglichkeiten',1],['answers','Spielerantworten',1],['drawing','Handschriftliche Antworten',1],['grade','Richtig-/Falsch-Anzeige',1],['buzzer','Buzzer-Reihenfolge',1],['buzztime','Buzzer-Zeiten',1],['timer','Timer / Countdown',1],['progress','Fortschrittsbalken',1],
 ['prompter','Teleprompter',0],['board','Interaktive Spielfelder',0],['show','Showtitel / Logo',1],['rounds','Rundenübersicht',0],['duel','Spieler- / Teamduelle',1],['winner','Siegeranzeige',0],['results','Ergebnisübersicht',1],['stats','Statistiken',0],['ticker','Laufschrift / Nachrichten',1],['lowerthird','Einblendungen / Bauchbinden',1],['image','Bilder / GIFs',1],['video','Videos',0],['audio','Audio-Visualisierung',0],['background','Hintergründe',1],['text','Freie Texte',1],['shape','Formen / Linien',1],['html','HTML-Elemente',0],['external','Externe Webseiten',0],['source','OBS-Quellenplatzhalter',1]
].map(([id,name,ready])=>({id,name,ready:!!ready}));
const clone=x=>JSON.parse(JSON.stringify(x));
const id=(v,d='')=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v)?v:d;
const str=(v,d='',n=300)=>typeof v==='string'?v.slice(0,n):d;
const num=(v,d,min,max)=>v!==''&&v!=null&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):d;
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
const choice=(v,arr,d)=>arr.includes(v)?v:d;
const themeId=v=>choice(v,themes.map(t=>t.id),'');
const fontList=['Arial','Georgia','Trebuchet MS','monospace','system-ui','Verdana','Impact'];
function style(v={}){v=v&&typeof v==='object'?v:{};let o={};for(const k of ['bg','panel','accent','border','text']){const c=color(v[k],null);if(c)o[k]=c;}for(const [k,min,max] of [['opacity',0,100],['radius',0,100],['effects',0,100]])if(v[k]!=null&&Number.isFinite(Number(v[k])))o[k]=num(v[k],0,min,max);if(fontList.includes(v.font))o.font=v.font;if(['solid','double','bulbs','glow','none'].includes(v.frame))o.frame=v.frame;if(['diagonal','lights','circles','embers','waves','orbs','hexagons','none'].includes(v.pattern))o.pattern=v.pattern;if(typeof v.teamColors==='boolean')o.teamColors=v.teamColors;return o;}
function scope(v={}){return {theme:themeId(v?.theme),style:style(v?.style)};}
function element(v={},i=0,w=1920,h=1080){const type=choice(v.type,types.map(t=>t.id),'text');return {id:id(v.id,'layer-'+(i+1)),type,name:str(v.name,types.find(t=>t.id===type).name,90)||type,x:num(v.x,80,-w*2,w*2),y:num(v.y,80,-h*2,h*2),w:num(v.w,480,8,w*2),h:num(v.h,180,8,h*2),rotation:num(v.rotation,0,-360,360),opacity:num(v.opacity,100,0,100),fontSize:num(v.fontSize,36,8,300),hidden:v.hidden===true,locked:v.locked===true,group:id(v.group),text:str(v.text,'',4000),url:typeof v.url==='string'&&/^https?:\/\//i.test(v.url)?v.url.slice(0,2000):'',metric:id(v.metric,'all'),target:id(v.target,'all'),limit:Math.round(num(v.limit,0,0,40)),cols:Math.round(num(v.cols,0,0,20)),mode:choice(v.mode,['players','teams'],'players'),align:choice(v.align,['left','center','right'],'center'),mask:choice(v.mask,['none','circle','rounded'],'none'),transparent:v.transparent===true,webcams:v.webcams===true,theme:themeId(v.theme),style:style(v.style),duration:num(v.duration,300,1,86400),goal:num(v.goal,15,1,100000000),started:num(v.started,0,0,9e15),startOnPublish:v.startOnPublish===true};}
function unique(arr){const seen=new Set();return arr.filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return true;});}
function layout(v={}){const width=Math.round(num(v.width,1920,160,7680)),height=Math.round(num(v.height,1080,90,4320));return {id:id(v.id,'layout'),name:str(v.name,'Neues Layout',90)||'Neues Layout',width,height,game:str(v.game,'',100),theme:themeId(v.theme),style:style(v.style),transparent:v.transparent===true,elements:unique((Array.isArray(v.elements)?v.elements:[]).slice(0,100).filter(x=>x&&typeof x==='object').map((x,i)=>element(x,i,width,height)))};}
function collection(v={}){return {revision:Math.round(num(v.revision,0,0,1e9)),show:scope(v.show),games:Object.fromEntries(Object.entries(v.games||{}).filter(([k])=>k&&k.length<=100&&!['__proto__','constructor','prototype'].includes(k)).slice(0,100).map(([k,x])=>[k,scope(x)])),layouts:unique((Array.isArray(v.layouts)?v.layouts:[]).slice(0,60).filter(x=>x&&typeof x==='object').map(layout)),published:unique((Array.isArray(v.published)?v.published:[]).slice(0,60).filter(x=>x&&typeof x==='object').map(layout)),templates:unique((Array.isArray(v.templates)?v.templates:[]).slice(0,40).filter(x=>x&&typeof x==='object').map(layout))};}
function resolve(...scopes){let t=clone(themes[0]);for(const s of scopes){if(s?.theme){const p=themes.find(t=>t.id===s.theme);if(p)t=clone(p);}Object.assign(t,style(s?.style));}return t;}
const e=(type,x,y,w,h,extra={})=>({type,x,y,w,h,...extra});
const templates=[
 ['quiz','Klassische Quizshow',6,[e('show',45,30,1360,95),e('timer',1450,30,425,95),e('question',45,150,1830,240,{fontSize:58}),e('options',45,410,1830,190,{cols:4}),e('players',45,630,1830,405,{cols:6,webcams:true})]],
 ['music','Musikquiz',4,[e('game',45,30,1390,115),e('timer',1460,30,415,115),e('text',45,170,1830,95,{text:'Kategorie',fontSize:52}),e('audio',45,290,1830,220),e('players',45,540,1830,420,{cols:4,webcams:true}),e('buzzer',45,980,1830,65,{fontSize:24})]],
 ['ranking','Rangliste',4,[e('show',45,30,1830,135),e('ranking',200,190,1520,845,{fontSize:50})]],
 ['answers','Antwortauflösung',4,[e('question',45,30,1830,220,{fontSize:56}),e('results',45,275,1830,760,{cols:4,webcams:true,fontSize:38})]],
 ['prompter','Teleprompter',4,[e('game',45,30,1320,100),e('timer',1390,30,485,100),e('webcam',45,155,550,410,{text:'Aktiver Kandidat'}),e('prompter',620,155,1255,700,{fontSize:48}),e('ratings',45,590,550,265),e('progress',620,880,1255,155),e('players',45,880,550,155,{cols:4,fontSize:22})]],
 ['board','Spielbrett',4,[e('game',45,30,1350,100),e('timer',1420,30,455,100),e('board',45,155,1260,810,{cols:6,limit:36}),e('players',1330,155,545,810,{cols:1,webcams:true,fontSize:30}),e('progress',45,990,1830,55,{fontSize:25})]],
 ['pause','Pause',4,[e('show',45,40,1830,130),e('text',120,205,1680,130,{text:'Wir sind gleich zurück!',fontSize:76,transparent:true}),e('timer',535,360,850,205,{text:'Pause',duration:300,fontSize:110,startOnPublish:true}),e('progress',435,590,1050,50,{text:'Pause',fontSize:24}),e('ranking',150,670,1620,270,{fontSize:28}),e('ticker',45,960,1830,75,{text:'Bis gleich!',fontSize:32})]],
 ['duel','Duell',2,[e('question',45,30,1830,205,{fontSize:54}),e('duel',45,260,1830,570,{cols:2,limit:2,webcams:true,fontSize:45}),e('options',45,850,1320,185,{cols:4,fontSize:30}),e('timer',1390,850,485,185,{fontSize:72})]]
].map(([id,name,count,elements])=>({id,name,count,layout:layout({id,name,width:1920,height:1080,elements:elements.map((x,i)=>({...x,id:'layer-'+(i+1)}))})}));
function source(l,elementId){if(!elementId)return l;const el=l.elements.find(x=>x.id===elementId&&!x.hidden);if(!el)return null;return {...l,width:Math.max(8,Math.round(el.w)),height:Math.max(8,Math.round(el.h)),transparent:true,elements:[{...el,x:0,y:0,rotation:0}]};}
return {themes,types,templates,fonts:fontList,layout,element,collection,scope,style,resolve,source,clone,id};
});
