'use client';
import {useCallback,useEffect,useState} from 'react';
import type {Team} from '@/lib/types';
import ScreenshotModal from './ScreenshotModal';

function unfinishedLabel(team:Team){
 if(team.payment_status!=='pending'||team.screenshot_uploaded)return null;
 const minutesLeft=Math.ceil((30*60_000-(Date.now()-Date.parse(team.created_at)))/60_000);
 return minutesLeft<=0?'Expired unfinished':`Unfinished (expires in ${minutesLeft} min)`;
}

export default function TeamTable(){
 const [teams,setTeams]=useState<Team[]>([]),[status,setStatus]=useState('all'),[search,setSearch]=useState(''),[modal,setModal]=useState<Team|null>(null),[error,setError]=useState('');
 const load=useCallback(async()=>{const requested=status==='needs'?'all':status;const r=await fetch('/api/admin/teams?status='+requested),d=await r.json();if(r.ok)setTeams(d.teams);else setError(d.error||'Could not load teams');},[status]);
 useEffect(()=>{void load();},[load]);
 async function update(t:Team,payment_status:Team['payment_status']){
  const required=payment_status==='rejected',prompt=window.prompt(required?'Add a note explaining why this slot is being freed (required):':'Optional note for the team:',t.admin_note||'');
  if(prompt===null)return;const admin_note=prompt.trim();if(required&&!admin_note){setError('A note is required before freeing a slot.');return;}
  const r=await fetch('/api/admin/teams/'+t.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({payment_status,admin_note})}),d=await r.json();
  if(r.ok){setError('');await load();}else setError(d.error||'Update failed.');
 }
 async function remove(t:Team){if(!window.confirm(`Delete ${t.team_id} (${t.team_name}) permanently, including its screenshot? This releases its team name and UTR.`))return;const r=await fetch('/api/admin/teams/'+t.id,{method:'DELETE'}),d=await r.json();if(r.ok){setError('');await load();}else setError(d.error||'Delete failed.');}
 const needsAttention=(t:Team)=>!t.screenshot_uploaded||['mismatch','unreadable','skipped'].includes(t.verification_status||'');
 const filtered=teams.filter(t=>(status!=='needs'||needsAttention(t))&&[t.team_name,t.college_name,t.team_id,t.utr,t.gmail_primary,t.gmail_secondary,t.phone_primary,t.phone_secondary].some(v=>v?.toLowerCase().includes(search.toLowerCase()))).sort((a,b)=>Number(needsAttention(b))-Number(needsAttention(a))||Date.parse(b.created_at)-Date.parse(a.created_at));
 return <><div className="admincontrols"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search team, college, ID, UTR, email, phone"/><div className="tabs">{['all','needs','pending','approved','rejected'].map(x=><button className={status===x?'selected':''} onClick={()=>setStatus(x)} key={x}>{x==='needs'?'Needs attention':x}</button>)}</div><a className="button secondary" href={'/api/admin/export?format=xlsx&status='+status}>Export filtered Excel</a><a className="button secondary" href={'/api/admin/export?format=csv&status='+status}>Export filtered CSV</a></div>{error&&<p className="error" role="status">{error}</p>}<div className="tablewrap"><table><thead><tr><th>Team ID</th><th>Team / College</th><th>Members & contact</th><th>UTR / Status</th><th>Screenshot</th><th>Review</th><th>Slot</th></tr></thead><tbody>{filtered.map(t=><tr key={t.id}><td><b>{t.team_id}</b><small>{new Date(t.created_at).toLocaleDateString()}</small></td><td><b>{t.team_name}</b><small>{t.college_name}</small></td><td>{[t.member1_name,t.member2_name,t.member3_name,t.member4_name].filter(Boolean).join(', ')}<small>{t.gmail_primary} · {t.phone_primary}</small></td><td>{t.utr}<small className={'badge '+t.payment_status}>{t.payment_status}</small>{unfinishedLabel(t)&&<small className="badge warning">{unfinishedLabel(t)}</small>}{t.verification_status==="mismatch"&&<small className="badge mismatch">Payment check mismatch · manual review required</small>}{(t.verification_status==="unreadable"||t.verification_status==="skipped")&&<small className="badge warning">Check manually</small>}</td><td><button className="textbutton" disabled={!t.screenshot_uploaded} onClick={()=>setModal(t)}>View screenshot</button></td><td><button className="textbutton" onClick={()=>void update(t,'approved')}>Approve</button><button className="remove" onClick={()=>void update(t,'rejected')}>Reject</button></td><td>{t.payment_status==='rejected'?<button className="textbutton" onClick={()=>void update(t,'pending')}>Restore</button>:<button className="remove" onClick={()=>void update(t,'rejected')}>Free this slot</button>}<button className="remove" onClick={()=>void remove(t)}>Delete permanently</button></td></tr>)}</tbody></table></div>{modal&&<ScreenshotModal team={modal} onClose={()=>setModal(null)}/>}</>;
}
