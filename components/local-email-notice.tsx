import {UiText} from "@/components/ui-language";
import { isEmailConfigured } from "@/lib/email";

export function LocalEmailNotice() {
  if (process.env.NODE_ENV === "production" || isEmailConfigured()) return null;
  return <div className="form-note" role="note"><strong><UiText text="Local test preview"/></strong><p><UiText text="Email delivery is off on this server. Test accounts here are separate from the live website."/></p><a className="text-link" href="https://paustik.in/sign-up"><UiText text="Create a live account"/></a> · <a className="text-link" href="https://paustik.in/forgot-password"><UiText text="Reset a live password"/></a></div>;
}

