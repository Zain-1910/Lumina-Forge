/* eslint-disable @next/next/no-img-element */
'use client';

import {useEffect,useRef,useState} from 'react';
import {useForm,type FieldError} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {normalizeTeamNameKey,registrationSchema,type RegistrationData,type RegistrationInput} from '@/lib/schema';
import type {SlotState} from '@/lib/types';
import {config} from '@/lib/config';
import LiveSlotsMeter from './LiveSlotsMeter';
import MemberFields from './MemberFields';
import PaymentBox from './PaymentBox';

const labels=['College & team','Members','Contact','Payment'];
const stepFields: Array<Array<keyof RegistrationInput>>=[
  ['college_name','team_name'],
  ['members'],
  ['gmail_primary','gmail_secondary','phone_primary','phone_secondary'],
  ['utr'],
];

export default function RegistrationForm({initialSlots,qrHash,paymentCheckEnabled}:{initialSlots:SlotState;qrHash:string;paymentCheckEnabled:boolean}){
  const [step,setStep]=useState(0);
  const [memberIds,setMemberIds]=useState(['leader','member-2']);
  const [memberTouched,setMemberTouched]=useState<Record<string,boolean>>({});
  const nextMemberId=useRef(0);
  const [file,setFile]=useState<File|null>(null);
  const [preview,setPreview]=useState('');
  const [fileError,setFileError]=useState('');
  const [message,setMessage]=useState('');
  const [technicalMessage,setTechnicalMessage]=useState('');
  const [availability,setAvailability]=useState<'available'|'taken'|'error'|''>('');
  const [utrAvailability,setUtrAvailability]=useState<'available'|'taken'|'error'|''>('');
  const [attemptedSteps,setAttemptedSteps]=useState<Record<number,boolean>>({});
  const [busy,setBusy]=useState(false);
  const [retry,setRetry]=useState<{team:string;path:string;url:string;uploadToken:string}|null>(null);
  const [progress,setProgress]=useState(0);
  const [submitError,setSubmitError]=useState('');
  const submitting=useRef(false);

  const {register,handleSubmit,trigger,setValue,getValues,clearErrors,watch,setFocus,formState:{errors,touchedFields,dirtyFields}}=useForm<RegistrationInput,unknown,RegistrationData>({
    resolver:zodResolver(registrationSchema),
    defaultValues:{members:['',''],gmail_secondary:'',phone_secondary:''},
    mode:'onBlur',
  });
  const teamName=register('team_name');
  const utrField=register('utr');
  const watchedTeam=watch('team_name');
  const watchedUtr=watch('utr');
  const watchedMembers=watch('members');
  const watchedCollege=watch('college_name');
  const watchedEmail=watch('gmail_primary');
  const watchedPhone=watch('phone_primary');
  const memberArrayError=errors.members as (FieldError&{root?:FieldError})|undefined;

  useEffect(()=>{
    if(!retry)return;
    const cancelOnExit=()=>navigator.sendBeacon('/api/register/confirm',new Blob([JSON.stringify({team_id:retry.team,upload_token:retry.uploadToken,action:'cancel'})],{type:'application/json'}));
    window.addEventListener('pagehide',cancelOnExit);
    return()=>window.removeEventListener('pagehide',cancelOnExit);
  },[retry]);

  useEffect(()=>{
    const key=normalizeTeamNameKey(watchedTeam||'');
    setAvailability('');
    if(key.length<2)return;
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      try{
        const response=await fetch('/api/check?field=team_name&value='+encodeURIComponent(key),{signal:controller.signal,cache:'no-store'});
        const data=await response.json() as {status?:string};
        if(!controller.signal.aborted)setAvailability(response.ok&&(data.status==='available'||data.status==='taken')?data.status:'error');
      }catch{
        if(!controller.signal.aborted)setAvailability('error');
      }
    },500);
    return()=>{window.clearTimeout(timer);controller.abort();};
  },[watchedTeam]);

  useEffect(()=>{
    const value=watchedUtr||'';
    setUtrAvailability('');
    if(!/^\d{12}$/.test(value))return;
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      try{
        const response=await fetch('/api/check?field=utr&value='+encodeURIComponent(value),{signal:controller.signal,cache:'no-store'});
        const data=await response.json() as {status?:string};
        if(!controller.signal.aborted)setUtrAvailability(response.ok&&(data.status==='available'||data.status==='taken')?data.status:'error');
      }catch{
        if(!controller.signal.aborted)setUtrAvailability('error');
      }
    },500);
    return()=>{window.clearTimeout(timer);controller.abort();};
  },[watchedUtr]);

  const showFieldError=(field:keyof RegistrationInput)=>Boolean(attemptedSteps[step]||touchedFields[field]||dirtyFields[field]);
  const showMemberError=(index:number)=>Boolean(attemptedSteps[1]||memberTouched[memberIds[index]]);

  function updateMember(index:number,value:string){
    const members=[...(getValues('members')||[])];
    members[index]=value;
    setValue('members',members,{shouldDirty:true,shouldValidate:true});
    setMemberTouched(previous=>({...previous,[memberIds[index]]:true}));
  }

  function addMember(){
    if(memberIds.length>=4)return;
    const members=[...(getValues('members')||[]),''];
    setValue('members',members,{shouldDirty:true});
    setMemberIds(previous=>[...previous,'member-extra-'+nextMemberId.current++]);
  }

  function removeMember(index:number){
    if(index<2||index>=memberIds.length)return;
    const members=[...(getValues('members')||[])];
    members.splice(index,1);
    const ids=[...memberIds];
    ids.splice(index,1);
    clearErrors('members');
    setValue('members',members,{shouldDirty:true});
    setMemberIds(ids);
    setMemberTouched(previous=>Object.fromEntries(Object.entries(previous).filter(([id])=>ids.includes(id))));
  }

  function choose(selected?:File){
    if(!selected)return;
    const ext=selected.name.split('.').pop()?.toLowerCase();
    const reject=(reason:string)=>{setFile(null);setPreview('');setFileError(reason);setValue('screenshot',{name:selected.name,type:selected.type,size:selected.size},{shouldValidate:true});};
    if(selected.size>5242880){reject('The screenshot must be 5 MB or smaller.');return;}
    const valid=(['jpg','jpeg'].includes(ext||'')&&selected.type==='image/jpeg')||(ext==='png'&&selected.type==='image/png')||(ext==='webp'&&selected.type==='image/webp');
    if(!valid){reject('Choose a JPG, PNG or WEBP screenshot.');return;}
    setFileError('');
    setFile(selected);
    setValue('screenshot',{name:selected.name,type:selected.type,size:selected.size},{shouldValidate:true});
    setPreview(URL.createObjectURL(selected));
    setMessage('');
    setTechnicalMessage('');
  }

  async function upload(url:string,path:string,team:string,uploadToken:string){
    void path;
    if(!file)throw new Error('Select the payment screenshot again to retry.');
    await new Promise<void>((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      xhr.open('PUT',url);
      xhr.setRequestHeader('x-upsert','false');
      xhr.upload.onprogress=event=>{if(event.lengthComputable)setProgress(Math.round(event.loaded/event.total*100));};
      xhr.onload=()=>{
        if(xhr.status>=200&&xhr.status<300){resolve();return;}
        const detail=xhr.responseText||'(empty response body)';
        let friendly='';
        if(xhr.status===413||/file.{0,12}(too large|large than|size limit)|payload too large/i.test(detail))friendly='File too large.';
        else if(xhr.status===415||/mime|content.?type|unsupported file|invalid file type/i.test(detail))friendly='Wrong file type.';
        else friendly=`Server rejected the upload (status ${xhr.status}).`;
        const failure=new Error(friendly) as Error&{technical?:string};
        failure.technical=`HTTP ${xhr.status}; response: ${detail}`;
        reject(failure);
      };
      xhr.onerror=()=>{const failure=new Error('Network error while uploading the screenshot.') as Error&{technical?:string};failure.technical=`XHR network error; status ${xhr.status}; response: ${xhr.responseText||'(unavailable; check browser console for CORS or network details)'}`;reject(failure);};
      const form=new FormData();
      form.append('cacheControl','3600');
      form.append('',file);
      xhr.send(form);
    });
    let confirmation:Response;
    try{confirmation=await fetch('/api/register/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team_id:team,upload_token:uploadToken})});}
    catch{const failure=new Error('Network error while confirming the screenshot.') as Error&{technical?:string};failure.technical='The confirmation request could not reach this server.';throw failure;}
    if(!confirmation.ok){const body=await confirmation.json() as {error?:string;debug?:string;reasons?:string[];restart_registration?:boolean};const failure=new Error([body.error,...(body.reasons||[])].filter(Boolean).join(' ' )||'Could not confirm screenshot.') as Error&{technical?:string;restartRegistration?:boolean};failure.technical=body.debug||`Confirmation HTTP ${confirmation.status}`;failure.restartRegistration=body.restart_registration;throw failure;}
    window.dispatchEvent(new Event('lumina:slots-refresh'));
    window.location.href='/success?team='+encodeURIComponent(team);
  }

  const submit=handleSubmit(async data=>{
    if(submitting.current)return;
    submitting.current=true;
    setBusy(true);
    setMessage('');
    setTechnicalMessage('');
    setSubmitError('');
    let uploadInfo=retry;
    try{
      if(!uploadInfo){
        const response=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
        const body=await response.json() as {error?:string;team_id?:string;uploadPath?:string;signedUrl?:string;upload_token?:string;debug?:string};
        if(body.error==='REGISTRATION_FULL'){window.location.href='/full';return;}
        if(body.error==='REGISTRATION_CLOSED')throw new Error('Registration is closed.');
        if(body.team_id)uploadInfo={team:body.team_id,path:body.uploadPath||'',url:body.signedUrl||'',uploadToken:body.upload_token||''};
        if(!response.ok&&!uploadInfo){const failure=new Error(body.error||'Please check your details.') as Error&{technical?:string};failure.technical=body.debug||`Registration HTTP ${response.status}`;throw failure;}
        if(!uploadInfo)throw new Error(body.error||'Registration could not be completed.');
        setRetry(uploadInfo);
      }
      if(retry||!uploadInfo.url){
        const fresh=await fetch('/api/register/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team_id:uploadInfo.team,upload_token:uploadInfo.uploadToken,action:'retry'})});
        const body=await fresh.json();
        if(!fresh.ok){const failure=new Error(body.error||'Could not create a fresh upload link.') as Error&{technical?:string};failure.technical=body.debug||`Retry link HTTP ${fresh.status}`;throw failure;}
        uploadInfo={...uploadInfo,team:body.team_id,path:body.uploadPath,url:body.signedUrl};
      }
      setRetry(uploadInfo);
      sessionStorage.setItem('lumina-receipt',JSON.stringify({team:data.team_name,college:data.college_name,members:data.members,leader:data.members[0],email:data.gmail_primary,phone:data.phone_primary,amount:config.fee}));
      setMessage('Uploading screenshot');
      await upload(uploadInfo.url,uploadInfo.path,uploadInfo.team,uploadInfo.uploadToken);
    }catch(error){
      const failure=error as Error&{technical?:string;restartRegistration?:boolean};
      if(failure.restartRegistration){setRetry(null);window.dispatchEvent(new Event('lumina:slots-refresh'));}
      setMessage(error instanceof Error?error.message:'Registration could not be completed.');
      setTechnicalMessage(failure.technical||'');
      if(uploadInfo&&!failure.restartRegistration)setRetry(uploadInfo);
    }finally{
      setBusy(false);
      submitting.current=false;
    }
  },invalid=>{
    setAttemptedSteps({0:true,1:true,2:true,3:true});
    for(const field of ['college_name','team_name','gmail_primary','gmail_secondary','phone_primary','phone_secondary','utr'] as const)setValue(field,getValues(field),{shouldTouch:true});
    setValue('screenshot',getValues('screenshot')||{name:'',type:'',size:0},{shouldTouch:true});
    setValue('members',getValues('members'),{shouldTouch:true});
    const fields=Object.keys(invalid);
    const first=fields[0]||'';
    const stepFor=(field:string)=>field==='members'||field.startsWith('members.')?1:['gmail_primary','gmail_secondary','phone_primary','phone_secondary'].includes(field)?2:['utr','screenshot'].includes(field)?3:0;
    const targetStep=stepFor(first);
    const labelFor=(field:string)=>field==='members'||field.startsWith('members.')?'Members':field==='screenshot'?'Screenshot':field==='utr'?'UTR':field==='college_name'?'College name':field==='team_name'?'Team name':field==='gmail_primary'?'Primary email':field==='gmail_secondary'?'Secondary email':field==='phone_primary'?'Primary phone':field==='phone_secondary'?'Secondary phone':field;
    setSubmitError(`Please fix: ${Array.from(new Set(fields.map(field=>`${labelFor(field)} (step ${stepFor(field)+1})`))).join(', ')}`);
    setStep(targetStep);
    window.setTimeout(()=>{
      if(first==='members')setFocus('members.0');
      else if(first.startsWith('members.'))setFocus(first as `members.${number}`);
      else if(['college_name','team_name','gmail_primary','gmail_secondary','phone_primary','phone_secondary','utr'].includes(first))setFocus(first as keyof RegistrationInput);
      else if(first==='screenshot')document.querySelector<HTMLInputElement>('.paymentfields input[type="file"]')?.focus();
    },0);
  });

  async function cancelRegistration(){
    if(!retry||busy)return;
    setBusy(true);
    try{
      const response=await fetch('/api/register/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team_id:retry.team,upload_token:retry.uploadToken,action:'cancel'})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Could not cancel this registration.');
      setRetry(null);setMessage('Registration cancelled. You can start over.');setTechnicalMessage('');setProgress(0);
    }catch(error){setMessage(error instanceof Error?error.message:'Could not cancel this registration.');}
    finally{setBusy(false);}
  }

  async function next(){
    setAttemptedSteps(previous=>({...previous,[step]:true}));
    if(await trigger(stepFields[step],{shouldFocus:true}))setStep(Math.min(3,step+1));
  }

  return <section id="register" className="wrap registration section">
    {initialSlots.error?.includes('schema')&&<p className="schema-warning" role="alert">Database schema is out of date. Open Supabase &gt; SQL Editor, run the full supabase/schema.sql, then reload.</p>}
    {process.env.NODE_ENV!=='production'&&initialSlots.error&&<p className="slot-dev-error" role="alert">{initialSlots.error}</p>}
    <LiveSlotsMeter initial={initialSlots} compact/>
    <div className="section-head"><h2>Register your team</h2><p>Four short steps to submit one team registration.</p></div>
    <div className="stepper">{labels.map((label,index)=><button type="button" onClick={()=>index<step&&setStep(index)} className={index===step?'active':index<step?'done':''} key={label}><span>{index+1}</span>{label}</button>)}</div>
    <div className="progress"><i style={{width:((step+1)*25)+'%'}}/></div>
    <form className="glass formcard" noValidate onSubmit={submit}>
      {step===0&&<div className="fieldgrid">
        <div className="field"><label>College name</label><input {...register('college_name')} placeholder="Your college"/>{showFieldError('college_name')&&errors.college_name&&<small className="error">{errors.college_name.message}</small>}</div>
        <div className="field"><label>Team name</label><div className="availability" aria-live="polite"><input {...teamName} placeholder="Give your team a name"/>{availability==='available'&&<b className="good">Name available</b>}{availability==='taken'&&<b className="error">This team name is already registered. Please choose another.</b>}{availability==='error'&&<small className="check-note">Could not check name right now, it will be verified when you submit.</small>}</div>{showFieldError('team_name')&&errors.team_name&&<small className="error">{errors.team_name.message}</small>}</div>
      </div>}
      {step===1&&<MemberFields register={register} errors={errors} memberIds={memberIds} values={watchedMembers||[]} arrayError={memberArrayError?.root?.message||memberArrayError?.message} showError={showMemberError} onChange={updateMember} onBlur={index=>setMemberTouched(previous=>({...previous,[memberIds[index]]:true}))} onAdd={addMember} onRemove={removeMember}/>}
      {step===2&&<div className="fieldgrid">
        <div className="field"><label>Team leader Gmail</label><input type="email" {...register('gmail_primary')} placeholder="name@gmail.com"/>{showFieldError('gmail_primary')&&errors.gmail_primary&&<small className="error">{errors.gmail_primary.message}</small>}</div>
        <div className="field"><label>Secondary email <em>optional</em></label><input type="email" {...register('gmail_secondary')} placeholder="member@email.com"/>{showFieldError('gmail_secondary')&&errors.gmail_secondary&&<small className="error">{errors.gmail_secondary.message}</small>}</div>
        <div className="field"><label>Primary phone</label><input inputMode="tel" {...register('phone_primary')} placeholder="10-digit mobile number"/>{showFieldError('phone_primary')&&errors.phone_primary&&<small className="error">{errors.phone_primary.message}</small>}</div>
        <div className="field"><label>Secondary phone <em>optional</em></label><input inputMode="tel" {...register('phone_secondary')} placeholder="10-digit mobile number"/>{showFieldError('phone_secondary')&&errors.phone_secondary&&<small className="error">{errors.phone_secondary.message}</small>}</div>
      </div>}
      {step===3&&<>
        <PaymentBox qrHash={qrHash}/>
        {process.env.NODE_ENV!=='production'&&!paymentCheckEnabled&&<p className="payment-check-off" role="status">Automatic payment check is off</p>}
        <p className="payment-check-note">Automatic payment checking is a first filter, not proof of payment. Admins verify the UTR and ₹{config.fee} against the receiving account&apos;s UPI or bank history before approval.</p>
        <div className="fieldgrid paymentfields">
          <div className="field"><label>UPI transaction ID (UTR)</label><input inputMode="numeric" autoComplete="off" maxLength={12} {...utrField} onChange={event=>{event.target.value=event.target.value.replace(/\D/g,'').slice(0,12);void utrField.onChange(event);}} onPaste={event=>{event.preventDefault();const digits=event.clipboardData.getData('text').replace(/\D/g,'').slice(0,12);setValue('utr',digits,{shouldDirty:true,shouldValidate:true});}} placeholder="12 digit number"/><small>12-digit number from your UPI app&apos;s payment details</small>{utrAvailability==='taken'&&<small className="error">This UTR has already been used.</small>}{utrAvailability==='error'&&<small className="check-note">Could not check UTR right now, it will be verified when you submit.</small>}{showFieldError('utr')&&errors.utr&&<small className="error">{errors.utr.message}</small>}</div>
          <div className="field"><label>Payment screenshot</label><label className="dropzone" onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();choose(event.dataTransfer.files[0]);}}><input {...register('screenshot')} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={event=>choose(event.target.files?.[0])}/>{preview?<img src={preview} alt="Screenshot preview"/>:<span className="upload-prompt">Drop an image here or <b className="choose-file">Choose file</b><small>JPG, PNG or WEBP. Maximum 5 MB.</small></span>}</label>{file&&<small>{file.name} | {(file.size/1024/1024).toFixed(2)} MB</small>}{fileError&&<small className="error">{fileError}</small>}{!fileError&&showFieldError('screenshot')&&errors.screenshot&&<small className="error">{errors.screenshot.message as string}</small>}</div>
        </div>
        <div className="review"><b>Review before submitting</b><p><strong>{watchedTeam||'Team name'}</strong>, {watchedCollege||'College'}, {memberIds.length} member(s)</p><p>Leader: {watchedMembers?.[0]||'Not entered'}, {watchedEmail||'Not entered'}, {watchedPhone||'Not entered'}</p><p>UTR: {watchedUtr||'Not entered'}, Registration fee: ₹{config.fee}</p></div>
      </>}
      {submitError&&<p className="error" role="alert">{submitError}</p>}
      <div className="formactions">{step>0&&<button type="button" className="button secondary" onClick={()=>setStep(step-1)}>Back</button>}{step<3?<button type="button" className="button primary" onClick={()=>void next()}>Continue</button>:<button type="submit" className="button primary" disabled={busy}>{busy?'Submitting...':'Submit registration'}</button>}</div>
      {busy&&<div className="progress"><i style={{width:progress+'%'}}/></div>}
      {message&&<div className="upload-error-area"><p className="upload-message" role="alert">{message}</p>{process.env.NODE_ENV!=='production'&&technicalMessage&&<small className="upload-debug">{technicalMessage}</small>}{retry&&<div className="upload-actions"><button type="button" className="textbutton" disabled={busy} onClick={()=>submit()}>{/does not match|already used|already checked/i.test(message)?'Upload a different screenshot':'Retry upload'}</button><button type="button" className="textbutton" disabled={busy} onClick={()=>void cancelRegistration()}>Cancel and start over</button></div>}</div>}
    </form>
  </section>;
}
