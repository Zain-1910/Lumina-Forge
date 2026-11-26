import '../admin.css';
import {getPaymentAdminDiagnostics} from '@/lib/paymentCheckAdmin';

export const dynamic='force-dynamic';

export default async function AdminSystem(){
  const diagnostics=await getPaymentAdminDiagnostics(true);
  const modelResult=diagnostics.modelValid===null?'Not verified':diagnostics.modelValid?'Yes':'No';
  const paymentMisconfigured=diagnostics.mode==='block'&&!diagnostics.keyPresent;
  return <main className="admin wrap">
    <header className="adminheader"><div><p className="eyebrow">LUMINA FORGE / CONTROL ROOM</p><h1>System diagnostics</h1></div><div className="adminbuttons"><a className="button secondary" href="/admin">Back to registrations</a></div></header>
    {diagnostics.bannerReason&&<aside className={'payment-health-banner '+(paymentMisconfigured?'payment-health-banner-error':'')} role={paymentMisconfigured?'alert':'status'}><span>Automatic payment check is NOT working ({diagnostics.bannerReason}). Check every payment manually.</span></aside>}
    <section className="glass system-diagnostics">
      <h2>Automatic payment check</h2>
      <dl>
        <dt>Gemini API key present</dt><dd>{diagnostics.keyPresent?'Yes':'No'}</dd>
        <dt>Configured model</dt><dd>{diagnostics.model}</dd>
        <dt>Model valid (GenerateContent available)</dt><dd>{modelResult}</dd>
        <dt>Model-list HTTP status</dt><dd>{diagnostics.modelHttpStatus??(diagnostics.modelError==='key_missing'?'Not called (no API key)':'Unavailable')}</dd>
        <dt>Last test call result</dt><dd>{diagnostics.lastTestResult}</dd>
        <dt>Payment check mode</dt><dd>{diagnostics.mode}</dd>
        <dt>Database schema version</dt><dd>{diagnostics.schema.actual??'Unavailable'} / expected {diagnostics.schema.expected} ({diagnostics.schema.matches===null?'unknown':diagnostics.schema.matches?'match':'mismatch'})</dd>
        {diagnostics.schema.error&&<><dt>Schema check error</dt><dd>{diagnostics.schema.error}</dd></>}
      </dl>
      <p>Vercel needs its own GEMINI_API_KEY, GEMINI_MODEL, PAYMENT_CHECK_MODE=block and EXPECTED_PAYEE_KEYWORDS. Open /admin/system on the production URL to see whether those settings are active.</p>
    </section>
    <section className="glass system-diagnostics">
      <h2>Last five registrations</h2>
      {diagnostics.recentError?<p>Could not read registration check statuses ({diagnostics.recentError}).</p>:diagnostics.recent.length?<div className="tablewrap"><table><thead><tr><th>Team ID</th><th>Created</th><th>Auto-check status</th><th>Reason codes</th><th>Technical reason</th></tr></thead><tbody>{diagnostics.recent.map(item=><tr key={item.team_id}><td>{item.team_id}</td><td>{new Date(item.created_at).toLocaleString()}</td><td><span className={'badge '+item.status}>{item.status}</span></td><td>{item.reasons.length?item.reasons.join(', '):'\u2014'}</td><td>{item.technicalReason||'\u2014'}</td></tr>)}</tbody></table></div>:<p>No registrations found.</p>}
    </section>
  </main>;
}
