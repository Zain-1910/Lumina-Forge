'use client';
import {useEffect,useRef} from 'react';

type Spark={x:number;y:number;speed:number;radius:number;alpha:number;drift:number};
export default function SparksCanvas(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,context=canvas?.getContext('2d');
  if(!canvas||!context)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const small=window.matchMedia('(max-width: 599px)');
  if(reduced.matches||small.matches)return;
  let frame=0,width=0,height=0;
  const sparks:Spark[]=Array.from({length:36},()=>({x:Math.random(),y:Math.random(),speed:.00018+Math.random()*.0003,radius:.7+Math.random()*1.6,alpha:.12+Math.random()*.25,drift:(Math.random()-.5)*.00013}));
  const resize=()=>{const rect=canvas.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,2);width=rect.width;height=rect.height;canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);context.setTransform(ratio,0,0,ratio,0,0);};
  const draw=()=>{if(document.visibilityState!=='visible')return;context.clearRect(0,0,width,height);for(const p of sparks){p.y-=p.speed*height;p.x+=p.drift*width;if(p.y<0){p.y=1;p.x=Math.random();}if(p.x<0)p.x=1;if(p.x>1)p.x=0;context.beginPath();context.fillStyle='rgba(255,154,60,'+p.alpha+')';context.arc(p.x*width,p.y*height,p.radius,0,Math.PI*2);context.fill();}frame=window.requestAnimationFrame(draw);};
  const stop=()=>window.cancelAnimationFrame(frame),start=()=>{stop();if(document.visibilityState==='visible'&&!reduced.matches&&!small.matches)frame=window.requestAnimationFrame(draw);};
  resize();start();window.addEventListener('resize',resize);document.addEventListener('visibilitychange',start);reduced.addEventListener('change',start);small.addEventListener('change',start);
  return()=>{stop();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',start);reduced.removeEventListener('change',start);small.removeEventListener('change',start);};
 },[]);
 return <canvas ref={ref} className="hero-sparks" aria-hidden="true"/>;
}
