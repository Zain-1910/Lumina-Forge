'use client';

import type {FieldErrors,UseFormRegister} from 'react-hook-form';
import type {RegistrationInput} from '@/lib/schema';

export default function MemberFields({register,errors,memberIds,values,arrayError,showError,onChange,onBlur,onAdd,onRemove}:{
  register:UseFormRegister<RegistrationInput>;
  errors:FieldErrors<RegistrationInput>;
  memberIds:string[];
  values:string[];
  arrayError?:string;
  showError:(index:number)=>boolean;
  onChange:(index:number,value:string)=>void;
  onBlur:(index:number)=>void;
  onAdd:()=>void;
  onRemove:(index:number)=>void;
}){
  return <div className="fieldgrid member-fields">
    {memberIds.map((memberId,index)=>{
      const registration=register(('members.'+index) as 'members.0'|'members.1'|'members.2'|'members.3');
      return <div className="field" key={memberId}>
        <label htmlFor={'member-'+memberId}>{index===0?'Team Leader':'Member '+(index+1)} {index<2&&<em>Required</em>}</label>
        <div className="memberrow">
          <input id={'member-'+memberId} {...registration} value={values[index]||''} onChange={event=>{void registration.onChange(event);onChange(index,event.target.value);}} onBlur={event=>{void registration.onBlur(event);onBlur(index);}} placeholder="Full name"/>
          {index>=2&&<button type="button" className="remove" onClick={()=>onRemove(index)}>Remove</button>}
        </div>
        {showError(index)&&errors.members?.[index]&&<small className="error">{errors.members[index]?.message}</small>}
      </div>;
    })}
    {arrayError&&(showError(0)||showError(1))&&<small className="error member-array-error">{arrayError}</small>}
    {memberIds.length<4&&<button type="button" className="textbutton add-member" onClick={onAdd}>Add member</button>}
  </div>;
}
