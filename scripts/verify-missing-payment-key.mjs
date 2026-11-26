import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {randomInt} from 'node:crypto';
const {loadEnvConfig}=nextEnv;
loadEnvConfig(process.cwd());

const baseUrl=process.env.TEST_BASE_URL||'http://localhost:3000';
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const name=`ZZTEST missing-key ${Date.now()}`;
let teamId='',uploadPath='';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WioAAAAASUVORK5CYII=','base64');

(async()=>{
  if(!process.env.SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw new Error('Supabase server configuration is missing.');
  if((process.env.PAYMENT_CHECK_MODE||'block').trim().toLowerCase()!=='block'||process.env.GEMINI_API_KEY?.trim())throw new Error('This proof requires PAYMENT_CHECK_MODE=block and no GEMINI_API_KEY.');
  const {data:version,error:versionError}=await db.rpc('schema_version');
  if(versionError)throw new Error(`schema_version failed: ${versionError.code||'error'}`);
  if(Number(version)!==3)throw new Error(`Safety/payment migration required (expected schema version 3, found ${version}); no test registration was created.`);
  const utr=String(randomInt(100000000000,999999999999));
  const created=await fetch(`${baseUrl}/api/register`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    college_name:'ZZTEST College',team_name:name,members:['ZZTEST Member One','ZZTEST Member Two'],gmail_primary:`zztest${Date.now()}@gmail.com`,gmail_secondary:'',phone_primary:'9000000000',phone_secondary:'',utr,screenshot:{name:'ZZTEST.png',type:'image/png',size:png.length},
  })});
  const registration=await created.json();
  if(!created.ok||!registration.team_id)throw new Error(`Registration setup failed with HTTP ${created.status}: ${registration.error||'no team id'}`);
  teamId=registration.team_id;uploadPath=registration.uploadPath;
  const uploaded=await fetch(registration.signedUrl,{method:'PUT',headers:{'Content-Type':'image/png','x-upsert':'false'},body:png});
  if(!uploaded.ok)throw new Error(`Synthetic ZZTEST image upload failed with HTTP ${uploaded.status}.`);
  const confirmation=await fetch(`${baseUrl}/api/register/confirm`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team_id:teamId,upload_token:registration.upload_token})});
  const body=await confirmation.json();
  if(confirmation.status!==503||body.error!=='Payment verification is temporarily unavailable. Please try again in a few minutes.')throw new Error(`Expected missing-key 503; received HTTP ${confirmation.status}.`);
  const {data:remaining,error:rowError}=await db.from('teams').select('team_id').eq('team_id',teamId);
  if(rowError)throw new Error(`Post-confirmation row check failed: ${rowError.code||'error'}`);
  const parts=uploadPath.split('/'),directory=parts.slice(0,-1).join('/'),file=parts.at(-1);
  const {data:objects,error:objectError}=await db.storage.from('payment-screenshots').list(directory,{search:file});
  if(objectError)throw new Error(`Post-confirmation storage check failed: ${objectError.code||'error'}`);
  if(remaining.length||objects?.some(object=>object.name===file))throw new Error('Missing-key guard left a ZZTEST row or uploaded object behind.');
  console.log(JSON.stringify({proof:'missing_key_guard',httpStatus:confirmation.status,rowRemains:false,objectRemains:false,teamName:name}));
})().catch(error=>{console.error(JSON.stringify({proof:'failed',reason:error instanceof Error?error.message:'unknown'}));process.exitCode=1;}).finally(async()=>{
  if(uploadPath)await db.storage.from('payment-screenshots').remove([uploadPath]);
  if(teamId)await db.from('teams').delete().eq('team_id',teamId).eq('team_name',name);
});
