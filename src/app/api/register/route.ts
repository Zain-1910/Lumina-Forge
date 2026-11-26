import {NextResponse} from 'next/server';
import {createHash,randomBytes} from 'node:crypto';
import {registrationSchema,allowedImage,normalizeTeamName} from '@/lib/schema';
import {supabaseAdmin} from '@/lib/supabase';
import {config,deadlinePassed} from '@/lib/config';
import {clientIp,rateLimit} from '@/lib/rateLimit';
import {getSlotInfo} from '@/lib/slots';
import {getSchemaStatus} from '@/lib/schemaVersion';
import {cleanupUnfinishedTeams} from '@/lib/cleanupUnfinished';

function errorInfo(error:unknown){
  const value=error as {message?:unknown;code?:unknown;details?:unknown};
  const secret=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
  const clean=(input:unknown)=>String(input??'').replaceAll(secret||'\u0000',secret?'[redacted]':'').slice(0,1200);
  return {message:clean(value?.message??error),code:clean(value?.code),details:clean(value?.details)};
}

export async function POST(req:Request){
  if(!rateLimit('register:'+clientIp(req),6,60_000))return NextResponse.json({error:'Too many attempts. Please wait a moment.'},{status:429});
  let db:ReturnType<typeof supabaseAdmin>|undefined;
  let insertedTeamId:string|undefined;
  let stage='request validation';
  try{
    const schema=await getSchemaStatus();
    if(schema!=='ok')return NextResponse.json({error:'Registration is temporarily unavailable'},{status:503});
    if(deadlinePassed())return NextResponse.json({error:'REGISTRATION_CLOSED'},{status:403});
    const raw=await req.json(),parsed=registrationSchema.safeParse(raw);
    if(!parsed.success)return NextResponse.json({error:'Please correct the highlighted fields.',fields:parsed.error.flatten().fieldErrors},{status:400});
    const d=parsed.data;
    if(!allowedImage(d.screenshot))return NextResponse.json({error:'Upload a valid image under 5 MB.'},{status:400});
    stage='slot lookup';
    await cleanupUnfinishedTeams();
    const slots=await getSlotInfo();
    if(!slots.registrationOpen)return NextResponse.json({error:'REGISTRATION_CLOSED'},{status:403});
    if(slots.full)return NextResponse.json({error:'REGISTRATION_FULL'},{status:403});
    db=supabaseAdmin();
    const screenshotName=d.screenshot.name;
    const extension=screenshotName.split('.').pop()?.toLowerCase();
    const safeTeam=normalizeTeamName(d.team_name).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,40);
    const safeUtr=d.utr.replace(/[^0-9]/g,'').slice(0,12);
    const path=`${safeTeam}_${safeUtr}_${randomBytes(4).toString('hex')}.${extension==='jpeg'?'jpg':extension}`;
    const uploadToken=randomBytes(32).toString('hex');
    const uploadTokenHash=createHash('sha256').update(uploadToken).digest('hex');
    const members=d.members;
    stage='createSignedUploadUrl';
    const {data:upload,error:uploadError}=await db.storage.from('payment-screenshots').createSignedUploadUrl(path);
    if(uploadError)throw uploadError;
    stage='register_team RPC insert';
    const {data:teamId,error}=await db.rpc('register_team',{p:{college_name:d.college_name,team_name:normalizeTeamName(d.team_name),member1_name:members[0],member2_name:members[1]||null,member3_name:members[2]||null,member4_name:members[3]||null,member_count:members.length,gmail_primary:d.gmail_primary.toLowerCase(),gmail_secondary:d.gmail_secondary||null,phone_primary:d.phone_primary,phone_secondary:d.phone_secondary||null,utr:d.utr,payment_amount:config.fee,screenshot_path:path,upload_token_hash:uploadTokenHash}});
    if(error?.message.includes('INVALID_TEAM_SIZE'))return NextResponse.json({error:'Team size must be between 2 and 4 members.',fields:{members:['Team size must be between 2 and 4 members.']}},{status:400});
    if(error?.code==='23505'){const detail=(error.message+' '+error.details).toLowerCase();return NextResponse.json({error:detail.includes('utr')?'UTR already used':'Team name already registered'},{status:409});}
    if(error?.message.includes('REGISTRATION_FULL'))return NextResponse.json({error:'REGISTRATION_FULL'},{status:403});
    if(error?.message.includes('REGISTRATION_CLOSED'))return NextResponse.json({error:'REGISTRATION_CLOSED'},{status:403});
    if(error?.code==='PGRST202'||error?.code==='42883'||error?.code==='42P01')return NextResponse.json({error:'Registration is temporarily unavailable'},{status:503});
    if(error)throw error;
    if(!teamId)throw new Error('register_team returned no team id');
    insertedTeamId=teamId;
    stage='registration response serialization';
    return NextResponse.json({team_id:teamId,uploadPath:path,signedUrl:upload.signedUrl,upload_token:uploadToken});
  }catch(error){
    const diagnostic=errorInfo(error);
    console.error('Registration request failed',{stage,team_id:insertedTeamId,error:diagnostic});
    if(insertedTeamId&&db){
      try{
        const {error:rollbackError}=await db.from('teams').delete().eq('team_id',insertedTeamId).eq('screenshot_uploaded',false);
        if(rollbackError)console.error('Registration rollback failed',{team_id:insertedTeamId,error:errorInfo(rollbackError)});
      }catch(rollbackError){console.error('Registration rollback threw',{team_id:insertedTeamId,error:errorInfo(rollbackError)});}
      return NextResponse.json({error:'We could not prepare your upload. Please try again.',...(process.env.NODE_ENV!=='production'?{debug:`${stage}: ${diagnostic.message}`}:{})},{status:503});
    }
    return NextResponse.json({error:'We could not complete registration. Please try again.',...(process.env.NODE_ENV!=='production'?{debug:`${stage}: ${diagnostic.message}`}:{})},{status:500});
  }
}
