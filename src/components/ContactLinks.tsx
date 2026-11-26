import {content} from '@/lib/content';

export default function ContactLinks({className=''}:{className?:string}){
  const contact=content.contacts[0];
  return <div className={'contact-links '+className}>
    <strong>{contact.name}</strong>
    <a href={'mailto:'+contact.email}>{contact.email}</a>
    <a href={contact.tel}>{contact.phoneDisplay}</a>
    <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
  </div>;
}
