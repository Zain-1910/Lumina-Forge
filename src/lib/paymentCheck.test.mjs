import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePayment,extractedPaymentSchema,extractPayment} from './paymentCheck.ts';

const expected={amount:399,upiId:'9019660126@ybl',phone:'9019660126',nameKeywords:['NITHIN'],utr:'123456789012',maxAgeDays:3};
const good={is_payment_screenshot:true,payment_status:'success',amount_rupees:399,payee_name:'K S NITHIN',payee_upi_id:null,payee_phone:null,utr_or_ref:null,paid_at:'2026-11-25T10:00:00+05:30',app_name:'PhonePe',looks_edited_or_cropped:false,confidence:0.92};

test('accepts a completed payment when payee name matches and screenshot omits the UTR',()=>{
  assert.equal(evaluatePayment(good,expected,new Date('2026-11-26T10:00:00+05:30')).status,'match');
});

test('accepts an exact UPI ID match even when app name order differs',()=>{
  const payment={...good,payee_name:'Nithin K S',payee_upi_id:'9019660126@YBL'};
  assert.equal(evaluatePayment(payment,expected).status,'match');
});

test('normalizes currency and decimal formatting before amount comparison',()=>{
  assert.equal(evaluatePayment({...good,amount_rupees:'₹399.00'},expected).status,'match');
});

test('accepts masked receiver phone when its visible last four digits match',()=>{
  const payment={...good,payee_name:null,payee_phone:'******0126'};
  assert.equal(evaluatePayment(payment,expected).status,'match');
});

test('flags a wrong amount as mismatch at high confidence',()=>{
  const result=evaluatePayment({...good,amount_rupees:60},expected);
  assert.equal(result.status,'mismatch');
  assert.match(result.reasons.join(' '),/₹60 found, ₹399 required/);
});

test('flags an unrelated payee and a non-payment image at high confidence',()=>{
  assert.equal(evaluatePayment({...good,payee_name:'Nagaraja H T'},expected).status,'mismatch');
  assert.equal(evaluatePayment({...good,is_payment_screenshot:false},expected).status,'mismatch');
  const fake=evaluatePayment({...good,amount_rupees:60,payee_name:'Nagaraja H T'},expected);
  assert.equal(fake.status,'mismatch');
  assert.ok(fake.reasons.includes('Amount ₹60 found, ₹399 required'));
  assert.ok(fake.reasons.includes('Paid to Nagaraja H T instead of the registration account'));
});

test('downgrades low-confidence mismatches to unreadable',()=>{
  const result=evaluatePayment({...good,amount_rupees:60,confidence:0.7},expected);
  assert.equal(result.status,'unreadable');
});

test('missing amount or payee information is unreadable',()=>{
  const result=evaluatePayment({...good,amount_rupees:null,payee_name:null},expected);
  assert.equal(result.status,'unreadable');
});

test('mismatched visible UTR is a high-confidence mismatch',()=>{
  const result=evaluatePayment({...good,utr_or_ref:'999999999999'},expected);
  assert.equal(result.status,'mismatch');
});

test('failed payment status and stale or future dates mismatch',()=>{
  assert.equal(evaluatePayment({...good,payment_status:'failed'},expected).status,'mismatch');
  assert.equal(evaluatePayment({...good,payment_status:'unknown'},expected).status,'unreadable');
  assert.equal(evaluatePayment({...good,paid_at:'2026-11-20T10:00:00+05:30'},expected,new Date('2026-11-26T10:00:00+05:30')).status,'mismatch');
  assert.equal(evaluatePayment({...good,paid_at:'2026-11-26T10:20:00+05:30'},expected,new Date('2026-11-26T10:00:00+05:30')).status,'mismatch');
});

test('records edit flags without changing a matching decision',()=>{
  const result=evaluatePayment({...good,looks_edited_or_cropped:true},expected);
  assert.equal(result.status,'match');
  assert.deepEqual(result.flags,['possible edit, review manually']);
});

test('validates the exact extraction shape and rejects extra model output',()=>{
  assert.equal(extractedPaymentSchema.safeParse(good).success,true);
  assert.equal(extractedPaymentSchema.safeParse({...good,unrequested:'value'}).success,false);
});

test('missing Gemini key records skipped without making a network request',async()=>{
  const priorKey=process.env.GEMINI_API_KEY,priorMode=process.env.PAYMENT_CHECK_MODE;
  process.env.GEMINI_API_KEY='';
  process.env.PAYMENT_CHECK_MODE='block';
  try{
    const result=await extractPayment(Buffer.from('synthetic image bytes'),'image/png','missing-key-test');
    assert.equal(result.status,'skipped');
    assert.equal(result.error,'missing_api_key');
  }finally{
    if(priorKey===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=priorKey;
    if(priorMode===undefined)delete process.env.PAYMENT_CHECK_MODE;else process.env.PAYMENT_CHECK_MODE=priorMode;
  }
});
