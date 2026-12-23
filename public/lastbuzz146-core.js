'use strict';
// Time and timestamps exist exclusively in the host's session state.
function config(raw={}){
 const number=(v,d,min,max)=>{v=v==null||v===''?d:Number(v);if(!Number.isFinite(v)||v<min||v>max)throw Error('Ungültiger Zahlenwert');return v;};
 const random=raw.random===true,seconds=number(raw.seconds,45,1,3600),min=number(raw.min,35,1,3600),max=number(raw.max,55,1,3600);
 if(min>max)throw Error('Minimum darf Maximum nicht überschreiten');
 return {random,seconds,min,max,repeat:['any','other','cooldown'].includes(raw.repeat)?raw.repeat:'other',cooldown:number(raw.cooldown,3,0,120),leader:raw.leader===true,history:raw.history===true,grading:raw.grading===true,active:raw.active===true,metric:String(raw.metric||'round'),points:number(raw.points,1,0,999999)};
}
function create(cfg,profile,now,randomInt){const c=config(cfg);const duration=c.random?randomInt(Math.round(c.min*1000),Math.round(c.max*1000)+1):Math.round(c.seconds*1000);return {profile,config:c,started:now,deadline:now+duration,phase:'running',pending:null,history:[],awarded:false};}
function expire(r,now){if(r?.phase==='running'&&now>=r.deadline){r.phase=r.pending?'overtime':'finished';return true;}return false;}
function leader(r){return [...r.history].reverse().find(a=>a.correct)||null;}
function canBuzz(r,id,now){if(!r||r.phase!=='running'||now>=r.deadline||r.pending)return false;const last=r.history.at(-1),c=r.config;if(c.repeat==='other'&&last?.id===id)return false;if(c.repeat==='cooldown'){const own=[...r.history].reverse().find(a=>a.id===id);if(own&&now-own.gradedAt<c.cooldown*1000)return false;}return true;}
function buzz(r,id,name,now){expire(r,now);if(!canBuzz(r,id,now))return false;r.pending={id,name,buzzedAt:now};return true;}
function grade(r,correct,answer,now){expire(r,now);if(!r?.pending||!['running','overtime'].includes(r.phase))throw Error('Keine offene Antwort');r.history.push({...r.pending,correct:!!correct,answer:String(answer||'').trim().slice(0,200),gradedAt:now});r.pending=null;if(r.phase==='overtime')r.phase='finished';return r.history.at(-1);}
function publicView(r,id,now,allowed=true){if(!r)return null;const c=r.config,l=leader(r),row=a=>({id:a.id,name:a.name,answer:a.answer,...(c.grading?{correct:a.correct}:{})});return {phase:r.phase,canBuzz:allowed&&canBuzz(r,id,now),ownPending:r.pending?.id===id,pendingName:c.active?r.pending?.name:undefined,leader:c.leader?l?.name:null,history:c.history?r.history.map(row):undefined,winner:r.phase==='confirmed'?l?.name||null:undefined};}
module.exports={config,create,expire,leader,canBuzz,buzz,grade,publicView};
