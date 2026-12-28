import type {Metadata} from "next";
import {UserGuide} from "@/components/user-guide";
import "./guide.css";
export const metadata:Metadata={title:"User guide | Paustik",description:"Step-by-step guide for kitchens, delivery partners and customers in English and Odia."};
export default function Page(){return <UserGuide/>;}
