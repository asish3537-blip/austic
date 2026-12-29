/** Short pages need no scrolling; otherwise go to the further end. */
export function scrollDestination(scrollY:number,documentHeight:number,viewportHeight:number):"top"|"bottom"|null{
  const range=Math.max(0,documentHeight-viewportHeight);
  return range<=24?null:scrollY>=range/2?"top":"bottom";
}
