'use client';
import dynamic from 'next/dynamic';
import {config,hasCommunityLink} from '@/lib/config';
import type {SlotState} from '@/lib/types';
import Countdown from './Countdown';
import LiveSlotsMeter from './LiveSlotsMeter';
import {useLiveSlots} from './useLiveSlots';
import {content} from '@/lib/content';

const SparksCanvas=dynamic(()=>import('./SparksCanvas'),{ssr:false});
const dateLabel=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const venue=config.venue&&!/^(to be announced|tba)$/i.test(config.venue)?config.venue:undefined;

export default function Hero({initialSlots}:{initialSlots:SlotState}){
  const slots=useLiveSlots(initialSlots);
  const capacityLine=slots.filled===null?'Slot count unavailable right now':`slots: ${slots.filled} registered / ${slots.max}`;
  const statusLine=slots.full?'registrations full':slots.registrationOpen?'registrations open':'registrations closed';
  return <>
    <section className="hero">
      <SparksCanvas/>
      <div className="hero-inner wrap">
        <div className="hero-copy">
          <h1 className="wordmark"><span>LUMINA</span><span className="ember-word">FORGE</span></h1>
          <p className="lead">Inter-College Hackathon</p>
          <p className="hero-pitch">{content.pitch}</p>
          {(config.eventDate||venue)&&<p className="hero-date">{config.eventDate&&<span>{dateLabel(config.eventDate)}</span>}{venue&&<span>{venue}</span>}</p>}
          <div className="hero-actions"><a className="button primary" href="#register">Register your team</a><a className="text-link" href="#about">About the event</a></div>
          {hasCommunityLink()&&<a className="community-link" href={config.whatsapp} target="_blank" rel="noopener noreferrer">Join WhatsApp community</a>}
        </div>
        <aside className="terminal-card" aria-label="Live registration status">
          <div className="terminal-top"><span/><span/><span/><b>lumina-forge / live</b></div>
          <div className="terminal-body" aria-live="polite">
            <p><span className="terminal-prompt">$</span> forge init --team</p>
            <p className="terminal-line terminal-line-two"><span className="terminal-prompt">&gt;</span> {capacityLine}</p>
            {config.deadline&&<p className="terminal-line terminal-line-three"><span className="terminal-prompt">&gt;</span> registration deadline: {dateLabel(config.deadline)}</p>}
            <p className="terminal-line terminal-line-four"><span className="terminal-prompt">&gt;</span> status: <strong>{statusLine}</strong></p>
          </div>
          <div className="terminal-foot"><span>LIVE</span><span>Team capacity</span></div>
        </aside>
      </div>
    </section>
    <section className={'hero-status wrap '+(config.deadline?'':'hero-status-no-deadline')} aria-label={config.deadline?'Live team capacity and registration deadline':'Live team capacity'}>
      {config.deadline&&<div className="countdown-panel"><div className="status-heading"><span>Registration deadline</span><span>{dateLabel(config.deadline)}</span></div><Countdown target={config.deadline}/></div>}
      <LiveSlotsMeter initial={slots}/>
    </section>
  </>;
}
