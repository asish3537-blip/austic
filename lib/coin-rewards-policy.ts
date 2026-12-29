export const DAILY_LOGIN_COINS=10;
export const COINS_PER_REDEMPTION=500;
export const REDEMPTION_RUPEES=5;
export function rewardsEnabled(env:Record<string,string|undefined>=process.env){return env.PAUSTIK_COIN_REWARDS_ENABLED==="true";}
export function istRewardDay(date=new Date()){return new Date(date.getTime()+330*60_000).toISOString().slice(0,10);}
export function dailyRewardRef(rootId:string,date=new Date()){return "daily-login:"+rootId+":"+istRewardDay(date);}
export function rewardDays(date=new Date()){
  const day=istRewardDay(date),base=new Date(day+"T00:00:00Z").getTime();
  return Array.from({length:7},(_,i)=>new Date(base-(6-i)*86400000).toISOString().slice(0,10));
}
export function coinBalance(earned:number,used:number,ledgerDelta:number){
  return Math.max(0,earned-used+ledgerDelta);
}
