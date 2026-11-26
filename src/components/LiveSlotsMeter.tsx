'use client';
import type {SlotState} from '@/lib/types';
import {useLiveSlots} from './useLiveSlots';

function label(slots:SlotState){
  if(slots.filled===null)return 'Slot count unavailable right now';
  const team=slots.filled===1?'team':'teams';
  if(slots.full)return `${slots.filled} ${team} registered · All ${slots.max} slots filled`;
  if(slots.open!==null&&slots.open<6)return `${slots.filled} ${team} registered · Only ${slots.open} ${slots.open===1?'slot':'slots'} left`;
  const open=slots.open??0;
  return `${slots.filled} ${team} registered · ${open} slots open`;
}

export default function LiveSlotsMeter({initial,compact=false}:{initial:SlotState;compact?:boolean}){
  const slots=useLiveSlots(initial);
  const countLabel=label(slots);
  return <div className={'live-slots '+(compact?'live-slots-compact':'')} aria-live="polite">
    <div className="live-slots-copy">
      {slots.filled!==null&&<strong>{countLabel}</strong>}
      {slots.filled!==null&&<span>{slots.full?'Registration full':slots.registrationOpen?'Registration open':'Registration closed'}</span>}
    </div>
    {slots.filled===null?<small className="slot-unavailable">Slot count unavailable right now</small>:<div className="slot-segments" style={{'--slot-count':slots.max} as React.CSSProperties} role="progressbar" aria-label={countLabel} aria-valuemin={0} aria-valuemax={slots.max} aria-valuenow={Math.min(slots.filled,slots.max)}>
      {Array.from({length:slots.max},(_,i)=><span className={i<slots.filled!?'filled':''} key={i}/>)}</div>}
  </div>;
}
