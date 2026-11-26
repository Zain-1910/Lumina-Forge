import 'server-only';
import {config,deadlinePassed} from './config';
import {supabaseAdmin} from './supabase';
import type {SlotState} from './types';
import {getSchemaStatus} from './schemaVersion';

const isDev=process.env.NODE_ENV!=='production';
const fallbackMax=()=>Number.isInteger(config.defaultMaxTeams)&&config.defaultMaxTeams>=1&&config.defaultMaxTeams<=500?config.defaultMaxTeams:20;

async function withTimeout<T>(task:PromiseLike<T>,timeoutMs=2500):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([Promise.resolve(task),new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Slot lookup timed out')),timeoutMs);})]);}
  finally{if(timer)clearTimeout(timer);}
}

function unavailable(reason:string,max=fallbackMax(),registrationOpen=config.defaultRegistrationOpen):SlotState{
  const info:SlotState={filled:null,max,open:null,full:false,registrationOpen:registrationOpen&&!deadlinePassed()};
  if(isDev)info.error=reason;
  return info;
}

async function countUsingFallback(db:ReturnType<typeof supabaseAdmin>,reason:string,max=fallbackMax(),registrationOpen=config.defaultRegistrationOpen){
  try{
    const cutoff=new Date(Date.now()-30*60_000).toISOString();
    const {count,error}=await withTimeout(db.from('teams').select('id',{count:'exact',head:true}).neq('payment_status','rejected').or(`screenshot_uploaded.eq.true,created_at.gte.${cutoff}`));
    if(error){
      console.error('Fallback team count failed',error);
      const missingTeams=error.code==='42P01';
      return unavailable(missingTeams?'Table teams not found: run supabase/schema.sql in the Supabase SQL Editor':reason,max,registrationOpen);
    }
    const filled=count??0;
    const info:SlotState={filled,max,open:Math.max(0,max-filled),full:filled>=max,registrationOpen:registrationOpen&&!deadlinePassed()};
    if(isDev)info.error=reason;
    return info;
  }catch(error){
    console.error('Fallback team count failed',error);
    return unavailable(error instanceof Error&&error.message==='Slot lookup timed out'?'Supabase slot lookup timed out':reason,max,registrationOpen);
  }
}

/** Get a server-rendered count. A failed read leaves registration open and reports unknown capacity. */
export async function getSlotInfo():Promise<SlotState>{
  const schema=await getSchemaStatus();
  if(schema==='missing')return unavailable(`Database schema ${schema}: run supabase/schema.sql in the Supabase SQL Editor`);
  const schemaReason='Database schema outdated: run supabase/schema.sql in the Supabase SQL Editor';
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY){
    const reason='Supabase env vars missing: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local';
    console.error(reason);
    return unavailable(reason);
  }

  let db:ReturnType<typeof supabaseAdmin>;
  try{db=supabaseAdmin();}
  catch(error){console.error('Slot lookup client error',error);return unavailable(error instanceof Error?error.message:'Could not create Supabase client');}

  try{
    const {data,error}=await withTimeout(db.rpc('get_slot_info'));
    if(error){
      console.error('Database slot snapshot failed',error);
      const reason=schema==='outdated'?schemaReason:error.code==='42883'||error.code==='PGRST202'?'Database slot function missing: run supabase/schema.sql in the Supabase SQL Editor':error.code==='42P01'?'Table app_settings not found: run supabase/schema.sql in the Supabase SQL Editor':error.message;
      return await countUsingFallback(db,reason);
    }
    const row=Array.isArray(data)?data[0]:data;
    if(!row){
      const reason='Registration settings row missing: run supabase/schema.sql in the Supabase SQL Editor';
      console.error(reason);
      return await countUsingFallback(db,reason);
    }
    if(row.register_team_ready===false){
      const reason='Database function register_team is missing: run supabase/schema.sql in the Supabase SQL Editor';
      console.error(reason);
      return await countUsingFallback(db,reason);
    }
    const max=Number(row.max_teams),filled=Number(row.filled),registrationOpen=Boolean(row.registration_open);
    if(!Number.isInteger(max)||max<1||max>500||!Number.isInteger(filled)||filled<0){
      const reason='Database returned invalid slot settings';
      console.error(reason,row);
      return await countUsingFallback(db,reason);
    }
    return {filled,max,open:Math.max(0,max-filled),full:filled>=max,registrationOpen:registrationOpen&&!deadlinePassed(),...(isDev&&schema==='outdated'?{error:schemaReason}:{})};
  }catch(error){
    console.error('Database slot snapshot failed',error);
    const reason=error instanceof Error&&error.message==='Slot lookup timed out'?'Supabase slot lookup timed out':error instanceof Error?error.message:'Could not read team capacity';
    return await countUsingFallback(db,reason);
  }
}

/** Strict reader used by the authenticated settings editor after schema setup. */
export async function readRegistrationSettings(){
  const db=supabaseAdmin();
  const {data,error}=await db.from('app_settings').select('max_teams,registration_open').eq('id',1).maybeSingle();
  if(error)throw error;
  if(data)return data;
  const {error:seedError}=await db.from('app_settings').upsert({id:1,max_teams:fallbackMax(),registration_open:config.defaultRegistrationOpen},{onConflict:'id',ignoreDuplicates:true});
  if(seedError)throw seedError;
  const {data:seeded,error:readError}=await db.from('app_settings').select('max_teams,registration_open').eq('id',1).single();
  if(readError)throw readError;
  return seeded;
}

export const readSlotState=getSlotInfo;
