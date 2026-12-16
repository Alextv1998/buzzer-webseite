const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server,{maxHttpBufferSize:8e6});
const profiles=require("./profiles"); const updater=require("./update");

// SHA-256 von dem vereinbarten Host-Passwort. Das Klartext-Passwort steht dadurch
// nicht im öffentlichen Repository. Für produktive Nutzung kann alternativ
// HOST_PASSWORD_HASH als Render-Umgebungsvariable gesetzt werden.
const DEFAULT_HOST_PASSWORD_HASH = '443f83e7519ed299c287829e475ac5827d73f528b1536d5e31ff51aaeb72c175';
const HOST_PASSWORD_HASH = String(process.env.HOST_PASSWORD_HASH || DEFAULT_HOST_PASSWORD_HASH).toLowerCase();
function passwordHash(value) { return crypto.createHash('sha256').update(String(value || ''), 'utf8').digest('hex'); }

const VERSION=require('./package.json').version;
const BOOT=crypto.randomUUID();
app.get('/api/version',(_req,res)=>{res.set('Cache-Control','no-store');res.json({version:VERSION,boot:BOOT});});
app.use(express.static(path.join(__dirname, 'public')));

let updatePending = false;
let roundOpen = false;
let buzzDelayTimer=null,buzzDelayUntil=null;
function cancelBuzzDelay(){clearTimeout(buzzDelayTimer);buzzDelayTimer=null;buzzDelayUntil=null;}
let roundStart = null;
let buzzes = [];
let earlyBuzzes = [];
let pointValue = 1;
let earlyBuzzPenaltySeconds = 0;
let showPlayerBuzzDetails = false;
let currentGameName = '';
let currentGameRules = '';
let answerTimerEnabled = false;
let answerTimerSeconds = 5;
let answerTimerStartedAt = null;
let answerTimerBuzzSocketId = '';
let showPlayerTribune = false;
let connectedPlayers = new Map();
const playerTokens=new Map(), playerSockets=new Map(), hostTokens=new Map();
const tokenHash=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t)?crypto.createHash('sha256').update(t).digest('hex'):'';
const newToken=()=>crypto.randomBytes(32).toString('hex');
function playerId(socket){return socket.data.playerId||socket.id;}
function removePlayer(id){
 const sock=playerSockets.get(id); playerSockets.delete(id);
 if(sock){sock.leave(id);delete sock.data.playerId;}
 connectedPlayers.delete(id);playerTokens.delete(id);balances.delete(id);
 for(const key of customValues.keys()){try{if(JSON.parse(key)[2]===id)customValues.delete(key);}catch{}}
 if(quiz){quiz.eligible=quiz.eligible.filter(x=>x!==id);quiz.answers.delete(id);quiz.liveDrawings?.delete(id);quiz.stageShown?.delete(id);quiz.multiAnswers?.delete(id);}
 buzzes=buzzes.filter(b=>b.socketId!==id);earlyBuzzes=earlyBuzzes.filter(b=>b.socketId!==id);
 if(answerTimerBuzzSocketId===id){answerTimerStartedAt=null;answerTimerBuzzSocketId='';}
}
function attachPlayer(socket,id,token){
 const prev=playerSockets.get(id);
 if(prev&&prev!==socket){prev.emit('session-replaced');prev.leave(id);delete prev.data.playerId;prev.disconnect(true);}
 playerSockets.set(id,socket);socket.data.playerId=id;socket.join(id);
 const p=connectedPlayers.get(id);p.online=true;delete p.offlineSince;
 socket.emit('player-session',{id,name:p.name,token});broadcastState();quizBroadcast();sendSpecial(socket);sendTimer(socket);
}
function issueHost(socket,token){
 socket.data.isHost=true;socket.data.hostKey=tokenHash(token);
 hostTokens.set(socket.data.hostKey,Date.now()+24*3600000);
 for(const [k,v] of hostTokens)if(v<Date.now())hostTokens.delete(k);
 socket.emit('host-auth-result',{ok:true,token});broadcastState();quizBroadcast();sendSpecial(socket);sendTimer(socket);socket.emit('media-state',mediaView());
}
let nextTeamId = 3;
let teams = [
  { id: 'team-1', name: 'Team 1', score: 0, color: '#3b82f6', buzzerLocked: false },
  { id: 'team-2', name: 'Team 2', score: 0, color: '#ef4444', buzzerLocked: false }
];

function cleanName(value, fallback = '') {
  const result = String(value || '').trim().slice(0, 30);
  return result || fallback;
}

function getTeam(teamId) {
  return teams.find((team) => team.id === teamId);
}

// Custom scoring definitions persist per profile; live scores are session data.
const customValues = new Map();
const scoreHistory = [];
const metrics = () => profiles.active().settings?.metrics || [];
const targets = m => m.scope === 'team' ? teams : [...connectedPlayers.values()];
const valueKey = (m,id) => JSON.stringify([profiles.active().id,m.id,id]);
const valueOf = (m,id) => customValues.get(valueKey(m,id)) ?? m.start;
function bounded(m,n){if(!Number.isFinite(n))throw Error('Ungültiger Wert');return Math.round(Math.max(m.min,Math.min(m.max,n))*100)/100;}
function metricState(host,sid){return metrics().filter(m=>host||m.visibility!=='host').map(m=>({...m,values:targets(m).filter(t=>host||m.visibility==='all'||(m.scope==='player'?t.id===sid:t.id===connectedPlayers.get(sid)?.teamId)).map(t=>({id:t.id,name:t.name,value:valueOf(m,t.id)}))}));}
function record(changes){if(!changes.length)return;scoreHistory.push({profile:profiles.active().id,changes});if(scoreHistory.length>100)scoreHistory.shift();}
function setMetric(m,id,n,changes){const key=valueKey(m,id),before=valueOf(m,id),after=bounded(m,n);if(before!==after){changes.push({key,before,after,metric:m.id,target:id});customValues.set(key,after);}}
function clearCustomSession(){customValues.clear();scoreHistory.length=0;balances.clear();balanceConfig=null;}
// Independent answer session; private submissions never enter publicState.
let quiz=null;
let balances=new Map(), balanceConfig=null;
function configureBalance(e){if(e?.mode!=="difference")return;balanceConfig={start:e.start,negative:e.negative};for(const id of connectedPlayers.keys())if(!balances.has(id))balances.set(id,e.start);}
function estimateConfig(q,p){if(!p||q.mode!=="number"||q.range)return undefined;const {mode}=p,tolerance=Number(p.tolerance),ranking=p.ranking,start=Number(p.start??100);if(!["display","winner","ranking","tolerance","difference"].includes(mode)||!Number.isFinite(tolerance)||tolerance<0||!Array.isArray(ranking)||ranking.length>100||ranking.some(x=>!Number.isFinite(x)||Math.abs(x)>100000)||!Number.isFinite(q.key)||!Number.isFinite(start)||start<0)throw Error("Ungültige Schätzfrage");return {mode,tolerance,ranking,start,negative:p.negative===true};}
function debit(id,a){const before=balances.get(id)??balanceConfig.start;const after=balanceConfig.negative?before-Math.abs(a.value-quiz.key):Math.max(0,before-Math.abs(a.value-quiz.key));balances.set(id,after);a.debit=before-after;a.graded=true;a.award=0;}
const modes=new Set(['buzzer','single','multiple','text','number','manual','drawing','hybrid','writebuzz']);
function quizView(socket){if(!quiz)return null;if(quiz.mode==='multi')return multiView(socket,quiz);const host=socket.data.isHost;const {id,mode,question,options,open,allowChange,eligible,answers,key,points,revealed}=quiz;const own=answers.get(playerId(socket));return {id,mode,question,options,open,allowChange,revision:quiz.revision||0,range:quiz.range,resolution:quiz.resolution,eligible:eligible.includes(playerId(socket)),own:own?.value,ownGrade:own?.graded,ownAward:own?.award,ownDebit:own?.debit,ownBalance:quiz.estimate?.mode==='difference'?balances.get(playerId(socket)):undefined,balanceMode:quiz.estimate?.mode==='difference',rankingMode:quiz.estimate?.mode==='ranking',rankColor:quiz.estimate?.mode==='ranking'&&own?.graded!==undefined?rankColor(own):undefined,ownPartial:own?.partial===true,submitted:!!own, count:host?answers.size:undefined,total:host?eligible.length:undefined,revealed, ...(host?{wander:quiz.wander,hidden:quiz.hidden,key,points,balances:Object.fromEntries(balances),balanceConfig,estimate:quiz.estimate,stageShown:[...(quiz.stageShown||[])],answersRevision:quiz.revision||0,rangeRule:quiz.rangeRule,allPlayers:quiz.allPlayers,scoring:quiz.scoring,targets:eligible,answers:[...answers].map(([id,a])=>({id,...a}))}:revealed?{key}:{})};}
function quizBroadcast(){captureStats();signalDeck();snapshotSoon();stageSync();for(const sock of io.sockets.sockets.values()){const view=quizView(sock);const signature=JSON.stringify(view);if(sock.data.lastQuizSignature===signature)continue;sock.data.lastQuizSignature=signature;sock.emit('quiz-state',view);}}
function normalizeAnswer(q,v){if(['hybrid','writebuzz'].includes(q.mode))return normalizeAnswer({...q,mode:typeof v==='string'&&v.startsWith('data:image/png;')?'drawing':'text'},v);if(q.mode==='drawing'){if(typeof v!=='string'||v.length>350000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v)||!Buffer.from(v.split(',')[1],'base64').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Ungültige Zeichnung');return v;}if(q.mode==='single'){if(!Number.isInteger(v)||v<0||v>=q.options.length)throw Error('Ungültige Auswahl');return v;}if(q.mode==='multiple'){if(!Array.isArray(v)||!v.length||v.some(x=>!Number.isInteger(x)||x<0||x>=q.options.length))throw Error('Ungültige Auswahl');return [...new Set(v)].sort((a,b)=>a-b);}if(q.mode==='number'){if(q.range&&Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&v[0]<=v[1])return v;if(typeof v!=='number'||!Number.isFinite(v))throw Error('Ungültige Zahl');return v;}if(q.mode==='text'){if(typeof v!=='string'||!v.trim()||v.length>1000)throw Error('Ungültiger Text');return v.trim();}throw Error('Keine schriftliche Eingabe');}
function quizGrade(id,correct,award){const a=quiz.answers.get(id),player=connectedPlayers.get(id);if(!a||!player||a.graded!==undefined)throw Error('Antwort fehlt oder bereits gewertet');a.graded=!!correct;a.award=award??(correct?quiz.points.right:quiz.points.wrong);player.score+=a.award;}
function rangeEqual(a,b,rule){const [x,y]=Array.isArray(a)?a:[a,a], [u,v]=Array.isArray(b)?b:[b,b];return rule==='inside'?x>=u&&y<=v:rule==='overlap'?x<=v&&y>=u:x===u&&y===v;}
function rankingAward(a){const rows=[...quiz.answers.values()].map(x=>Math.abs(x.value-quiz.key)).sort((a,b)=>a-b);const rank=rows.indexOf(Math.abs(a.value-quiz.key));return quiz.estimate.ranking[rank]??quiz.points.wrong;}
function rankColor(a){const awards=[...quiz.answers.values()].filter(x=>x.graded!==undefined).map(x=>x.award);return a.award===Math.max(...awards)?"green":a.award===Math.min(...awards)?"red":"orange";}
function autoGrade(){if(quiz.estimate){const e=quiz.estimate;if(e.mode==='display')return;const rows=[...quiz.answers].filter(([id])=>connectedPlayers.has(id)).map(([id,a])=>({id,a,d:Math.abs(a.value-quiz.key)})).sort((a,b)=>a.d-b.d);for(let i=0;i<rows.length;i++){const {id,a,d}=rows[i];if(a.graded!==undefined)continue;if(e.mode==='difference'){debit(id,a);continue;}const rank=rows.findIndex(x=>x.d===d);const correct=e.mode==='tolerance'?d<=e.tolerance:e.mode==='winner'?rank===0:e.mode==='ranking'?rank<e.ranking.length:d===0;const award=e.mode==='difference'?d:e.mode==='ranking'?(e.ranking[rank]??quiz.points.wrong):undefined;quizGrade(id,correct,award);}return;}for(const [id,a] of quiz.answers)if(a.graded===undefined&&connectedPlayers.has(id)){if(['hybrid','writebuzz'].includes(quiz.mode)&&a.value.startsWith('data:image/png;'))continue;const equal=quiz.mode==='number'&&quiz.range?rangeEqual(a.value,quiz.key,quiz.rangeRule):['text','hybrid','writebuzz'].includes(quiz.mode)?a.value.toLowerCase()===quiz.key.toLowerCase():JSON.stringify(a.value)===JSON.stringify(quiz.key);if(quiz.mode==='multiple'&&quiz.scoring==='partial'){const hits=a.value.filter(v=>quiz.key.includes(v)).length;const misses=a.value.length-hits;if(a.marks?.length){connectedPlayers.get(id).score-=a.award;delete a.marks;}quizGrade(id,equal,hits*quiz.points.right+misses*quiz.points.wrong);a.partial=!equal&&hits>0;}else quizGrade(id,equal);}}
const chatConfig=()=>({all:false,team:false,private:false,...profiles.active().settings?.chat});
function publicState() {
  const now = Date.now();
  const players = Array.from(connectedPlayers.values()).map((player) => ({
    ...player,
    // Restzeit wird auf dem Server berechnet. Dadurch hängt der Countdown
    // nicht von der Uhrzeit des Spieler-PCs ab.
    lockRemainingMs: Math.max(0, (player.lockedUntil || 0) - now)
  }));

  // Teampunkte werden immer aus den Einzelpunkten der aktuell zugeordneten
  // Spieler berechnet. Es gibt keinen separaten Team-Punktestand mehr.
  const publicTeams = teams.map((team) => ({
    ...team,
    score: players
      .filter((player) => player.teamId === team.id)
      .reduce((sum, player) => sum + (Number(player.score) || 0), 0)
  }));

  return {
    showName: profiles.active().name, showColor: profiles.active().color,
    roundOpen,
    roundStart,
    buzzes,
    earlyBuzzes,
    pointValue,
    earlyBuzzPenaltySeconds,
    showPlayerBuzzDetails,
    currentGameName,
    currentGameRules,
    answerTimerEnabled,
    answerTimerSeconds,
    answerTimerStartedAt,
    answerTimerRemainingMs: answerTimerStartedAt ? Math.max(0, Math.round(answerTimerSeconds * 1000) - (now - answerTimerStartedAt)) : 0,
    answerTimerBuzzSocketId,
    showPlayerTribune,
    teams: publicTeams,
    players
  };
}

// Broadcast studio: published content is filtered per recipient.
const broadcasts = new Map();
let broadcastProfile = null;
function broadcastSync(){
  const profile = profiles.active().id;
  if(broadcastProfile !== profile){ broadcasts.clear(); broadcastProfile=profile; }
  const receivers=[...io.sockets.sockets.values()].filter(s=>s.data.broadcastOBS);
  const items=[...broadcasts.values()];
  for(const sock of io.sockets.sockets.values()){
    if(sock.data.isHost || sock.data.broadcastOBS) sock.emit('broadcast-items',items);
    if(sock.data.isHost) sock.emit('broadcast-status',{receivers:receivers.length});
  }
}
function normalizeStage(x={}){const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;const num=(v,d,min,max)=>Number.isFinite(Number(v))&&v!==undefined?Math.max(min,Math.min(max,Number(v))):d;const rect=(v,d)=>{v=v||{};const w=num(v.w,d.w,10,100),h=num(v.h,d.h,8,100);return {x:num(v.x,d.x,0,100-w),y:num(v.y,d.y,0,100-h),w,h};};return {obsMetricIds:Array.isArray(x.obsMetricIds)?[...new Set(x.obsMetricIds.filter(v=>typeof v==='string'))].slice(0,31):null,style:['podium','cards','list'].includes(x.style)?x.style:'podium',arrangement:x.arrangement==='teams'?'teams':'individual',background:['transparent','solid','studio','image'].includes(x.background)?x.background:'transparent',bg:color(x.bg,'#111827'),accent:color(x.accent,'#f97316'),card:color(x.card,'#172337'),text:color(x.text,'#ffffff'),image:/^https?:\/\//i.test(x.image||'')?String(x.image).slice(0,2000):'',font:['system-ui','Arial','Georgia','monospace'].includes(x.font)?x.font:'system-ui',opacity:num(x.opacity,100,10,100),radius:num(x.radius,12,0,40),border:num(x.border,2,0,10),shadow:num(x.shadow,8,0,30),liveDrawing:x.liveDrawing===true||x.liveDrawing==='on',gameTitleSize:num(x.gameTitleSize,100,60,180),gameTitleColor:color(x.gameTitleColor,'#ffffff'),showGameTitle:x.showGameTitle!==false&&x.showGameTitle!=='off',gameTitle:rect(x.gameTitle,{x:3,y:15,w:94,h:7}),nameSize:num(x.nameSize,100,60,180),questionSize:num(x.questionSize,100,60,180),showPoints:x.showPoints!==false&&x.showPoints!=='off',showCrowns:x.showCrowns!==false&&x.showCrowns!=='off',metricName:String(x.metricName||'Kronen').slice(0,60),showThird:x.showThird===true||x.showThird==='on',thirdName:String(x.thirdName||'Gesamtpunkte').slice(0,60),thirdColor:color(x.thirdColor,'#6495ed'),thirdSize:num(x.thirdSize,100,60,180),pointsName:String(x.pointsName||'Punkte').slice(0,60),pointsColor:color(x.pointsColor,'#f97316'),crownsColor:color(x.crownsColor,'#b58a19'),pointsSize:num(x.pointsSize,100,60,180),crownsSize:num(x.crownsSize,100,60,180),answerSize:num(x.answerSize,100,60,180),answerVisibility:['immediate','closed','reveal'].includes(x.answerVisibility)?x.answerVisibility:'reveal',revealMode:['all','step','manual'].includes(x.revealMode)?x.revealMode:'all',revealDelay:num(x.revealDelay,2,1,30),question:rect(x.question,{x:3,y:20,w:94,h:24}),title:rect(x.title,{x:3,y:3,w:94,h:17}),players:rect(x.players,{x:3,y:23,w:94,h:74})};}
function stageSettings(){return normalizeStage(profiles.active().settings?.stage);}
let stageRevealTimer=null;
function stageQuiz(){if(!quiz)return null;if(quiz.mode==='multi'){const q=quiz,i=q.multiObs,step=q.multiSteps[i];return {id:q.id,mode:step?.mode||'text',question:step?.question||q.question,options:step?.options||[],open:q.open,revealed:!!step,key:step?.key??null,answers:[...q.multiAnswers].flatMap(([id,items])=>items[i]?[{id,submitted:true,visible:true,value:items[i].value,grade:items[i].graded===undefined?undefined:items[i].graded?'green':'red'}]:[])};}const cfg=stageSettings(),visibility=quiz.stageVisibility||cfg.answerVisibility,mode=quiz.stageRevealMode||cfg.revealMode;const ids=[...quiz.answers.keys()];const allowed=new Set([...ids.slice(0,quiz.revealed?(mode==='all'?ids.length:quiz.stageCount||0):0),...(quiz.stageShown||[])]);const answers=ids.map(id=>{const a=quiz.answers.get(id),show=visibility==='immediate'||(visibility==='closed'&&!quiz.open)||allowed.has(id);return {id,submitted:true,visible:show,value:show?a.value:undefined,grade:show&&a.graded!==undefined?(quiz.estimate?.mode==='ranking'?rankColor(a):a.partial?'orange':a.graded?'green':'red'):undefined};});if(quiz.open&&cfg.liveDrawing)for(const [id,value] of quiz.liveDrawings||[]){if(value&&!quiz.answers.has(id)&&quiz.eligible.includes(id))answers.push({id,visible:true,value,live:true});}return {id:quiz.id,mode:quiz.mode,question:quiz.question,options:quiz.options,open:quiz.open,revealed:quiz.revealed,key:quiz.revealed?quiz.key:null,answers};}
function stageRevealStart(){clearInterval(stageRevealTimer);if(!quiz?.revealed)return;const id=quiz.id;const cfg=stageSettings();if((quiz.stageRevealMode||cfg.revealMode)!=='step')return;quiz.stageCount=Math.max(1,quiz.stageCount||0);stageRevealTimer=setInterval(()=>{if(!quiz||quiz.id!==id||quiz.stageCount>=quiz.answers.size){clearInterval(stageRevealTimer);return;}quiz.stageCount++;stageSync();},(quiz.stageDelay||cfg.revealDelay)*1000);}
function stageSync(){const state=publicState();const data={quiz:stageQuiz(),settings:stageSettings(),showName:state.showName,showColor:state.showColor,game:state.currentGameName,players:state.players.map(({id,name,score,teamId,avatar,tribuneVisible,color})=>({id,name,score,teamId,color,obsValues:metrics().map(m=>({id:m.id,name:m.name,color:m.color,value:m.scope==='team'?(teamId?valueOf(m,teamId):null):valueOf(m,id)})),avatar:tribuneVisible?avatar:'',third:(()=>{const m=metrics().find(m=>m.scope==='player'&&m.name.toLowerCase()===stageSettings().thirdName.toLowerCase());return m?valueOf(m,id):null;})(),extra:(()=>{const m=metrics().find(m=>m.scope==='player'&&m.name.toLowerCase()===stageSettings().metricName.toLowerCase());return m?valueOf(m,id):null;})()})),teams:state.teams.map(({id,name,color,score})=>({id,name,color,score})),buzzes:state.buzzes.map(({socketId})=>socketId)};for(const sock of io.sockets.sockets.values())if(sock.data.stageOBS)sock.emit('stage-state',data);}
// Bounded diagnostic journal; never record raw event payloads or credentials.
let journal=[], journalPending=[], journalTimer=null, journalSaving=false;
const journalLimit=1500;
function journalAdd(level,category,event,detail={}){
 const entry={id:crypto.randomUUID(),time:new Date().toISOString(),level,category,event,detail,boot:BOOT};
 journal.push(entry);if(journal.length>journalLimit)journal.shift();journalPending.push(entry);if(journalPending.length>journalLimit)journalPending.shift();
 for(const client of io.sockets.sockets.values())if(client.data.isHost)client.emit('host-journal-entry',entry);
 if(!journalTimer&&!journalSaving)journalTimer=setTimeout(journalFlush,5000);
}
async function journalFlush(){journalTimer=null;if(journalSaving||!journalPending.length)return;journalSaving=true;const batch=journalPending.splice(0);try{await profiles.change(d=>{d.journal=[...(d.journal||[]),...batch].slice(-journalLimit);});}catch(e){journalPending=[...batch,...journalPending].slice(-journalLimit);console.error('Logbuch: Speicherung fehlgeschlagen');for(const client of io.sockets.sockets.values())if(client.data.isHost)client.emit('host-journal-warning','Logbuch konnte nicht gespeichert werden.');}finally{journalSaving=false;if(journalPending.length)journalTimer=setTimeout(journalFlush,10000);}}
let journalScores=new Map();
function journalScoreChanges(){const next=new Map();for(const p of connectedPlayers.values()){next.set(p.id,p.score);if(journalScores.has(p.id)&&journalScores.get(p.id)!==p.score)journalAdd('INFO','Wertungen','Punkte geändert',{player:p.name,before:journalScores.get(p.id),after:p.score});}journalScores=next;}
function broadcastState() {
  journalScoreChanges();captureStats();signalDeck();
  snapshotSoon();stageSync();
  broadcastSync();
  const state=publicState(); for(const socket of io.sockets.sockets.values()) socket.emit('state',{...state,chat:chatConfig(),metrics:metricState(socket.data.isHost,playerId(socket)),buzzDelayUntil:socket.data.isHost?buzzDelayUntil:undefined,scoreHistory:socket.data.isHost?scoreHistory.slice(-15).reverse():[]});
}

// Durable active-session checkpoint; tokens are stored only as SHA-256 hashes.
const requestResults=new Map();let queueLocked=false, snapshotTimer=null, snapshotFlight=Promise.resolve(),snapshotInFlight=false,snapshotDirty=false;
function sessionSnapshot(){
 const q=quiz?{...quiz,answers:[...quiz.answers],liveDrawings:[],stageShown:[...(quiz.stageShown||[])],multiAnswers:quiz.multiAnswers?[...quiz.multiAnswers]:undefined}:null;
 return {profile:profiles.active().id,savedAt:Date.now(),players:[...connectedPlayers],tokens:[...playerTokens],teams,nextTeamId,customValues:[...customValues],scoreHistory,balances:[...balances],balanceConfig,quiz:q,roundOpen,roundStart,buzzes,earlyBuzzes,pointValue,earlyBuzzPenaltySeconds,showPlayerBuzzDetails,currentGameName,currentGameRules,answerTimerEnabled,answerTimerSeconds,answerTimerStartedAt,answerTimerBuzzSocketId,showPlayerTribune,special:serializeSpecial(),generalTimer:{...generalTimer},automationVariables,statsRounds:[...statsRounds]};
}
function snapshotNow(){
 clearTimeout(snapshotTimer);snapshotTimer=null;
 const snap=structuredClone(sessionSnapshot());
 snapshotFlight=snapshotFlight.catch(()=>{}).then(()=>profiles.change(d=>{d.liveSession=snap;}));
 return snapshotFlight;
}
function snapshotSoon(){
 snapshotDirty=true;if(snapshotInFlight||snapshotTimer)return;
 snapshotTimer=setTimeout(async()=>{snapshotTimer=null;snapshotDirty=false;snapshotInFlight=true;try{await snapshotNow();}catch(e){console.error('Spielsicherung fehlgeschlagen:',e.message);journalAdd('FEHLER','Sicherung','Spielstand nicht gespeichert');snapshotDirty=true;}finally{snapshotInFlight=false;if(snapshotDirty)snapshotSoon();}},1000);
}
function restoreSession(){
 const x=profiles.data.liveSession;if(!x||x.profile!==profiles.active().id||!Number.isFinite(x.savedAt)||Date.now()-x.savedAt>24*3600000)return;
 try{
 connectedPlayers=new Map(x.players||[]);for(const p of connectedPlayers.values()){p.online=false;p.offlineSince=Date.now();}
 for(const [id,t] of x.tokens||[])if(connectedPlayers.has(id))playerTokens.set(id,t);
 teams=x.teams||teams;nextTeamId=x.nextTeamId||3;for(const [k,v] of x.customValues||[])customValues.set(k,v);
 scoreHistory.push(...(x.scoreHistory||[]));balances=new Map(x.balances||[]);balanceConfig=x.balanceConfig||null;
 quiz=x.quiz?{...x.quiz,answers:new Map(x.quiz.answers||[]),liveDrawings:new Map(),stageShown:new Set(x.quiz.stageShown||[]),multiAnswers:x.quiz.multiAnswers?new Map(x.quiz.multiAnswers):undefined}:null;
 roundOpen=!!x.roundOpen;roundStart=x.roundStart??null;buzzes=x.buzzes||[];earlyBuzzes=x.earlyBuzzes||[];
 pointValue=x.pointValue??1;earlyBuzzPenaltySeconds=x.earlyBuzzPenaltySeconds??0;showPlayerBuzzDetails=!!x.showPlayerBuzzDetails;currentGameName=x.currentGameName||'';currentGameRules=x.currentGameRules||'';
 answerTimerEnabled=!!x.answerTimerEnabled;answerTimerSeconds=x.answerTimerSeconds||5;answerTimerStartedAt=x.answerTimerStartedAt??null;answerTimerBuzzSocketId=x.answerTimerBuzzSocketId||'';showPlayerTribune=!!x.showPlayerTribune;
 automationVariables=x.automationVariables||{};statsRounds=new Map(x.statsRounds||[]);automationSignal={quiz:quiz?.id||null,open:!!quiz?.open,buzz:buzzes[0]?buzzes[0].socketId+':'+buzzes[0].serverTimestamp:null};restoreSpecial(x.special);restoreTimer(x.generalTimer);
 journalAdd('OK','Sicherung','Spielstand wiederhergestellt',{players:connectedPlayers.size});
 }catch(e){console.error('Spielstand konnte nicht vollständig geladen werden',e.message);journalAdd('FEHLER','Sicherung','Spielstand konnte nicht vollständig geladen werden');}
}
// Initial automation builder: a bounded visual sequence, with optional event and variable condition.
// No arbitrary code execution; only enumerated server actions are accepted.
let automationVariables={},automationRuns=new Map(),automationSignal={quiz:null,open:false,buzz:null},automationGeneration=0;
function deckList(){return [...(profiles.data.globalDeck||[]),...(profiles.active().settings?.controlDeck||[])];}
function validVariable(value){const s=String(value||'').trim();if(!/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(s)||['constructor','prototype'].includes(s))throw Error('Variable: Buchstaben, Ziffern, _ und - verwenden');return s;}
function deckInContext(d){return d.scope!=='game'||d.game===currentGameName;}
function normalizeDeck(p){
 const d={id:p.id||crypto.randomUUID(),name:String(p.name||'').trim().slice(0,80),scope:['global','show','game'].includes(p.scope)?p.scope:'show',game:String(p.game||'').slice(0,80),trigger:p.trigger,enabled:p.enabled!==false,condition:null};
 if(!d.name||!['manual','quiz-open','quiz-close','first-buzz','timer-end'].includes(d.trigger)||d.scope==='game'&&!d.game)throw Error('Name, Auslöser bzw. Spiel fehlt');
 if(p.condition?.variable){const variable=validVariable(p.condition.variable),op=p.condition.op,value=Number(p.condition.value);if(!['eq','ne','gt','gte','lt','lte'].includes(op)||!Number.isFinite(value))throw Error('Ungültige Bedingung');d.condition={variable,op,value};}
 if(!Array.isArray(p.steps)||!p.steps.length||p.steps.length>20)throw Error('1 bis 20 Aktionen erforderlich');
 d.steps=p.steps.map(x=>{const action=x.action;if(!['delay','timer-start','timer-pause','timer-reset','buzzer-start','buzzer-close','sound','media-play','media-pause','score-add','score-subtract','score-set','variable-set','variable-add','quiz-close','wander-next'].includes(action))throw Error('Unbekannte Aktion');const value=Number(x.value||0),arg=String(x.arg||'').slice(0,150);if(!Number.isFinite(value)||Math.abs(value)>1000000||action==='delay'&&(value<0||value>60))throw Error('Ungültiger Aktionswert');if(action.startsWith('variable-'))validVariable(arg);return {action,value,arg};});
 return d;
}
function deckCondition(d){if(!d.condition)return true;const {variable,op,value}=d.condition,n=Object.hasOwn(automationVariables,variable)?automationVariables[variable]:0;return {eq:n===value,ne:n!==value,gt:n>value,gte:n>=value,lt:n<value,lte:n<=value}[op];}
function automationBroadcast(){for(const sock of io.sockets.sockets.values())if(sock.data.isHost)sock.emit('automation-state',{variables:automationVariables,running:[...automationRuns.keys()]});snapshotSoon();}
async function automationStep(x,context){
 const a=x.action;
 if(a==='delay'){await new Promise(r=>setTimeout(r,x.value*1000));return;}
 if(a.startsWith('timer-')){timerAction({action:a.slice(6)});return;}
 if(a==='media-play'){mediaStart(x.arg);return;}if(a==='media-pause'){mediaAction({action:'pause'});return;}
 if(a==='sound'){if(!['correct','wrong','nextQuestion','nextMainRound','countdown5','timeup','buzzer'].includes(x.arg))throw Error('Ungültiger Sound');for(const sock of io.sockets.sockets.values())if(sock.data.isHost)sock.emit('soundboard-play',{sound:x.arg});return;}
 if(a.startsWith('variable-')){const name=validVariable(x.arg);if(!Object.hasOwn(automationVariables,name)&&Object.keys(automationVariables).length>=100)throw Error('Zu viele Variablen');const n=(a==='variable-add'?(automationVariables[name]||0):0)+x.value;if(!Number.isFinite(n))throw Error('Variable außerhalb des Wertebereichs');automationVariables[name]=n;automationBroadcast();return;}
 if(['score-add','score-subtract','score-set'].includes(a)){
  const id=x.arg==='first'?context.player||buzzes[0]?.socketId:x.arg;const players=id==='all'?[...connectedPlayers.values()]:[connectedPlayers.get(id)].filter(Boolean);
  if(!players.length)throw Error('Wertungsziel fehlt');for(const p of players)p.score=Math.max(-999999,Math.min(999999,a==='score-set'?x.value:p.score+(a==='score-subtract'?-Math.abs(x.value):x.value)));broadcastState();return;
 }
 if(a==='wander-next'){if(!quiz?.open||!quiz.wander||buzzes.length)throw Error('Keine aufdeckbare Frage');const w=quiz.wander;w.count=Math.min(w.words.length,w.count+1);quiz.question=w.words.slice(0,w.count).join(' ');quizBroadcast();return;}
 if(a==='quiz-close'){if(!quiz?.open||quiz.wander||quiz.hidden||quiz.mode==='multi')throw Error('Keine normale offene Aufgabe');quiz.open=false;quiz.liveDrawings?.clear();roundOpen=false;cancelBuzzDelay();broadcastState();quizBroadcast();return;}
 if(quiz?.wander||quiz?.hidden||quiz?.mode==='multi')throw Error('Spezialmodus kann nicht über normale Buzzeraktion gesteuert werden');
 if(a==='buzzer-start'){cancelBuzzDelay();buzzes=[];roundOpen=true;roundStart=Date.now();answerTimerStartedAt=null;answerTimerBuzzSocketId='';broadcastState();}
 else if(a==='buzzer-close'){cancelBuzzDelay();roundOpen=false;broadcastState();}
}
function runDeck(d,context={}){
 if(!d.enabled||!deckInContext(d))throw Error('Ablauf ist deaktiviert oder hier nicht verfügbar');if(automationRuns.has(d.id))throw Error('Ablauf läuft bereits');
 if(!deckCondition(d)){journalAdd('INFO','Automation','Bedingung nicht erfüllt',{name:d.name});return {skipped:true};}
 if(automationRuns.size>=8)throw Error('Zu viele laufende Abläufe');const generation=automationGeneration,profile=profiles.active().id,run={cancel:false};automationRuns.set(d.id,run);automationBroadcast();
 (async()=>{try{for(const x of d.steps){if(run.cancel||generation!==automationGeneration||profiles.active().id!==profile)break;await automationStep(x,context);}journalAdd('OK','Automation',run.cancel?'Ablauf gestoppt':'Ablauf beendet',{name:d.name});}catch(e){journalAdd('FEHLER','Automation','Ablauf abgebrochen',{name:d.name,error:e.message});}finally{automationRuns.delete(d.id);automationBroadcast();}})();return {};
}
function triggerDeck(event,context={}){for(const d of deckList())if(d.enabled&&d.trigger===event&&deckInContext(d)&&!automationRuns.has(d.id)){try{runDeck(d,context);}catch(e){journalAdd('WARNUNG','Automation','Auslöser nicht ausgeführt',{name:d.name,error:e.message});}}}
function signalDeck(){
 const q=quiz?.id||null,open=!!quiz?.open,buzz=buzzes[0]?buzzes[0].socketId+':'+buzzes[0].serverTimestamp:null,old=automationSignal;
 automationSignal={quiz:q,open,buzz};
 if(q&&q!==old.quiz&&open)queueMicrotask(()=>triggerDeck('quiz-open'));
 if(old.open&&(!open||q!==old.quiz))queueMicrotask(()=>triggerDeck('quiz-close'));
 if(buzz&&buzz!==old.buzz){const player=buzzes[0]?.socketId;queueMicrotask(()=>triggerDeck('first-buzz',{player}));}
}
// Match archive: current totals and per-question counts without storing answers or credentials.
let statsRounds=new Map();
function captureStats(){if(!quiz)return;const q=quiz,answers=q.mode==='multi'?[...q.multiAnswers.values()].flat():[...q.answers.values()];statsRounds.set(q.id,{id:q.id,mode:q.mode,question:q.wander?.full||q.question,closed:!q.open,answerCount:answers.length,correct:answers.filter(a=>a.graded===true).length,wrong:answers.filter(a=>a.graded===false).length,buzzes:buzzes.map(b=>({name:b.name,timeMs:b.timeMs})),updated:Date.now()});if(statsRounds.size>500)statsRounds.delete(statsRounds.keys().next().value);}
function statsView(){const s=publicState();return {show:s.showName,game:currentGameName,at:Date.now(),players:s.players.map(({id,name,score,teamId})=>({id,name,score,teamId,metrics:metrics().filter(m=>m.scope==='player').map(m=>({name:m.name,value:valueOf(m,id)}))})),teams:s.teams.map(({id,name,score})=>({id,name,score})),rounds:[...statsRounds.values()]};}

// Media playback is an independent OBS browser source, not a player broadcast.
const mediaFiles=new Map();
let mediaState=null,mediaEndTimer=null;
function mediaLibrary(){return profiles.active().settings?.media||[];}
function mediaMoment(){if(!mediaState)return 0;return mediaState.position+(mediaState.playing?(Date.now()-mediaState.started)/1000:0);}
function mediaView(){return mediaState?{...mediaState,position:mediaMoment(),serverNow:Date.now()}:null;}
function mediaBroadcast(){for(const sock of io.sockets.sockets.values())if(sock.data.isHost||sock.data.mediaOBS)sock.emit('media-state',mediaView());}
function armMedia(){clearTimeout(mediaEndTimer);if(mediaState?.playing&&mediaState.end!=null){const id=mediaState.id;mediaEndTimer=setTimeout(()=>{if(mediaState?.id===id){mediaState.position=mediaState.end;mediaState.playing=false;mediaBroadcast();}},Math.max(0,(mediaState.end-mediaMoment())*1000));}}
function mediaEntry(id){return [...mediaLibrary(),...mediaFiles.values()].find(x=>x.id===id);}
function mediaStart(id,autoplay=true){
 const m=mediaEntry(id);if(!m)throw Error('Medium nicht verfügbar');
 mediaState={id:m.id,name:m.name,type:m.type,url:m.url,position:m.start||0,start:m.start||0,end:m.end??null,volume:m.volume??0.8,playing:autoplay,started:Date.now()};
 mediaBroadcast();armMedia();return {};
}
function mediaAction(p){
 if(p.action==='load'||p.action==='play-item')return mediaStart(p.id,p.action==='play-item');
 if(!mediaState)throw Error('Kein Medium geladen');
 const m=mediaState;
 if(p.action==='play'){if(m.end!=null&&mediaMoment()>=m.end)m.position=m.start;else m.position=mediaMoment();m.started=Date.now();m.playing=true;}
 else if(p.action==='pause'){m.position=mediaMoment();m.playing=false;}
 else if(p.action==='stop'){m.position=m.start;m.playing=false;}
 else if(p.action==='clear'){mediaState=null;}
 else if(p.action==='seek'){if(!Number.isFinite(p.position)||p.position<0||p.position>86400)throw Error('Ungültige Position');m.position=m.end==null?p.position:Math.min(p.position,m.end);m.started=Date.now();}
 else if(p.action==='volume'){if(!Number.isFinite(p.volume))throw Error('Ungültige Lautstärke');m.volume=Math.max(0,Math.min(1,p.volume));}
 else throw Error('Unbekannte Medienaktion');
 mediaBroadcast();armMedia();return {};
}
function mediaConfig(p){
 const name=String(p.name||'').trim().slice(0,100),type=p.type,start=Number(p.start||0),end=p.end==null||p.end===''?null:Number(p.end),volume=Number(p.volume??0.8);
 if(!name||!['audio','video','image'].includes(type)||!Number.isFinite(start)||start<0||start>86400||end!==null&&(!Number.isFinite(end)||end<=start||end>86400)||!Number.isFinite(volume)||volume<0||volume>1)throw Error('Ungültige Mediendaten');
 return {name,type,start,end,volume};
}
app.get('/api/showlex-media/:id',(req,res)=>{
 const m=mediaFiles.get(req.params.id);if(!m)return res.sendStatus(404);
 res.set('Cache-Control','private, max-age=3600');res.set('Content-Type',m.mime);
 res.set('Accept-Ranges','bytes');const range=req.headers.range;
 if(range){const match=/^bytes=(\d+)-(\d*)$/.exec(range);if(!match)return res.status(416).end();const from=Number(match[1]),to=match[2]?Math.min(Number(match[2]),m.bytes.length-1):m.bytes.length-1;if(from>to||from>=m.bytes.length)return res.status(416).end();res.status(206).set('Content-Range',`bytes ${from}-${to}/${m.bytes.length}`).send(m.bytes.subarray(from,to+1));}
 else res.send(m.bytes);
});

// General timer: server clock; independent of the answer timer.
let generalTimer={mode:'down',duration:60000,value:60000,started:null,players:false,obs:false,sound:true};
let generalAlarm=null;
function timerValue(t=generalTimer){return t.started===null?t.value:t.mode==='down'?Math.max(0,t.value-(Date.now()-t.started)):t.value+Date.now()-t.started;}
function timerView(){return {...generalTimer,remaining:timerValue(),running:generalTimer.started!==null,serverNow:Date.now()};}
function sendTimer(sock){const host=sock.data.isHost,player=!!sock.data.playerId,obs=sock.data.stageOBS;const t=timerView();if(host||(player&&t.players)||(obs&&t.obs))sock.emit('general-timer',t);else sock.emit('general-timer',null);}
function timerBroadcast(){for(const sock of io.sockets.sockets.values())sendTimer(sock);snapshotSoon();}
function armGeneralTimer(){
 clearTimeout(generalAlarm);generalAlarm=null;
 if(generalTimer.mode==='down'&&generalTimer.started!==null)generalAlarm=setTimeout(()=>{
   if(generalTimer.mode!=='down'||generalTimer.started===null)return;
   generalTimer.value=0;generalTimer.started=null;timerBroadcast();triggerDeck('timer-end');
   if(generalTimer.sound)for(const sock of io.sockets.sockets.values())if(sock.data.isHost||(sock.data.playerId&&generalTimer.players))sock.emit('soundboard-play',{sound:'timeup'});
 },timerValue()+10);
}
function resetGeneralTimer(){clearTimeout(generalAlarm);generalTimer={mode:'down',duration:60000,value:60000,started:null,players:false,obs:false,sound:true};timerBroadcast();}
function restoreTimer(x){if(x&&['up','down'].includes(x.mode)&&Number.isFinite(x.value)&&Number.isFinite(x.duration)){generalTimer=x;if(x.mode==='down'&&x.started!==null&&timerValue(x)<=0){generalTimer.value=0;generalTimer.started=null;}armGeneralTimer();}}
function timerAction(p){
 const t=generalTimer,action=p.action;
 if(action==='configure'){if(!['up','down'].includes(p.mode)||!Number.isFinite(p.duration)||p.duration<0||p.duration>86400000)throw Error('Ungültige Timerdauer');t.mode=p.mode;t.duration=p.duration;t.value=p.mode==='down'?p.duration:0;t.started=null;}
 else if(action==='start'){if(t.started===null&&(t.mode==='up'||t.value>0))t.started=Date.now();}
 else if(action==='pause'){t.value=timerValue();t.started=null;}
 else if(action==='reset'){t.started=null;t.value=t.mode==='down'?t.duration:0;}
 else if(action==='adjust'){if(!Number.isFinite(p.ms)||Math.abs(p.ms)>3600000)throw Error('Ungültige Korrektur');t.value=Math.max(0,Math.min(86400000,timerValue()+p.ms));if(t.started!==null)t.started=Date.now();}
 else if(action==='visibility'){t.players=p.players===true;t.obs=p.obs===true;t.sound=p.sound===true;}
 else throw Error('Unbekannte Timeraktion');
 armGeneralTimer();timerBroadcast();return {};
}
// Hidden question preparation and per-question adjudication.
let special=null,specialAlarm=null;
function serializeSpecial(){return special?{...special,rows:[...special.rows]}:null;}
function restoreSpecial(x){if(x?.rows){special={...x,rows:new Map(x.rows)};armSpecial();}}
function wordParts(question){return question.match(/\S+|\s+/gu)||[];}
function selectable(part){return /[\p{L}\p{N}]/u.test(part);}
function maskWord(part){return part.replace(/[\p{L}\p{N}]/gu,'_');}
function masked(row){return row.parts.map((w,i)=>row.removed.includes(i)?maskWord(w):w).join('');}
function lockHidden(row){if(!row.removed.length){const indices=row.parts.flatMap((w,i)=>selectable(w)?[i]:[]);row.removed=[indices[crypto.randomInt(indices.length)]];}row.locked=true;}
function armSpecial(){clearTimeout(specialAlarm);if(special?.phase==='select')specialAlarm=setTimeout(()=>{if(special?.phase==='select'){for(const row of special.rows.values())lockHidden(row);special.phase='locked';specialBroadcast();}},Math.max(0,special.deadline-Date.now()));}
function sendSpecial(sock){
 if(!special){sock.emit('special-state',null);return;}
 const host=sock.data.isHost,id=sock.data.playerId,own=special.rows.get(id);
 if(host)sock.emit('special-state',{phase:special.phase,deadline:special.deadline,live:special.live,rows:[...special.rows.values()].map(({id,question,key,parts,removed,locked,played,award})=>({id,question,key,parts,removed:special.live||locked?removed:[],locked,played,award}))});
 else if(own&&['select','locked','ready'].includes(special.phase))sock.emit('special-state',{phase:special.phase,deadline:special.deadline,own:{parts:own.parts,removed:own.removed,locked:own.locked}});
 else sock.emit('special-state',null);
}
function specialBroadcast(){for(const sock of io.sockets.sockets.values())sendSpecial(sock);snapshotSoon();}
function interruptOldQuiz(replaceId){
 if(quiz?.open&&(quiz.wander||quiz.hidden||quiz.mode==='multi'||replaceId!==quiz.id))throw Error('Bitte aktuelle Aufgabe schließen');
 cancelBuzzDelay();clearInterval(stageRevealTimer);roundOpen=false;roundStart=null;buzzes=[];earlyBuzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';
}
function beginBuzzerQuestion({question,key,eligible,wander,hidden}){
 cancelBuzzDelay();clearInterval(stageRevealTimer);buzzes=[];earlyBuzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';
 for(const p of connectedPlayers.values()){p.buzzerLocked=false;p.lockedUntil=0;}
 quiz={id:crypto.randomUUID(),mode:'buzzer',question,options:[],open:true,range:false,resolution:'manual',allowChange:false,eligible,allPlayers:false,answers:new Map(),key,points:{right:1,wrong:0},scoring:'all',revealed:false,liveDrawings:new Map(),stageShown:new Set(),wander,hidden};
 roundOpen=true;roundStart=Date.now();broadcastState();quizBroadcast();specialBroadcast();
}
function leaderAward(q){
 if(!q.hidden||q.hidden.awarded)return;
 const row=special?.rows.get(q.hidden.leader);
 const p=connectedPlayers.get(q.hidden.leader);
 if(p){p.score+=4-q.hidden.removed; q.hidden.awarded=true;if(row)row.award=4-q.hidden.removed;}
}
function specialBuzzResult(action){
 if(!quiz?.open||(!quiz.wander&&!quiz.hidden))throw Error('Keine spezielle Buzzerrunde');
 const q=quiz,first=buzzes[0],player=first&&connectedPlayers.get(first.socketId);
 if(action==='wrong'||action==='right'){if(!player)throw Error('Niemand hat gebuzzert');}
 if(action==='wrong'){player.buzzerLocked=true;leaderAward(q);buzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';roundOpen=q.eligible.some(id=>!connectedPlayers.get(id)?.buzzerLocked);roundStart=Date.now();broadcastState();quizBroadcast();specialBroadcast();return {};}
 else if(action==='right'){player.score+=q.hidden?q.hidden.removed:1;}
 else if(action!=='end')throw Error('Unbekannte Aktion');
 if(action!=='right')leaderAward(q);
 if(q.wander)q.question=q.wander.full;
 if(q.hidden){const row=special?.rows.get(q.hidden.leader);if(row){q.question=row.question;row.played=true;}special.phase='buzz';}
 q.open=false;q.revealed=true;roundOpen=false;cancelBuzzDelay();broadcastState();quizBroadcast();specialBroadcast();return {};
}
function hiddenAction(p){
 if(p.action==='prepare'){
  if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>100)throw Error('Fragen fehlen');
  const rows=new Map();
  for(const x of p.rows){const id=String(x.id),question=String(x.question||'').trim().slice(0,2000),key=String(x.key||'').trim().slice(0,1000),parts=wordParts(question);if(!connectedPlayers.has(id)||rows.has(id)||!key||parts.filter(selectable).length<4)throw Error('Je eine Frage mit mindestens vier Wörtern und Lösung pro Spieler erforderlich');rows.set(id,{id,question,key,parts,removed:[],locked:false,played:false,award:0});}
  interruptOldQuiz(p.replaceId);quiz=null;
  special={phase:'select',rows,live:p.live!==false,deadline:Date.now()+60000};armSpecial();broadcastState();quizBroadcast();specialBroadcast();return {};
 }
 if(!special)throw Error('Keine Anführerphase');
 if(p.action==='live'){special.live=p.live===true;}
 else if(p.action==='close'){if(!['select','locked','ready'].includes(special.phase))throw Error('Anführerphase beendet');for(const row of special.rows.values())lockHidden(row);special.phase='ready';clearTimeout(specialAlarm);}
 else if(p.action==='start'){if(!['ready','buzz'].includes(special.phase)||quiz?.open)throw Error('Bitte aktuelle Runde schließen');const row=special.rows.get(p.id);if(!row||!row.locked||row.played)throw Error('Frage fehlt oder bereits gespielt');special.phase='buzz';beginBuzzerQuestion({question:masked(row),key:row.key,eligible:[...connectedPlayers.keys()].filter(id=>id!==row.id),hidden:{leader:row.id,removed:row.removed.length,awarded:false}});}
 else if(p.action==='reset'){if(quiz?.open&&quiz.hidden)throw Error('Aktuelle Frage zuerst beenden');special=null;clearTimeout(specialAlarm);}
 else throw Error('Unbekannte Aktion');
 specialBroadcast();return {};
}
// Multi-step tasks: only the current (or already submitted) stage reaches the player.
const compoundModes=new Set(['single','multiple','text','number','drawing','hybrid','writebuzz']);
function buildSteps(raw){
 if(!Array.isArray(raw)||raw.length<2||raw.length>8)throw Error('2 bis 8 Antwortstufen erforderlich');
 return raw.map(x=>{
  if(!compoundModes.has(x.mode))throw Error('Ungültiger Stufentyp');
  const mode=x.mode,question=String(x.question||'').trim().slice(0,2000),options=Array.isArray(x.options)?x.options.map(v=>String(v).trim().slice(0,200)).filter(Boolean):[],right=Number(x.right),wrong=Number(x.wrong);
  if(['single','multiple'].includes(mode)&&(options.length<2||options.length>8))throw Error('2 bis 8 Antwortmöglichkeiten erforderlich');
  if(![right,wrong].every(v=>Number.isFinite(v)&&Math.abs(v)<=100000))throw Error('Ungültige Punktzahl');
  let key=null;const step={mode,question,options,range:false,points:{right,wrong}};
  if(x.key!==undefined&&x.key!==null&&mode!=='drawing')key=normalizeAnswer(['hybrid','writebuzz'].includes(mode)?{...step,mode:'text'}:step,x.key);
  return {...step,key};
 });
}
function multiView(sock,q){
 const host=sock.data.isHost,id=playerId(sock),own=q.multiAnswers.get(id)||[],i=own.length;
 if(host)return {id:q.id,mode:'multi',question:q.question,open:q.open,eligible:false,options:[],revealed:!!q.revealed,steps:q.multiSteps,all:[...q.multiAnswers].map(([id,answers])=>({id,answers})),targets:q.eligible,selected:q.multiObs??null};
 return {id:q.id,mode:'multi',question:q.question,open:q.open,eligible:q.eligible.includes(id),options:[],stepCount:q.multiSteps.length,index:i,step:i<q.multiSteps.length?(({mode,question,options})=>({mode,question,options}))(q.multiSteps[i]):null,ownSteps:own.map(({value,graded,award},n)=>({value,graded,award,mode:q.multiSteps[n].mode,question:q.multiSteps[n].question,options:q.multiSteps[n].options}))};
}
function multiAction(p){
 if(!quiz||quiz.mode!=='multi'||quiz.id!==p.id)throw Error('Aufgabe nicht aktuell');
 const q=quiz;
 if(p.action==='close'){q.open=false;}
 else if(p.action==='clear'){quiz=null;}
 else if(p.action==='reopen'){if(q.multiObs!==null||[...q.multiAnswers.values()].flat().some(a=>a.graded!==undefined))throw Error('Bereits bewertet/aufgedeckt');q.open=true;}
 else if(p.action==='show'){if(q.open)throw Error('Zuerst schließen');if(!Number.isInteger(p.stage)||!q.multiSteps[p.stage])throw Error('Stufe fehlt');q.multiObs=p.stage;q.revealed=true;}
 else if(p.action==='hide'){q.multiObs=null;q.revealed=false;}
 else if(p.action==='grade'){
  if(q.open)throw Error('Zuerst schließen');const a=q.multiAnswers.get(p.target)?.[p.stage],step=q.multiSteps[p.stage],player=connectedPlayers.get(p.target);
  if(!a||!step||!player)throw Error('Antwort fehlt');
  const correct=p.correct===true,award=correct?step.points.right:step.points.wrong;player.score+=award-(a.award||0);a.award=award;a.graded=correct;
 }else if(p.action==='auto'){
  if(q.open)throw Error('Zuerst schließen');for(const [id,answers] of q.multiAnswers){const player=connectedPlayers.get(id);if(!player)continue;answers.forEach((a,i)=>{const step=q.multiSteps[i];if(step.key===null||a.graded!==undefined||(typeof a.value==='string'&&a.value.startsWith('data:image/png;')))return;const equal=typeof a.value==='string'&&typeof step.key==='string'?a.value.trim().toLowerCase()===step.key.trim().toLowerCase():JSON.stringify(a.value)===JSON.stringify(step.key);a.graded=equal;a.award=equal?step.points.right:step.points.wrong;player.score+=a.award;});}
 }else throw Error('Unbekannte Aktion');
 broadcastState();quizBroadcast();return {};
}

function cleanMessage(value) {
  return String(value || '').trim().slice(0, 500);
}

io.on('connection', (socket) => {
  socket.data.isHost = false;
  journalAdd("INFO","Verbindung","Socket verbunden",{socket:playerId(socket)});
  socket.use(([event], next) => {
    if (String(event || '').startsWith('host-') && !['host-login','host-resume'].includes(event) && !socket.data.isHost) {
      socket.emit('host-auth-required');
      return next(new Error('HOST_UNAUTHORIZED'));
    }
    if(event!=="host-login"&&!String(event).startsWith("host-journal")&&!/drawing|layout|preview/i.test(event))journalAdd("INFO",socket.data.isHost?"SL":"Spieler",String(event),{socket:playerId(socket)});
    next();
  });

  socket.on('host-login', (password) => {
    const supplied = Buffer.from(passwordHash(password), 'utf8');
    const expected = Buffer.from(HOST_PASSWORD_HASH, 'utf8');
    const ok = !socket.data.playerId&&!socket.data.mediaOBS&&!socket.data.stageOBS&&!socket.data.broadcastOBS && supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
    socket.data.isHost = false;
    journalAdd(ok?"OK":"WARNUNG","Verbindung",ok?"SL angemeldet":"SL-Anmeldung fehlgeschlagen");
    if(ok)issueHost(socket,newToken());else socket.emit('host-auth-result',{ok:false});
  });

  socket.on('host-resume',({token}={})=>{const key=tokenHash(token);if(key&&hostTokens.get(key)>Date.now()&&!socket.data.playerId)issueHost(socket,token);else socket.emit('host-auth-result',{ok:false,resume:true});});
  socket.on('host-logout',()=>{hostTokens.delete(socket.data.hostKey);socket.data.isHost=false;delete socket.data.hostKey;});
  // Each acknowledged mutation carries a unique request ID. Replays return the original result.
  const handle=(event,fn,legacy=false)=>socket.on(event,async(payload,meta,ack)=>{
    if(typeof payload==='function'){ack=payload;payload=undefined;meta=null;}
    else if(typeof meta==='function'){ack=meta;meta=null;}
    if(typeof ack!=='function'&&!legacy)return;
    const respond=typeof ack==='function'?ack:()=>{};
    if(event.startsWith('host-')&&!socket.data.isHost){respond({ok:false,error:'Keine Host-Berechtigung'});return;}
    const actor=socket.data.hostKey||socket.data.playerId||socket.id;
    const req=typeof meta?.requestId==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(meta.requestId)?actor+':'+meta.requestId:null;
    if(req&&requestResults.has(req)){respond(await requestResults.get(req));return;}
    const run=(async()=>{try{const result=await fn(legacy?payload:payload||{});if(!event.startsWith('host-journal')&&!/drawing|layout|preview/i.test(event))journalAdd('OK','Aktion',event,{socket:socket.id});return {ok:true,...result};}catch(e){journalAdd('FEHLER','Aktion',event,{socket:socket.id,error:String(e.message||e).slice(0,200)});return {ok:false,error:e.message||'Aktion fehlgeschlagen'};}})();
    if(req){requestResults.set(req,run);if(requestResults.size>4000)requestResults.delete(requestResults.keys().next().value);}
    respond(await run);
  });
  const legacy=(event,fn)=>handle(event,fn,true);
  socket.on('media-obs',()=>{if(!socket.data.playerId&&!socket.data.isHost){socket.data.mediaOBS=true;socket.emit('media-state',mediaView());}});
  handle('host-media-list',async()=>({items:[...mediaLibrary(),...[...mediaFiles.values()].map(({bytes,mime,...m})=>m)],state:mediaView()}));
  handle('host-media-save',async p=>{
    const m=mediaConfig(p);
    if(p.file){
      const f=p.file;const mime=String(f.mime||'');if(!/^(audio\/(mpeg|mp4|ogg|wav|webm|aac|x-wav)|video\/(mp4|webm|ogg)|image\/(png|jpeg|webp|gif))$/.test(mime)||!mime.startsWith(m.type+'/')||typeof f.data!=='string'||f.data.length>5600000||!/^[A-Za-z0-9+/]+={0,2}$/.test(f.data))throw Error('Dateityp nicht unterstützt oder Datei zu groß (maximal 4 MB)');
      const bytes=Buffer.from(f.data,'base64');if(bytes.length>4*1024*1024||!bytes.length)throw Error('Maximal 4 MB pro Datei');if([...mediaFiles.values()].reduce((n,x)=>n+x.bytes.length,0)+bytes.length>25*1024*1024)throw Error('Medien-Zwischenspeicher voll');
      const id=crypto.randomUUID();mediaFiles.set(id,{...m,id,url:'/api/showlex-media/'+id,temporary:true,mime,bytes});
    }else{
      const url=new URL(String(p.url||''));if(!['http:','https:'].includes(url.protocol)||url.href.length>2500)throw Error('Direkter HTTP(S)-Medienlink erforderlich');const id=String(p.id||crypto.randomUUID());
      await profiles.change(d=>{const x=d.profiles.find(x=>x.id===d.active);x.settings||={};const list=x.settings.media||=[];const i=list.findIndex(v=>v.id===id);if(i<0){if(list.length>=100)throw Error('Maximal 100 Medienlinks');list.push({...m,url:url.href,id});}else list[i]={...m,url:url.href,id};});
    }
    return {items:[...mediaLibrary(),...[...mediaFiles.values()].map(({bytes,mime,...m})=>m)]};
  });
  handle('host-media-delete',async p=>{if(mediaFiles.has(p.id))mediaFiles.delete(p.id);else await profiles.change(d=>{const x=d.profiles.find(x=>x.id===d.active);x.settings||={};x.settings.media=(x.settings.media||[]).filter(m=>m.id!==p.id);});if(mediaState?.id===p.id){mediaState=null;mediaBroadcast();armMedia();}return {items:[...mediaLibrary(),...[...mediaFiles.values()].map(({bytes,mime,...m})=>m)]};});
  handle('host-media-action',async p=>mediaAction(p));
  handle('host-deck-get',async()=>({items:deckList(),variables:automationVariables,running:[...automationRuns.keys()]}));
  handle('host-deck-save',async p=>{const d=normalizeDeck(p);const profileId=profiles.active().id;await profiles.change(data=>{data.globalDeck||=[];const profile=data.profiles.find(x=>x.id===profileId);profile.settings||={};profile.settings.controlDeck||=[];data.globalDeck=data.globalDeck.filter(x=>x.id!==d.id);profile.settings.controlDeck=profile.settings.controlDeck.filter(x=>x.id!==d.id);const list=d.scope==='global'?data.globalDeck:profile.settings.controlDeck;if(list.length>=100)throw Error('Maximal 100 Abläufe je Bereich');list.push(d);});return {items:deckList()};});
  handle('host-deck-delete',async p=>{const profileId=profiles.active().id;const run=automationRuns.get(p.id);if(run)run.cancel=true;await profiles.change(data=>{data.globalDeck=(data.globalDeck||[]).filter(x=>x.id!==p.id);const profile=data.profiles.find(x=>x.id===profileId);profile.settings||={};profile.settings.controlDeck=(profile.settings.controlDeck||[]).filter(x=>x.id!==p.id);});return {items:deckList()};});
  handle('host-deck-run',async p=>{const d=deckList().find(x=>x.id===p.id);if(!d)throw Error('Ablauf fehlt');return runDeck(d);});
  handle('host-deck-stop',async p=>{const run=automationRuns.get(p.id);if(run)run.cancel=true;return {};});
  handle('host-stats-get',async()=>({current:statsView(),archives:profiles.active().settings?.archives||[]}));
  handle('host-stats-save',async p=>{const current=statsView(),name=String(p.name||'').trim().slice(0,100);if(!name)throw Error('Archivname fehlt');const profileId=profiles.active().id;await profiles.change(data=>{const profile=data.profiles.find(x=>x.id===profileId);profile.settings||={};const list=profile.settings.archives||=[];if(list.length>=20)throw Error('Maximal 20 Archive – alte Archive exportieren und löschen');list.push({id:crypto.randomUUID(),name,...current});});return {archives:profiles.active().settings.archives};});
  handle('host-stats-delete',async p=>{const profileId=profiles.active().id;await profiles.change(data=>{const profile=data.profiles.find(x=>x.id===profileId);profile.settings||={};profile.settings.archives=(profile.settings.archives||[]).filter(x=>x.id!==p.id);});return {archives:profiles.active().settings.archives};});
  handle('host-timer',async p=>timerAction(p));
  handle('host-hidden-question',async p=>hiddenAction(p));
  handle('hidden-select',async p=>{
    const row=special?.rows.get(socket.data.playerId);
    if(!row||row.locked||special.phase!=='select'||Date.now()>=special.deadline)throw Error('Auswahlphase beendet');
    if(!Array.isArray(p.removed)||p.removed.length>3||new Set(p.removed).size!==p.removed.length||p.removed.some(i=>!Number.isInteger(i)||!row.parts[i]||!selectable(row.parts[i])))throw Error('1 bis 3 gültige Wörter auswählen');
    row.removed=[...p.removed];if(p.lock){if(!row.removed.length)throw Error('Mindestens ein Wort auswählen');row.locked=true;}specialBroadcast();return {};
  });
  handle('host-wander-start',async p=>{
    const full=String(p.question||'').trim().slice(0,2000),key=String(p.key||'').trim().slice(0,1000);if(!full||!key)throw Error('Frage und Lösung erforderlich');
    const words=full.split(/\s+/u);if(words.length<2)throw Error('Mindestens zwei Wörter erforderlich');
    if(['select','locked','ready'].includes(special?.phase))throw Error('Anführerphase zuerst abschließen oder beenden');
    const eligible=[...connectedPlayers.keys()].filter(id=>!Array.isArray(p.targets)||p.targets.includes(id));if(!eligible.length)throw Error('Keine Teilnehmer');
    interruptOldQuiz(p.replaceId);beginBuzzerQuestion({question:words[0],key,eligible,wander:{full,words,count:1}});return {};
  });
  handle('host-wander-next',async p=>{
    if(!quiz?.open||!quiz.wander||quiz.id!==p.id||buzzes.length)throw Error('Keine offene Wortaufdeckung oder Antwort ausstehend');
    const w=quiz.wander;w.count=Math.min(w.words.length,w.count+1);quiz.question=w.words.slice(0,w.count).join(' ');quizBroadcast();return {};
  });
  handle('host-special-buzz',async p=>{if(quiz?.id!==p.id)throw Error('Aufgabe nicht aktuell');return specialBuzzResult(p.action);});
  handle('host-multi-open',async p=>{
    const steps=buildSteps(p.steps),question=String(p.question||'Mehrstufige Aufgabe').slice(0,2000);if(['select','locked','ready'].includes(special?.phase))throw Error('Anführerphase zuerst abschließen oder beenden');
    const eligible=[...connectedPlayers.keys()].filter(id=>!Array.isArray(p.targets)||p.targets.includes(id));if(!eligible.length)throw Error('Keine Teilnehmer');
    interruptOldQuiz(p.replaceId);quiz={id:crypto.randomUUID(),mode:'multi',question,open:true,options:[],eligible,allPlayers:!Array.isArray(p.targets),answers:new Map(),multiAnswers:new Map(),multiSteps:steps,multiObs:null,stageShown:new Set(),liveDrawings:new Map(),key:null,points:{right:0,wrong:0},revealed:false};broadcastState();quizBroadcast();return {};
  });
  handle('multi-submit',async p=>{
    const q=quiz,id=socket.data.playerId;
    if(!id||!q||q.mode!=='multi'||q.id!==p.id||!q.open||!q.eligible.includes(id))throw Error('Stufe nicht freigegeben');
    const answers=q.multiAnswers.get(id)||[];if(answers.length!==p.stage||!q.multiSteps[p.stage])throw Error('Stufe bereits eingeloggt');
    const step=q.multiSteps[p.stage],value=normalizeAnswer(step,p.value);
    answers.push({value,at:Date.now()});q.multiAnswers.set(id,answers);quizBroadcast();return {};
  });
  handle('host-multi-action',async p=>multiAction(p));
  handle('host-journal-get' ,async()=>({entries:journal,pending:journalPending.length}));
  handle('host-library-get',async()=>({games:profiles.active().settings?.games||[],defaults:profiles.active().settings?.taskDefaults||{}}));
  handle('host-library-save',async p=>{if(!Array.isArray(p.games)||JSON.stringify(p.games).length>500000)throw Error('Bibliothek zu groß');const games=p.games.map(g=>({id:String(g.id).slice(0,80),name:String(g.name||'').slice(0,80),rules:String(g.rules||'').slice(0,1500),category:String(g.category||'').slice(0,100),playerRules:String(g.playerRules||'').slice(0,1500),answerMode:modes.has(g.answerMode)||['multi','wander','hidden-question'].includes(g.answerMode)?g.answerMode:'',groups:Array.isArray(g.groups)?g.groups.map(x=>String(x).slice(0,100)).slice(0,30):[],points:String(g.points||'').slice(0,1500)}));await profiles.change(d=>{const x=d.profiles.find(x=>x.id===d.active);x.settings||={};x.settings.games=games;});return {games};});
  handle('host-task-defaults',async p=>{if(JSON.stringify(p).length>10000)throw Error('Einstellungen zu groß');await profiles.change(d=>{const x=d.profiles.find(x=>x.id===d.active);x.settings||={};x.settings.taskDefaults=p;});return {};});
  handle('host-player-color',async p=>{const x=connectedPlayers.get(p.id);if(!x||!/^#[0-9a-f]{6}$/i.test(p.color))throw Error('Ungültige Farbe');x.color=p.color;broadcastState();return {};});
  handle('host-chat-config',async p=>{const id=profiles.active().id;await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===id);profile.settings ||= {};profile.settings.chat={all:p.all===true,team:p.team===true,private:p.private===true};});broadcastState();return {};});
  handle('chat-send',async p=>{const sender=connectedPlayers.get(playerId(socket));if(!sender)throw Error('Nicht verbunden');const message=cleanMessage(p.message);if(!message)throw Error('Nachricht fehlt');if(Date.now()-(socket.data.lastChat||0)<500)throw Error('Bitte kurz warten');socket.data.lastChat=Date.now();const cfg=chatConfig(),target=String(p.target),ids=new Set([playerId(socket)]);let to;if(target==='host'){to='Host';for(const h of io.sockets.sockets.values())if(h.data.isHost)ids.add(h.id);}else if(target==='all'&&cfg.all){to='Alle';for(const id of connectedPlayers.keys())ids.add(id);}else if(target==='team'&&cfg.team&&sender.teamId){to='Team';for(const x of connectedPlayers.values())if(x.teamId===sender.teamId)ids.add(x.id);}else if(cfg.private&&connectedPlayers.has(target)){to=connectedPlayers.get(target).name;ids.add(target);}else throw Error('Chat nicht freigegeben');const msg={from:sender.name,to,message,sentAt:Date.now(),kind:target==='host'?'host':target==='all'?'all':target==='team'?'team':'private'};for(const id of ids)io.to(id).emit('chat-message',msg);if(target!=='host')for(const h of io.sockets.sockets.values())if(h.data.isHost)h.emit('chat-monitor',msg);return {};});
  socket.on('stage-obs',()=>{if(!connectedPlayers.has(playerId(socket))&&!socket.data.isHost){socket.data.stageOBS=true;stageSync();sendTimer(socket);}});
  handle('host-stage-quiz',async p=>{if(!quiz||quiz.mode==='multi'||quiz.wander||quiz.hidden)throw Error('Keine normale Aufgabe');if(['immediate','closed','reveal'].includes(p.visibility))quiz.stageVisibility=p.visibility;if(['all','step','manual'].includes(p.mode))quiz.stageRevealMode=p.mode;if(p.next&&!quiz.open){const id=[...quiz.answers.keys()].find(id=>!quiz.stageShown?.has(id));if(id)(quiz.stageShown??=new Set()).add(id);}quizBroadcast();return {};});
  handle('host-stage-get',async()=>({settings:stageSettings(),templates:profiles.data.stageTemplates||{}}));
  handle('host-stage-template',async p=>{const name=String(p.name||'').trim().slice(0,60);if(!name||['__proto__','constructor','prototype'].includes(name))throw Error('Ungültiger Name');await profiles.change(d=>{d.stageTemplates ||= {};if(p.remove)delete d.stageTemplates[name];else {if(Object.keys(d.stageTemplates).length>=50&&!Object.hasOwn(d.stageTemplates,name))throw Error('Maximal 50 Vorlagen');d.stageTemplates[name]=normalizeStage(p.settings);}});return {templates:profiles.data.stageTemplates};});
  handle('host-stage-save',async p=>{if(!['podium','cards','list'].includes(p.style)||!['individual','teams'].includes(p.arrangement))throw Error('Ungültige Bühneneinstellung');const id=profiles.active().id;await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===id);profile.settings ||= {};profile.settings.stage=normalizeStage(p);});stageSync();return {settings:stageSettings()};});
  socket.on('broadcast-obs',()=>{if(!connectedPlayers.has(playerId(socket))&&!socket.data.isHost){socket.data.broadcastOBS=true;broadcastSync();}});
  handle('host-broadcast-publish',async p=>{
    if(!['text','image'].includes(p.type))throw Error('Ungültiger Broadcast');
    const content=String(p.content||'').trim();
    if(!content||content.length>4000)throw Error('Inhalt fehlt oder ist zu lang');
    if(p.type==='image'){const u=new URL(content);if(!['https:','http:'].includes(u.protocol))throw Error('Nur HTTP(S)-Bildlinks erlaubt');}
    broadcastSync();if(broadcasts.size>=20)throw Error('Maximal 20 aktive Broadcasts');
    const id=crypto.randomUUID();broadcasts.set(id,{id,type:p.type,content,x:10,y:30,w:80,h:40,font:10,transparent:true});broadcastSync();return {id};
  });
  handle('host-broadcast-scene',async p=>{
    if(!Array.isArray(p.items)||p.items.length>20)throw Error('Maximal 20 Elemente');
    const num=(v,d,min,max)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):d;
    const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v||'')?v:d;
    const items=p.items.map(b=>{if(!['text','image'].includes(b.type))throw Error('Ungültiger Typ');const content=String(b.content||'').trim();if(!content||content.length>4000)throw Error('Inhalt fehlt oder ist zu lang');if(b.type==='image'&&!['http:','https:'].includes(new URL(content).protocol))throw Error('Ungültiger Bildlink');return {id:crypto.randomUUID(),type:b.type,content,x:num(b.x,10,0,100),y:num(b.y,10,0,100),w:num(b.w,80,2,100),h:num(b.h,20,2,100),font:num(b.font,5,1,25),color:color(b.color,'#ffffff'),bg:color(b.bg,'#222c3c'),transparent:!!b.transparent,visible:b.visible!==false};});
    broadcastSync();broadcasts.clear();for(const b of items)broadcasts.set(b.id,b);broadcastSync();return {count:items.filter(b=>b.visible).length};
  });
  handle('host-broadcast-status',async()=>({receivers:[...io.sockets.sockets.values()].filter(s=>s.data.broadcastOBS).length,items:[...broadcasts.values()]}));
  handle('host-broadcast-remove',async p=>{broadcasts.delete(p.id);broadcastSync();return {};});
  handle('host-broadcast-clear',async()=>{broadcasts.clear();broadcastSync();return {};});
  const openQuiz=async p=>{if(['select','locked','ready'].includes(special?.phase))throw Error('Anführerphase zuerst abschließen oder beenden');if(quiz?.open&&(quiz.hidden||quiz.wander||quiz.mode==='multi'||p.replaceId!==quiz.id))throw Error('Bitte aktuelle Aufgabe schließen');if(!modes.has(p.mode))throw Error('Unbekannter Modus');const options=Array.isArray(p.options)?p.options.map(x=>String(x).trim().slice(0,200)).filter(Boolean):[];if(['single','multiple'].includes(p.mode)&&(options.length<2||options.length>8))throw Error('2–8 Antwortmöglichkeiten erforderlich');const eligible=[...connectedPlayers.values()].filter(x=>!Array.isArray(p.targets)||p.targets.includes(x.id)).map(x=>x.id);const q={id:crypto.randomUUID(),mode:p.mode,question:String(p.question||'').slice(0,2000),options,open:true,range:p.mode==='number'&&!!p.range,rangeRule:['exact','inside','overlap'].includes(p.rangeRule)?p.rangeRule:'exact',resolution:'manual',allowChange:!!p.allowChange,eligible,allPlayers:!Array.isArray(p.targets),answers:new Map(),key:null,points:{right:Number(p.right),wrong:Number(p.wrong)},scoring:['multiple','drawing'].includes(p.mode)&&p.scoring==='partial'?'partial':'all',revealed:false,liveDrawings:new Map(),stageShown:new Set()};if(!Object.values(q.points).every(x=>Number.isFinite(x)&&Math.abs(x)<=100000))throw Error('Ungültige Punkte');if(p.key!==null&&p.key!==undefined&&['single','multiple','number','text','hybrid','writebuzz'].includes(q.mode))q.key=normalizeAnswer(['hybrid','writebuzz'].includes(q.mode)?{...q,mode:'text'}:q,p.key);q.estimate=estimateConfig(q,p.estimate);configureBalance(q.estimate);q.stageVisibility=['immediate','closed','reveal'].includes(p.stageVisibility)?p.stageVisibility:undefined;q.stageRevealMode=['all','step','manual'].includes(p.stageRevealMode)?p.stageRevealMode:undefined;q.stageDelay=Math.max(1,Math.min(30,Number(p.stageDelay)||stageSettings().revealDelay));cancelBuzzDelay();clearInterval(stageRevealTimer);buzzes=[];earlyBuzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';for(const player of connectedPlayers.values()){player.lockedUntil=0;player.buzzerLocked=false;}if(q.mode==='buzzer'){roundStart=Date.now();roundOpen=true;}else{roundStart=null;roundOpen=false;}if(q.mode==='writebuzz'){q.startedAt=Date.now();q.allowChange=false;}quiz=q;if(p.mediaId&&mediaEntry(p.mediaId))mediaStart(p.mediaId);broadcastState();quizBroadcast();return {};};
  handle('host-quiz-open',openQuiz);
  handle('host-queue-get',async()=>({items:profiles.active().settings?.taskQueue||[]}));
  handle('host-queue-change',async p=>{if(queueLocked)throw Error('Aufgabenverwaltung beschäftigt');queueLocked=true;try{const profileId=profiles.active().id;let items;if(p.action==='start'){const item=(profiles.active().settings?.taskQueue||[]).find(x=>x.id===p.id);if(!item)throw Error('Aufgabe fehlt');await openQuiz({...item.task,replaceId:p.replaceId});p={...p,action:'played'};}await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===profileId);profile.settings||={};items=profile.settings.taskQueue||=[];const i=items.findIndex(x=>x.id===p.id);if(p.action==='save'){if(!p.task||!modes.has(p.task.mode)||JSON.stringify(p.task).length>15000)throw Error('Ungültige Aufgabe');if(p.id&&i<0)throw Error('Aufgabe fehlt');const item={id:p.id||crypto.randomUUID(),task:p.task};if(i<0)items.push(item);else items[i]=item;}else{if(i<0)throw Error('Aufgabe fehlt');if(p.action==='played')items[i].playedAt=Date.now();else if(p.action==='restore')delete items[i].playedAt;else if(p.action==='delete')items.splice(i,1);else if(p.action==='copy')items.splice(i+1,0,{id:crypto.randomUUID(),task:items[i].task});else if(p.action==='move'){const [item]=items.splice(i,1);items.splice(Math.max(0,Math.min(items.length,Number(p.index)||0)),0,item);}else if(p.action==='start'){throw Error('Interner Startfehler');}else throw Error('Unbekannte Aktion');}if(items.length>500||JSON.stringify(items).length>1000000)throw Error('Warteschlange zu groß');});return {items};}finally{queueLocked=false;}});
  handle('host-quiz-edit',async p=>{if(!quiz?.open||p.id!==quiz.id||quiz.wander||quiz.hidden||quiz.mode==='multi')throw Error('Aufgabe nicht mehr offen oder Spezialmodus');const options=Array.isArray(p.options)?p.options.map(x=>String(x).trim().slice(0,200)):[];if(options.length!==quiz.options.length||options.some(x=>!x))throw Error('Antwortanzahl darf sich nicht ändern');const points={right:Number(p.right),wrong:Number(p.wrong)};if(!Object.values(points).every(x=>Number.isFinite(x)&&Math.abs(x)<=100000))throw Error('Ungültige Punkte');const key=p.key==null?null:normalizeAnswer(['hybrid','writebuzz'].includes(quiz.mode)?{...quiz,mode:'text'}:quiz,p.key);const nextEstimate=estimateConfig({...quiz,key},p.estimate);const question=String(p.question||'').slice(0,2000);if(question!==quiz.question||JSON.stringify(options)!==JSON.stringify(quiz.options)){quiz.answers.clear();if(quiz.mode==='writebuzz'){buzzes=[];quiz.startedAt=Date.now();broadcastState();}quiz.revision=(quiz.revision||0)+1;}quiz.question=question;quiz.options=options;quiz.key=key;quiz.points=points;quiz.estimate=nextEstimate;configureBalance(nextEstimate);quizBroadcast();return {};});
  socket.on('quiz-drawing-live',p=>{if(!p||!quiz?.open||!['drawing','hybrid','writebuzz'].includes(quiz.mode)||p.id!==quiz.id||!connectedPlayers.has(playerId(socket))||!quiz.eligible.includes(playerId(socket))||(quiz.answers.has(playerId(socket))&&!quiz.allowChange))return;try{const value=p.value===null?null:normalizeAnswer({...quiz,mode:'drawing'},p.value);for(const host of io.sockets.sockets.values())if(host.data.isHost)host.emit('quiz-drawing-live',{id:quiz.id,player:playerId(socket),value});(quiz.liveDrawings??=new Map()).set(playerId(socket),value);if(stageSettings().liveDrawing)stageSync();}catch{}});
  handle('quiz-submit',async p=>{if(!quiz?.open||p.id!==quiz.id||!connectedPlayers.has(playerId(socket))||!quiz.eligible.includes(playerId(socket)))throw Error('Antwort nicht freigegeben');if((p.revision||0)!==(quiz.revision||0))throw Error('Aufgabe wurde geändert');if(quiz.answers.has(playerId(socket))&&!quiz.allowChange)throw Error('Bereits eingeloggt');const value=normalizeAnswer(quiz,p.value);if(quiz.mode==='writebuzz'){const player=connectedPlayers.get(playerId(socket));if(player.buzzerLocked||getTeam(player.teamId||'')?.buzzerLocked)throw Error('Buzzer gesperrt');const now=Date.now();const buzz={socketId:playerId(socket),name:player.name,teamId:player.teamId||'',timeMs:now-quiz.startedAt,serverTimestamp:now};quiz.answers.set(playerId(socket),{value,timeMs:buzz.timeMs});buzzes.push(buzz);socket.emit('buzz-confirmed',buzz);io.emit('buzz-event',buzz);broadcastState();}else quiz.answers.set(playerId(socket),{value});quizBroadcast();return {};});
  handle('host-quiz-action',async p=>{if(!quiz||p.id!==quiz.id||quiz.wander||quiz.hidden||quiz.mode==='multi')throw Error('Aufgabe nicht mehr aktuell oder Spezialmodus');if(p.action==='balance-reset'||p.action==='balance-set'){if(!balanceConfig)throw Error('Kein Guthaben');const n=Number(p.value);if(p.action==='balance-reset'){for(const id of connectedPlayers.keys())balances.set(id,balanceConfig.start);}else{if(!connectedPlayers.has(p.target)||!Number.isFinite(n)||(!balanceConfig.negative&&n<0))throw Error('Ungültiges Guthaben');balances.set(p.target,n);}}else if(p.action==='close'){if(!quiz.open)throw Error('Bereits geschlossen');quiz.open=false;quiz.liveDrawings?.clear();cancelBuzzDelay();roundOpen=false;} else if(p.action==='clear'){quiz=null;cancelBuzzDelay();clearInterval(stageRevealTimer);roundOpen=false;roundStart=null;broadcastState();quizBroadcast();return {};}else if(p.action==='reopen'){if(quiz.open||quiz.revealed||quiz.stageShown?.size||[...quiz.answers.values()].some(a=>a.graded!==undefined||a.marks?.length))throw Error('Bereits aufgedeckte oder bewertete Runde kann nicht wieder geöffnet werden');quiz.open=true;if(quiz.mode==='buzzer'){roundOpen=true;roundStart=Date.now();}}else if(p.action==='reveal-one'){if(quiz.open||!quiz.answers.has(p.target))throw Error('Zuerst schließen');(quiz.stageShown??=new Set()).add(p.target);}else if(p.action==='reveal-all'){if(quiz.open)throw Error('Zuerst schließen');quiz.revealed=true;quiz.stageCount=quiz.answers.size;clearInterval(stageRevealTimer);}else if(p.action==='reveal'){if(quiz.open)throw Error('Zuerst schließen');quiz.revealed=true;stageRevealStart();}else if(p.action==='permission'){if(!quiz.open)throw Error('Aufgabe geschlossen');quiz.allPlayers=p.all===true;quiz.eligible=[...connectedPlayers.keys()].filter(id=>quiz.allPlayers||(Array.isArray(p.targets)&&p.targets.includes(id)));}else if(p.action==='correct-grade'){if(quiz.open)throw Error('Zuerst schließen');const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(!a||!player||a.graded===undefined)throw Error('Keine Wertung');if(quiz.estimate?.mode==='difference'){balances.set(p.target,(balances.get(p.target)??balanceConfig.start)+(a.debit||0));delete a.debit;delete a.graded;if(p.correct===true){a.graded=true;a.award=0;a.debit=0;}else debit(p.target,a);}else{player.score-=a.award||0;delete a.graded;delete a.partial;delete a.marks;quizGrade(p.target,p.correct===true);}}else if(p.action==='grade'){if(quiz.estimate?.mode==='difference')throw Error('Bitte automatisch auflösen');if(quiz.open)throw Error('Zuerst schließen');if(['multiple','drawing'].includes(quiz.mode)&&quiz.scoring==='partial'){
const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(!a||!player||a.graded!==undefined)throw Error('Antwort fehlt oder bereits gewertet');const marks=a.marks??(a.marks=[]);if(marks.length>=(quiz.mode==='drawing'?100:a.value.length))throw Error('Alle ausgewählten Antworten bereits bewertet');const correct=p.correct===true;marks.push(correct);const delta=correct?quiz.points.right:quiz.points.wrong;a.award=(a.award??0)+delta;player.score+=delta;
}else {const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(a&&player&&a.graded!==undefined){player.score-=a.award||0;delete a.graded;delete a.partial;delete a.marks;}quizGrade(p.target,p.correct===true,quiz.estimate?.mode==='ranking'?rankingAward(a):undefined);}}else if(p.action==='undo-partial'||p.action==='finish-partial'){if(quiz.open||!['multiple','drawing'].includes(quiz.mode)||quiz.scoring!=='partial')throw Error('Keine manuelle Teilwertung');const a=quiz.answers.get(p.target),player=connectedPlayers.get(p.target);if(!a||!player||a.graded!==undefined||!a.marks?.length)throw Error('Keine offene Teilwertung');if(p.action==='undo-partial'){const delta=a.marks.pop()?quiz.points.right:quiz.points.wrong;a.award-=delta;player.score-=delta;}else{if(quiz.mode==='multiple'&&a.marks.length!==a.value.length)throw Error('Bitte alle ausgewählten Antworten bewerten');const hits=a.marks.filter(Boolean).length;a.graded=hits===(quiz.mode==='drawing'?a.marks.length:a.value.length)&&(quiz.key===null||hits===quiz.key.length);a.partial=!a.graded&&hits>0;}}else if(p.action==='auto'){if(quiz.open||quiz.key===null)throw Error('Aufgabe schließen und Lösung angeben');autoGrade();quiz.revealed=true;stageRevealStart();}else throw Error('Unbekannte Aktion');broadcastState();quizBroadcast();return {};});
  handle('host-profiles',async()=>({...profiles.list(),updateEnabled:updater.enabled,version:VERSION,deployEnabled:!!process.env.RENDER_DEPLOY_HOOK}));
  handle('host-profile-save',async p=>{await profiles.change(d=>{const target=d.profiles.find(x=>x.id===p.id);if(!target)throw Error('Profil fehlt');if(p.layout && JSON.stringify(p.layout).length<500000)target.layout=p.layout;});return {};});
  handle('host-profile-action',async p=>{if(connectedPlayers.size)throw Error('Bitte zuerst alle Spieler abmelden.');await profiles.change(d=>{const target=d.profiles.find(x=>x.id===p.id);if(p.action==='select'){if(!target)throw Error('Profil fehlt');d.active=target.id;}else if(p.action==='create'||p.action==='duplicate'){const name=cleanName(p.name);if(!name)throw Error('Name fehlt');const n=p.action==='duplicate'&&target?structuredClone(target):{layout:null,settings:{},color:'#f97316'};n.id=profiles.id();n.name=name;d.profiles.push(n);d.active=n.id;}else if(p.action==='rename'){if(!target)throw Error('Profil fehlt');target.name=cleanName(p.name,target.name);if(/^#[0-9a-f]{6}$/i.test(p.color||''))target.color=p.color;}else if(p.action==='delete'){if(!target||target.id==='musiklex'||target.id===d.active)throw Error('Aktives Profil oder Standardprofil kann nicht gelöscht werden');d.profiles=d.profiles.filter(x=>x.id!==target.id);}else if(p.action==='reset'){if(target)target.layout=null;}else throw Error('Unbekannte Aktion');});if(['select','create','duplicate'].includes(p.action)){clearCustomSession();quiz=null;special=null;automationGeneration++;automationVariables={};statsRounds.clear();automationSignal={quiz:null,open:false,buzz:null};mediaState=null;mediaFiles.clear();mediaBroadcast();armMedia();resetGeneralTimer();quizBroadcast();specialBroadcast();cancelBuzzDelay();roundOpen=false;roundStart=null;buzzes=[];earlyBuzzes=[];answerTimerStartedAt=null;answerTimerBuzzSocketId='';teams=structuredClone(profiles.active().settings?.teams||[{id:'team-1',name:'Team 1',color:'#3b82f6'},{id:'team-2',name:'Team 2',color:'#ef4444'}]);teams.forEach(t=>t.buzzerLocked=false);nextTeamId=3;}broadcastState();return profiles.list();});
  handle('host-metric-config',async p=>{
    const profileId=profiles.active().id;
    await profiles.change(d=>{const profile=d.profiles.find(x=>x.id===profileId);profile.settings ||= {};const list=profile.settings.metrics ||= [];const i=list.findIndex(m=>m.id===p.id);
      if(p.action==='delete'){if(i<0)throw Error('Wertung fehlt');list.splice(i,1);return;}
      if(p.action!=='save')throw Error('Unbekannte Aktion');
      const name=cleanName(p.name),unit=String(p.unit||'').slice(0,12),min=Number(p.min),max=Number(p.max),start=Number(p.start),step=Number(p.step);
      if(!name||![min,max,start,step].every(Number.isFinite)||min>max||start<min||start>max||step<=0||Math.max(Math.abs(min),Math.abs(max),step)>1e9)throw Error('Ungültige Einstellungen');
      const scope=p.scope==='team'?'team':'player';if(i>=0&&list[i].scope!==scope)throw Error('Für einen anderen Wertungstyp bitte eine neue Wertung erstellen.');
      const m={id:i>=0?list[i].id:profiles.id(),name,unit,min,max,start,step,scope,visibility:['host','own','all'].includes(p.visibility)?p.visibility:'host',color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#f97316'};
      if(i>=0)list[i]=m;else{if(list.length>=30)throw Error('Maximal 30 zusätzliche Wertungen');list.push(m);}
    });
    scoreHistory.length=0;for(const m of metrics())for(const t of targets(m)){const k=valueKey(m,t.id);if(customValues.has(k))customValues.set(k,bounded(m,customValues.get(k)));}broadcastState();return {};
  });
  handle('host-metric-value',async p=>{const m=metrics().find(x=>x.id===p.id);if(!m)throw Error('Wertung fehlt');const ts=targets(m).filter(t=>p.target==='all'||t.id===p.target);if(!ts.length)throw Error('Teilnehmer fehlt');const changes=[];
    if(!['add','subtract','set','reset','transfer'].includes(p.action))throw Error('Unbekannte Aktion');
    if(p.action==='set'&&!Number.isFinite(Number(p.value)))throw Error('Ungültiger Wert');
    if(p.action==='transfer'){const dest=metrics().find(x=>x.id===p.destination&&x.scope===m.scope&&x.id!==m.id);const factor=Number(p.value);if(!dest||!Number.isFinite(factor)||Math.abs(factor)>1e6)throw Error('Ungültige Übertragung');for(const t of ts)setMetric(dest,t.id,valueOf(dest,t.id)+valueOf(m,t.id)*factor,changes);}
    else for(const t of ts)setMetric(m,t.id,p.action==='reset'?m.start:p.action==='set'?Number(p.value):valueOf(m,t.id)+(p.action==='add'?m.step:-m.step),changes);
    record(changes);broadcastState();return {};
  });
  handle('host-metric-undo',async()=>{const h=scoreHistory.pop();if(h&&h.profile===profiles.active().id)for(const c of h.changes)customValues.set(c.key,c.before);broadcastState();return {};});
  handle('host-save-teams',async()=>{const id=profiles.active().id;const snapshot=teams.map(({id,name,color})=>({id,name,color}));await profiles.change(d=>{const p=d.profiles.find(x=>x.id===id);p.settings ||= {};p.settings.teams=snapshot;});return {};});
  handle('host-backup',async()=>({data:profiles.data}));
  let maintenancePending=false;
  handle('host-maintenance',async p=>{if(maintenancePending)throw Error('Aktion läuft bereits');if(connectedPlayers.size||roundOpen)throw Error('Bitte Runde schließen und alle Spieler abmelden.');if(!profiles.remote)throw Error('Dauerhafte Datenbank erforderlich');maintenancePending=true;try{await profiles.change(()=>{});if(p.action==='restart'){setTimeout(()=>process.exit(0),1000);return {};}if(p.action==='deploy'){await updater.deploy();return {};}throw Error('Unbekannte Aktion');}finally{if(p.action!=='restart')maintenancePending=false;}});
  handle('host-update-install',async p=>{if(updatePending)throw Error('Update läuft bereits');if(quiz?.open||roundOpen||special?.phase==='select')throw Error('Bitte laufende Aufgabe zuerst schließen');updatePending=true;try{if(!updater.enabled)throw Error('GitHub-Anbindung fehlt');await snapshotNow();const result=await updater.install(p.zip);return result;}finally{updatePending=false;}});

  socket.emit('state', {...publicState(),chat:chatConfig(),metrics:metricState(false,playerId(socket))});socket.emit('quiz-state',quizView(socket));sendTimer(socket);sendSpecial(socket);

  socket.on('join-player', (input) => {
    if(updatePending){socket.emit('update-disconnect');socket.disconnect(true);return;}
    if(socket.data.isHost||socket.data.stageOBS||socket.data.broadcastOBS||socket.data.mediaOBS)return;
    const name=cleanName(typeof input==='object'?input?.name:input);
    if(!name)return;
    if(socket.data.playerId){socket.emit('player-resume-failed',{message:'Bereits verbunden.'});return;}
    if(connectedPlayers.size>=100){socket.emit('player-resume-failed',{message:'Teilnehmerlimit erreicht.'});return;}
    const id=crypto.randomUUID(),token=newToken();
    connectedPlayers.set(id,{id,name,score:0,teamId:'',lockedUntil:0,buzzerLocked:false,avatar:'',tribuneVisible:true,online:true});
    playerTokens.set(id,tokenHash(token));
    if(balanceConfig)balances.set(id,balanceConfig.start);
    if(quiz?.open&&quiz.allPlayers&&!quiz.eligible.includes(id))quiz.eligible.push(id);
    attachPlayer(socket,id,token);
  });
  socket.on('player-resume',p=>{
    if(socket.data.isHost||socket.data.playerId||socket.data.stageOBS||socket.data.mediaOBS||socket.data.broadcastOBS)return;
    const id=String(p?.id||''),hash=tokenHash(p?.token);
    if(!hash||playerTokens.get(id)!==hash||!connectedPlayers.has(id)){socket.emit('player-resume-failed',{message:'Die frühere Sitzung ist nicht mehr verfügbar. Bitte neu beitreten.'});return;}
    journalAdd('OK','Verbindung','Spieler wieder verbunden',{player:connectedPlayers.get(id).name});attachPlayer(socket,id,p.token);
  });
  socket.on('player-leave',()=>{const id=socket.data.playerId;if(id){removePlayer(id);broadcastState();quizBroadcast();specialBroadcast();}});
  socket.on('buzz', () => {
    const player = connectedPlayers.get(playerId(socket));
    if (!player) return;

    if(quiz && (quiz.mode!=='buzzer'||!quiz.open||!quiz.eligible.includes(playerId(socket))))return;
    const now = Date.now();
    const team = getTeam(player.teamId || '');
    if (player.buzzerLocked || team?.buzzerLocked) {
      socket.emit('buzz-disabled', { reason: player.buzzerLocked ? 'player' : 'team' });
      return;
    }

    // Vor dem Start der Runde zählt ein Buzz als Frühstart.
    if (!roundOpen) {
      if (roundStart !== null) return; // Nach dem Sperren einer laufenden Runde ignorieren.
      if (earlyBuzzes.some((b) => b.socketId === playerId(socket))) return;

      const penaltyMs = Math.round(earlyBuzzPenaltySeconds * 1000);
      if (penaltyMs > 0) {
        player.lockedUntil = Math.max(player.lockedUntil || 0, now + penaltyMs);
      }

      const earlyBuzz = {
        socketId: playerId(socket),
        name: player.name,
        teamId: player.teamId || '',
        serverTimestamp: now,
        lockedUntil: player.lockedUntil || 0
      };
      earlyBuzzes.push(earlyBuzz);
      socket.emit('early-buzz-confirmed', earlyBuzz);
      io.emit('early-buzz-event', earlyBuzz);
      broadcastState();
      return;
    }

    if (!roundStart) return;
    if ((player.lockedUntil || 0) > now) {
      socket.emit('buzz-locked', { lockedUntil: player.lockedUntil });
      return;
    }
    if (buzzes.some((b) => b.socketId === playerId(socket))) return;

    const buzz = {
      socketId: playerId(socket),
      name: player.name,
      teamId: player.teamId || '',
      timeMs: now - roundStart,
      serverTimestamp: now
    };

    buzzes.push(buzz);
    if(quiz?.wander||quiz?.hidden)roundOpen=false;
    buzzes.sort((a, b) => a.serverTimestamp - b.serverTimestamp);

    // Der Antworttimer startet beim ersten gültigen Buzz der Runde.
    if (answerTimerEnabled && answerTimerStartedAt === null) {
      answerTimerStartedAt = now;
      answerTimerBuzzSocketId = playerId(socket);
    }

    socket.emit('buzz-confirmed', buzz);
    io.emit('buzz-event', buzz);
    broadcastState();
  });

  legacy('host-wrong-buzz', ({delay}={}) => {
    if(!socket.data.isHost||buzzDelayTimer||!buzzes.length||quiz?.mode==='writebuzz')return;if(quiz?.wander||quiz?.hidden)return specialBuzzResult('wrong');
    const first=connectedPlayers.get(buzzes[0].socketId);
    if(first)first.buzzerLocked=true;
    buzzes=[]; answerTimerStartedAt=null; answerTimerBuzzSocketId='';
    if(delay){
      roundOpen=false; roundStart=Date.now();
      const ms=3000+Math.floor(Math.random()*2001);buzzDelayUntil=Date.now()+ms;
      buzzDelayTimer=setTimeout(()=>{cancelBuzzDelay();roundStart=Date.now();roundOpen=true;broadcastState();},ms);
    }else{roundStart=Date.now();roundOpen=true;}
    broadcastState();
  });

  legacy('host-start', () => {
    if(quiz?.wander||quiz?.hidden||quiz?.mode==='multi')throw Error('Bitte Spezialmodus im Antwortsystem steuern');
    cancelBuzzDelay();
    buzzes = [];
    roundStart = Date.now();
    roundOpen = true;
    answerTimerStartedAt = null;
    answerTimerBuzzSocketId = '';
    broadcastState();
  });

  legacy('host-close', () => {
    if(quiz?.wander||quiz?.hidden||quiz?.mode==='multi')throw Error('Bitte Spezialmodus im Antwortsystem steuern');
    cancelBuzzDelay();
    roundOpen = false;
    broadcastState();
  });

  legacy('host-reset', () => {
    if(quiz?.open&&(quiz.wander||quiz.hidden||quiz.mode==='multi')||special?.phase==='select')throw Error('Bitte Spezialmodus zuerst beenden');
    cancelBuzzDelay();
    quiz=null;quizBroadcast();
    roundOpen = false;
    roundStart = null;
    buzzes = [];
    earlyBuzzes = [];
    answerTimerStartedAt = null;
    answerTimerBuzzSocketId = '';
    for (const player of connectedPlayers.values()) {
      player.lockedUntil = 0;
      player.buzzerLocked = false;
    }
    for (const team of teams.values()) team.buzzerLocked = false;
    broadcastState();
  });

  legacy('host-rename-player', ({ id, name }) => {
    const player = connectedPlayers.get(String(id || ''));
    const nameClean = cleanName(name);
    if (!player || !nameClean) return;

    const oldName = player.name;
    player.name = nameClean;
    buzzes.forEach((buzz) => {
      if (buzz.socketId === player.id || buzz.name === oldName) buzz.name = nameClean;
    });
    earlyBuzzes.forEach((buzz) => {
      if (buzz.socketId === player.id || buzz.name === oldName) buzz.name = nameClean;
    });
    broadcastState();
  });

  legacy('host-set-player-team', ({ id, teamId }) => {
    const player = connectedPlayers.get(String(id || ''));
    const nextTeamId = String(teamId || '');
    if (!player) return;
    if (nextTeamId && !getTeam(nextTeamId)) return;

    player.teamId = nextTeamId;
    buzzes.forEach((buzz) => {
      if (buzz.socketId === player.id) buzz.teamId = nextTeamId;
    });
    earlyBuzzes.forEach((buzz) => {
      if (buzz.socketId === player.id) buzz.teamId = nextTeamId;
    });
    broadcastState();
  });

  legacy('host-add-team', (name) => {
    if (teams.length >= 12) return;
    const id = `team-${profiles.id()}`;
    teams.push({ id, name: cleanName(name, `Team ${teams.length + 1}`), score: 0, color: '#8b5cf6', buzzerLocked: false });
    broadcastState();
  });

  legacy('host-rename-team', ({ id, name }) => {
    const team = getTeam(String(id || ''));
    if (!team) return;
    team.name = cleanName(name, team.name);
    broadcastState();
  });

  legacy('host-delete-team', (id) => {
    const teamId = String(id || '');
    if (!getTeam(teamId)) return;
    teams = teams.filter((team) => team.id !== teamId);
    for (const player of connectedPlayers.values()) {
      if (player.teamId === teamId) player.teamId = '';
    }
    buzzes.forEach((buzz) => { if (buzz.teamId === teamId) buzz.teamId = ''; });
    earlyBuzzes.forEach((buzz) => { if (buzz.teamId === teamId) buzz.teamId = ''; });
    broadcastState();
  });


  legacy('host-set-team-color', ({ id, color }) => {
    const team = getTeam(String(id || ''));
    const clean = String(color || '').trim();
    if (!team || !/^#[0-9a-fA-F]{6}$/.test(clean)) return;
    team.color = clean;
    broadcastState();
  });

  legacy('host-move-team', ({ id, direction }) => {
    const index = teams.findIndex(t => t.id === String(id || ''));
    if (index < 0) return;
    const target = index + (Number(direction) < 0 ? -1 : 1);
    if (target < 0 || target >= teams.length) return;
    [teams[index], teams[target]] = [teams[target], teams[index]];
    broadcastState();
  });

  legacy('host-reorder-team', ({ id, beforeId }) => {
    const from = teams.findIndex(t => t.id === String(id || ''));
    if (from < 0) return;
    const [team] = teams.splice(from, 1);
    if (!beforeId) teams.push(team);
    else {
      const to = teams.findIndex(t => t.id === String(beforeId));
      if (to < 0) teams.push(team); else teams.splice(to, 0, team);
    }
    broadcastState();
  });


  legacy('host-set-player-buzzer-lock', ({ id, locked }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    player.buzzerLocked = Boolean(locked);
    broadcastState();
  });

  legacy('host-set-team-buzzer-lock', ({ id, locked }) => {
    const team = getTeam(String(id || ''));
    if (!team) return;
    team.buzzerLocked = Boolean(locked);
    broadcastState();
  });

  legacy('host-send-message', ({ message, playerIds, teamIds, allPlayers }) => {
    const text = cleanMessage(message);
    if (!text) return;

    const selectedPlayers = new Set(Array.isArray(playerIds) ? playerIds.map(String) : []);
    const selectedTeams = new Set(Array.isArray(teamIds) ? teamIds.map(String) : []);
    const recipients = new Set();

    for (const player of connectedPlayers.values()) {
      if (allPlayers || selectedPlayers.has(player.id) || (player.teamId && selectedTeams.has(player.teamId))) {
        recipients.add(player.id);
      }
    }

    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      message: text,
      sentAt: Date.now()
    };

    recipients.forEach((socketId) => {io.to(socketId).emit('host-message', payload);io.to(socketId).emit('chat-message',{...payload,from:'Host',to:connectedPlayers.get(socketId)?.name||'Spieler'});});socket.emit('chat-message',{...payload,from:'Host',to:[...recipients].map(id=>connectedPlayers.get(id)?.name).join(', ')});
    socket.emit('host-message-sent', { count: recipients.size, message: text, sentAt: payload.sentAt });
  });


  legacy('host-set-player-buzz-details', (value) => {
    showPlayerBuzzDetails = Boolean(value);
    broadcastState();
  });

  legacy('host-set-game-info', ({ name, rules }) => {
    currentGameName = String(name || '').trim().slice(0, 80);
    currentGameRules = String(rules || '').trim().slice(0, 1500);
    broadcastState();
  });


  legacy('host-set-answer-timer', ({ enabled, seconds }) => {
    answerTimerEnabled = Boolean(enabled);
    const parsed = Number(String(seconds).replace(',', '.'));
    if (Number.isFinite(parsed)) answerTimerSeconds = Math.max(1, Math.min(120, parsed));
    if (!answerTimerEnabled) {
      answerTimerStartedAt = null;
      answerTimerBuzzSocketId = '';
    }
    broadcastState();
  });

  legacy('host-restart-answer-timer', () => {
    if (!answerTimerEnabled) return;
    // Gleiche antwortende Person bekommt die volle eingestellte Zeit erneut.
    if (!answerTimerBuzzSocketId && buzzes.length) answerTimerBuzzSocketId = buzzes[0].socketId;
    if (!answerTimerBuzzSocketId) return;
    answerTimerStartedAt = Date.now();
    broadcastState();
  });

  legacy('host-next-answer-timer', () => {
    if (!answerTimerEnabled || !buzzes.length) return;
    const currentIndex = buzzes.findIndex((b) => b.socketId === answerTimerBuzzSocketId);
    const nextIndex = currentIndex < 0 ? 0 : currentIndex + 1;
    if (nextIndex >= buzzes.length) {
      // Niemand mehr in der Buzz-Reihenfolge: Timer beenden, statt wieder bei #1 anzufangen.
      answerTimerStartedAt = null;
      answerTimerBuzzSocketId = '';
    } else {
      answerTimerBuzzSocketId = buzzes[nextIndex].socketId;
      answerTimerStartedAt = Date.now();
    }
    broadcastState();
  });

  legacy('host-reset-answer-timer', () => {
    answerTimerStartedAt = null;
    answerTimerBuzzSocketId = '';
    broadcastState();
  });

  legacy('host-set-player-tribune-display', (value) => {
    showPlayerTribune = Boolean(value);
    broadcastState();
  });

  legacy('host-set-player-tribune-visible', ({ id, visible }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    player.tribuneVisible = Boolean(visible);
    broadcastState();
  });

  legacy('host-set-player-avatar', ({ id, dataUrl }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    const value = String(dataUrl || '');
    if (!value) {
      player.avatar = '';
      broadcastState();
      return;
    }
    if (!/^data:image\/(?:png|jpeg|webp);base64,/i.test(value) || value.length > 700000) return;
    player.avatar = value;
    broadcastState();
  });

  legacy('host-play-sound', ({ sound, share }) => {
    const allowed = new Set(['correct','wrong','nextQuestion','nextMainRound','countdown5','timeup','buzzer']);
    const name = String(sound || '');
    if (!allowed.has(name)) return;
    if (share) io.emit('soundboard-play', { sound: name });
    else socket.emit('soundboard-play', { sound: name });
  });

  legacy('host-set-point-value', (value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    pointValue = Math.max(0, Math.min(9999, Math.abs(parsed)));
    broadcastState();
  });

  legacy('host-set-early-penalty', (value) => {
    const parsed = Number(String(value).replace(',', '.'));
    if (!Number.isFinite(parsed)) return;
    earlyBuzzPenaltySeconds = Math.max(0, Math.min(60, parsed));

    // Falls die Sperrzeit während eines Tests geändert wird, keine alte
    // (z. B. 60-Sekunden-)Sperre weiterlaufen lassen. Bereits gesperrte
    // Frühstarter bekommen ab jetzt exakt die neu eingestellte Dauer.
    const now = Date.now();
    for (const player of connectedPlayers.values()) {
      if ((player.lockedUntil || 0) > now) {
        player.lockedUntil = earlyBuzzPenaltySeconds > 0
          ? now + Math.round(earlyBuzzPenaltySeconds * 1000)
          : 0;
      }
    }
    earlyBuzzes.forEach((buzz) => {
      const player = connectedPlayers.get(buzz.socketId);
      buzz.lockedUntil = player?.lockedUntil || 0;
    });

    broadcastState();
  });

  legacy('host-kick-player', ({ id }) => {
    const playerId = String(id || '');
    const player = connectedPlayers.get(playerId);
    if (!player) return;

    io.to(playerId).emit('kicked');removePlayer(playerId);quizBroadcast();specialBroadcast();
    broadcastState();
  });

  legacy('host-change-score', ({ id, direction }) => {
    const player = connectedPlayers.get(String(id || ''));
    if (!player) return;
    const sign = Number(direction) < 0 ? -1 : 1;
    player.score += sign * pointValue;
    broadcastState();
  });

  legacy('host-set-score', ({ id, score }) => {
    const player = connectedPlayers.get(String(id || ''));
    const parsed = Number(score);
    if (!player || !Number.isFinite(parsed)) return;
    player.score = Math.max(-999999, Math.min(999999, parsed));
    broadcastState();
  });

  socket.on('disconnect', (reason) => {
    const id=socket.data.playerId,p=connectedPlayers.get(id);
    journalAdd('WARNUNG','Verbindung','Socket getrennt',{socket:socket.id,player:p?.name,reason});
    if(p&&playerSockets.get(id)===socket){playerSockets.delete(id);p.online=false;p.offlineSince=Date.now();broadcastState();quizBroadcast();specialBroadcast();}
  });
  socket.on('error',()=>{});

});

const PORT = process.env.PORT || 3000;
profiles.load().then(()=>{journal=Array.isArray(profiles.data.journal)?profiles.data.journal.slice(-journalLimit):[];journalAdd("INFO","System","Server gestartet",{version:VERSION});if(Array.isArray(profiles.active().settings?.teams))teams=structuredClone(profiles.active().settings.teams).map(t=>({...t,buzzerLocked:false}));restoreSession();return server.listen(PORT, () => {
  console.log(`SHOWLEX läuft auf Port ${PORT}`);
});}).catch(e=>{console.error(e.message);process.exit(1);});
