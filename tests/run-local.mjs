import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
const db=new DatabaseSync(':memory:');db.exec(await readFile('drizzle/0000_fair_warlock.sql','utf8'));
globalThis.testEnv = {
 DB: {
  prepare(sql) {
   return {
    bind(...args) {
     return {
      async first() { await Promise.resolve(); return db.prepare(sql).get(...args) || null; },
      async run() { await Promise.resolve(); return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}}; }
     };
    }
   };
  }
 }
};
await build({entryPoints:['app/api/game/route.ts'],bundle:true,format:'esm',platform:'node',outfile:'.sites-runtime/test-api.mjs',plugins:[{name:'d1-test-binding',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'test-env',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const env=globalThis.testEnv',loader:'js'}))}}]});
const route=await import('../.sites-runtime/test-api.mjs');globalThis.fetch=async (url,opts={})=>{const req=new Request(url,opts);return opts.method==='POST'?route.POST(req):route.GET(req)};
await import('./api-test.mjs');db.close();
