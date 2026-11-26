import {config,hasCommunityLink} from '@/lib/config';
import ContactLinks from '@/components/ContactLinks';
import SiteHeader from '@/components/SiteHeader';
import './full.css';

export default function FullPage(){return <main className="full-page"><SiteHeader/><section className="full-card"><p className="full-label">Registration update</p><h1>Registration is full.</h1><p>All team slots are filled. Contact Lumina Forge Team for event information.</p><ContactLinks/><div className="full-actions">{hasCommunityLink()&&<a className="button primary" href={config.whatsapp} target="_blank" rel="noopener noreferrer">Join the WhatsApp community</a>}<a className="button secondary" href="/">Back to home</a></div></section></main>}
