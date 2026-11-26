import type {Team} from './types';
export const exportColumns=['Team ID','Registered On (IST, DD-MM-YYYY hh:mm A)','College','Team Name','Team Leader','Member 2','Member 3','Member 4','Members','Primary Gmail','Secondary Gmail','Primary Phone','Secondary Phone','UTR','Amount (₹)','Payment Status','Admin Note','Screenshot File'];
const safe=(v:unknown)=>{const s=String(v??'-');return /^[=+\-@]/.test(s)?"'"+s:s;};
const q=(v:unknown)=>'"'+safe(v).replace(/"/g,'""')+'"';
export function buildCsv(teams:Team[]):string{
 const rows=teams.map(t=>[t.team_id,new Date(t.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),t.college_name,t.team_name,t.member1_name,t.member2_name,t.member3_name,t.member4_name,[t.member1_name,t.member2_name,t.member3_name,t.member4_name].filter(Boolean).join('; '),t.gmail_primary,t.gmail_secondary,t.phone_primary,t.phone_secondary,t.utr,t.payment_amount,t.payment_status,t.admin_note,t.screenshot_file_name].map(q).join(','));
 return '\uFEFF'+[exportColumns.map(q).join(','),...rows].join('\r\n');
}
