// Owner-approved rider split. Round rider share to nearest paise; platform receives exact remainder.
export const MAX_RIDER_TIP_PAISE = 10_000;
export function splitRiderTip(amountPaise: number) {
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100 || amountPaise > MAX_RIDER_TIP_PAISE)
    throw new Error("Invalid rider tip.");
  const riderNetPaise = Math.floor((amountPaise * 9 + 5) / 10);
  return { riderNetPaise, platformSharePaise: amountPaise - riderNetPaise };
}
