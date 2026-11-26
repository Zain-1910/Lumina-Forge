import 'server-only';
import {EXPECTED_SCHEMA_VERSION} from './schemaVersion';
import {supabaseAdmin} from './supabase';

export type RecentPaymentCheck={team_id:string;created_at:string;status:string;reasons:string[]};
export type PaymentAdminDiagnostics={
  keyPresent:boolean;model:string;modelValid:boolean|null;modelHttpStatus:number|null;modelError:string|null;mode:'block'|'flag'|'off';
  schema:{actual:number|null;expected:number;matches:boolean|null;error:string|null};recent:RecentPaymentCheck[];recentError:string|null;bannerReason:string|null;
};

const modelName=()=>process.env.GEMINI_MODEL?.trim()||'gemini-3.8-flash';
async function withTimeout<T>(task:PromiseLike<T>,ms:number):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([Promise.resolve(task),new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),ms);})]);}
  finally{if(timer)clearTimeout(timer);}
}
export function paymentMode(): 'block'|'flag'|'off'{
  const value=(process.env.PAYMENT_CHECK_MODE||'block').trim().toLowerCase();
  return value==='block'||value==='flag'||value==='off'?value:'off';
}
function safeReasons(value:unknown):string[]{
  const reasons=Array.isArray(value)?value.filter((item):item is string=>typeof item==='string'):[];
  const labels=new Set<string>();
  for(const reason of reasons){
    const text=reason.toLowerCase();
    if(text.includes('amount'))labels.add('amount_mismatch');
    else if(text.includes('payee')||text.includes('paid to'))labels.add('payee_mismatch');
    else if(text.includes('reference')||text.includes('utr'))labels.add('reference_mismatch');
    else if(text.includes('date'))labels.add('date_outside_window');
    else if(text.includes('confidence')||text.includes('read'))labels.add('unreadable');
    else if(text.includes('edit'))labels.add('possible_edit');
    else if(text.includes('used')||text.includes('duplicate'))labels.add('duplicate_image');
    else labels.add('manual_review');
  }
  return Array.from(labels).slice(0,5);
}

async function checkModel(key:string):Promise<{valid:boolean|null;httpStatus:number|null;error:string|null}>{
  if(!key)return {valid:null,httpStatus:null,error:'key_missing'};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
  try{
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models',{headers:{'x-goog-api-key':key},signal:controller.signal});
    if(!response.ok)return {valid:false,httpStatus:response.status,error:null};
    const payload=await response.json() as {models?:Array<{name?:string;supportedGenerationMethods?:string[]}>};
    const target=modelName().replace(/^models\//,'');
    const model=payload.models?.find(entry=>entry.name?.replace(/^models\//,'')===target);
    return {valid:Boolean(model?.supportedGenerationMethods?.includes('generateContent')),httpStatus:response.status,error:null};
  }catch(error){return {valid:null,httpStatus:null,error:error instanceof DOMException&&error.name==='AbortError'?'timeout':'network_error'};}
  finally{clearTimeout(timer);}
}

async function checkSchema():Promise<PaymentAdminDiagnostics['schema']>{
  try{
    const {data,error}=await withTimeout(supabaseAdmin().rpc('schema_version'),3000);
    if(error)return {actual:null,expected:EXPECTED_SCHEMA_VERSION,matches:false,error:error.code||'rpc_failed'};
    const value=Number(Array.isArray(data)?data[0]:data);
    return {actual:Number.isFinite(value)?value:null,expected:EXPECTED_SCHEMA_VERSION,matches:value===EXPECTED_SCHEMA_VERSION,error:null};
  }catch{return {actual:null,expected:EXPECTED_SCHEMA_VERSION,matches:false,error:'connection_failed'};}
}

async function readRecent():Promise<{rows:RecentPaymentCheck[];error:string|null}>{
  try{
    const {data,error}=await withTimeout(supabaseAdmin().from('teams').select('team_id,created_at,verification_status,verification_details').order('created_at',{ascending:false}).limit(5),3000);
    if(error)return {rows:[],error:error.code||'query_failed'};
    return {rows:(data||[]).map(row=>({team_id:row.team_id,created_at:row.created_at,status:row.verification_status||'unknown',reasons:safeReasons((row.verification_details as {reasons?:unknown}|null)?.reasons)})),error:null};
  }catch{return {rows:[],error:'connection_failed'};}
}

export async function getPaymentAdminDiagnostics():Promise<PaymentAdminDiagnostics>{
  const key=process.env.GEMINI_API_KEY?.trim()||'';
  const mode=paymentMode();
  const model=modelName();
  const [modelResult,schema,recentResult]=await Promise.all([checkModel(key),checkSchema(),readRecent()]);
  const lastThree=recentResult.rows.slice(0,3);
  let bannerReason:string|null=null;
  if(!key)bannerReason='GEMINI_API_KEY is missing';
  else if(mode==='off')bannerReason='payment check mode is off';
  else if(modelResult.valid===false)bannerReason='configured Gemini model is unavailable';
  else if(modelResult.error)bannerReason='Gemini status check failed';
  else if(schema.matches===false)bannerReason='database schema version does not match';
  else if(recentResult.error)bannerReason='recent check status could not be read';
  else if(lastThree.length===3&&lastThree.every(item=>item.status==='unreadable'))bannerReason='the last three checks were unreadable';
  else if(lastThree.some(item=>item.status==='skipped'))bannerReason='a recent check was skipped';
  return {keyPresent:Boolean(key),model,modelValid:modelResult.valid,modelHttpStatus:modelResult.httpStatus,modelError:modelResult.error,mode,schema,recent:recentResult.rows,recentError:recentResult.error,bannerReason};
}
