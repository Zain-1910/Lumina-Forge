'use client';
import './receipt.css';
import {useSearchParams} from 'next/navigation';
import {Suspense,useEffect,useState} from 'react';
import {config,hasCommunityLink} from '@/lib/config';
import ContactLinks from '@/components/ContactLinks';
import SiteHeader from '@/components/SiteHeader';

function Receipt(){
 const q=useSearchParams(),team=q.get('team')||'Your team';
 const [summary,setSummary]=useState<{team:string;college:string;members:string[];leader:string;email:string;phone:string;amount:number}|null>(null);
 const [countdown,setCountdown]=useState<number|null>(null);
 const communityAvailable=hasCommunityLink();
 const communityUrl=config.whatsapp.trim();
 const redirectFlag='lumina-community-redirected-'+team;
 const stayFlag='lumina-community-stay-'+team;

 useEffect(()=>{
  try{
   const value=sessionStorage.getItem('lumina-receipt');
   if(value)setSummary(JSON.parse(value));
   if(communityAvailable&&value&&!sessionStorage.getItem(redirectFlag)&&!sessionStorage.getItem(stayFlag))setCountdown(5);
  }catch{/* Storage may be disabled; the receipt and manual link still work. */}
 },[communityAvailable,redirectFlag,stayFlag]);

 useEffect(()=>{
  if(countdown===null)return;
  if(countdown===0){
   try{sessionStorage.setItem(redirectFlag,'1');}catch{return;}
   window.location.assign(communityUrl);
   return;
  }
  const timer=window.setTimeout(()=>setCountdown(countdown-1),1000);
  return()=>window.clearTimeout(timer);
 },[communityUrl,countdown,redirectFlag]);

 function stopAutoRedirect(){
  try{sessionStorage.setItem(stayFlag,'1');}catch{/* The in-page state still stops this visit's countdown. */}
  setCountdown(null);
 }

 function openNow(){
  try{sessionStorage.setItem(redirectFlag,'1');}catch{return;}
  window.location.assign(communityUrl);
 }

 function openCommunityLink(){
  try{sessionStorage.setItem(redirectFlag,'1');}catch{/* The link can still open if storage is unavailable. */}
  setCountdown(null);
 }

 return <main className="success-site"><SiteHeader/><div className="success wrap"><article className="successcard"><div className="receipt-logos"><img src="/logos/dept-logo.png" srcSet="/logos/dept-logo.png 1x, /logos/dept-logo@2x.png 2x" width="240" height="240" alt="Department of Computer Science and Engineering, Artificial Intelligence and Machine Learning logo"/><img className="receipt-college-screen" src="/logos/college-logo.svg" width="268" height="227" alt="Rajeev Institute of Technology, Hassan logo"/><img className="receipt-college-print" src="/logos/college-logo-print.svg" width="268" height="227" alt="Rajeev Institute of Technology, Hassan logo"/></div><p className="receipt-label">Registration received</p><h1>Thank you for registering.</h1><p className="receipt-team-label">Your team ID</p><p className="team-id">{team}</p><h2>Keep your Team ID safe</h2>{summary&&<div className="receiptsummary"><p><span>Team</span><b>{summary.team}</b></p><p><span>College</span><b>{summary.college}</b></p><p><span>Team Leader</span><b>{summary.leader}</b></p><p><span>Contact</span><b>{summary.email}, {summary.phone}</b></p><p><span>Members</span><b>{summary.members.join(', ')}</b></p><p><span>Registration fee</span><b>₹{summary.amount}</b></p></div>}<p className="pending-note">Payment verification is pending. The organizers will contact you.</p>
 {communityAvailable&&<section className="community-redirect" aria-labelledby="community-next-heading"><h2 id="community-next-heading">Next: open our WhatsApp community for updates</h2><div className="community-redirect-actions"><a className="button primary" href={communityUrl} target="_blank" rel="noopener noreferrer" onClick={openCommunityLink}>Open WhatsApp community</a>{countdown!==null&&<><p aria-live="polite">Taking you to WhatsApp in {countdown}...</p><button type="button" onClick={openNow}>Open now</button><button type="button" onClick={stopAutoRedirect}>Stay on this page</button></>}</div></section>}
 <div className="receipt-actions">{communityAvailable&&<a className="button primary" href={communityUrl} target="_blank" rel="noopener noreferrer" onClick={openCommunityLink}>Join the WhatsApp community</a>}<button className="button secondary" onClick={()=>window.print()}>Download receipt</button></div><h2>Need help?</h2><ContactLinks/></article></div></main>;
}
export default function Success(){return <Suspense fallback={<main className="wrap">Loading receipt…</main>}><Receipt/></Suspense>}
