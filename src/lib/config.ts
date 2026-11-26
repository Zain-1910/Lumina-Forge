export type PaymentCheckMode='block'|'flag'|'off';
export function getPaymentCheckMode():PaymentCheckMode{
  const value=(process.env.PAYMENT_CHECK_MODE||'block').trim().toLowerCase();
  return value==='block'||value==='flag'||value==='off'?value:'block';
}

export const config = {
  eventName: process.env.NEXT_PUBLIC_EVENT_NAME || 'Lumina Forge',
  fee: Number(process.env.NEXT_PUBLIC_REG_FEE || 399),
  upiId: process.env.NEXT_PUBLIC_UPI_ID || '9019660126@ybl',
  payee: process.env.NEXT_PUBLIC_UPI_PAYEE_NAME || 'Lumina Forge',
  upiNote: process.env.NEXT_PUBLIC_UPI_NOTE || 'Lumina Forge Registration',
  eventDate: process.env.NEXT_PUBLIC_EVENT_DATE || undefined,
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_LINK?.trim() || '',
  venue: process.env.NEXT_PUBLIC_VENUE?.trim() || undefined,
  defaultRegistrationOpen: process.env.REGISTRATION_OPEN !== 'false',
  deadline: process.env.REGISTRATION_DEADLINE || undefined,
  defaultMaxTeams: Number(process.env.MAX_TEAMS || 20),
};

/** Reject empty or obvious sample invitation URLs before showing community links. */
export function hasCommunityLink(): boolean {
  const link = config.whatsapp.trim();
  if (!link || /xxxx|placeholder|example/i.test(link)) return false;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' && url.hostname === 'chat.whatsapp.com' && url.pathname.length > 1;
  } catch {
    return false;
  }
}

export function deadlinePassed(): boolean {
  return config.deadline ? Date.now() > new Date(config.deadline).getTime() : false;
}
