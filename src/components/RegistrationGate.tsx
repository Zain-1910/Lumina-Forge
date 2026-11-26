'use client';
import {config,hasCommunityLink} from '@/lib/config';
import type {SlotState} from '@/lib/types';
import RegistrationForm from './RegistrationForm';
import ContactLinks from './ContactLinks';
import {useLiveSlots} from './useLiveSlots';

export default function RegistrationGate({initial,qrHash,paymentCheckEnabled}:{initial:SlotState;qrHash:string;paymentCheckEnabled:boolean}){
  const slots=useLiveSlots(initial);
  if(slots.full)return <section id="register" className="wrap section availability-gate"><div className="closed"><h2>Registration is full.</h2><p>All {slots.max} team slots are filled.</p><a className="button primary" href="/full">View event update</a></div></section>;
  if(!slots.registrationOpen)return <section id="register" className="wrap section availability-gate"><div className="closed"><h2>Registration is closed.</h2><p>Contact Lumina Forge Team for event information.</p><ContactLinks/>{hasCommunityLink()&&<a className="button secondary" href={config.whatsapp} target="_blank" rel="noopener noreferrer">Join the WhatsApp community</a>}</div></section>;
  return <RegistrationForm initialSlots={slots} qrHash={qrHash} paymentCheckEnabled={paymentCheckEnabled}/>;
}
