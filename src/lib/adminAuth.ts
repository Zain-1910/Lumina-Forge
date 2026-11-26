import {createHmac,timingSafeEqual} from 'crypto';
import {cookies} from 'next/headers';
export const COOKIE_NAME='lumina_admin';
const sign=(p:string)=>createHmac('sha256',process.env.ADMIN_COOKIE_SECRET||'').update(p).digest('base64url');
export function signAdminToken():string{const p=String(Date.now()+12*60*60*1000);return p+'.'+sign(p);}
export function verifyAdminToken(token?:string):boolean{
  if(!token)return false;const [p,s]=token.split('.');if(!p||!s||Number(p)<Date.now())return false;
  const a=Buffer.from(sign(p)),b=Buffer.from(s);return a.length===b.length&&timingSafeEqual(a,b);
}
export function isAdminRequest():boolean{return verifyAdminToken(cookies().get(COOKIE_NAME)?.value);}
