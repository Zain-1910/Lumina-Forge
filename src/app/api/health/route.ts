import {NextResponse} from 'next/server';import {supabaseAdmin} from '@/lib/supabase';import {getSchemaStatus} from '@/lib/schemaVersion';
export const dynamic='force-dynamic';
export async function GET(){const schema=await getSchemaStatus();try{const {error}=await supabaseAdmin().from('teams').select('id',{head:true}).limit(1);if(error)throw error;return NextResponse.json({ok:schema==='ok',schema},{status:schema==='ok'?200:503});}catch{return NextResponse.json({ok:false,schema:schema==='ok'?'missing':schema},{status:503});}}
