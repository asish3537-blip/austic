import type {prisma} from "@/lib/prisma";

type Tx = Pick<typeof prisma,"$queryRaw"|"menu">;
type Slot = {serviceDate:Date;mealPeriod:string};
export class DuplicateName extends Error {}
export const nameKey = (value:string)=>value.trim().replace(/\s+/g," ").toLowerCase();

export async function checkKitchenName(tx:Tx,city:string,name:string) {
  const key=JSON.stringify(["kitchen",nameKey(city),nameKey(name)]);
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key},0))`;
  const found=await tx.$queryRaw<{id:string}[]>`
    SELECT id FROM paustik_marketplace.kitchens
    WHERE lower(btrim(regexp_replace(city,'[[:space:]]+',' ','g')))=${nameKey(city)}
      AND lower(btrim(regexp_replace(name,'[[:space:]]+',' ','g')))=${nameKey(name)}
    LIMIT 1`;
  if(found.length)throw new DuplicateName("A kitchen with this name already exists in your city. Choose another kitchen name.");
}

export async function lockMenu(tx:Tx,kitchenId:string) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"repeat-menu:"+kitchenId},0))`;
}

export async function checkMealName(tx:Tx,kitchenId:string,name:string,slots:Slot[],edit?:{id:string;mealId:string}) {
  // Renaming a saved dish also renames it on every date where it was repeated.
  const targets=slots.slice();
  if(edit){
    const others=await tx.menu.findMany({where:{kitchenId,mealId:edit.mealId,id:{not:edit.id}},
      select:{serviceDate:true,mealPeriod:true}});
    targets.push(...others);
  }
  const key=(slot:Slot)=>slot.serviceDate.toISOString().slice(0,10)+":"+slot.mealPeriod;
  const keys=new Set(targets.map(key));
  const entries=await tx.menu.findMany({
    where:{kitchenId,serviceDate:{in:targets.map(s=>s.serviceDate)},...(edit?{mealId:{not:edit.mealId}}:{})},
    select:{serviceDate:true,mealPeriod:true,meal:{select:{name:true}}}
  });
  if(keys.size!==targets.length || entries.some(row=>keys.has(key(row))&&nameKey(row.meal.name)===nameKey(name))){
    throw new DuplicateName("This meal is already on the menu for that date and meal period. Edit the existing item or choose a different date or period.");
  }
}
