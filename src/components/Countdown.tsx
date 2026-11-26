'use client';
import {useEffect,useState} from 'react';
export default function Countdown({target}:{target:string}){
 const [parts,setParts]=useState({days:0,hours:0,minutes:0,ended:false});
 useEffect(()=>{const tick=()=>{const ms=new Date(target).getTime()-Date.now();if(ms<=0){setParts({days:0,hours:0,minutes:0,ended:true});return;}setParts({days:Math.floor(ms/86400000),hours:Math.floor(ms/3600000)%24,minutes:Math.floor(ms/60000)%60,ended:false});};tick();const id=window.setInterval(tick,60_000);return()=>window.clearInterval(id);},[target]);
 const two=(v:number)=>String(v).padStart(2,'0');
 return <div className="countdown-cells" aria-live="polite" aria-label={parts.ended?'Registration deadline passed':parts.days+' days, '+parts.hours+' hours and '+parts.minutes+' minutes until deadline'}>
  {parts.ended?<p>Registration deadline passed</p>:<>{[['days',String(parts.days)],['hours',two(parts.hours)],['minutes',two(parts.minutes)]].map(([label,value])=><div className="countdown-cell" key={label}><strong>{value}</strong><span>{label}</span></div>)}</>}
 </div>;
}
