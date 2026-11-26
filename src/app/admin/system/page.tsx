import '../admin.css';
import {getPaymentAdminDiagnostics} from '@/lib/paymentCheckAdmin';

export const dynamic='force-dynamic';

export default async function AdminSystem(){
  const diagnostics=await getPaymentAdminDiagnostics();
  const modelResult=diagnostics.modelValid===null?'Not verified':diagnostics.modelValid?'Yes':'No';
  return <main className="admin wrap">
    <header className="adminheader"><div><p className="eyebrow">LUMINA FORGE / CONTROL ROOM</p><h1>System diagnostics</h1></div><div className="adminbuttons"><a className="button secondary" href="/admin">Back to registrations</a></div></header>
    {diagnostics.bannerReason&&<aside className="payment-health-banner" role="status"><span>Automatic payment check is NOT working ({diagnostics.bannerReason}). Fake screenshots will not be detected. Check every payment manually.</span></aside>}
    <section className="glass system-diagnostics">
      <h2>Automatic payment check</h2>
      <dl>
        <dt>Gemini API key present</dt><dd>{diagnostics.keyPresent?'Yes':'No'}</dd>
        <dt>Configured model</dt><dd>{diagnostics.model}</dd>
        <dt>Model valid (GenerateContent available)</dt><dd>{modelResult}</dd>
        <dt>Model-list HTTP status</dt><dd>{diagnostics.modelHttpStatus??(diagnostics.modelError==='key_missing'?'Not called (no API key)':'Unavailable')}</dd>
        <dt>Payment check mode</dt><dd>{diagnostics.mode}</dd>
        <dt>Database schema version</dt><dd>{diagnostics.schema.actual??'Unavailable'} / expected {diagnostics.schema.expected} ({diagnostics.schema.matches===null?'unknown':diagnostics.schema.matches?'match':'mismatch'})</dd>
        {diagnostics.schema.error&&<><dt>Schema check error</dt><dd>{diagnostics.schema.error}</dd></>}
      </dl>
    </section>
    <section className="glass system-diagnostics">
      <h2>Last five registrations</h2>
      {diagnostics.recentError?<p>Could not read registration check statuses ({diagnostics.recentError}).</p>:diagnostics.recent.length?<div className="tablewrap"><table><thead><tr><th>Team ID</th><th>Created</th><th>Auto-check status</th><th>Reason codes</th></tr></thead><tbody>{diagnostics.recent.map(item=><tr key={item.team_id}><td>{item.team_id}</td><td>{new Date(item.created_at).toLocaleString()}</td><td><span className={'badge '+item.status}>{item.status}</span></td><td>{item.reasons.length?item.reasons.join(', '):'—'}</td></tr>)}</tbody></table></div>:<p>No registrations found.</p>}
    </section>
  </main>;
}
