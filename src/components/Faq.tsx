'use client';
import {useState} from 'react';
import {content} from '@/lib/content';
import ContactLinks from './ContactLinks';

export default function Faq(){
  const [open,setOpen]=useState<number|null>(0);
  return <section className="wrap faq-section section" id="faq"><div className="faq-heading"><p className="section-index">A few useful details</p><h2>Questions, answered.</h2></div><div className="faq-list">{content.faq.map((x,i)=><div className="faq" key={x.q}><button aria-expanded={open===i} onClick={()=>setOpen(open===i?null:i)}><span className="faq-question">{x.q}</span><span aria-hidden="true">{open===i?'-':'+'}</span></button>{open===i&&(x.q==='Need help?'?<><p>Call or WhatsApp +91 63625 77739</p><ContactLinks/></>:<p>{x.a}</p>)}</div>)}</div></section>;
}
