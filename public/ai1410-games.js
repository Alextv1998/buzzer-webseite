'use strict';
// Special game state independent from answer keys used by decision engine.
const crypto=require('crypto');
const str=(v,max=1000)=>String(v??'').trim().slice(0,max);
const num=v=>{const n=Number(v);if(!Number.isFinite(n))throw Error('Ungültige Zahl');return n;};
const wrong=()=>{throw Error('Aktion nicht freigegeben');};
function create(p,ids,now=Date.now()){
 const mode=p.mode;if(!['sources','package','blackjack','duo','weighted','english','spell'].includes(mode)||!ids.length)throw Error('Spiel und Teilnehmer wählen');
 const g={id:crypto.randomUUID(),mode,phase:'open',ids,question:str(p.question),category:str(p.category,80),rows:Object.fromEntries(ids.map(id=>[id,{locked:false,answer:'',time:null}])),started:now,seconds:Math.max(0,Math.min(3600,Number(p.seconds)||0)),awarded:false};
 if(mode==='sources'){if(!Array.isArray(p.sources)||p.sources.length!==7||p.sources.some(s=>!str(s.name)||!str(s.hint))||!str(p.solution))throw Error('Genau sieben Informationsquellen und Lösung erforderlich');g.sources=p.sources.map(s=>({name:str(s.name,80),hint:str(s.hint)}));g.solution=str(p.solution);g.release=0;for(const r of Object.values(g.rows)){r.selected=[];r.used=0;}g.seconds=0;}
 if(mode==='package'){if(!Array.isArray(p.items)||p.items.length<2||p.items.length>30)throw Error('2–30 Fragen erforderlich');g.limit=num(p.limit);if(g.limit<=0)throw Error('Gewichtslimit muss positiv sein');g.items=p.items.map(x=>({question:str(x.question),weight:num(x.weight),value:num(x.value)}));if(g.items.some(x=>!x.question||x.weight<0||x.value<0))throw Error('Fragen, Gewichte und Werte prüfen');for(const r of Object.values(g.rows))r.picks={};}
 if(mode==='weighted'){if(!Array.isArray(p.items)||p.items.length!==3)throw Error('Drei Fragen erforderlich');g.items=p.items.map(x=>({question:str(x.question),weight:num(x.weight)}));g.solution=g.items.reduce((z,x,i)=>z+x.weight*(i+1),0);}
 if(mode==='english'){g.words=str(p.phonetic).split(/\s+/).filter(Boolean);if(!g.words.length)throw Error('Englische Frage fehlt');g.count=0;g.solution=str(p.solution);g.queue=[];g.correctId=null;}
 if(mode==='spell'){g.solution=str(p.solution);g.turn=null;g.letters=[];}
 if(mode==='duo'){g.solution=str(p.solution);g.words=g.solution.split(/\s+/).filter(Boolean);if(!g.words.length)throw Error('Wortfolge erforderlich');g.pair=[];g.turn=0;g.wordsGiven=[];g.failed=false;}
 if(mode==='blackjack'){g.solution=str(p.solution);g.question=str(p.question);if(!g.question||!g.solution)throw Error('Frage und Lösung erforderlich');g.seconds=0;g.deck=[];for(let i=0;i<4;i++)for(let n=1;n<=13;n++)g.deck.push(n);for(let i=g.deck.length-1;i>0;i--){const j=crypto.randomInt(i+1);[g.deck[i],g.deck[j]]=[g.deck[j],g.deck[i]];}for(const r of Object.values(g.rows)){r.cards=[draw(g),draw(g)];r.step='answer';}}
 return g;
}
function draw(g){if(!g.deck.length)g.deck=Array.from({length:52},()=>crypto.randomInt(1,14));return g.deck.pop();}
function total(cards){let n=cards.reduce((a,b)=>a+Math.min(10,b),0);for(const c of cards)if(c===1&&n+10<=21)n+=10;return n;}
function view(g,host,id,bot=false){if(!g)return null;if(host)return structuredClone(g);if(!g.ids.includes(id))return null;const r=g.rows[id],base={ownId:id,id:g.id,mode:g.mode,phase:g.phase,question:g.question,category:g.category,seconds:g.seconds,started:g.started,locked:r.locked};
 if(g.mode==='sources')Object.assign(base,{sources:g.sources.map((s,i)=>({name:s.name,hint:r.selected.includes(i)?s.hint:undefined})),release:g.release,used:r.used,selected:r.selected,answer:r.answer});
 if(g.mode==='package')Object.assign(base,{limit:g.limit,items:g.items.map(({question,value})=>({question,value})),picks:r.picks});
 if(g.mode==='weighted')Object.assign(base,{items:g.items.map(({question})=>({question})),answer:r.answer});
 if(g.mode==='english')Object.assign(base,{question:bot?g.words.slice(0,g.count).join(' '):'Höre der vorgelesenen Frage zu.',answer:r.answer,canBuzz:!r.locked&&!g.queue.includes(id)&&!g.correctId&&g.count>0,active:g.queue[0]===id,queued:g.queue.includes(id)});
 if(g.mode==='spell')Object.assign(base,{turn:g.turn,letters:g.letters});
 if(g.mode==='duo')Object.assign(base,{pair:g.pair,turn:g.pair[g.turn%2]||null,wordsGiven:g.wordsGiven,failed:g.failed});
 if(g.mode==='blackjack')Object.assign(base,{cards:g.phase==='revealed'?r.cards:r.cards.map((x,i)=>i===0?null:x),step:r.step,question:r.step==='answer'?g.question:'',answer:r.answer});
 if(g.phase==='revealed')Object.assign(base,{results:g.results,solution:g.mode==='package'?undefined:g.solution});
 return base;
}
function lock(g,r,now){r.locked=true;r.time=now-g.started;}
function equal(a,b){return str(a).toLocaleLowerCase('de')===str(b).toLocaleLowerCase('de');}
function player(g,id,p,now=Date.now()){
 const r=g?.rows[id];if(!r||g.id!==p.id||g.phase!=='open'||r.locked)wrong();
 if(g.mode==='sources'&&p.action==='select'){const i=Number(p.index);if(g.release<=r.used||!Number.isInteger(i)||i<0||i>6||r.selected.includes(i))wrong();r.selected.push(i);r.used=g.release;return;}
 if(g.mode==='package'){if(p.action==='edit'||p.action==='lock'){const entries=Object.entries(p.picks||{});if(entries.length>g.items.length)wrong();const picks={};for(const [i,v] of entries){if(!/^\d+$/.test(i)||!g.items[Number(i)]||num(v)<0)wrong();picks[i]=num(v);}r.picks=picks;if(p.action==='lock')lock(g,r,now);return;}}
 if(g.mode==='duo'){if(p.action==='buzz'&&!g.pair.length){g.pair=[id];return;}if(p.action==='partner'&&g.pair.length===1&&g.pair[0]===id&&g.ids.includes(p.partner)&&p.partner!==id){g.pair.push(p.partner);return;}if(p.action==='word'&&g.pair.length===2&&g.pair[g.turn%2]===id){const word=str(p.word,200);if(!word||/\s/.test(word))wrong();g.wordsGiven.push({id,word});if(!equal(word,g.words[g.turn])){g.failed=true;g.phase='closed';}else if(++g.turn===g.words.length)g.phase='closed';return;}}
 if(g.mode==='spell'){if(p.action==='buzz'&&!g.turn){g.turn=id;return;}if(p.action==='letter'&&g.turn===id){const letter=str(p.letter,5);if(Array.from(letter).length!==1||!/\p{L}/u.test(letter))wrong();g.letters.push(letter);return;}if(p.action==='finish'&&g.turn===id){r.answer=g.letters.join('');lock(g,r,now);g.phase='closed';return;}}
 if(g.mode==='blackjack'){if(p.action==='answer'&&r.step==='answer'){r.answer=str(p.answer);if(!r.answer)wrong();r.step='grade';return;}if(p.action==='hit'&&r.step==='choose'){r.cards.push(draw(g));r.step='waiting';return;}if(p.action==='stand'&&r.step==='choose'){r.step='stand';lock(g,r,now);return;}wrong();}
 if(g.mode==='english'){if(p.action==='buzz'&&g.count>0&&!g.queue.includes(id)&&!g.correctId){g.queue.push(id);return;}if(p.action==='answer'&&g.queue[0]===id){r.answer=str(p.answer);if(!r.answer)wrong();return;}wrong();}
 if(p.action==='lock'&&['sources','weighted'].includes(g.mode)){if(g.mode==='english'&&!g.count)wrong();r.answer=str(p.answer);if(!r.answer)wrong();lock(g,r,now);return;}wrong();
}
function host(g,p,now=Date.now()){
 if(!g||p.id!==g.id)wrong();
 if(p.action==='release'&&g.phase==='open'){if(g.mode==='sources'){if(g.release>=7)wrong();g.release++;return;}if(g.mode==='english'){g.count=Math.min(g.words.length,g.count+1);return;}}
 if(g.phase==='open'&&g.mode==='english'&&p.action==='grade'){const id=g.queue[0],r=g.rows[id];if(!r||id!==p.player)wrong();r.answer=str(p.answer||r.answer);r.correct=!!p.correct;lock(g,r,now);g.queue.shift();if(r.correct){g.correctId=id;g.phase='closed';}return;}
 if(g.phase==='open'&&g.mode==='blackjack'){const r=g.rows[p.player];if(p.action==='grade'&&r?.step==='grade'){if(p.correct)r.step='choose';else{r.cards.push(draw(g));r.step='waiting';}return;}if(p.action==='next'){if(!str(p.question)||!str(p.solution))wrong();if(Object.values(g.rows).some(r=>!r.locked&&r.step!=='waiting'))wrong();g.question=str(p.question);g.solution=str(p.solution);for(const r of Object.values(g.rows))if(!r.locked){r.step='answer';r.answer='';}return;}}
 if(p.action==='close'&&g.phase==='open'){if(g.mode==='package')for(const r of Object.values(g.rows))if(!r.locked)lock(g,r,now);g.phase='closed';return;}
 if(p.action==='grade'&&g.mode==='spell'&&g.phase==='closed'&&g.rows[p.player]?.locked){g.rows[p.player].correct=!!p.correct;return;}if(p.action==='reveal'&&g.phase==='closed'){g.results=results(g);g.phase='revealed';return;}wrong();
}
function results(g){
 let rows=g.ids.map(id=>{const r=g.rows[id];let value=0,correct=false,weight;
 if(g.mode==='sources')correct=r.locked&&equal(r.answer,g.solution);
 if(g.mode==='english')correct=r.correct===true;if(g.mode==='weighted')correct=r.locked&&equal(r.answer,g.solution);if(g.mode==='spell')correct=r.locked&&(r.correct??(!!g.solution&&equal(r.answer,g.solution)));
 if(g.mode==='package'){weight=Object.keys(r.picks).reduce((a,i)=>a+g.items[i].weight,0);value=Object.keys(r.picks).reduce((a,i)=>a+g.items[i].value,0);correct=r.locked&&weight<=g.limit;if(!correct)value=0;}
 if(g.mode==='duo')correct=!g.failed&&g.turn===g.words.length&&g.pair.includes(id);
 if(g.mode==='blackjack'){value=total(r.cards);correct=value<=21;if(!correct)value=0;}
 return {id,answer:g.mode==='package'?r.picks:g.mode==='blackjack'?r.cards:r.answer,correct,value,weight,time:r.time,points:0};});
 rows.sort((a,b)=>Number(b.correct)-Number(a.correct)||b.value-a.value||(a.time??Infinity)-(b.time??Infinity));
 for(let i=0;i<rows.length;i++)if(rows[i].correct)rows[i].points=g.mode==='sources'||g.mode==='package'?rows.length-i:g.mode==='blackjack'?(rows[i].value===rows[0].value?1:0):1;
 return rows;
}
function tick(g,now=Date.now()){if(!g||g.phase!=='open')return false;if((g.seconds&&now-g.started>=g.seconds*1000)||Object.values(g.rows).every(r=>r.locked)){host(g,{id:g.id,action:'close'},now);return true;}return false;}
module.exports={create,view,player,host,results,tick,total};
