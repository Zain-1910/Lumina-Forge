import 'server-only';
import {config,deadlinePassed} from './config';
import {supabaseAdmin} from './supabase';
import type {SlotState} from './types';
import {getSchemaStatus} from './schemaVersion';

const isDev=process.env.NODE_ENV!=='production';
const fallbackMax=()=>Number.isInteger(config.defaultMaxTeams)&&config.defaultMaxTeams>=1&&config.defaultMaxTeams<=500?config.defaultMaxTeams:20;
let lastSlotErrorLog=0;

async function withTimeout<T>(task:PromiseLike<T>,timeoutMs=2500):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([Promise.resolve(task),new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Slot lookup timed out')),timeoutMs);})]);}
  finally{if(timer)clearTimeout(timer);}
}

function unavailable(reason:string,max=fallbackMax(),registrationOpen=config.defaultRegistrationOpen):SlotState{
  const info:SlotState={filled:null,state:'unknown',max,open:null,full:false,registrationOpen:registrationOpen&&!deadlinePassed()};
  if(isDev)info.error=reason;
  return info;
}
function logSlotError(message:string,error?:unknown){
  if(Date.now()-lastSlotErrorLog<60_000)return;
  lastSlotErrorLog=Date.now();
  console.error(message,error);
}

/** Get a server-rendered count. A failed read leaves registration open and reports unknown capacity. */
export async function getSlotInfo():Promise<SlotState>{
  const schema=await getSchemaStatus();
  if(schema!=='ok'){
    const reason=`Database schema ${schema}: run supabase/schema.sql in the Supabase SQL Editor`;
    logSlotError('Database slot snapshot unavailable',reason);
    return unavailable(reason);
  }
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY){
    const reason='Supabase env vars missing: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local';
    logSlotError('Database slot snapshot unavailable',reason);
    return unavailable(reason);
  }

  let db:ReturnType<typeof supabaseAdmin>;
  try{db=supabaseAdmin();}
  catch(error){const reason=error instanceof Error?error.message:'Could not create Supabase client';logSlotError('Slot lookup client error',error);return unavailable(reason);}

  try{
    const {data,error}=await withTimeout(db.rpc('get_slot_info'));
    if(error){
      const reason=error.code==='42883'||error.code==='PGRST202'?'Database slot function missing: run supabase/schema.sql in the Supabase SQL Editor':error.code==='42P01'?'Table app_settings not found: run supabase/schema.sql in the Supabase SQL Editor':error.message;
      logSlotError('Database slot snapshot failed',error);
      return unavailable(reason);
    }
    const row=Array.isArray(data)?data[0]:data;
    if(!row){
      const reason='Registration settings row missing: run supabase/schema.sql in the Supabase SQL Editor';
      logSlotError('Database slot snapshot failed',reason);
      return unavailable(reason);
    }
    if(row.register_team_ready===false){
      const reason='Database function register_team is missing: run supabase/schema.sql in the Supabase SQL Editor';
      logSlotError('Database slot snapshot unavailable',reason);
      return unavailable(reason);
    }
    const max=Number(row.max_teams),filled=Number(row.filled),registrationOpen=Boolean(row.registration_open);
    if(!Number.isInteger(max)||max<1||max>500||!Number.isInteger(filled)||filled<0){
      const reason='Database returned invalid slot settings';
      logSlotError('Database slot snapshot failed',reason);
      return unavailable(reason);
    }
    return {filled,state:'available',max,open:Math.max(0,max-filled),full:filled>=max,registrationOpen:registrationOpen&&!deadlinePassed()};
  }catch(error){
    const reason=error instanceof Error&&error.message==='Slot lookup timed out'?'Supabase slot lookup timed out':error instanceof Error?error.message:'Could not read team capacity';
    logSlotError('Database slot snapshot failed',error);
    return unavailable(reason);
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
