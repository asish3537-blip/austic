"use client";
import { NotificationCenter } from "@/components/notification-center";
export function AppNotificationLink({placement="header"}:{placement?:"header"|"dock"}={}){ return <NotificationCenter iconOnly placement={placement}/>; }
