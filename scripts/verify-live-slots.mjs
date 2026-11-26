import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {createHash,randomInt} from 'node:crypto';
const {loadEnvConfig}=nextEnv;
loadEnvConfig(process.cwd());

const prefix='ZZTEST';
const baseUrl=process.env.TEST_BASE_URL||'http://localhost:3000';
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const now=Date.now();
const fixtureRows=[
  {team_name:`${prefix} pending finished`,payment_status:'pending',screenshot_uploaded:true,created_at:new Date(now-120*60_000).toISOString()},
  {team_name:`${prefix} approved`,payment_status:'approved',screenshot_uploaded:true,created_at:new Date(now-120*60_000).toISOString()},
  {team_name:`${prefix} rejected`,payment_status:'rejected',screenshot_uploaded:true,created_at:new Date(now-120*60_000).toISOString()},
  {team_name:`${prefix} unfinished fresh`,payment_status:'pending',screenshot_uploaded:false,created_at:new Date(now-5*60_000).toISOString()},
  {team_name:`${prefix} unfinished expired`,payment_status:'pending',screenshot_uploaded:false,created_at:new Date(now-45*60_000).toISOString()},
].map((row,index)=>({
  ...row,college_name:`${prefix} College`,member1_name:`${prefix} Member One`,member2_name:`${prefix} Member Two`,member_count:2,
  gmail_primary:`zztest${now}${index}@example.invalid`,phone_primary:'9000000000',utr:String(randomInt(100000000000,999999999999)),
  verification_status:'skipped',screenshot_path:null,
}));
let inserted=[];
async function must(result,label){if(result.error)throw new Error(`${label}: ${result.error.code||'error'} ${result.error.message}`);return result.data;}
async function slotCount(){const rows=await must(await db.rpc('get_slot_info'),'get_slot_info');const row=Array.isArray(rows)?rows[0]:rows;if(!row)throw new Error('get_slot_info returned no row');return Number(row.filled);}
async function snapshot(){
  const rows=await must(await db.from('teams').select('team_id').order('team_id'),'team snapshot');
  const ids=(rows||[]).map(row=>row.team_id).sort();
  return {count:ids.length,checksum:createHash('sha256').update(ids.join('\n')).digest('hex')};
}
async function assertApiAndPage(expected){
  const api=await fetch(`${baseUrl}/api/slots?proof=${Date.now()}`,{cache:'no-store'});
  const state=await api.json();
  if(!api.ok||state.filled!==expected||state.state!=='available')throw new Error(`API slot proof mismatch: status=${api.status}, filled=${state.filled}, state=${state.state}`);
  const response=await fetch(`${baseUrl}/`,{cache:'no-store'}),html=await response.text();
  const pageCounts=[...html.matchAll(/(?:slots:\s*|>)\s*(\d+)\s+(?:teams? registered|registered\s*\/)/gi)].map(match=>Number(match[1]));
  if(!response.ok||!pageCounts.includes(expected)||html.includes('Slot count unavailable right now'))throw new Error(`Homepage slot proof mismatch: status=${response.status}, counts=${pageCounts.join(',')}`);
  console.log(JSON.stringify({proof:'api_and_homepage',filled:expected,pageCounts}));
}

(async()=>{
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw new Error('Supabase service-role configuration is missing.');
  const {data:version,error:versionError}=await db.rpc('schema_version');
  if(versionError)throw new Error(`schema_version: ${versionError.code||'error'} ${versionError.message}`);
  if(Number(version)!==3)throw new Error(`Safety migration required before live proof (expected 3, found ${version}); no test rows were created.`);
  const existing=await must(await db.from('teams').select('team_id,team_name'),'preflight team read');
  if(existing.length)throw new Error('Live proof requires an empty teams table; no test rows were created.');
  const already=await must(await db.from('teams').select('team_id').like('team_name',`${prefix}%`),'ZZTEST preflight');
  if(already.length)throw new Error('ZZTEST rows already exist; no test rows were created.');
  const before=await snapshot();
  inserted=await must(await db.from('teams').insert(fixtureRows).select('team_id,team_name,screenshot_path'),'ZZTEST insert');
  if(inserted.length!==5)throw new Error(`Expected to create 5 ZZTEST rows; created ${inserted.length}.`);
  const beforeReads=await snapshot();
  const count=await slotCount();
  if(count!==3)throw new Error(`Expected filled=3 from ZZTEST fixtures; got ${count}.`);
  await assertApiAndPage(3);
  const afterReads=await snapshot();
  const countAfterReads=await slotCount();
  const afterSecondRead=await snapshot();
  if(countAfterReads!==3||beforeReads.count!==afterReads.count||beforeReads.checksum!==afterReads.checksum||afterReads.count!==afterSecondRead.count||afterReads.checksum!==afterSecondRead.checksum)throw new Error('Repeated slot reads changed the teams snapshot.');
  console.log(JSON.stringify({proof:'pure_slot_reads',filled:countAfterReads,rows:afterSecondRead.count,checksumStable:true}));
  const cleaned=await must(await db.rpc('cleanup_unfinished_teams'),'explicit cleanup');
  const cleanedIds=(cleaned||[]).map(row=>row.team_id);
  const expired=inserted.find(row=>row.team_name===`${prefix} unfinished expired`);
  if(!cleanedIds.includes(expired.team_id))throw new Error('Explicit cleanup did not remove the expired ZZTEST unfinished row.');
  const remaining=await must(await db.from('teams').select('team_name').like('team_name',`${prefix}%`),'ZZTEST post-cleanup read');
  if(remaining.some(row=>row.team_name===`${prefix} pending finished`||row.team_name===`${prefix} approved`||row.team_name===`${prefix} rejected`||row.team_name===`${prefix} unfinished fresh`))throw new Error('Cleanup removed a ZZTEST row that should survive.');
  console.log(JSON.stringify({proof:'explicit_cleanup',deletedTeamNames:[expired.team_name],survivors:remaining.map(row=>row.team_name)}));
})().catch(error=>{console.error(JSON.stringify({proof:'failed',reason:error instanceof Error?error.message:'unknown'}));process.exitCode=1;}).finally(async()=>{
  if(inserted.length){
    const paths=inserted.map(row=>row.screenshot_path).filter(path=>typeof path==='string'&&path!=='pending');
    if(paths.length){const {error}=await db.storage.from('payment-screenshots').remove(paths);if(error)console.error(JSON.stringify({cleanup:'ZZTEST storage objects',error:error.code||'error'}));}
    const {error}=await db.from('teams').delete().like('team_name',`${prefix}%`);
    if(error)console.error(JSON.stringify({cleanup:'ZZTEST rows',error:error.code||'error'}));
    else console.log(JSON.stringify({proof:'test_cleanup',deletedRows:inserted.map(row=>row.team_name),deletedObjects:paths.length}));
  }
});
