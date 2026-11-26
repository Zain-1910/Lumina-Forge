const buckets = new Map<string,number[]>();
/** Per-instance limiter; serverless instances have independent counters. */
export function rateLimit(key:string,limit:number,windowMs:number):boolean {
  const now=Date.now(), recent=(buckets.get(key)||[]).filter(t=>now-t<windowMs);
  if(recent.length>=limit){buckets.set(key,recent);return false;}
  recent.push(now);buckets.set(key,recent);return true;
}
export function clientIp(req:Request):string{return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';}
