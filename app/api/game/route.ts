import { env } from 'cloudflare:workers';
import {apply,view,type Room,type Player} from '../../../lib/game';
import {characterIds,randomAvailableAvatar} from '../../../lib/avatars';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const codePattern=/^[A-HJ-NP-Z2-9]{6}$/;
let schemaReady:Promise<unknown>|undefined;
function ensureSchema(){
 if(!schemaReady)schemaReady=env.DB!.prepare('CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, revision INTEGER DEFAULT 0 NOT NULL, expires INTEGER NOT NULL)').run().catch(error=>{schemaReady=undefined;throw error});
 return schemaReady;
}
function name(value:unknown){const s=String(value||'').trim();if(!s||[...s].length>12)throw new Error('昵称请输入 1–12 个字');return s}
function code(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',n=new Uint32Array(6);crypto.getRandomValues(n);return [...n].map(v=>a[v%a.length]).join('')}
function player(n:string):Player{return {id:crypto.randomUUID(),token:crypto.randomUUID(),name:n}}
function uniqueAvatars(players:Player[]){const used=new Set<string>();for(const p of players){if(!p.avatar||!characterIds.includes(p.avatar as typeof characterIds[number])||used.has(p.avatar))p.avatar=randomAvailableAvatar(used);used.add(p.avatar)}}
async function read(c:string){if(!codePattern.test(c))throw new Error('请输入正确的 6 位房间码');const row=await env.DB!.prepare('SELECT data,revision,expires FROM rooms WHERE code=?').bind(c).first<{data:string;revision:number;expires:number}>();if(!row||row.expires<Date.now())throw new Error('房间不存在或已过期，请检查房间码');return {...row,room:JSON.parse(row.data) as Room}}
export async function GET(req:Request){try{await ensureSchema();const u=new URL(req.url);const row=await read(u.searchParams.get('code')||'');const room=row.room;const token=req.headers.get('Authorization')?.replace(/^Bearer /,'');const me=room.players.find(p=>p.token===token);if(!me)return json({error:'请重新加入房间'},401);const before=room.players.map(p=>p.avatar).join('|');uniqueAvatars(room.players);if(before!==room.players.map(p=>p.avatar).join('|'))await env.DB!.prepare('UPDATE rooms SET data=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(room),room.code,row.revision).run();return json(view(room,me))}catch(e){return json({error:(e as Error).message},400)}}
export async function POST(req:Request){try{
 await ensureSchema();
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'请求来源无效'},403);
 if(Number(req.headers.get('content-length')||0)>4096)return json({error:'请求过大'},413);
 const raw=await req.text();if(raw.length>4096)return json({error:'请求过大'},413);const b=JSON.parse(raw);const action=b.action;
 if(action==='create'){
  const me=player(name(b.name));me.avatar=randomAvailableAvatar([]);const count=Number(b.count);if(!Number.isInteger(count)||count<1||count>100)throw new Error('题目数量请输入 1–100 的整数');
  const mode=b.mode==='cola'?'cola':'classic';
  for(let i=0;i<4;i++){const c=code();const room:Room={code:c,host:me.id,players:[me],anonymous:b.anonymous!==false,allowNoOne:mode==='classic'&&b.allowNoOne!==false,allowNoPour:mode==='cola'&&b.allowNoPour===true,mode,count,phase:'lobby',round:0,rounds:[],seen:[],expires:Date.now()+86400000};const res=await env.DB!.prepare('INSERT OR IGNORE INTO rooms(code,data,revision,expires) VALUES(?,?,0,?)').bind(c,JSON.stringify(room),room.expires).run();if(res.meta.changes)return json({token:me.token,room:view(room,me)})}throw new Error('房间创建繁忙，请重试');
 }
 const token=req.headers.get('Authorization')?.replace(/^Bearer /,'');const joining=action==='join'?player(name(b.name)):null;
 for(let i=0;i<8;i++){
  const row=await read(String(b.code||'').toUpperCase());const r=row.room;let me=r.players.find(p=>p.token===token);
  if(action==='join'){
   if(me)return json({token:me.token,room:view(r,me)});
   if(r.phase!=='lobby')throw new Error('这局已经开始，请等房主开启下一局');if(r.players.length>=5)throw new Error('房间已满，最多 5 人');
   if(r.players.some(p=>p.name===joining!.name))throw new Error('这个昵称已被使用，换一个吧');uniqueAvatars(r.players);me=joining!;me.avatar=randomAvailableAvatar(r.players.map(p=>p.avatar!));r.players.push(me);
  }else{if(!me)return json({error:'请重新加入房间'},401);uniqueAvatars(r.players);apply(r,me,action,b)}
  const res=await env.DB!.prepare('UPDATE rooms SET data=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(r),r.code,row.revision).run();
  if(res.meta.changes)return json({token:me.token,room:action==='leave'?null:view(r,me)});
 }
 return json({error:'房间有点忙，请再试一次'},409);
 }catch(e){return json({error:(e as Error).message||'操作失败，请重试'},400)}}
