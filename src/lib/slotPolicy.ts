export type SlotPolicyTeam={payment_status:'pending'|'approved'|'rejected';screenshot_uploaded:boolean;created_at:string};
export const isExpiredUnfinished=(team:SlotPolicyTeam,now=Date.now())=>team.payment_status==='pending'&&!team.screenshot_uploaded&&Date.parse(team.created_at)<now-30*60_000;
export const isFilledSlot=(team:SlotPolicyTeam,now=Date.now())=>team.payment_status!=='rejected'&&!isExpiredUnfinished(team,now);
