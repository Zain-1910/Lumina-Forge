import {NextResponse} from 'next/server';import {supabaseAdmin} from '@/lib/supabase';
type Context={params:{id:string}};
export async function PATCH(req:Request,{params}:Context){try{const b=await req.json();if(!['pending','approved','rejected'].includes(b.payment_status)||typeof b.admin_note!=='string')return NextResponse.json({error:'Invalid update.'},{status:400});if(b.payment_status==='rejected'&&!b.admin_note.trim())return NextResponse.json({error:'A note is required before freeing a slot.'},{status:400});const {error}=await supabaseAdmin().rpc('update_team_status',{p_id:params.id,p_status:b.payment_status,p_note:b.admin_note.slice(0,1000)});if(error){if(error.message.includes('SLOT_UNAVAILABLE'))return NextResponse.json({error:'SLOT_UNAVAILABLE: no open slot is available. Increase total slots or delete another team before restoring.'},{status:409});if(error.message.includes('TEAM_NOT_FOUND'))return NextResponse.json({error:'Team not found.'},{status:404});if(error.message.includes('MISSING_NOTE'))return NextResponse.json({error:'A note is required before freeing a slot.'},{status:400});throw error;}return NextResponse.json({ok:true});}catch(e){console.error(e);return NextResponse.json({error:'Could not update team.'},{status:500});}}

export async function DELETE(_req:Request,{params}:Context){
  const db=supabaseAdmin();
  try{
    const {data:team,error:readError}=await db.from('teams').select('screenshot_path').eq('id',params.id).single();
    if(readError||!team)return NextResponse.json({error:'Team not found.'},{status:404});
    if(team.screenshot_path&&team.screenshot_path!=='pending'){
      const {error:storageError}=await db.storage.from('payment-screenshots').remove([team.screenshot_path]);
      if(storageError)throw storageError;
    }
    const {error:deleteError}=await db.from('teams').delete().eq('id',params.id);
    if(deleteError)throw deleteError;
    return NextResponse.json({ok:true});
  }catch(error){
    console.error('Permanent team deletion failed',error);
    return NextResponse.json({error:'Could not delete the team and its screenshot.'},{status:500});
  }
}
