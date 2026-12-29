import test from "node:test";
import assert from "node:assert/strict";
import {istRewardDay,dailyRewardRef,rewardDays,coinBalance,rewardsEnabled} from "../lib/coin-rewards-policy";
test("daily rewards follow midnight IST, not UTC",()=>{
 const before=new Date("2026-12-29T18:29:59Z"),after=new Date("2026-12-29T18:30:00Z");
 assert.equal(istRewardDay(before),"2026-12-29");assert.equal(istRewardDay(after),"2026-12-30");
 assert.notEqual(dailyRewardRef("id",before),dailyRewardRef("id",after));
 assert.deepEqual(rewardDays(after),["2026-12-24","2026-12-25","2026-12-26","2026-12-27","2026-12-28","2026-12-29","2026-12-30"]);
});
test("coin ledger subtracts reservations and redemptions",()=>{
 assert.equal(coinBalance(500,0,10),510);assert.equal(coinBalance(500,0,-490),10);assert.equal(coinBalance(500,20,-490),0);assert.equal(rewardsEnabled({}),false);assert.equal(rewardsEnabled({PAUSTIK_COIN_REWARDS_ENABLED:"true"}),true);
});
