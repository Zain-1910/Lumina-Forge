import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getPaymentCheckMode} from './config.ts';
import {amountNumber,evaluatePayment,extractedPaymentSchema,extractPayment,geminiGenerateContentUrl,missingRequiredPaymentKey,normalizeGeminiModel,paymentDecision,shouldAutoApprove} from './paymentCheck.ts';

const expected={amount:399,upiId:'9019660126@ybl',phone:'9019660126',nameKeywords:['NITHIN'],utr:'123456789012',maxAgeDays:3};
const good={is_payment_screenshot:true,payment_status:'success',amount_rupees:399,payee_name:'K S NITHIN',payee_upi_id:null,payee_phone:null,utr_or_ref:null,paid_at:'2026-11-25T10:00:00+05:30',app_name:'PhonePe',looks_edited_or_cropped:false,confidence:0.92};

test('accepts exact fee to expected payee when UTR is not visible',()=>{
  assert.equal(evaluatePayment(good,expected,new Date('2026-11-26T10:00:00+05:30')).status,'match');
});

test('normalizes only explicit rupee formats and compares amounts strictly',()=>{
  for(const value of ['399.00','₹ 399','Rs.399'])assert.equal(evaluatePayment({...good,amount_rupees:value},expected).status,'match',value);
  for(const value of ['60','₹60','60.00','Rs. 60','3990','39'])assert.equal(evaluatePayment({...good,amount_rupees:value},expected).status,'mismatch',value);
  assert.equal(amountNumber('3990'),3990);
  assert.equal(amountNumber('Rs. 60'),60);
  assert.equal(amountNumber('₹60'),60);
});

test('rejects ₹60 whether paid to the expected payee or another person',()=>{
  const correctPayee=evaluatePayment({...good,amount_rupees:'₹60'},expected);
  assert.equal(correctPayee.status,'mismatch');
  assert.ok(correctPayee.reasons.some(reason=>reason.includes('Amount ₹60 found, ₹399 required')));
  const otherPayee=evaluatePayment({...good,amount_rupees:60,payee_name:'Some Other Person'},expected);
  assert.equal(otherPayee.status,'mismatch');
  assert.ok(otherPayee.reasons.some(reason=>reason.includes('Amount ₹60 found, ₹399 required')));
});

test('rejects a wrong explicit UPI ID even if its name contains the expected keyword',()=>{
  assert.equal(evaluatePayment({...good,payee_upi_id:'wrong@upi'},expected).status,'mismatch');
});

test('accepts a matching UPI ID and masked receiver phone',()=>{
  assert.equal(evaluatePayment({...good,payee_upi_id:'9019660126@YBL'},expected).status,'match');
  assert.equal(evaluatePayment({...good,payee_name:null,payee_phone:'******0126'},expected).status,'match');
});

test('wrong payee and failed or pending payments mismatch',()=>{
  assert.equal(evaluatePayment({...good,payee_name:'Nagaraja H T'},expected).status,'mismatch');
  assert.equal(evaluatePayment({...good,payment_status:'failed'},expected).status,'mismatch');
  assert.equal(evaluatePayment({...good,payment_status:'pending'},expected).status,'mismatch');
});

test('a different visible 12 digit reference mismatches; no visible reference is allowed',()=>{
  assert.equal(evaluatePayment({...good,utr_or_ref:'999999999999'},expected).status,'mismatch');
  assert.equal(evaluatePayment({...good,utr_or_ref:null},expected).status,'match');
});

test('missing amount or payee and low confidence are unreadable',()=>{
  assert.equal(evaluatePayment({...good,amount_rupees:null},expected).status,'unreadable');
  assert.equal(evaluatePayment({...good,payee_name:null},expected).status,'unreadable');
  assert.equal(evaluatePayment({...good,amount_rupees:60,confidence:0.65},expected).status,'unreadable');
  assert.equal(evaluatePayment({...good,amount_rupees:60,confidence:0.5},expected).status,'unreadable');
});

test('rejects stale or future payments and flags edited evidence without changing a match',()=>{
  assert.equal(evaluatePayment({...good,paid_at:'2026-11-20T10:00:00+05:30'},expected,new Date('2026-11-26T10:00:00+05:30')).status,'mismatch');
  assert.equal(evaluatePayment({...good,paid_at:'2026-11-26T10:20:00+05:30'},expected,new Date('2026-11-26T10:00:00+05:30')).status,'mismatch');
  const result=evaluatePayment({...good,looks_edited_or_cropped:true},expected);
  assert.equal(result.status,'match');
  assert.deepEqual(result.flags,['possible edit, review manually']);
});

test('validates the extraction shape and accepts currency text for amounts',()=>{
  assert.equal(extractedPaymentSchema.safeParse(good).success,true);
  assert.equal(extractedPaymentSchema.safeParse({...good,amount_rupees:'Rs. 399'}).success,true);
  assert.equal(extractedPaymentSchema.safeParse({...good,unrequested:'value'}).success,false);
});

test('auto approval requires an explicit true setting and a match',()=>{
  assert.equal(shouldAutoApprove('match',undefined),false);
  assert.equal(shouldAutoApprove('match','false'),false);
  assert.equal(shouldAutoApprove('mismatch','true'),false);
  assert.equal(shouldAutoApprove('match','true'),true);
});

test('registration insert relies on the pending default and never inserts approved',async()=>{
  const sql=await readFile(new URL('../../supabase/schema.sql',import.meta.url),'utf8');
  const register=sql.slice(sql.indexOf('create or replace function public.register_team'),sql.indexOf('create or replace function public.update_team_status'));
  const insert=register.match(/insert into public\.teams\s*\(([\s\S]*?)\)\s*values/i);
  assert.ok(insert);
  assert.doesNotMatch(insert[1],/\bpayment_status\b/i);
  assert.match(sql,/payment_status text not null default 'pending'/i);
});

test('block mode requires a configured payment key; off and flag remain explicit modes',()=>{
  assert.equal(missingRequiredPaymentKey('block',false),true);
  assert.equal(missingRequiredPaymentKey('block',true),false);
  assert.equal(missingRequiredPaymentKey('flag',false),false);
  assert.equal(missingRequiredPaymentKey('off',false),false);
});

test('payment check mode defaults safely to block and only explicit modes override it',()=>{
  const old=process.env.PAYMENT_CHECK_MODE;
  try{
    delete process.env.PAYMENT_CHECK_MODE;
    assert.equal(getPaymentCheckMode(),'block');
    process.env.PAYMENT_CHECK_MODE='invalid';
    assert.equal(getPaymentCheckMode(),'block');
    process.env.PAYMENT_CHECK_MODE='off';
    assert.equal(getPaymentCheckMode(),'off');
    process.env.PAYMENT_CHECK_MODE='flag';
    assert.equal(getPaymentCheckMode(),'flag');
  }finally{if(old===undefined)delete process.env.PAYMENT_CHECK_MODE;else process.env.PAYMENT_CHECK_MODE=old;}
});

test('Gemini model names accept known IDs with or without a models/ prefix',()=>{
  for(const model of ['gemini-2.5-flash','gemini-3.8-flash','gemini-flash-latest']){
    assert.equal(normalizeGeminiModel(model),model);
    assert.equal(normalizeGeminiModel(` models/${model} `),model);
    assert.equal(geminiGenerateContentUrl(model),`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
    assert.equal(geminiGenerateContentUrl(`models/${model}`),`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`);
  }
  assert.equal(normalizeGeminiModel('models/models/gemini-2.5-flash'),'gemini-2.5-flash');
  assert.equal(normalizeGeminiModel('models/../bad-model'),'gemini-2.5-flash');
});

test('block mode rejects every result except a verified match',()=>{
  assert.equal(paymentDecision('mismatch','block',1),'reject');
  assert.equal(paymentDecision('unreadable','block',1),'reject');
  assert.equal(paymentDecision('unreadable','block',3),'reject');
  assert.equal(paymentDecision('unavailable','block',1),'reject');
  assert.equal(paymentDecision('skipped','block',1),'reject');
  assert.equal(paymentDecision('match','block',1),'accept');
  assert.equal(paymentDecision('mismatch','flag',1),'accept');
  assert.equal(paymentDecision('unavailable','flag',1),'accept');
  assert.equal(paymentDecision('mismatch','off',1),'accept');
});

test('block mode returns HTTP 422 for ₹60 and accepts the configured ₹399 amount',async()=>{
  const cheap=evaluatePayment({...good,amount_rupees:60},expected);
  const exact=evaluatePayment({...good,amount_rupees:399},expected);
  assert.equal(cheap.status,'mismatch');
  assert.equal(paymentDecision(cheap.status,'block',1),'reject');
  assert.ok(cheap.reasons.some(reason=>reason.includes('Amount ₹60 found, ₹399 required')));
  assert.equal(exact.status,'match');
  assert.equal(paymentDecision(exact.status,'block',1),'accept');
  const route=await readFile(new URL('../app/api/register/confirm/route.ts',import.meta.url),'utf8');
  assert.match(route,/rejectionMessage\(status,details\.reasons,checkError\),reasons:details\.reasons,restart_registration:true\},\{status:422\}/);
});

async function withMockedGemini(fetchMock,run,model='unit-test-flash'){
  const old={key:process.env.GEMINI_API_KEY,mode:process.env.PAYMENT_CHECK_MODE,model:process.env.GEMINI_MODEL,fetch:globalThis.fetch};
  process.env.GEMINI_API_KEY='unit-test-key';process.env.PAYMENT_CHECK_MODE='block';process.env.GEMINI_MODEL=model;globalThis.fetch=fetchMock;
  try{return await run();}
  finally{
    globalThis.fetch=old.fetch;
    for(const [key,value] of [['GEMINI_API_KEY',old.key],['PAYMENT_CHECK_MODE',old.mode],['GEMINI_MODEL',old.model]])if(value===undefined)delete process.env[key];else process.env[key]=value;
  }
}

test('HTTP 404 detail identifies the normalized model without exposing the API key',async()=>withMockedGemini(async url=>{
  assert.equal(String(url),'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
  return new Response('{"error":{"message":"requested with unit-test-key; model missing"}}',{status:404,statusText:'Not Found'});
},async()=>{
  const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-model-http-404-model-detail');
  assert.equal(result.status,'unavailable');
  assert.match(result.error,/^http_404:gemini-2\.5-flash:Not Found:/);
  assert.match(result.error,/model missing/);
  assert.doesNotMatch(result.error,/unit-test-key/);
},' models/gemini-2.5-flash '));

test('valid model JSON is returned for strict payment evaluation',async()=>withMockedGemini(async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(good)}]}}]}),{status:200}),async()=>{
  const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-model-valid');
  assert.equal(result.status,'read');
  if(result.status==='read')assert.equal(evaluatePayment(result.extracted,expected).status,'match');
}));

test('payment extraction sends a trimmed prefixed model as one resource segment',async()=>{
  let requestedUrl='';
  await withMockedGemini(async url=>{requestedUrl=String(url);return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(good)}]}}]}),{status:200});},async()=>{
    const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-prefixed-model');
    assert.equal(result.status,'read');
  },' models/gemini-2.5-flash ');
  assert.equal(requestedUrl,'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
});

test('model HTTP errors become unavailable, never match',async()=>withMockedGemini(async()=>new Response('',{status:429}),async()=>{
  const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-model-http-error');
  assert.equal(result.status,'unavailable');assert.equal(result.error,'http_429:unit-test-flash');
}));

test('malformed model JSON becomes unavailable, never match',async()=>withMockedGemini(async()=>new Response('{bad json',{status:200}),async()=>{
  const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-model-malformed-json');
  assert.equal(result.status,'unavailable');assert.equal(result.error,'invalid_json');
}));

test('model timeouts become unavailable, never match',async()=>withMockedGemini(async()=>{throw new DOMException('timeout','AbortError');},async()=>{
  const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-model-timeout');
  assert.equal(result.status,'unavailable');assert.equal(result.error,'timeout');
}));

test('open circuit breaker reports unavailable without another model request',async()=>withMockedGemini(async()=>{throw new Error('must not call');},async()=>{
  const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-model-circuit-open');
  assert.equal(result.status,'unavailable');assert.equal(result.error,'circuit_open');
}));

test('missing Gemini key skips extraction without network access',async()=>{
  const oldKey=process.env.GEMINI_API_KEY,oldMode=process.env.PAYMENT_CHECK_MODE;
  process.env.GEMINI_API_KEY='';process.env.PAYMENT_CHECK_MODE='block';
  try{const result=await extractPayment(Buffer.from('synthetic fixture bytes'),'image/png','unit-missing-key');assert.equal(result.status,'skipped');assert.equal(result.error,'missing_api_key');}
  finally{if(oldKey===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=oldKey;if(oldMode===undefined)delete process.env.PAYMENT_CHECK_MODE;else process.env.PAYMENT_CHECK_MODE=oldMode;}
});
