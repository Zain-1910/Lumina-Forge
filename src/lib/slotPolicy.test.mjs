import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {isExpiredUnfinished,isFilledSlot} from './slotPolicy.ts';

const now=Date.parse('2026-11-26T12:00:00Z');
const row=(payment_status,screenshot_uploaded,ageMinutes)=>({payment_status,screenshot_uploaded,created_at:new Date(now-ageMinutes*60_000).toISOString()});

test('finished pending rows remain filled and cannot be cleanup candidates when old',()=>{
  const finished=row('pending',true,120);
  assert.equal(isExpiredUnfinished(finished,now),false);
  assert.equal(isFilledSlot(finished,now),true);
});

test('unfinished pending rows older than 30 minutes are excluded and eligible for cleanup',()=>{
  const expired=row('pending',false,45);
  assert.equal(isExpiredUnfinished(expired,now),true);
  assert.equal(isFilledSlot(expired,now),false);
});

test('unfinished pending rows younger than 30 minutes remain filled and survive cleanup',()=>{
  const fresh=row('pending',false,5);
  assert.equal(isExpiredUnfinished(fresh,now),false);
  assert.equal(isFilledSlot(fresh,now),true);
});

test('approved and rejected rows are never cleanup candidates',()=>{
  const approved=row('approved',false,120),rejected=row('rejected',false,120);
  assert.equal(isExpiredUnfinished(approved,now),false);
  assert.equal(isExpiredUnfinished(rejected,now),false);
  assert.equal(isFilledSlot(approved,now),true);
  assert.equal(isFilledSlot(rejected,now),false);
});

test('SQL cleanup is restricted and get_slot_info is a stable pure read',async()=>{
  const sql=await readFile(new URL('../../supabase/schema.sql',import.meta.url),'utf8');
  const cleanup=sql.slice(sql.indexOf('create function public.cleanup_unfinished_teams()'),sql.indexOf('create or replace function public.register_team'));
  assert.match(cleanup,/payment_status\s*=\s*'pending'/i);
  assert.match(cleanup,/screenshot_uploaded\s*=\s*false/i);
  assert.match(cleanup,/created_at\s*<\s*now\(\)\s*-\s*interval\s+'30 minutes'/i);
  assert.match(cleanup,/raise\s+log\s+'\[cleanup\] deleted team=% reason=unfinished age_min=%'/i);
  const slotInfo=sql.slice(sql.indexOf('create function public.get_slot_info()'),sql.indexOf('revoke all on function public.get_slot_info'));
  assert.match(slotInfo,/language sql\s+stable/i);
  assert.doesNotMatch(slotInfo,/\b(?:delete|insert|update|perform)\b/i);
  assert.match(slotInfo,/not\s*\(payment_status\s*=\s*'pending'\s+and screenshot_uploaded\s*=\s*false\s+and created_at\s*<\s*now\(\)\s*-\s*interval\s+'30 minutes'\)/i);
});
