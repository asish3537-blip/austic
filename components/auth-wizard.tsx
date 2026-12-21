"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { UiText } from "@/components/ui-language";

export function WizardProgress({ steps, current }: { steps: readonly string[]; current: number }) {
  return <ol className="auth-stepper" aria-label="Form progress">
    {steps.map((label, index) => <li key={label} className={index === current ? "is-current" : index < current ? "is-complete" : ""} aria-current={index === current ? "step" : undefined}>
      <span className="auth-step-number" aria-hidden="true">{index < current ? "✓" : index + 1}</span>
      <span className="auth-step-label"><UiText text={label}/></span>
    </li>)}
  </ol>;
}

export function WizardStep({ index, current, title, children }: { index: number; current: number; title: string; children: ReactNode }) {
  return <section className="auth-wizard-step" data-wizard-step={index} hidden={index !== current}>
    <h3 className="auth-step-heading" tabIndex={-1}><UiText text={title}/></h3>
    {children}
  </section>;
}

// Keep inactive controls mounted for Back and final FormData; validate only
// visible controls on Next, then all controls before the existing API call.
export function invalidWizardField(form: HTMLFormElement, step?: number) {
  const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"));
  return fields.find(field => field.willValidate && (step === undefined || field.closest<HTMLElement>("[data-wizard-step]")?.dataset.wizardStep === String(step)) && !field.checkValidity());
}

export function useWizardFocus(step: number, container: React.RefObject<HTMLElement | null>) {
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    const heading = container.current?.querySelector<HTMLElement>("[data-wizard-step]:not([hidden]) .auth-step-heading");
    heading?.focus({ preventScroll: true });
    if (heading && (heading.getBoundingClientRect().top < 0 || heading.getBoundingClientRect().bottom > window.innerHeight)) heading.scrollIntoView({block: "nearest"});
  }, [step, container]);
}
