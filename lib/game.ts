import { drawQuestions, type Question } from './questions';
import {characterIds} from './avatars';
export type Player={id:string;name:string;token:string;avatar?:string};
export type GameMode='classic'|'cola';
export type ColaPour=Record<string,number>;
export type Vote=string|string[]|ColaPour;
export type Round={question:Question;votes:Record<string,Vote>;skipped:boolean;ready?:string[]};
export type Room={code:string;host:string;players:Player[];anonymous:boolean;allowNoOne?:boolean;allowNoPour?:boolean;mode?:GameMode;count:number;phase:'lobby'|'playing'|'done';round:number;rounds:Round[];seen:string[];expires:number;finished?:{players:Pick<Player,'id'|'name'|'avatar'>[];statistics:ReturnType<typeof stats>;ready:string[]}};
const targets=(vote:Vote|undefined)=>vote===undefined?[]:typeof vote==='string'?[vote]:Array.isArray(vote)?vote:Object.entries(vote).filter(([,ml])=>ml>0).map(([id])=>id);
const amounts=(vote:Vote|undefined):Record<string,number>=>{
 if(vote===undefined)return {};
 if(typeof vote==='string')return {[vote]:1};
 if(Array.isArray(vote))return Object.fromEntries(vote.map(id=>[id,250]));
 return vote;
};
export function complete(r:Room){const v=r.rounds[r.round];return !!v&&(v.skipped||r.players.every(p=>v.votes[p.id]!==undefined))}
function roundCounts(r:Room,round:Round|undefined){const counts:Record<string,number>={};if(!round||round.skipped)return counts;Object.values(round.votes).forEach(v=>{if((r.mode||'classic')==='cola')Object.entries(amounts(v)).forEach(([id,ml])=>counts[id]=(counts[id]||0)+ml);else targets(v).forEach(id=>counts[id]=(counts[id]||0)+1)});return counts}
function pourSimilarity(a:Record<string,number>,b:Record<string,number>){const ids=new Set([...Object.keys(a),...Object.keys(b)]);let overlap=0,union=0;for(const id of ids){overlap+=Math.min(a[id]||0,b[id]||0);union+=Math.max(a[id]||0,b[id]||0)}return union?overlap/union:null}
function averagePourSimilarity(pours:Record<string,number>[]){const scores:number[]=[];for(let i=0;i<pours.length;i++)for(let j=i+1;j<pours.length;j++){const score=pourSimilarity(pours[i],pours[j]);if(score!==null)scores.push(score)}return scores.length?scores.reduce((sum,n)=>sum+n,0)/scores.length:0}
export function stats(r:Room){
 const valid=r.rounds.filter(x=>!x.skipped&&r.players.every(p=>x.votes[p.id]!==undefined));
 const cola=(r.mode||'classic')==='cola';
 const summaries=valid.map(x=>{const counts:Record<string,number>={},support:Record<string,number>={},selections:string[]=[];const choices=r.players.map(p=>targets(x.votes[p.id]));const pours=r.players.map(p=>amounts(x.votes[p.id]));r.players.forEach(p=>{const v=x.votes[p.id],selected=targets(v);selections.push(...selected);selected.forEach(id=>support[id]=(support[id]||0)+1);if(cola)Object.entries(amounts(v)).forEach(([id,ml])=>counts[id]=(counts[id]||0)+ml);else selected.forEach(id=>counts[id]=(counts[id]||0)+1)});const totalMl=pours.reduce((sum,pour)=>sum+Object.values(pour).reduce((s,n)=>s+n,0),0);return {question:x.question,counts,agreement:Math.max(0,...Object.values(support))/r.players.length,selections,choices,consensusScore:Math.round(averagePourSimilarity(pours)*100),divergenceScore:Math.round(totalMl/(r.players.length*250)*100),averageMl:Math.round(totalMl/r.players.length)}});
 const pairs:{names:string[];same:number;total:number;rate:number;score:number}[]=[];
 for(let i=0;i<r.players.length;i++)for(let j=i+1;j<r.players.length;j++){const a=r.players[i],b=r.players[j];if(cola){const scores=valid.flatMap(v=>{const aPour=amounts(v.votes[a.id]),bPour=amounts(v.votes[b.id]);if(!Object.keys(aPour).length||!Object.keys(bPour).length)return [];const score=pourSimilarity(aPour,bPour);return score===null?[]:[score]});const score=scores.length?scores.reduce((sum,n)=>sum+n,0)/scores.length:0;pairs.push({names:[a.name,b.name],same:scores.filter(n=>n===1).length,total:scores.length,rate:Math.round(score*100),score})}else{const same=valid.filter(v=>targets(v.votes[a.id])[0]===targets(v.votes[b.id])[0]).length;const score=valid.length?same/valid.length:0;pairs.push({names:[a.name,b.name],same,total:valid.length,rate:Math.round(score*100),score})}}
 const eligiblePairs=cola?pairs.filter(p=>p.total>0):(valid.length?pairs:[]);const best=Math.max(0,...eligiblePairs.map(p=>p.score));
 const colaTotals=Object.fromEntries(r.players.map(p=>[p.id,0])) as Record<string,number>;valid.forEach(round=>Object.values(round.votes).forEach(v=>Object.entries(amounts(v)).forEach(([id,ml])=>{if(id in colaTotals)colaTotals[id]+=ml})));
 const classicEligible=summaries.filter(s=>s.selections.length===r.players.length&&!s.selections.includes('none'));
 const classicMost=classicEligible.filter(s=>new Set(s.selections).size===1);
 const classicLeast=classicEligible.filter(s=>new Set(s.selections).size===r.players.length);
 const colaEffective=summaries.filter(s=>s.choices.every(choice=>choice.length>0));
 const colaMost=colaEffective.filter(s=>s.choices.every(choice=>choice.length===1)&&new Set(s.choices.map(choice=>choice[0])).size===1).sort((a,b)=>b.consensusScore-a.consensusScore).slice(0,3);
 const colaLeast=colaEffective.filter(s=>s.choices.every(choice=>choice.length===1)&&new Set(s.choices.map(choice=>choice[0])).size===r.players.length).sort((a,b)=>b.divergenceScore-a.divergenceScore).slice(0,3);
 return {total:cola?colaEffective.length:valid.length,skipped:r.rounds.filter(x=>x.skipped).length,unanimous:cola?colaEffective.filter(s=>s.choices.every(choice=>choice.length===1)&&new Set(s.choices.map(choice=>choice[0])).size===1).length:classicMost.length,bestPairs:eligiblePairs.filter(p=>Math.abs(p.score-best)<1e-9),most:cola?colaMost:classicMost,least:cola?colaLeast:classicLeast,colaTotals};
}
export function view(r:Room,me:Player){const round=r.rounds[r.round],revealed=complete(r),counts=revealed?roundCounts(r,round):{};const history=r.phase==='done'?r.rounds.map(item=>({question:item.question,skipped:item.skipped,counts:roundCounts(r,item),votes:!r.anonymous&&!item.skipped?item.votes:null})):null;return {code:r.code,host:r.host,me:me.id,players:r.phase==='done'&&r.finished?r.finished.players:r.players.map(({id,name,avatar})=>({id,name,avatar})),anonymous:r.anonymous,allowNoOne:r.allowNoOne!==false,allowNoPour:r.allowNoPour===true,mode:r.mode||'classic',count:r.count,phase:r.phase,round:r.round,question:round?.question,skipped:round?.skipped||false,revealed,counts,voted:round?Object.keys(round.votes):[],ready:round?.ready||[],nextReady:r.finished?.ready||[],nextReadyTotal:r.phase==='done'?r.players.length:0,myVote:round?.votes[me.id]??null,votes:revealed&&!r.anonymous?round.votes:null,statistics:r.phase==='done'?(r.finished?.statistics||stats(r)):null,history}}
export function apply(r:Room,me:Player,action:string,b:Record<string,unknown>){
 if(['start','skip','again','settings'].includes(action)&&r.host!==me.id)throw new Error('只有房主可以操作');
 if(action==='start'){
  if(r.phase!=='lobby'||r.players.length<2)throw new Error('至少需要 2 位玩家才能开始');
  r.rounds=drawQuestions(r.count,r.seen).map(question=>({question,votes:{},skipped:false,ready:[]}));r.seen=[...r.seen,...r.rounds.map(x=>x.question.id)];r.phase='playing';r.round=0;
 }else if(action==='settings'){
  if(r.phase!=='lobby')throw new Error('只能在等待房间中修改设置');
  const count=Number(b.count);if(!Number.isInteger(count)||count<1||count>100)throw new Error('题目数量请输入 1–100 的整数');
  const mode:GameMode=b.mode==='cola'?'cola':'classic';
  r.mode=mode;r.count=count;r.anonymous=b.anonymous!==false;r.allowNoOne=mode==='classic'&&b.allowNoOne!==false;r.allowNoPour=mode==='cola'&&b.allowNoPour===true;
 }else if(action==='vote'){
  if(r.phase!=='playing'||Number(b.round)!==r.round||complete(r))throw new Error('这道题已经结束，请刷新进度');
  if(r.rounds[r.round].votes[me.id]!==undefined)throw new Error((r.mode||'classic')==='cola'?'你已经倒过了':'你已经指过了');
  if((r.mode||'classic')==='cola'){
   const raw=b.pours&&typeof b.pours==='object'&&!Array.isArray(b.pours)?b.pours as Record<string,unknown>:Array.isArray(b.targets)?Object.fromEntries(b.targets.map(id=>[String(id),250])):{};
   const pours:ColaPour={};
   for(const [id,value] of Object.entries(raw)){const ml=Number(value);if(!r.players.some(p=>p.id===id))throw new Error('请选择房间里的玩家');if(!Number.isInteger(ml)||ml<1||ml>250)throw new Error('每个杯子请输入 1–250 ml');pours[id]=ml}
   if(!Object.keys(pours).length&&!r.allowNoPour)throw new Error('请至少倒入一点酒');
   r.rounds[r.round].votes[me.id]=pours;
  }else{
   const target=String(b.target);if(target==='none'&&r.allowNoOne===false)throw new Error('这个房间没有「没有人」选项');if(target!=='none'&&!r.players.some(p=>p.id===target))throw new Error('请选择房间里的玩家');
   r.rounds[r.round].votes[me.id]=target;
  }
 }else if(action==='skip'){
  if(r.phase!=='playing'||Number(b.round)!==r.round||complete(r))throw new Error('这道题已经结束');r.rounds[r.round].skipped=true;
 }else if(action==='ready'){
  if(r.phase!=='playing'||Number(b.round)!==r.round||!complete(r))throw new Error('请等待大家都指好');
  const round=r.rounds[r.round];round.ready=round.ready||[];
  if(!round.ready.includes(me.id))round.ready.push(me.id);
  if(r.players.every(p=>round.ready!.includes(p.id))){if(r.round+1>=r.count){r.phase='done';r.finished={players:r.players.map(({id,name,avatar})=>({id,name,avatar})),statistics:stats(r),ready:[]}}else r.round++}
 }else if(action==='finishReady'){
  if(r.phase!=='done'||!r.finished)throw new Error('请先完成这局游戏');r.finished.ready=r.finished.ready||[];if(!r.finished.ready.includes(me.id))r.finished.ready.push(me.id);
 }else if(action==='again'){
  if(r.phase!=='done'||!r.finished)throw new Error('请先完成这局游戏');if(!r.players.every(p=>r.finished!.ready?.includes(p.id)))throw new Error('请等待所有朋友准备好');r.phase='lobby';r.rounds=[];r.round=0;delete r.finished;
 }else if(action==='avatar'){
  const selected=String(b.avatar||'');
  if(!characterIds.includes(selected as typeof characterIds[number]))throw new Error('请选择一个角色');
  if(r.players.some(p=>p.id!==me.id&&p.avatar===selected))throw new Error('这个角色已经被朋友选了');
  me.avatar=selected;
  const finishedPlayer=r.finished?.players.find(p=>p.id===me.id);if(finishedPlayer)finishedPlayer.avatar=selected;
 }else if(action==='leave'){
  r.players=r.players.filter(p=>p.id!==me.id);
  if(r.finished){r.finished.ready=(r.finished.ready||[]).filter(id=>id!==me.id);r.finished.players=r.finished.players.filter(p=>p.id!==me.id)}
  for(const round of r.rounds){
   delete round.votes[me.id];
   for(const [playerId,vote] of Object.entries(round.votes)){const selected=targets(vote);if(!selected.includes(me.id))continue;const remaining=selected.filter(id=>id!==me.id);if(!remaining.length)delete round.votes[playerId];else if(Array.isArray(vote))round.votes[playerId]=remaining;else if(typeof vote==='object'){const next={...vote};delete next[me.id];round.votes[playerId]=next}}
   round.ready=round.ready?.filter(id=>id!==me.id)||[];
  }
  if(r.host===me.id)r.host=r.players[0]?.id||'';
  if(r.phase==='playing'&&r.players.length<2){r.phase='lobby';r.rounds=[];r.round=0}
  else if(r.phase==='playing'&&complete(r)&&r.players.every(p=>r.rounds[r.round].ready?.includes(p.id))){
   if(r.round+1>=r.count){r.phase='done';r.finished={players:r.players.map(({id,name,avatar})=>({id,name,avatar})),statistics:stats(r),ready:[]}}else r.round++
  }
 }else throw new Error('不支持的操作');
}
