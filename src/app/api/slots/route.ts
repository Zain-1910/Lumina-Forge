import {NextResponse} from 'next/server';
import {clientIp,rateLimit} from '@/lib/rateLimit';
import {getSlotInfo} from '@/lib/slots';
import {supabaseAdmin} from '@/lib/supabase';
import {getSchemaStatus} from '@/lib/schemaVersion';

export const dynamic='force-dynamic';
export async function GET(req:Request){
  const headers={'Cache-Control':'no-store'};
  if(!rateLimit('slots:'+clientIp(req),60,60_000))return NextResponse.json({error:'Too many requests.'},{status:429,headers});
  const schema=await getSchemaStatus();
  if(schema==='missing')return NextResponse.json({filled:null,max:Number(process.env.MAX_TEAMS)||20,open:null,full:false,registrationOpen:process.env.REGISTRATION_OPEN!=='false',...(process.env.NODE_ENV!=='production'?{error:`Database schema ${schema}: run supabase/schema.sql in the Supabase SQL Editor`}:{})},{headers});
  try{
    const {error}=await supabaseAdmin().rpc('cleanup_unfinished_teams');
    if(error)throw error;
    return NextResponse.json(await getSlotInfo(),{headers});
  }
  catch(error){
    console.error('Unexpected slot API error',error);
    const result={filled:null,max:Number(process.env.MAX_TEAMS)||20,open:null,full:false,registrationOpen:process.env.REGISTRATION_OPEN!=='false',...(process.env.NODE_ENV!=='production'?{error:error instanceof Error?error.message:'Unknown slot lookup error'}:{})};
    return NextResponse.json(result,{headers});
  }
}
