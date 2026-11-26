import {content} from '@/lib/content';

function OptionalList({title,items,id}:{title:string;items:{title?:string;description?:string;time?:string}[];id:string}){
  if(items.length===0)return null;
  return <section className="editorial-row optional-section section" id={id}><div className="editorial-title"><h2>{title}</h2></div><div className="optional-list">{items.map((item,index)=><article className="optional-row" key={`${item.title||item.time}-${index}`}><span className="mono-index">{String(index+1).padStart(2,'0')}</span><div>{item.time&&<b>{item.time}</b>}{item.title&&<h3>{item.title}</h3>}{item.description&&<p>{item.description}</p>}</div></article>)}</div></section>;
}

export default function InfoSections(){
  return <div className="wrap info">
    <div className="marquee" aria-label={content.marquee}><div className="marquee-track"><span>{content.marquee}</span><span aria-hidden="true">{content.marquee}</span></div></div>
    <section className="editorial-row about-row" id="about"><div className="editorial-title"><h2>About the event</h2></div><div className="editorial-copy"><p>{content.about}</p></div></section>
    <OptionalList title="Tracks" items={content.tracks} id="tracks"/>
    <OptionalList title="Timeline" items={content.timeline} id="timeline"/>
    <OptionalList title="Schedule" items={content.schedule} id="schedule"/>
    {content.rules.length>0&&<section className="editorial-row rules-row" id="rules"><div className="editorial-title"><h2>Registration rules</h2></div><div className="rules-card"><div className="rules-card-title"><span>REGISTRATION</span></div><ol className="rules-list">{content.rules.map((rule,index)=><li key={rule}><span>{String(index+1).padStart(2,'0')}</span><p>{rule}</p></li>)}</ol></div></section>}
  </div>;
}
