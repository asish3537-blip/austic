export function isNewNotification(item:{createdAt:string;readAt:string|null},now=Date.now()){
 const at=Date.parse(item.createdAt);return item.readAt===null&&Number.isFinite(at)&&at>=now-24*60*60*1000&&at<=now+5*60*1000;
}

export function recentNotificationOrders<T extends { entityId?: string | null; kind?: string }>(items: T[], limit = 2): T[] {
  const orders = new Set<string>();
  const orderUpdates = items.filter(item => {
    if (!item.entityId || !["ORDER", "PAYMENT", "DELIVERY"].includes(item.kind ?? "") || orders.has(item.entityId)) return false;
    orders.add(item.entityId);
    return true;
  });
  return (orderUpdates.length ? orderUpdates : items).slice(0, limit);
}
