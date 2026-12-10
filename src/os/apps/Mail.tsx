/**
 * Correo: redacta un mensaje para Eidan. Reutiliza la lógica del formulario de contacto (`lib/contact`): valida, y o bien
 * lo envía el Apps Script de Eidan (si está desplegado) o bien abre Gmail con el mensaje escrito (redactor web en
 * escritorio, `mailto:` en teléfono). Solo anuncia lo que se puede comprobar: que se envió, que la pestaña se abrió o
 * que el navegador la bloqueó.
 */
import { Check, Copy, Send } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { mailCopy } from "@/data/os-copy";
import { profile } from "@/data/profile";
import type { ContactFields, FieldErrors } from "@/lib/contact";
import { MESSAGE_MAX, composeMessage, gmailComposeUrl, isPhone, launchApp, mailtoUrl, openInNewTab, sendViaScript, validateContact } from "@/lib/contact";

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "opened" } | { kind: "blocked"; href: string } | { kind: "failed" };

export function Mail() {
  const ids = { name: useId(), email: useId(), message: useId() };
  const [fields, setFields] = useState<ContactFields>({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [copied, setCopied] = useState(false);
  const [phone] = useState(() => isPhone(navigator.userAgent));
  const refs = { name: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), message: useRef<HTMLTextAreaElement>(null) };
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  const set = (key: keyof ContactFields) => (e: { target: { value: string } }) => {
    setFields((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateContact(fields);
    setErrors(found);
    const first = (["name", "email", "message"] as const).find((k) => found[k]);
    if (first) {
      refs[first].current?.focus();
      return;
    }
    if (profile.contactEndpoint) {
      setStatus({ kind: "sending" });
      const res = await sendViaScript(profile.contactEndpoint, fields, { online: navigator.onLine });
      setStatus(res.ok ? { kind: "sent" } : { kind: "failed" });
      return;
    }
    if (phone) {
      const href = mailtoUrl(profile.email, fields);
      stop.current?.();
      stop.current = launchApp(href, { onOpened: () => setStatus({ kind: "opened" }), onMissed: () => setStatus({ kind: "blocked", href }) });
      return;
    }
    const href = gmailComposeUrl(profile.email, fields);
    setStatus(openInNewTab(href) === "opened" ? { kind: "opened" } : { kind: "blocked", href });
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
    } catch {
      setStatus({ kind: "failed" });
    }
  };

  const field = (key: keyof ContactFields) => ({ "aria-invalid": errors[key] ? true : undefined, "aria-describedby": errors[key] ? `${ids[key]}-err` : undefined });
  const err = (key: keyof ContactFields) =>
    errors[key] ? (
      <p id={`${ids[key]}-err`} className="os-field-err">
        {errors[key]}
      </p>
    ) : null;

  return (
    <form className="os-mail" onSubmit={submit} noValidate>
      <div className="os-mail-row">
        <span className="os-mail-label">{mailCopy.to}</span>
        <span className="os-mail-to">{profile.email}</span>
        <button type="button" className="os-mini" onClick={copyEmail} aria-label={copied ? mailCopy.copied : mailCopy.copyEmail}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span className="os-mini-text">{copied ? mailCopy.copied : mailCopy.copyEmail}</span>
        </button>
      </div>
      <div className="os-mail-row">
        <span className="os-mail-label">{mailCopy.subject}</span>
        <span className="os-mail-subject">{composeMessage(fields).subject.replace(/\s*—\s*$/, "")}</span>
      </div>

      <div className="os-mail-fields">
        <div className="os-field">
          <label htmlFor={ids.name}>{mailCopy.name}</label>
          <input ref={refs.name} id={ids.name} value={fields.name} onChange={set("name")} autoComplete="name" maxLength={100} {...field("name")} />
          {err("name")}
        </div>
        <div className="os-field">
          <label htmlFor={ids.email}>{mailCopy.email}</label>
          <input ref={refs.email} id={ids.email} type="email" inputMode="email" value={fields.email} onChange={set("email")} autoComplete="email" maxLength={150} {...field("email")} />
          {err("email")}
        </div>
      </div>

      <div className="os-field os-field-grow">
        <label htmlFor={ids.message}>{mailCopy.message}</label>
        <textarea ref={refs.message} id={ids.message} value={fields.message} onChange={set("message")} placeholder={mailCopy.placeholderMessage} {...field("message")} />
        {err("message")}
        <p className="os-counter" data-over={fields.message.trim().length > MESSAGE_MAX ? "" : undefined}>
          {mailCopy.counter(fields.message.trim().length, MESSAGE_MAX)}
        </p>
      </div>

      <div className="os-mail-foot">
        <p className="os-mail-status" role="status">
          {status.kind === "sent" && mailCopy.sent}
          {status.kind === "opened" && mailCopy.opened}
          {status.kind === "failed" && mailCopy.failed}
          {status.kind === "blocked" && (
            <>
              {mailCopy.blocked}{" "}
              <a href={status.href} target={phone ? undefined : "_blank"} rel="noreferrer">
                {mailCopy.blockedLink}
              </a>
            </>
          )}
        </p>
        <button type="submit" className="os-btn" data-kind="primary" disabled={status.kind === "sending"}>
          <Send className="os-btn-icon" aria-hidden="true" /> {status.kind === "sending" ? mailCopy.sending : mailCopy.send}
        </button>
      </div>
    </form>
  );
}
