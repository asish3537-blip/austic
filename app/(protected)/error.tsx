"use client";
import {WorkspaceState} from "@/components/workspace-state";
export default function Error({retry}:{error:unknown;retry:()=>void}) {
  return <main className="dashboard-shell"><WorkspaceState kind="error" title="This page could not load" description="Try again. If you were paying or submitting an order, check your order status before retrying the payment." onRetry={retry}/></main>;
}
