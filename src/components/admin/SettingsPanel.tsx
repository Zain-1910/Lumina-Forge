'use client';
import {useEffect,useState} from 'react';
import type {SlotState} from '@/lib/types';

type Settings={max_teams:number;registration_open:boolean;slots:SlotState};
export default function SettingsPanel(){
 const [data,setData]=useState<Settings|null>(null),[max,setMax]=useState(''),[busy,setBusy]=useState(false),[cleanupBusy,setCleanupBusy]=useState(false),[error,setError]=useState(''),[cleanupMessage,setCleanupMessage]=useState('');
 async function load(){const r=await fetch('/api/admin/settings',{cache:'no-store'}),d=await r.json();if(r.ok){setData(d);setMax(String(d.max_teams));}else setError(d.error||'Could not load settings.');}
 useEffect(()=>{void load();},[]);
 async function save(patch:Record<string,unknown>){setBusy(true);setError('');try{const r=await fetch('/api/admin/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)}),d=await r.json();if(!r.ok)throw new Error(d.error||'Save failed.');setData(d);setMax(String(d.max_teams));}catch(e){setError(e instanceof Error?e.message:'Save failed.');}finally{setBusy(false);}}
 async function clearUnfinished(){setCleanupBusy(true);setError('');setCleanupMessage('');try{const r=await fetch('/api/admin/cleanup',{method:'POST'}),d=await r.json();if(!r.ok)throw new Error(d.error||'Cleanup failed.');setCleanupMessage(`Cleared ${d.deleted} unfinished sign-up${d.deleted===1?'':'s'}.`);await load();}catch(e){setError(e instanceof Error?e.message:'Cleanup failed.');}finally{setCleanupBusy(false);}}
 return <section className="settings-panel glass"><div><p className="eyebrow">Slots & registration</p><h2>{data?(data.slots.filled===null?'Slots used unavailable':`Slots used ${data.slots.filled} / ${data.max_teams}`):'Loading live capacity'}</h2></div><form className="settings-form" onSubmit={e=>{e.preventDefault();void save({max_teams:Number(max)});}}><label>Total slots<input type="number" min="1" max="500" value={max} disabled={!data||busy} onChange={e=>setMax(e.target.value)}/></label><button className="button primary" disabled={!data||busy}>Save</button></form><button className="button secondary" disabled={busy||!data} onClick={()=>void save({registration_open:!data?.registration_open})}>{data?.registration_open?'Close registrations':'Open registrations'}</button><button className="button secondary" disabled={busy||cleanupBusy} onClick={()=>void clearUnfinished()}>{cleanupBusy?'Clearing...':'Clear unfinished sign-ups now'}</button>{cleanupMessage&&<p role="status">{cleanupMessage}</p>}{error&&<p className="error" role="status">{error}</p>}</section>;
}
