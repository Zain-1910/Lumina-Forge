import Hero from '@/components/Hero';
import InfoSections from '@/components/InfoSections';
import RegistrationGate from '@/components/RegistrationGate';
import Faq from '@/components/Faq';
import ContactLinks from '@/components/ContactLinks';
import {config,hasCommunityLink} from '@/lib/config';
import {getSlotInfo} from '@/lib/slots';
import type {SlotState} from '@/lib/types';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import SiteHeader from '@/components/SiteHeader';

export const dynamic='force-dynamic';

export default async function Home(){
  const initialSlots:SlotState=await getSlotInfo();
  const qr=await readFile(`${process.cwd()}/public/UPI_QR.jpeg`);
  const qrHash=createHash('sha256').update(qr).digest('hex').slice(0,12);
  const paymentMode=(process.env.PAYMENT_CHECK_MODE||'block').trim().toLowerCase();
  const paymentCheckEnabled=Boolean(process.env.GEMINI_API_KEY?.trim())&&['block','flag'].includes(paymentMode);
  return <main className="public-site">
    <SiteHeader register />
    <Hero initialSlots={initialSlots}/><InfoSections/><RegistrationGate initial={initialSlots} qrHash={qrHash} paymentCheckEnabled={paymentCheckEnabled}/><Faq/>
    <footer className="footer"><div className="footer-inner wrap">
      <div><a className="footer-brand" href="#">Lumina Forge</a><p>Inter-College Hackathon</p></div>
      <div><p className="footer-label">Contact</p><ContactLinks/></div>
      {hasCommunityLink()&&<div><p className="footer-label">Community</p><a className="community-button" href={config.whatsapp} target="_blank" rel="noopener noreferrer">Join the WhatsApp community</a></div>}
    </div><div className="footer-bottom wrap"><span>Lumina Forge</span><span>Teams of 2 to 4</span></div></footer>
  </main>;
}
