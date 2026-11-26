import {NextResponse} from 'next/server';
import {createHash,timingSafeEqual} from 'node:crypto';
import {supabaseAdmin} from '@/lib/supabase';
import {rateLimit,clientIp} from '@/lib/rateLimit';
import {createHash as sha256} from 'node:crypto';
import {evaluatePayment,extractPayment,type PaymentExpected,type PaymentCheckStatus} from '@/lib/paymentCheck';
import {config} from '@/lib/config';

export const maxDuration=30;
async function withTimeout<T>(task:PromiseLike<T>,timeoutMs:number):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([Promise.resolve(task),new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Payment check timed out')),timeoutMs);})]);}
  finally{if(timer)clearTimeout(timer);}
}
function safeReasonCodes(reasons:unknown):string[]{
  if(!Array.isArray(reasons))return [];
  const codes=new Set<string>();
  for(const item of reasons){
    if(typeof item!=='string')continue;
    const text=item.toLowerCase();
    if(text.includes('api key'))codes.add('missing_api_key');
    else if(text.includes('check is off'))codes.add('mode_off');
    else if(text.includes('amount'))codes.add('amount_mismatch');
    else if(text.includes('payee')||text.includes('paid to'))codes.add('payee_mismatch');
    else if(text.includes('reference')||text.includes('utr'))codes.add('reference_mismatch');
    else if(text.includes('date'))codes.add('date_outside_window');
    else if(text.includes('confidence')||text.includes('read'))codes.add('unreadable');
    else if(text.includes('already used')||text.includes('already checked'))codes.add('duplicate_image');
    else if(text.includes('edit'))codes.add('possible_edit');
    else codes.add('manual_review');
  }
  return Array.from(codes).slice(0,6);
}
function logPaymentCheck(teamId:string,mode:string,result:PaymentCheckStatus,reasons:unknown,model:string,startedAt:number,error='none'){
  const safeId=teamId.replace(/[^A-Za-z0-9_-]/g,'').slice(0,40)||'unknown';
  const safeModel=model.replace(/[^A-Za-z0-9._-]/g,'').slice(0,80)||'unknown';
  const safeError=error.replace(/[^A-Za-z0-9._-]/g,'').slice(0,64)||'none';
  const codes=safeReasonCodes(reasons);
  console.info(`[payment-check] team=${safeId} mode=${mode} result=${result} reasons=${codes.length?codes.join('|'):'none'} model=${safeModel} ms=${Date.now()-startedAt} error=${safeError}`);
}

export async function POST(req:Request){
  if(!rateLimit('confirm:'+clientIp(req),12,60_000))return NextResponse.json({error:'Too many attempts.'},{status:429});
  try{
    const body=await req.json();
    if(typeof body.team_id!=='string'||typeof body.upload_token!=='string')return NextResponse.json({error:'Registration token is missing or invalid.'},{status:403});
    const db=supabaseAdmin();
    const initialLookup=await db.from('teams').select('team_id,screenshot_path,screenshot_file_name,screenshot_uploaded,upload_token_hash,utr,verification_attempts,screenshot_sha256,verification_details').eq('team_id',body.team_id).maybeSingle();
    let team:{team_id:string;screenshot_path:string|null;screenshot_file_name:string|null;screenshot_uploaded:boolean;upload_token_hash:string|null;utr:string;verification_attempts?:number;screenshot_sha256?:string|null;verification_details?:{processing?:boolean}|null}|null=initialLookup.data;
    let lookupError=initialLookup.error;
    if(lookupError?.code==='42703'||lookupError?.code==='PGRST204'){
      const legacy=await db.from('teams').select('team_id,screenshot_path,screenshot_file_name,screenshot_uploaded,upload_token_hash,utr').eq('team_id',body.team_id).maybeSingle();
      team=legacy.data;lookupError=legacy.error;
    }
    if(lookupError)throw lookupError;
    if(!team)return NextResponse.json({error:'Registration not found.'},{status:404});
    const supplied=createHash('sha256').update(body.upload_token).digest();
    let expected:Buffer;
    try{expected=Buffer.from(team.upload_token_hash||'','hex');}catch{expected=Buffer.alloc(0);}
    if(expected.length!==supplied.length||!timingSafeEqual(expected,supplied))return NextResponse.json({error:'Registration token is missing or invalid.'},{status:403});

    if(body.action==='cancel'){
      if(team.screenshot_uploaded)return NextResponse.json({error:'This registration is already complete.'},{status:409});
      if(team.screenshot_path){
        const {error:removeError}=await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
        if(removeError)throw removeError;
      }
      const {error:deleteError}=await db.from('teams').delete().eq('team_id',body.team_id).eq('screenshot_uploaded',false);
      if(deleteError)throw deleteError;
      return NextResponse.json({ok:true});
    }

    if(team.screenshot_uploaded)return NextResponse.json({ok:true});
    if(body.action==='retry'){
      if(!team.screenshot_path)return NextResponse.json({error:'Upload details are unavailable.'},{status:400});
      const {data,error}=await db.storage.from('payment-screenshots').createSignedUploadUrl(team.screenshot_path,{upsert:true});
      if(error)throw error;
      return NextResponse.json({team_id:team.team_id,uploadPath:team.screenshot_path,signedUrl:data.signedUrl});
    }

    if(!team.screenshot_path)return NextResponse.json({error:'Screenshot upload details are unavailable.'},{status:400});
    const filename=team.screenshot_path.split('/').pop()||'';
    const {data:files,error:listError}=await db.storage.from('payment-screenshots').list('',{search:filename});
    if(listError)throw listError;
    const file=files?.find(item=>item.name===filename);
    if(!file)return NextResponse.json({error:'Screenshot upload was not found.'},{status:400});
    const configuredMode=(process.env.PAYMENT_CHECK_MODE||'block').trim().toLowerCase();
    const mode=['block','flag','off'].includes(configuredMode)?configuredMode:'off';
    const startedAt=Date.now();
    const model=process.env.GEMINI_MODEL?.trim()||'gemini-3.8-flash';
    const hasGeminiKey=Boolean(process.env.GEMINI_API_KEY?.trim());
    let checkError='none';
    let status:PaymentCheckStatus='skipped',details:Record<string,unknown>={extracted:null,reasons:[],flags:[]},hash:string|undefined,bytes:Buffer|undefined,mimeType='application/octet-stream';
    try{
      const {data:image,error:downloadError}=await withTimeout(db.storage.from('payment-screenshots').download(team.screenshot_path),5_000);
      if(downloadError||!image)throw downloadError||new Error('Screenshot download failed');
      bytes=Buffer.from(await image.arrayBuffer());
      hash=sha256('sha256').update(bytes).digest('hex');
      mimeType=image.type||({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'}[filename.split('.').pop()?.toLowerCase()||'']||'application/octet-stream');
      if(team.screenshot_sha256===hash&&team.verification_details?.processing){
        status='unreadable';
        details={extracted:null,reasons:['Payment check is already processing; accepted for manual review'],flags:[]};
      }else if(team.screenshot_sha256===hash){
        const nextAttempt=(Number(team.verification_attempts)||0)+1;
        if(nextAttempt>=5){
          const {error:deleteError}=await db.from('teams').delete().eq('team_id',team.team_id).eq('screenshot_uploaded',false);
          if(deleteError){checkError='attempt_cleanup_failed';await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check was unavailable; manual review required'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);logPaymentCheck(team.team_id,mode,'unreadable',['manual review'],model,startedAt,checkError);return NextResponse.json({ok:true});}
          await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
          logPaymentCheck(team.team_id,mode,'mismatch',['duplicate image'],model,startedAt);
          return NextResponse.json({error:'Too many mismatched attempts, please start again',reasons:['This screenshot was already checked. Upload a different screenshot.']},{status:422});
        }
        const {error:attemptError}=await db.from('teams').update({verification_attempts:nextAttempt,verification_status:'mismatch',verification_details:{extracted:null,reasons:['This screenshot was already checked. Upload a different screenshot.'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);
        if(attemptError){checkError='attempt_write_failed';await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check was unavailable; manual review required'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);logPaymentCheck(team.team_id,mode,'unreadable',['manual review'],model,startedAt,checkError);return NextResponse.json({ok:true});}
        await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
        logPaymentCheck(team.team_id,mode,'mismatch',['duplicate image'],model,startedAt);
        return NextResponse.json({error:'This screenshot was already checked. Upload a different screenshot.',reasons:['This screenshot was already checked. Upload a different screenshot.']},{status:422});
      }
      const {data:duplicate,error:duplicateError}=await withTimeout(db.from('teams').select('team_id').eq('screenshot_sha256',hash).neq('team_id',team.team_id).neq('payment_status','rejected').limit(1).maybeSingle(),2_500);
      if(duplicateError)throw duplicateError;
      if(!duplicateError&&duplicate){
        const nextAttempt=(Number(team.verification_attempts)||0)+1;
        if(nextAttempt>=5){
          const {error:deleteError}=await db.from('teams').delete().eq('team_id',team.team_id).eq('screenshot_uploaded',false);
          if(deleteError){checkError='attempt_cleanup_failed';await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check was unavailable; manual review required'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);logPaymentCheck(team.team_id,mode,'unreadable',['manual review'],model,startedAt,checkError);return NextResponse.json({ok:true});}
          await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
          logPaymentCheck(team.team_id,mode,'mismatch',['duplicate image'],model,startedAt);
          return NextResponse.json({error:'Too many mismatched attempts, please start again',reasons:['This screenshot was already used']},{status:422});
        }
        const {error:attemptError}=await db.from('teams').update({verification_attempts:nextAttempt,verification_status:'mismatch',verification_details:{extracted:null,reasons:['This screenshot was already used'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);
        if(attemptError){checkError='attempt_write_failed';await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check was unavailable; manual review required'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);logPaymentCheck(team.team_id,mode,'unreadable',['manual review'],model,startedAt,checkError);return NextResponse.json({ok:true});}
        await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
        logPaymentCheck(team.team_id,mode,'mismatch',['duplicate image'],model,startedAt);
        return NextResponse.json({error:'This screenshot was already used',reasons:['This screenshot was already used']},{status:422});
      }
      let claimQuery=db.from('teams').update({screenshot_sha256:hash,verification_status:'unreadable',verification_details:{processing:true}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);
      claimQuery=team.screenshot_sha256?claimQuery.eq('screenshot_sha256',team.screenshot_sha256):claimQuery.is('screenshot_sha256',null);
      const {data:claim,error:claimError}=await withTimeout(claimQuery.select('team_id').maybeSingle(),2_500);
      if(claimError)throw claimError;
      if(!claim){status='unreadable';details={extracted:null,reasons:['Payment check is already processing; accepted for manual review'],flags:[]};}
    }catch{
      status='unreadable';
      checkError='screenshot_or_duplicate_check_failed';
      details={extracted:null,reasons:['Payment details could not be verified automatically'],flags:[]};
    }
    if(bytes&&status==='skipped'&&mode!=='off'&&hasGeminiKey){
      const extracted=await extractPayment(bytes,mimeType,hash||'');
      if(extracted.status==='read'){
        const expectedUpi=config.upiId;
        const phone=expectedUpi.split('@')[0];
        const expected:PaymentExpected={amount:config.fee,upiId:expectedUpi,phone:/^\d{10}$/.test(phone)?phone:null,nameKeywords:(process.env.EXPECTED_PAYEE_KEYWORDS||'NITHIN').split(',').map(value=>value.trim()).filter(Boolean),utr:team.utr||'',maxAgeDays:Math.max(1,Number(process.env.PAYMENT_MAX_AGE_DAYS)||3)};
        const result=evaluatePayment(extracted.extracted,expected);
        status=result.status;
        details={extracted:extracted.extracted,reasons:result.reasons,flags:result.flags};
      }else{
        status=extracted.status;
        checkError=extracted.error||'none';
        details={extracted:null,reasons:extracted.reasons,flags:[]};
      }
    }
    if(!hasGeminiKey||mode==='off'){
      status='skipped';
      checkError=mode==='off'?'mode_off':'missing_api_key';
      details={extracted:null,reasons:[mode==='off'?'Automatic payment check is off':'Gemini API key is not configured'],flags:[]};
    }

    const attempts=Number(team.verification_attempts)||0;
    if(status==='mismatch'&&mode==='block'){
      const nextAttempt=attempts+1;
      if(nextAttempt>=5){
        const {error:deleteError}=await db.from('teams').delete().eq('team_id',team.team_id).eq('screenshot_uploaded',false);
        if(deleteError){checkError='attempt_cleanup_failed';await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check was unavailable; manual review required'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);logPaymentCheck(team.team_id,mode,'unreadable',['manual review'],model,startedAt,checkError);return NextResponse.json({ok:true});}
        await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
        logPaymentCheck(team.team_id,mode,'mismatch',details.reasons,model,startedAt);
        return NextResponse.json({error:'Too many mismatched attempts, please start again',reasons:details.reasons},{status:422});
      }
      const {data:attempted,error:attemptError}=await db.from('teams').update({verification_attempts:nextAttempt,verification_status:status,verification_details:details,screenshot_sha256:hash}).eq('team_id',team.team_id).eq('screenshot_uploaded',false).select('team_id').maybeSingle();
      if(attemptError){
        checkError='verification_write_failed';
        status='unreadable';
        await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check was unavailable; manual review required'],flags:[]}}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);
        logPaymentCheck(team.team_id,mode,status,['manual review'],model,startedAt,checkError);
        return NextResponse.json({ok:true});
      }
      if(!attempted){logPaymentCheck(team.team_id,mode,'unreadable',['check already completed'],model,startedAt);return NextResponse.json({ok:true});}
      await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
      logPaymentCheck(team.team_id,mode,status,details.reasons,model,startedAt);
      return NextResponse.json({error:'This screenshot does not match the registration payment. Upload another screenshot or cancel and start again.',reasons:details.reasons},{status:422});
    }

    const autoApprove=status==='match'&&process.env.AUTO_APPROVE_ON_MATCH==='true';
    const verificationUpdate={screenshot_uploaded:true,screenshot_file_name:filename,verification_status:status,verification_details:details,screenshot_sha256:hash,...(autoApprove?{payment_status:'approved'}:{})};
    const {data:completed,error:updateError}=await db.from('teams').update(verificationUpdate).eq('team_id',team.team_id).eq('screenshot_uploaded',false).select('team_id').maybeSingle();
    if(updateError){
      if(updateError.code==='23505'){
        await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
        logPaymentCheck(team.team_id,mode,'mismatch',['duplicate image'],model,startedAt);
        return NextResponse.json({error:'This screenshot was already used',reasons:['This screenshot was already used']},{status:422});
      }
      // Verification is fail-open: the original completion update remains authoritative.
      status='unreadable';
      checkError='verification_write_failed';
      const {error:verifiedFallbackError}=await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename,verification_status:'unreadable',verification_details:{extracted:null,reasons:['Payment check could not be saved; manual review required'],flags:[]},screenshot_sha256:hash}).eq('team_id',team.team_id).eq('screenshot_uploaded',false);
      const fallbackError=verifiedFallbackError?(await db.from('teams').update({screenshot_uploaded:true,screenshot_file_name:filename}).eq('team_id',team.team_id).eq('screenshot_uploaded',false)).error:null;
      if(fallbackError)throw fallbackError;
    }
    if(!completed&&!updateError){logPaymentCheck(team.team_id,mode,status,['check already completed'],model,startedAt);return NextResponse.json({ok:true});}
    logPaymentCheck(team.team_id,mode,status,details.reasons,model,startedAt,checkError);
    return NextResponse.json({ok:true});
  }catch(error){
    const value=error as {message?:unknown;code?:unknown;details?:unknown};
    const secrets=[process.env.SUPABASE_SERVICE_ROLE_KEY,process.env.GEMINI_API_KEY,process.env.ADMIN_PASSWORD,process.env.ADMIN_COOKIE_SECRET].filter((secret):secret is string=>Boolean(secret));
    const clean=(input:unknown)=>secrets.reduce((safe,secret)=>safe.replaceAll(secret,'[redacted]'),String(input??'')).slice(0,1200);
    console.error('Registration confirmation failed',{message:clean(value?.message??error),code:clean(value?.code),details:clean(value?.details)});
    return NextResponse.json({error:'Screenshot confirmation failed.',...(process.env.NODE_ENV!=='production'?{debug:`${clean(value?.message??error)}${value?.code?` (${clean(value.code)})`:''}`}:{})},{status:500});
  }
}
