"use client";
import {createContext,useContext} from "react";
const BookingMode=createContext(false);
export const useBookingMode=()=>useContext(BookingMode);
export function MealBookingMode({enabled,children}:{enabled:boolean;children:React.ReactNode}){
 return <BookingMode.Provider value={enabled}>{children}</BookingMode.Provider>;
}
