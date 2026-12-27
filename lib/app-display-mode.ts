/** UX only: suppress installation reminders inside the installed Android app.
 * This is never evidence of identity, role, payment or authorization. */
export function isPaustikAndroidReferrer(referrer:string):boolean {
  try {
    const url=new URL(referrer);
    return url.protocol==="android-app:"&&url.username===""&&url.password===""&&url.port===""&&
      ["in.paustik.mobile.website","in.paustik.mobile.web","in.paustik.mobile.debug"].includes(url.hostname);
  }catch{return false;}
}
