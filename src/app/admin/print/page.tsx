import '../admin.css';
import {supabaseAdmin} from '@/lib/supabase';
import type {Team} from '@/lib/types';
import PrintButton from '@/components/admin/PrintButton';

export const dynamic='force-dynamic';
export default async function Print({searchParams}:{searchParams:{status?:string}}){
  const status=searchParams.status||'all';
  let query=supabaseAdmin().from('teams').select('*').order('team_id');
  if(['pending','approved','rejected'].includes(status))query=query.eq('payment_status',status);
  const {data}=await query;
  return <main className="printpage wrap"><nav className="printnav"><a href="/admin">Dashboard</a><form><label>Status <select name="status" defaultValue={status}><option value="all">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label><button type="submit">Apply</button></form><PrintButton/></nav><section className="printgrid">{((data||[]) as Team[]).map(team=><article className="teamcard" key={team.id}><h2>{team.team_id}</h2><h3>{team.team_name}</h3><p>{team.college_name}</p><ul>{[team.member1_name,team.member2_name,team.member3_name,team.member4_name].filter(Boolean).map((name,index)=><li key={name}>{index===0?'Team Leader: ':'Member: '}{name}</li>)}</ul><p>{team.gmail_primary}{team.gmail_secondary?' / '+team.gmail_secondary:''}</p><p>{team.phone_primary}{team.phone_secondary?' / '+team.phone_secondary:''}</p><p>UTR: {team.utr}</p><b className={'badge '+team.payment_status}>{team.payment_status}</b>{team.admin_note&&<p>Note: {team.admin_note}</p>}</article>)}</section></main>;
}
