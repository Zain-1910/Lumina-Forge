import 'server-only';
import {supabaseAdmin} from './supabase';
import {getSchemaStatus} from './schemaVersion';

type DeletedUnfinished={team_id:string;screenshot_path:string|null;age_min:number};

/** Runs the narrowly scoped SQL cleanup and removes its corresponding private objects. */
export async function cleanupUnfinishedTeams(){
  const schema=await getSchemaStatus();
  if(schema!=='ok')throw new Error(`Unfinished cleanup disabled because database schema is ${schema}.`);
  const db=supabaseAdmin();
  const {data,error}=await db.rpc('cleanup_unfinished_teams');
  if(error)throw error;
  const deleted=(data||[]) as DeletedUnfinished[];
  const paths=deleted.map(row=>row.screenshot_path).filter((path):path is string=>Boolean(path&&path!=='pending'));
  if(paths.length){
    const {error:storageError}=await db.storage.from('payment-screenshots').remove(paths);
    if(storageError)throw storageError;
  }
  return deleted.length;
}
