'use client';

import {useEffect,useState} from 'react';
import Image from 'next/image';
import {config} from '@/lib/config';

export default function PaymentBox({qrHash}:{qrHash:string}){
  const [qrFailed,setQrFailed]=useState(false);
  const [copied,setCopied]=useState(false);
  const [isMobile,setIsMobile]=useState(false);
  const deep='upi://pay?pa='+encodeURIComponent(config.upiId)+'&pn='+encodeURIComponent(config.payee)+'&am='+encodeURIComponent(String(config.fee))+'&cu=INR&tn='+encodeURIComponent(config.upiNote);

  useEffect(()=>{
    const userAgent=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const smallTouch=window.matchMedia('(max-width: 767px)').matches&&('ontouchstart' in window||navigator.maxTouchPoints>0);
    setIsMobile(userAgent||smallTouch);
  },[]);

  async function copy(){
    await navigator.clipboard.writeText(config.upiId);
    setCopied(true);
    window.setTimeout(()=>setCopied(false),1600);
  }

  return <div className="payment">
    <figure className="payment-qr">
      <div className="qrwrap">
        {!qrFailed&&<div className="qr-image-crop"><Image src={`/UPI_QR.jpeg?v=${qrHash}`} alt="Lumina Forge payment QR (scan with any UPI app)" fill priority sizes="(max-width: 767px) 220px, 260px" onError={()=>setQrFailed(true)}/></div>}
        {/* Replace the UPI_QR file in public/ to change the QR. */}
        {qrFailed&&<p>QR could not load. Please pay using the UPI ID below.</p>}
      </div>
      <figcaption><span>Scan with any UPI app</span><small>Amount ₹{config.fee} is already filled in. Just scan and pay.</small><small className="upi-holder-note">The name shown in your UPI app may be the account holder&apos;s name.</small></figcaption>
    </figure>
    <div className="payment-details">
      <p className="payment-kicker">Registration payment</p><h3>₹{config.fee} <small>per team</small></h3>
      <p>Pay to {config.upiId}. Keep the transaction reference for the next step.</p>
      {isMobile?<div className="mobile-pay-actions"><a className="button primary paybutton" href={deep}>Pay ₹{config.fee} in UPI app</a><small className="mobile-pay-note">If your UPI app does not open, scan the QR from another device or copy the UPI ID and pay manually.</small></div>:<p className="desktop-pay-note">Open this page on your phone to pay with one tap, or scan the QR.</p>}
      <div className="upi-line"><span>UPI ID</span><b>{config.upiId}</b><button type="button" className="button secondary" onClick={()=>void copy()}>{copied?'Copied':'Copy'}</button></div>
      <ol className="payment-instructions"><li>Pay ₹{config.fee}</li><li>Note the 12-digit UTR</li><li>Upload the screenshot</li></ol>
    </div>
  </div>;
}
