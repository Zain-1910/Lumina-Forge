import { z } from 'zod';
export const normalizeTeamName = (v: string) => v.trim().replace(/\s+/g, ' ');
export const normalizeTeamNameKey = (v: string) => normalizeTeamName(v).toLowerCase();
export const normalizePhone = (v: string) => v.replace(/^\+?91/, '').replace(/[\s-]/g, '');
export const normalizeEmail = (v: string) => v.trim().toLowerCase();
export const normalizeUtr = (v: string) => v.replace(/\s/g, '');
export const allowedImage = (f: {name:string;type:string;size:number}) => {
  const ext = f.name.split('.').pop()?.toLowerCase();
  return f.size <= 5 * 1024 * 1024 && ((['jpg','jpeg'].includes(ext || '') && f.type === 'image/jpeg') || (ext === 'png' && f.type === 'image/png') || (ext === 'webp' && f.type === 'image/webp'));
};
const phone = z.string().transform(normalizePhone).refine(v => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian mobile number');
export const registrationSchema = z.object({
  college_name: z.string().trim().min(2,'Enter your college name').max(120),
  team_name: z.string().transform(normalizeTeamName).pipe(z.string().min(2).max(40).regex(/^[A-Za-z0-9 _-]+$/,'Use letters, numbers, spaces, hyphens or underscores only')),
  members: z.array(z.string().trim().min(2,'Name must be at least 2 characters').max(60)).max(4,'A team can have at most 4 members.'),
  gmail_primary: z.string().trim().email().refine(v => v.toLowerCase().endsWith('@gmail.com'),'Team leader email must be Gmail'),
  gmail_secondary: z.union([z.string().trim().email(),z.literal('')]).optional(),
  phone_primary: phone,
  phone_secondary: z.union([phone,z.literal('')]).optional(),
  utr: z.string().transform(normalizeUtr).refine(v => /^\d{12}$/.test(v),'UTR must contain exactly 12 digits'),
  screenshot: z.object({name:z.string(),type:z.string(),size:z.number()}).refine(allowedImage,'Upload JPG, PNG or WEBP under 5 MB'),
}).superRefine((d,ctx) => {
  const filledMembers=d.members.map(name=>name.trim()).filter(Boolean);
  if(filledMembers.length<2)ctx.addIssue({code:z.ZodIssueCode.custom,path:['members'],message:'A team needs at least 2 members'});
  const seenMembers=new Set<string>();
  d.members.forEach((name,index)=>{
    const key=name.trim().toLowerCase();
    if(!key)return;
    if(seenMembers.has(key))ctx.addIssue({code:z.ZodIssueCode.custom,path:['members',index],message:'Member names must be unique within the team.'});
    seenMembers.add(key);
  });
  if (d.gmail_secondary && normalizeEmail(d.gmail_secondary) === normalizeEmail(d.gmail_primary)) ctx.addIssue({code:z.ZodIssueCode.custom,path:['gmail_secondary'],message:'Secondary email must differ from primary'});
  if (d.phone_secondary && d.phone_secondary === d.phone_primary) ctx.addIssue({code:z.ZodIssueCode.custom,path:['phone_secondary'],message:'Secondary phone must differ from primary'});
});
/** Explicit form types keep React Hook Form's nested array paths well typed. */
export type RegistrationInput = {college_name:string;team_name:string;members:string[];gmail_primary:string;gmail_secondary?:string;phone_primary:string;phone_secondary?:string;utr:string;screenshot:{name:string;type:string;size:number}};
export type RegistrationData = {college_name:string;team_name:string;members:string[];gmail_primary:string;gmail_secondary?:string;phone_primary:string;phone_secondary?:string;utr:string;screenshot:{name:string;type:string;size:number}};
