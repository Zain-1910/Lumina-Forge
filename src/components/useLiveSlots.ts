'use client';
import {useEffect,useState} from 'react';
import type {SlotState} from '@/lib/types';

function isSlotState(value:unknown):value is SlotState{
  if(!value||typeof value!=='object')return false;
  const state=value as Partial<SlotState>;
  const validShape=Number.isInteger(state.max)&&Number(state.max)>=1&&Number(state.max)<=500&&typeof state.full==='boolean'&&typeof state.registrationOpen==='boolean'&&(state.error===undefined||typeof state.error==='string');
  if(!validShape)return false;
  if(state.filled===null)return state.open===null&&!state.full;
  if(!Number.isInteger(state.filled)||Number(state.filled)<0||!Number.isInteger(state.open))return false;
  return state.open===Math.max(0,Number(state.max)-Number(state.filled))&&state.full===(Number(state.filled)>=Number(state.max));
}

export function useLiveSlots(initial:SlotState){
  const [slots,setSlots]=useState<SlotState>(initial);
  useEffect(()=>{
    let active=true;
    const refresh=async()=>{
      try{
        const response=await fetch('/api/slots',{cache:'no-store'});
        if(!response.ok)throw new Error('Slots are unavailable');
        const current:unknown=await response.json();
        if(active&&isSlotState(current))setSlots(previous=>current.filled===null&&previous.filled!==null?previous:current);
      }catch{/* Keep the last confirmed count visible during a temporary network error. */}
    };
    const visible=()=>{if(document.visibilityState==='visible')void refresh();};
    void refresh();
    const timer=window.setInterval(()=>void refresh(),30_000);
    document.addEventListener('visibilitychange',visible);
    return()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
  },[]);
  return slots;
}
