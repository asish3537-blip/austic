"use client";
import {createContext,useContext} from "react";
import {orderGreeting,greeting} from "@/lib/order-greeting";
import {useUiLanguage} from "./ui-language";

const AccountName=createContext("");
export function OrderRecipient({name,children}:{name:string;children:React.ReactNode}){
 return <AccountName.Provider value={name}>{children}</AccountName.Provider>;
}
export function useOrderGreeting(){
 const name=useContext(AccountName);
 const {language}=useUiLanguage();
 return (status?:string)=>status?orderGreeting(name,status,language):greeting(name,language);
}
export function OrderGreeting({status}:{status:string}){
 const greet=useOrderGreeting();
 return <span style={{display:"block",fontSize:"1rem",lineHeight:1.4,fontWeight:650,overflowWrap:"anywhere"}}>{greet(status)}</span>;
}
