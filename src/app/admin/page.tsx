import './admin.css';
import {supabaseAdmin} from '@/lib/supabase';
import type {Team} from '@/lib/types';
import TeamTable from '@/components/admin/TeamTable';
import SettingsPanel from '@/components/admin/SettingsPanel';
import {config} from '@/lib/config';
import {getPaymentAdminDiagnostics} from '@/lib/paymentCheckAdmin';

export const dynamic='force-dynamic';
export default async function Admin(){
  const [teamResult,diagnostics]=await Promise.all([supabaseAdmin().from('teams').select('*').order('created_at',{ascending:false}),getPaymentAdminDiagnostics()]);
  const {data}=teamResult;
  const teams=(data||[]) as Team[],approved=teams.filter(t=>t.payment_status==='approved').length;
  const stats=[['Total teams',teams.length],['Pending',teams.filter(t=>t.payment_status==='pending').length],['Approved',approved],['Rejected',teams.filter(t=>t.payment_status==='rejected').length],['Revenue','₹'+(approved*config.fee)]];
  return <main className="admin wrap"><header className="adminheader"><div><p className="eyebrow">LUMINA FORGE / CONTROL ROOM</p><h1>Registrations</h1></div><div className="adminbuttons"><a className="button primary" href="/api/admin/export?format=xlsx&status=all">Download Excel</a><a className="button secondary" href="/api/admin/export?format=csv&status=all">Download CSV</a><a className="button secondary" href="/admin/print">Open Print View</a><form action="/api/admin/logout" method="post"><button className="button secondary">Logout</button></form></div></header>{diagnostics.bannerReason&&<aside className="payment-health-banner" role="alert"><span>Automatic payment check is NOT working ({diagnostics.bannerReason}). Fake screenshots will not be detected. Check every payment manually.</span><a href="/admin/system">Open system diagnostics</a></aside>}<SettingsPanel/><div className="stats">{stats.map(([label,value])=><article className="glass" key={label}><span>{label}</span><b>{value}</b></article>)}</div><TeamTable/></main>;
}
