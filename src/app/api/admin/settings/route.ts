import {NextResponse} from 'next/server';
import {supabaseAdmin} from '@/lib/supabase';
import {readRegistrationSettings,readSlotState} from '@/lib/slots';

export const dynamic='force-dynamic';

export async function GET(){
  try{
    const [settings,slots]=await Promise.all([readRegistrationSettings(),readSlotState()]);
    return NextResponse.json({max_teams:settings.max_teams,registration_open:settings.registration_open,slots},{headers:{'Cache-Control':'no-store'}});
  }catch(error){
    console.error('Admin settings read failed',error);
    return NextResponse.json({error:'Could not load registration settings.'},{status:500});
  }
}

export async function PATCH(req:Request){
  try{
    const body=await req.json() as {max_teams?:unknown;registration_open?:unknown};
    const current=await readRegistrationSettings();
    const max=body.max_teams===undefined?current.max_teams:Number(body.max_teams);
    const open=body.registration_open===undefined?current.registration_open:body.registration_open;
    if(!Number.isInteger(max)||max<1||max>500||typeof open!=='boolean'){
      return NextResponse.json({error:'Total slots must be an integer from 1 to 500.'},{status:400});
    }
    const {error}=await supabaseAdmin().rpc('update_app_settings',{p_max_teams:max,p_registration_open:open});
    if(error)throw error;
    const [settings,slots]=await Promise.all([readRegistrationSettings(),readSlotState()]);
    return NextResponse.json({max_teams:settings.max_teams,registration_open:settings.registration_open,slots},{headers:{'Cache-Control':'no-store'}});
  }catch(error){
    console.error('Admin settings update failed',error);
    return NextResponse.json({error:'Could not save registration settings.'},{status:500});
  }
}
