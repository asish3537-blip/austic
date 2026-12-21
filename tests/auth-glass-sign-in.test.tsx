import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {AuthPanel} from "../components/auth-panel";
import {PasswordSignInForm} from "../components/recovery-forms";

test("guided sign-in restores the original food backdrop without removing guided steps",()=>{
 const scene=AuthPanel({guided:true,foodVideo:true,eyebrow:"",title:"Sign in",description:"",showBrowse:false,children:<PasswordSignInForm guided/>});
 assert.match(scene.props.className,/auth-wizard-scene auth-wizard-glass/);
 assert.equal(scene.props.children[0].type.name,"HeroFoodVideo");
 const html=renderToStaticMarkup(<PasswordSignInForm guided/>);
 assert.match(html,/data-wizard-step="1" hidden=""/);
 assert.match(html,/id="password-login-email"/);
 assert.match(html,/id="password-login-password"/);
 assert.match(html,/aria-controls="password-login-password"/);
});
test("other guided forms keep their original focused appearance",()=>{
 const html=renderToStaticMarkup(<AuthPanel guided eyebrow="" title="Create an account" description="" showBrowse={false}><p>Account form</p></AuthPanel>);
 assert.match(html,/auth-wizard-scene/);
 assert.doesNotMatch(html,/auth-wizard-glass|hero-food-backdrop/);
});
test("icons, typed input and password toggle have independent layout tracks",()=>{
 const css=readFileSync("app/auth-experience.css","utf8");
 function declarations(selector:string){
  const start=css.indexOf("\n"+selector+" {");
  assert.notEqual(start,-1,selector);
  const block=css.slice(css.indexOf("{",start)+1,css.indexOf("}",start));
  return Object.fromEntries(block.split(";").map(d=>d.trim()).filter(Boolean).map(d=>{const colon=d.indexOf(":");return [d.slice(0,colon).trim(),d.slice(colon+1).trim()];}));
 }
 const wrap="body .auth-panel .field .auth-input-wrap";
 const base=declarations(wrap),password=declarations(wrap+".has-password-toggle"),icon=declarations(wrap+" > svg");
 assert.equal(base.display,"grid");
 assert.equal(base["grid-template-columns"],"20px minmax(0,1fr)");
 assert.equal(password["grid-template-columns"],"20px minmax(0,1fr) auto");
 assert.equal(icon.position,"static");
 assert.equal(icon.width,"20px");
 assert.equal(declarations(wrap+" > input:not([type=checkbox]):not([type=radio])")["min-width"],"0");
 assert.equal(declarations(wrap+" > .auth-password-toggle")["min-width"],"44px");
 const glass=declarations("body .auth-wizard-scene.auth-wizard-glass.simple-auth .auth-panel.account-phone");
 assert.match(glass.background,/linear-gradient/);
 assert.equal(glass["backdrop-filter"],"blur(18px)");
});
