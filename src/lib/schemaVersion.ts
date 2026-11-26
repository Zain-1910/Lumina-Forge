import 'server-only';
import {supabaseAdmin} from './supabase';

// Keep in sync with the integer returned by public.schema_version() in schema.sql.
export const EXPECTED_SCHEMA_VERSION=2;
export type SchemaStatus='ok'|'outdated'|'missing';

let cached:{status:SchemaStatus;checkedAt:number}|undefined;
let lastProductionLog=0;

export async function getSchemaStatus():Promise<SchemaStatus>{
  if(cached&&Date.now()-cached.checkedAt<60_000)return cached.status;
  let status:SchemaStatus;
  try{
    const {data,error}=await supabaseAdmin().rpc('schema_version');
    if(error){
      const missingFunction=error.code==='PGRST202'||error.code==='42883'||error.code==='42501';
      status=missingFunction?'missing':'outdated';
    }else{
      const value=Array.isArray(data)?data[0]:data;
      status=Number(value)===EXPECTED_SCHEMA_VERSION?'ok':'outdated';
    }
  }catch{status='missing';}
  cached={status,checkedAt:Date.now()};
  if(status!=='ok'&&process.env.NODE_ENV==='production'&&Date.now()-lastProductionLog>=60_000){
    lastProductionLog=Date.now();
    console.error(`Database schema check failed: ${status} (expected version ${EXPECTED_SCHEMA_VERSION}).`);
  }
  return status;
}
