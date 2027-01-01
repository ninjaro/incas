import { useMemo, useRef, useState, type FormEvent } from "react";

import type { FormOptions, TandemSubmission } from "../api/types";
import { Field, Loading, PageHeader } from "../components/ui";
import { useData } from "../data/DataProviderContext";
import { usePublicTheme } from "../features/themes/usePublicTheme";
import { FormPrivacyNotice } from "../forms/FormPrivacyNotice";
import { usePublicFormErrors } from "../forms/usePublicFormErrors";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";
import { localizeFieldErrors } from "../i18n/errors";

const EMPTY_FORM: TandemSubmission = {
  firstName: "", lastName: "", email: "", occupation: "", occupationOther: "",
  gender: "", departureDate: "", countryOfOrigin: "",
  offeredLanguages: [], offeredLanguageLevels: {}, requestedLanguages: [],
  requestedNativeOnly: false, sameGenderOnly: false, comment: "",
};

function localizedOptions(options: FormOptions, locale: string) {
  function names(entries: FormOptions["languages"], type: "language" | "region") {
    const labels = new Intl.DisplayNames(locale, { type, fallback: "none" });
    return entries.map(({ code, label }) => ({ code, label: labels.of(code) ?? label }))
      .sort((a, b) => a.label.localeCompare(b.label, locale));
  }
  const levels = ["Einstieg", "Grundkenntnisse", "Mittelstufe", "Fortgeschritten", "Muttersprachliches Niveau"];
  return {
    ...options,
    countries: names(options.countries, "region"),
    languages: names(options.languages, "language"),
    languageLevels: options.languageLevels.map(level => ({
      ...level, label: locale === "de" ? levels[Number(level.value) - 1] ?? level.label : level.label,
    })),
  };
}

function ProfileFields({ form, setForm, errors, options, de, clearField }: FormSectionProps) {
  const update = <K extends keyof TandemSubmission>(field: K, value: TandemSubmission[K]) => {
    clearField(field);
    setForm({ ...form, [field]: value });
  };
  return (
    <div className="form-section">
      <div className="form-grid">
        <Field label={de ? "Vorname" : "First name"} error={errors.firstName}>
          <input name="firstName" autoComplete="given-name" value={form.firstName} onChange={(event) => update("firstName", event.target.value)} />
        </Field>
        <Field label={de ? "Nachname" : "Last name"} error={errors.lastName}>
          <input name="lastName" autoComplete="family-name" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} />
        </Field>
        <Field label={de ? "E-Mail" : "Email"} error={errors.email}>
          <input name="email" type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} />
        </Field>
        <Field label={de ? "Geschlecht" : "Gender"} error={errors.gender}>
          <select name="gender" value={form.gender} onChange={(event) => update("gender", event.target.value)}>
            <option value="">-</option><option value="Female">{de ? "Weiblich" : "Female"}</option><option value="Male">{de ? "Männlich" : "Male"}</option><option value="Divers">{de ? "Divers" : "Diverse"}</option><option value="Prefer not to say">{de ? "Keine Angabe" : "Prefer not to say"}</option>
          </select>
        </Field>
        <Field label={de ? "Geplantes Abreisedatum" : "Planned departure date"} error={errors.departureDate}>
          <input name="departureDate" type="date" value={form.departureDate} onChange={(event) => update("departureDate", event.target.value)} />
        </Field>
        <Field label={de ? "Herkunftsland" : "Country of origin"} error={errors.countryOfOrigin}>
          <select name="countryOfOrigin" value={form.countryOfOrigin} onChange={(event) => update("countryOfOrigin", event.target.value)}>
            <option value="">-</option>{options.countries.map((country) => <option key={country.code} value={country.code}>{country.label}</option>)}
          </select>
        </Field>
        <Field label={de ? "Tätigkeit (optional)" : "Occupation (optional)"} error={errors.occupation}>
          <select name="occupation" value={form.occupation} onChange={(event) => update("occupation", event.target.value)}>
            <option value="">-</option>{options.occupations.map((occupation) => <option key={occupation} value={occupation}>{occupation === "other" ? (de ? "Andere" : "Other") : occupation}</option>)}
          </select>
        </Field>
      </div>
      {form.occupation === "other" ? <Field label={de ? "Tätigkeit angeben" : "Specify occupation"} error={errors.occupationOther}><input name="occupationOther" value={form.occupationOther} onChange={(event) => update("occupationOther", event.target.value)} /></Field> : null}
    </div>
  );
}

function LanguagePicker({ field, form, setForm, options, de, errors, clearField }: FormSectionProps & {
  field: "offeredLanguages" | "requestedLanguages";
}) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const offered = field === "offeredLanguages";
  const selected = form[field];
  const label = offered ? (de ? "Sprachen, die du anbietest" : "Languages you offer")
    : (de ? "Sprachen, die du suchst" : "Languages you request");
  const matches = options.languages.filter(({ code, label }) =>
    !selected.includes(code) && (label + " " + code).toLowerCase().includes(query.trim().toLowerCase()));
  function change(code: string) {
    clearField(field);
    const remove = selected.includes(code);
    const languages = remove ? selected.filter(value => value !== code) : [...selected, code];
    const levels = { ...form.offeredLanguageLevels };
    if (remove && offered) {
      delete levels[code];
      clearField("offeredLanguageLevels." + code);
    }
    setForm({ ...form, [field]: languages, offeredLanguageLevels: levels });
    inputRef.current?.focus();
    setQuery("");
    setExpanded(false);
  }
  return (
    <div className="language-picker" role="group" aria-label={label}>
      <div className="language-search" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}>
        <Field label={label} error={errors[field]}>
          <input ref={inputRef} type="search" name={field} autoComplete="off" placeholder={de ? "Sprache suchen" : "Search languages"}
            value={query} onFocus={() => setExpanded(true)} onClick={() => setExpanded(true)} onChange={event => { setExpanded(true); setQuery(event.target.value); }}
            onKeyDown={event => {
              if (event.key === "Escape") setExpanded(false);
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setExpanded(true);
                requestAnimationFrame(() => resultsRef.current?.querySelector("button")?.focus());
              }
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (matches.length === 1) change(matches[0].code);
              }
            }} />
        </Field>
        {expanded && <div className="language-results" ref={resultsRef} onKeyDown={event => {
          const button = event.target as HTMLButtonElement;
          if (event.key === "Escape") {
            inputRef.current?.focus();
            setExpanded(false);
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const next = event.key === "ArrowDown" ? button.nextElementSibling : button.previousElementSibling;
            if (next instanceof HTMLElement) next.focus();
            else if (event.key === "ArrowUp") inputRef.current?.focus();
          }
        }}>
          {matches.map(({ code, label }) => <button tabIndex={-1} type="button" key={code} onMouseDown={event => event.preventDefault()} onClick={() => change(code)}>
            <span aria-hidden="true">+ </span>{label}
          </button>)}
          {!matches.length && <span role="status">{de ? "Keine Treffer" : "No matches"}</span>}
        </div>}
      </div>
      {selected.map(code => {
        const language = options.languages.find(entry => entry.code === code)?.label ?? code;
        const key = "offeredLanguageLevels." + code;
        return <div key={code} className="language-selection">
          {offered ? <Field label={language + (de ? " · Niveau" : " · Level")} error={errors[key]}>
            <select name={key} value={form.offeredLanguageLevels[code] ?? ""} onChange={event => {
              clearField(key);
              setForm({ ...form, offeredLanguageLevels: { ...form.offeredLanguageLevels, [code]: event.target.value } });
            }}>
              <option value="">-</option>
              {options.languageLevels.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}
            </select>
          </Field> : <strong>{language}</strong>}
          <button type="button" className="btn btn-ghost btn-sm" aria-label={de ? language + " entfernen" : "Remove " + language}
            onClick={() => change(code)}>{de ? "Entfernen" : "Remove"}</button>
        </div>;
      })}
    </div>
  );
}

function LanguageFields(props: FormSectionProps) {
  return <div className="form-grid form-section">
    <LanguagePicker {...props} field="offeredLanguages" />
    <LanguagePicker {...props} field="requestedLanguages" />
  </div>;
}

function PreferenceFields({ form, setForm, errors, de, clearField }: Omit<FormSectionProps, "options">) {
  return (
    <div className="form-section">
      <label className="check-row"><input name="requestedNativeOnly" type="checkbox" checked={form.requestedNativeOnly} onChange={(event) => setForm({ ...form, requestedNativeOnly: event.target.checked })} />{de ? "Nur Muttersprachler:innen für die gesuchte Sprache" : "Only native speakers for requested languages"}</label>
      <label className="check-row"><input name="sameGenderOnly" type="checkbox" checked={form.sameGenderOnly} onChange={(event) => setForm({ ...form, sameGenderOnly: event.target.checked })} />{de ? "Nur Partner:innen mit gleichem Geschlecht" : "Same-gender partner only"}</label>
      <Field label={de ? "Kommentar" : "Comments"} error={errors.comment}><textarea name="comment" rows={6} value={form.comment} onChange={(event) => { clearField("comment"); setForm({ ...form, comment: event.target.value }); }} /></Field>
    </div>
  );
}

type FormSectionProps = {
  form: TandemSubmission;
  setForm: (value: TandemSubmission) => void;
  errors: Record<string, string>;
  options: FormOptions;
  de: boolean;
  clearField: (field: string) => void;
};

function CompleteForm({ variant }: { variant: "steps" | "classic" }) {
  const data = useData();
  const { locale } = useLocale();
  const de = locale === "de";
  const optionsState = useAsync(() => data.getFormOptions(), [data]);
  const [form, setForm] = useState<TandemSubmission>(EMPTY_FORM);
  const formErrors = usePublicFormErrors(locale);
  const [step, setStep] = useState(0);
  const [highestUnlockedStep, setHighestUnlockedStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  // Localizing and sorting the full ISO dictionaries on each keystroke is expensive.
  const options = useMemo(() => optionsState.data && localizedOptions(optionsState.data, locale), [optionsState.data, locale]);
  if (optionsState.loading) return <Loading />;
  if (optionsState.error || !options) return <p className="notice notice-bad">{de ? "Formularoptionen konnten nicht geladen werden." : "Form options could not be loaded."}</p>;
  const props = { form, setForm, errors: formErrors.errors, options, de, clearField: formErrors.clearField };

  const fieldStep = (field: string | null) => {
    if (!field) return step;
    if (field === "offeredLanguages" || field === "requestedLanguages" || field.startsWith("offeredLanguageLevels.")) return 1;
    if (["comment"].includes(field)) return 2;
    return 0;
  };

  const validateStep = (targetStep: number) => {
    const next: Record<string, string> = {};
    if (targetStep === 0) {
      for (const field of ["firstName", "lastName", "email", "gender", "departureDate", "countryOfOrigin"] as const) {
        if (!String(form[field] ?? "").trim()) next[field] = "Required.";
      }
      if (form.email && !form.email.includes("@")) next.email = "Enter a valid email address.";
      if (form.occupation === "other" && !form.occupationOther.trim()) next.occupationOther = "Required.";
    }
    if (targetStep === 1) {
      if (!form.offeredLanguages.length) next.offeredLanguages = "Select at least one language.";
      if (!form.requestedLanguages.length) next.requestedLanguages = "Select at least one language.";
      for (const code of form.offeredLanguages) {
        if (!form.offeredLanguageLevels[code]) next[`offeredLanguageLevels.${code}`] = "Select a level.";
      }
    }
    return localizeFieldErrors(next, locale);
  };

  const moveToStep = (nextStep: number) => {
    if (nextStep > highestUnlockedStep && nextStep !== step + 1) return;
    if (nextStep > step) {
      const validation = validateStep(step);
      if (Object.keys(validation).length) {
        formErrors.show(validation, (field) => setStep(fieldStep(field)));
        return;
      }
      setHighestUnlockedStep((current) => Math.max(current, nextStep));
    }
    setStep(nextStep);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || (variant === "steps" && step !== 2)) return;
    if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("name") !== "confirm") return;
    const invalid = { ...validateStep(0), ...validateStep(1) };
    if (Object.keys(invalid).length) {
      formErrors.show(invalid, field => setStep(fieldStep(field)));
      return;
    }
    setBusy(true);
    formErrors.clear();
    try {
      const response = await data.submitTandem(form);
      setResult(response.submissionId);
    } catch (error) {
      formErrors.report(error, (field) => setStep(fieldStep(field)));
    } finally {
      setBusy(false);
    }
  };

  if (result) return <p className="notice notice-ok" role="status">{de ? "Anmeldung eingegangen" : "Registration received"}: <strong>{result}</strong></p>;
  return (
    <form ref={formErrors.formRef} className="card public-form tandem-form" onSubmit={submit} noValidate>
      {formErrors.errors.form ? <p ref={formErrors.alertRef} className="notice notice-bad" role="alert" tabIndex={-1}>{formErrors.errors.form}</p> : null}
      {variant === "steps" ? <><p id="tandem-step-progress" className="form-progress" role="status">{de ? `Schritt ${step + 1} von 3` : `Step ${step + 1} of 3`}</p><nav className="tabs tandem-stepper" aria-label={de ? "Formularschritte" : "Form steps"} aria-describedby="tandem-step-progress">{[de ? "Profil" : "Profile", de ? "Sprachen" : "Languages", de ? "Präferenzen" : "Preferences"].map((label, index) => <button type="button" key={label} aria-current={step === index ? "step" : undefined} disabled={index > highestUnlockedStep} onClick={() => moveToStep(index)}>{index + 1}. {label}</button>)}</nav></> : null}
      {(variant === "classic" || step === 0) ? <ProfileFields {...props} /> : null}
      {(variant === "classic" || step === 1) ? <LanguageFields {...props} /> : null}
      {(variant === "classic" || step === 2) ? <PreferenceFields form={form} setForm={setForm} errors={formErrors.errors} de={de} clearField={formErrors.clearField} /> : null}
      {(variant === "classic" || step === 2) ? (
        <FormPrivacyNotice
          anchor="tandem"
          purpose={{
            en: "find and propose a tandem partner and contact you about it",
            de: "eine Tandempartnerin oder einen Tandempartner zu finden, vorzuschlagen und dich dazu zu kontaktieren",
          }}
        />
      ) : null}
      <div className="form-actions">
        {variant === "steps" && step > 0 ? <button type="button" className="btn btn-ghost" onClick={() => moveToStep(step - 1)}>{de ? "Zurück" : "Back"}</button> : null}
        {variant === "steps" && step < 2 ? <button key="continue" type="button" className="btn btn-primary" onClick={() => moveToStep(step + 1)}>{de ? "Weiter" : "Continue"}</button> : <button key="confirm" name="confirm" type="submit" className="btn btn-primary" disabled={busy}>{busy ? "..." : de ? "Anmeldung senden" : "Submit registration"}</button>}
      </div>
    </form>
  );
}

export function TandemFormPage() {
  const { theme, isPreview } = usePublicTheme("language_tandem");
  const { locale } = useLocale();
  const de = locale === "de";
  return (
    <>
      <PageHeader kicker={de ? "Sprachaustausch" : "Language exchange"} title={de ? "Sprachtandem" : "Language Tandem"} sub={de ? "Finde eine passende Person und übt eure Sprachen gemeinsam." : "Find a partner and practice the languages you offer and want to learn."} />
      {isPreview ? <p className="notice notice-info">{de ? "Theme-Vorschau" : "Theme preview"}: <strong>{theme}</strong></p> : null}
      <CompleteForm variant={theme === "classic" ? "classic" : "steps"} />
    </>
  );
}
