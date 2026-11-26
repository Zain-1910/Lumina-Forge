import {NextResponse} from 'next/server';
import {supabaseAdmin} from '@/lib/supabase';
import {clientIp,rateLimit} from '@/lib/rateLimit';
import {normalizeTeamNameKey,normalizeUtr} from '@/lib/schema';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};

async function withTimeout<T>(query:PromiseLike<T>,milliseconds=4000):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([Promise.resolve(query),new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Availability lookup timed out')),milliseconds);})]);}
  finally{if(timer)clearTimeout(timer);}
}

function errorInfo(error:unknown){
  const value=error as {message?:unknown;code?:unknown;details?:unknown;status?:unknown};
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  const clean=(input:unknown)=>String(input??'').replaceAll(secret||'\u0000',secret?'[redacted]':'').slice(0,1200);
  return {message:clean(value?.message??error),code:clean(value?.code),details:clean(value?.details),status:clean(value?.status)};
}

export async function GET(req:Request){
  if(!rateLimit('check:'+clientIp(req),30,60_000))return NextResponse.json({status:'error'},{status:429,headers});
  const url=new URL(req.url),field=url.searchParams.get('field'),value=url.searchParams.get('value')||'';
  if(!['team_name','utr'].includes(field||''))return NextResponse.json({status:'error'},{status:400,headers});
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)return NextResponse.json({status:'error'},{headers});
  try{
    const db=supabaseAdmin();
    const query=field==='team_name'
      ?db.from('teams').select('id').eq('team_name_key',normalizeTeamNameKey(value)).maybeSingle()
      :db.from('teams').select('id').eq('utr',normalizeUtr(value)).maybeSingle();
    const pending=Promise.resolve(query);
    pending.catch(error=>console.error('Availability query transport failed',errorInfo(error)));
    const {data,error}=await withTimeout(pending);
    if(error)throw error;
    return NextResponse.json({status:data?'taken':'available'},{headers});
  }catch(error){
    console.error('Availability check failed',errorInfo(error));
    return NextResponse.json({status:'error'},{status:500,headers});
  }
}
