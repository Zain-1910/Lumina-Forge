import {NextResponse} from 'next/server';
import {clientIp,rateLimit} from '@/lib/rateLimit';
import {getSlotInfo} from '@/lib/slots';

export const dynamic='force-dynamic';
export const revalidate=0;
let lastUnexpectedErrorLog=0;
export async function GET(req:Request){
  const headers={'Cache-Control':'no-store, max-age=0'};
  if(!rateLimit('slots:'+clientIp(req),60,60_000))return NextResponse.json({error:'Too many requests.'},{status:429,headers});
  try{
    return NextResponse.json(await getSlotInfo(),{headers});
  }
  catch(error){
    if(Date.now()-lastUnexpectedErrorLog>=60_000){lastUnexpectedErrorLog=Date.now();console.error('Unexpected slot API error',error);}
    const result={filled:null,state:'unknown' as const,max:Number(process.env.MAX_TEAMS)||20,open:null,full:false,registrationOpen:process.env.REGISTRATION_OPEN!=='false',...(process.env.NODE_ENV!=='production'?{error:error instanceof Error?error.message:'Unknown slot lookup error'}:{})};
    return NextResponse.json(result,{headers});
  }
}
