const site = "https://paustik.in";
const privacy = site + "/privacy";
const terms = site + "/help#ordering-policies";
const settings = site + "/account/settings#email-preferences";
const address = "Jharana Residency, Plot No. 135, Ashutosh Nagar, Kesura, Bhubaneswar, Odisha 751002, India";
const support = "paustikdelivery@gmail.com";
function esc(s:string) {
  return s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
}
type Message = {
  brand?:"Paustik"|"Paustik Kitchen"|"ASAP Delivery"; category:string; title:string; intro:string; path:string; action:string;
  lines?:[string,string][]; note:string; unsubscribe?:string; preferences?:boolean; language?:"en"|"hi"|"or"; welcomeBrowserVersion?:boolean;
};
export function brandedEmail(m:Message){
  if(!/^\/(?!\/)/.test(m.path)||/[\\\u0000-\u0020\u007f]/.test(m.path)||new URL(m.path,site).origin!==site) throw Error("Invalid email destination");
  const brand=m.brand??"Paustik";
  const url=site+m.path;
  const optOut=m.unsubscribe?site+"/email/unsubscribe/"+encodeURIComponent(m.unsubscribe):null;
  const link=(url:string,label:string)=>`<a href="${esc(url)}" style="color:#155443;text-decoration:underline">${esc(label)}</a>`;
  const rows=(m.lines??[]).map(([label,value])=>{
    const emphasis=label==="Order total";
    const style='padding:9px 0;border-bottom:1px solid #e6e9e2;vertical-align:top;font-size:'+(emphasis?'18px;font-weight:700;color:#104b3c':'14px');
    return `<tr><td style="${style};padding-right:12px;overflow-wrap:anywhere">${esc(label)}</td><td align="right" style="${style}">${esc(value)}</td></tr>`;
  }).join("");
  const legal=m.language==="hi"?{privacy:"गोपनीयता नीति",terms:"नियम और शर्तें",support:"सहायता",notice:"केवल खाते और ऑर्डर की सूचना। भोजन, भुगतान और डिलीवरी की मौजूदा स्थिति अपने खाते में देखें।",rights:"Paustik. सभी अधिकार सुरक्षित।"}:m.language==="or"?{privacy:"ଗୋପନୀୟତା ନୀତି",terms:"ନିୟମ ଓ ସର୍ତ୍ତ",support:"ସହାୟତା",notice:"କେବଳ ଆକାଉଣ୍ଟ ଓ ଅର୍ଡର ସୂଚନା। ଖାଦ୍ୟ, ପେମେଣ୍ଟ ଓ ଡେଲିଭରିର ଏବେର ସ୍ଥିତି ନିଜ ଆକାଉଣ୍ଟରେ ଦେଖନ୍ତୁ।",rights:"Paustik. ସମସ୍ତ ଅଧିକାର ସଂରକ୍ଷିତ।"}:{privacy:"Privacy policy",terms:"Terms and conditions",support:"Contact support",notice:"Account and order information only. Check your account for the current food, payment and delivery status.",rights:"Paustik. All rights reserved."};
  const html=`<!doctype html><html lang="${m.language??"en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title></head>
<body style="margin:0;background:#f5f3eb;color:#263f36;font:16px/1.5 Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffefa;border:1px solid #e7e4d9;border-radius:20px;overflow:hidden">
${m.welcomeBrowserVersion?`<tr><td align="right" style="padding:12px 24px 0;font-size:12px">${link(site+"/welcome", "View in browser")}</td></tr>`:""}
<tr><td style="padding:18px 24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td><img src="${site}/assets/paustik-green-k-wordmark.png" width="110" alt="Paustik" style="display:block;height:auto;border:0"></td>
<td align="right" style="font-size:12px;font-weight:bold;color:#8c252b;letter-spacing:1px">${brand}<br>${esc(m.category.toUpperCase())}</td></tr></table></td></tr>
<tr><td style="background:#e8f4eb;padding:22px 24px"><h1 style="font:700 26px/1.2 Arial,sans-serif;color:#104b3c;margin:0 0 10px">${esc(m.title)}</h1><div style="font-size:15px;overflow-wrap:anywhere">${esc(m.intro).replaceAll("\n","<br>")}</div></td></tr>
<tr><td style="padding:12px 24px 22px">${rows?`<table width="100%" cellspacing="0" cellpadding="0" style="color:#264338">${rows}</table>`:""}
<p style="margin:18px 0 12px"><a href="${esc(url)}" style="display:inline-block;background:#104b3c;border-radius:12px;padding:12px 20px;font-weight:bold;text-decoration:none;color:white">${esc(m.action)} &rarr;</a></p>
<p style="font-size:13px;line-height:1.55;color:#53645b;margin:0">${esc(m.note)}</p></td></tr>
<tr><td style="padding:18px 24px;background:#f8f5ef;font-size:13px;line-height:1.65;color:#56635b">
${optOut?link(optOut,"Unsubscribe from offers")+" &nbsp;·&nbsp; ":""}${m.preferences!==false?link(settings,"Email preferences")+"<br>":""}
${link(privacy,legal.privacy)} &nbsp;·&nbsp; ${link(terms,legal.terms)} &nbsp;·&nbsp; ${link("mailto:"+support,legal.support)}<br>
<strong>${brand}</strong><br>${esc(address)}<p>${esc(legal.notice)}</p>&copy; ${new Date().getUTCFullYear()} ${esc(legal.rights)}</td></tr></table></td></tr></table></body></html>`;
  const text=[m.title,m.intro,...(m.lines??[]).map(([l,v])=>l+": "+v),m.action+": "+url,m.note,
    ...(m.welcomeBrowserVersion?["View in browser: "+site+"/welcome"]:[]),...(optOut?["Unsubscribe from offers: "+optOut]:[]),...(m.preferences!==false?["Email preferences: "+settings]:[]),
    legal.privacy+": "+privacy,legal.terms+": "+terms,legal.support+": "+support,brand+" · "+address,legal.notice,legal.rights].join("\n\n");
  return {html,text,...(optOut?{headers:{"List-Unsubscribe":"<"+optOut+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}}:{})};
}
