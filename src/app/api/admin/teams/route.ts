import {NextResponse} from 'next/server';import {supabaseAdmin} from '@/lib/supabase';
export const dynamic='force-dynamic';
export async function GET(req:Request){try{const status=new URL(req.url).searchParams.get('status')||'all';let q=supabaseAdmin().from('teams').select('*').order('created_at',{ascending:false});if(['pending','approved','rejected'].includes(status))q=q.eq('payment_status',status);const {data,error}=await q;if(error)throw error;return NextResponse.json({teams:data});}catch(e){console.error(e);return NextResponse.json({error:'Could not load registrations.'},{status:500});}}
