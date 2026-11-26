import {NextResponse} from 'next/server';
import {cleanupUnfinishedTeams} from '@/lib/cleanupUnfinished';

export const dynamic='force-dynamic';

export async function POST(){
  try{
    const deleted=await cleanupUnfinishedTeams();
    return NextResponse.json({ok:true,deleted},{headers:{'Cache-Control':'no-store, max-age=0'}});
  }catch(error){
    const value=error as {code?:unknown;message?:unknown};
    console.error('Unfinished sign-up cleanup failed',{code:value.code,message:value.message});
    return NextResponse.json({error:'Could not clear unfinished sign-ups.'},{status:500});
  }
}
