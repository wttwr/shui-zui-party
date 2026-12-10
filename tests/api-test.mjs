import assert from 'node:assert/strict';
const base=process.env.TEST_BASE||'http://127.0.0.1:4173';
async function post(action,body={},token){const res=await fetch(base+'/api/game',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...body})});return {status:res.status,...await res.json()}}
async function get(c,t){return (await fetch(base+'/api/game?code='+c,{headers:{Authorization:'Bearer '+t}})).json()}
const h=await post('create',{name:'测试房主',count:10,anonymous:true});assert.equal(h.status,200);const c=h.room.code,t=h.token;assert.equal((await post('start',{code:c},t)).status,400);
const join=await Promise.all(['小蓝','小绿','小紫','小桃','多余玩家'].map(name=>post('join',{code:c,name})));const accepted=join.filter(x=>x.status===200);assert.equal(accepted.length,4);assert.equal((await get(c,t)).players.length,5);
const people=[h,...accepted];const ids=(await get(c,t)).players.map(p=>p.id);
assert.equal((await post('start',{code:c},accepted[0].token)).status,400);
await post('start',{code:c},t);let qids=[],cats=[];
for(let r=0;r<10;r++){
 let state=await get(c,t);qids.push(state.question.id);cats.push(state.question.category);assert.equal(state.votes,null);assert.deepEqual(state.counts,{});
 if(r===2){await post('skip',{code:c,round:r},t);state=await get(c,t);assert.equal(state.skipped,true)}else{
 const votes=await Promise.all(people.map((p,i)=>post('vote',{code:c,round:r,target:r===0?'none':ids[i]},p.token)));assert.ok(votes.every(v=>v.status===200));
 state=await get(c,t);assert.equal(state.revealed,true);assert.equal(state.voted.length,5);assert.equal(state.votes,null);assert.ok(state.players.every(p=>!('token' in p)));assert.equal(Object.values(state.counts).reduce((a,b)=>a+b,0),5);
 if(r===0)assert.equal(state.counts.none,5);else assert.equal(Object.keys(state.counts).length,5);
 assert.equal((await post('vote',{code:c,round:r,target:'none'},t)).status,400);
 }
 assert.equal((await post('next',{code:c,round:r},t)).status,200);
 assert.equal((await post('next',{code:c,round:r},t)).status,400);
}
assert.equal(new Set(qids).size,10);assert.ok(cats.every((x,i)=>i===0||x!==cats[i-1]));const done=await get(c,t);assert.equal(done.phase,'done');assert.equal(done.statistics.total,9);assert.equal(done.statistics.unanimous,1);assert.equal(done.statistics.skipped,1);assert.equal(done.statistics.bestPairs.length,10);assert.equal(done.statistics.bestPairs[0].rate,11);await post('leave',{code:c},accepted[3].token);assert.deepEqual((await get(c,t)).statistics,done.statistics);assert.equal((await get(c,t)).players.length,5);await post('again',{code:c},t);await post('start',{code:c},t);assert.ok(!qids.includes((await get(c,t)).question.id));
const pub=await post('create',{name:'公开房主',count:10,anonymous:false});const guest=await post('join',{code:pub.room.code,name:'公开朋友'});await post('start',{code:pub.room.code},pub.token);await post('vote',{code:pub.room.code,round:0,target:'none'},pub.token);assert.equal((await get(pub.room.code,guest.token)).votes,null);await post('vote',{code:pub.room.code,round:0,target:'none'},guest.token);assert.equal(Object.keys((await get(pub.room.code,guest.token)).votes).length,2);
const alone=await post('create',{name:'原房主',count:15,anonymous:true});const next=await post('join',{code:alone.room.code,name:'新房主'});await post('leave',{code:alone.room.code},alone.token);assert.equal((await get(alone.room.code,next.token)).host,next.room.me);
const leaving=await post('create',{name:'中途房主',count:10,anonymous:true});const staying=await post('join',{code:leaving.room.code,name:'留下玩家'});const third=await post('join',{code:leaving.room.code,name:'继续玩家'});await post('start',{code:leaving.room.code},leaving.token);await post('vote',{code:leaving.room.code,round:0,target:leaving.room.me},staying.token);assert.equal((await post('leave',{code:leaving.room.code},leaving.token)).status,200);let afterLeave=await get(leaving.room.code,staying.token);assert.equal(afterLeave.phase,'playing');assert.equal(afterLeave.host,staying.room.me);assert.equal(afterLeave.players.length,2);assert.equal(afterLeave.myVote,null);await post('leave',{code:leaving.room.code},third.token);afterLeave=await get(leaving.room.code,staying.token);assert.equal(afterLeave.phase,'lobby');assert.equal(afterLeave.players.length,1);
console.log('PASS: concurrent joins (5-player cap), concurrent votes, private/public payloads, permissions, self/none votes, duplicate/stale rejection, all rounds, ties, consensus, skipped stats, replay, host transfer.');
