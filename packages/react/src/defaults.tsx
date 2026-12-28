import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn, discountPhrase, formatDate, formatMinor, lessDiscount, planPrice, waits } from './format'
import { defaultMessages, formatMessage, formatPlural } from './messages'
import type { BackButtonProps, CloseButtonProps, ConfirmStepProps, DiscountOffer, FeedbackStepProps, ModalProps, OfferDecision, OfferStepProps, PauseOffer, PlanChangeOffer, ReasonButtonProps, RebateOffer, RedirectOffer, SuccessStepProps, SurveyStepProps, TrialExtensionOffer } from './types'

/** **bold**, [links](https://…), and blank lines between paragraphs. Nothing else, so it is safe with any text. */
export function RichText({ text, className }: { text?: string | null; className?: string }) {
  const paras = (text ?? '').split(/\n{2,}/).filter((p) => p.trim())
  if (!paras.length) return null
  const line = (s: string) => { const out: ReactNode[] = []; let last = 0; for (const m of s.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) { out.push(s.slice(last, m.index), m[1] ? <strong key={m.index}>{m[1]}</strong> : <a key={m.index} href={m[3]} target="_blank" rel="noopener noreferrer">{m[2]}</a>); last = m.index + m[0].length } out.push(s.slice(last)); return out }
  return <div className={cn('rk-rich', className)}>{paras.map((p, i) => <p key={i}>{p.split('\n').map((l, j) => <Fragment key={j}>{j > 0 && <br />}{line(l)}</Fragment>)}</p>)}</div>
}
const words = (p: { messages?: typeof defaultMessages }) => p.messages ?? defaultMessages
const Title = ({ children, className }: { children?: ReactNode; className?: string }) => (children ? <h2 className={cn('rk-title', className)} tabIndex={-1}>{children}</h2> : null)

// ---- The window ----
export function DefaultModal({ open, onClose, children, className, overlayClassName, label }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null), close = useRef(onClose); close.current = onClose
  // A real dialog keeps the keyboard inside, makes the page behind it still, and gives the focus back at the end.
  useEffect(() => { const d = ref.current; if (!d || !open) return; const from = document.activeElement as HTMLElement | null; if (!d.open) d.showModal(); return () => { if (d.open) d.close(); if (from?.isConnected && !d.contains(from)) from.focus({ preventScroll: true }) } }, [open])
  useEffect(() => { if (!open) return; const was = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = was } }, [open])
  return <dialog ref={ref} className={cn('rk-dialog', overlayClassName)} aria-label={label} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); close.current() } }}><div className={cn('rk-modal', className)}>{children}</div></dialog>
}
export const DefaultCloseButton = ({ onClose, className, label }: CloseButtonProps) => <button type="button" className={cn('rk-icon rk-close', className)} aria-label={label ?? defaultMessages.common.close} onClick={onClose}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
export const DefaultBackButton = ({ onBack, className, label }: BackButtonProps) => <button type="button" className={cn('rk-icon rk-back', className)} aria-label={label ?? defaultMessages.common.back} onClick={onBack}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>

// ---- Steps ----
export const DefaultReasonButton = ({ reason, isSelected, onSelect }: ReasonButtonProps) => <button type="button" role="radio" aria-checked={isSelected} className={cn('rk-reason', isSelected && 'rk-reason-selected')} onClick={() => onSelect(reason.id)}><span className="rk-radio" aria-hidden="true" /><span>{reason.label}</span></button>
export function DefaultSurvey(p: SurveyStepProps) {
  const m = words(p), c = p.classNames ?? {}, id = useId(), One = p.components?.ReasonButton, list = useRef<HTMLUListElement>(null), chosen = p.reasons.find((r) => r.id === p.selectedReason), f = chosen?.followUp
  // One stop for the Tab key and arrows inside, as with any set of round buttons.
  useEffect(() => { const b = [...(list.current?.querySelectorAll<HTMLElement>('[role=radio]') ?? [])], on = b.findIndex((x) => x.getAttribute('aria-checked') === 'true'); b.forEach((x, i) => { x.tabIndex = i === Math.max(on, 0) ? 0 : -1 }) })
  const arrows = (e: React.KeyboardEvent) => { const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], b = [...(list.current?.querySelectorAll<HTMLElement>('[role=radio]') ?? [])], i = b.indexOf(document.activeElement as HTMLElement); if (!step || i < 0) return; e.preventDefault(); const to = b[(i + step + b.length) % b.length]!; to.focus(); to.click() }
  const typing = chosen && (chosen.freeform || f?.freeform)
  return <div className={cn('rk-step rk-step-survey', c.root)}><Title className={c.title}>{p.title}</Title><RichText text={p.description} className={cn('rk-description', c.description)} />
    <ul ref={list} role="radiogroup" aria-label={p.title} className={cn('rk-reasons', c.reasonList)} onKeyDown={arrows}>{p.reasons.map((r, i) => { const on = r.id === p.selectedReason; return <li key={r.id} role="presentation">{One ? <One reason={r} index={i} isSelected={on} onSelect={p.onSelectReason} /> : <button type="button" role="radio" aria-checked={on} className={cn('rk-reason', c.reasonButton, on && 'rk-reason-selected', on && c.reasonButtonSelected)} onClick={() => p.onSelectReason(r.id)}><span className="rk-radio" aria-hidden="true" /><span className={c.reasonLabel}>{r.label}</span></button>}</li> })}</ul>
    {f && !!f.options?.length && <fieldset className="rk-followup"><legend>{f.question}</legend>{f.options.map((o) => <label key={o.id} className="rk-option"><input type="radio" name={`${id}f`} checked={p.selectedFollowup === o.id} onChange={() => p.onSelectFollowup(o.id)} /><span>{o.label}</span></label>)}</fieldset>}
    {typing && <div className="rk-field">{f && !f.options?.length && f.question ? <label htmlFor={`${id}t`}>{f.question}</label> : null}<textarea id={`${id}t`} className={cn('rk-textarea', c.followupInput)} rows={3} maxLength={5000} aria-label={f?.question && !f.options?.length ? undefined : f?.placeholder || m.survey.followupAriaLabel} placeholder={f?.placeholder || m.survey.followupPlaceholder} value={p.followupResponse} onChange={(e) => p.onFollowupResponseChange(e.target.value)} /></div>}
    <div className="rk-actions"><button type="button" className={cn('rk-button rk-button-primary', c.continueButton)} disabled={!p.canContinue} onClick={p.onNext}>{m.common.continue}</button></div></div>
}
export function DefaultFeedback(p: FeedbackStepProps) {
  const m = words(p), c = p.classNames ?? {}, id = useId(), n = p.value.trim().length, ok = n ? n >= p.minLength : !p.required, hint = p.minLength ? formatMessage(m.feedback.placeholderWithMin, { minLength: p.minLength }) : m.feedback.placeholder
  return <div className={cn('rk-step rk-step-feedback', c.root)}><Title className={c.title}>{p.title}</Title><RichText text={p.description} className={cn('rk-description', c.description)} />
    <textarea className={cn('rk-textarea', c.textarea)} rows={5} maxLength={10_000} aria-label={p.title} aria-describedby={p.minLength ? `${id}n` : undefined} placeholder={p.placeholder || hint} required={p.required} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
    {p.minLength > 0 && <p id={`${id}n`} className={cn('rk-hint', c.characterCount)}>{n}/{p.minLength}</p>}
    <div className="rk-actions"><button type="button" className={cn('rk-button rk-button-primary', c.submitButton)} disabled={!ok} onClick={p.onSubmit}>{m.common.continue}</button></div></div>
}
export function DefaultConfirm(p: ConfirmStepProps) {
  const m = words(p), c = p.classNames ?? {}
  return <div className={cn('rk-step rk-step-confirm', c.root)}><Title className={c.title}>{p.title}</Title><RichText text={p.description} className={cn('rk-description', c.description)} />
    {!!p.losses?.length && <div className="rk-losses"><p className={cn('rk-losses-label', c.lossLabel)}>{p.lossesLabel || m.confirm.lossesLabel}</p><ul className={c.lossList}>{p.losses.map((l, i) => <li key={i} className={c.lossItem}><span className={cn('rk-bullet', c.lossBullet)} aria-hidden="true" />{l}</li>)}</ul></div>}
    {p.periodEndNotice && <p className={cn('rk-hint', c.periodEndNotice)}>{p.periodEndNotice}</p>}
    <div className="rk-actions"><button type="button" className={cn('rk-button rk-button-danger', c.confirmButton)} disabled={p.isProcessing} aria-busy={p.isProcessing} onClick={() => void p.onConfirm()}>{p.isProcessing ? m.common.processing : p.confirmLabel}</button><button type="button" className={cn('rk-button rk-button-secondary', c.goBackButton)} disabled={p.isProcessing} onClick={p.onGoBack}>{p.goBackLabel}</button></div></div>
}
export function DefaultSuccess(p: SuccessStepProps) {
  const m = words(p), c = p.classNames ?? {}
  return <div className={cn('rk-step rk-step-success', c.root)}><div className={cn('rk-tick', c.icon)} aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></div><Title className={c.title}>{p.title}</Title><RichText text={p.description} className={cn('rk-description', c.description)} /><div className="rk-actions"><button type="button" className={cn('rk-button rk-button-primary', c.closeButton)} onClick={p.onClose}>{m.common.done}</button></div></div>
}

// ---- Offers ----
type Kind = 'discount' | 'pause' | 'plan_change' | 'trial_extension' | 'contact' | 'redirect' | 'rebate'
/** What every offer card shares: the title, the words, and the two buttons. */
function Frame(p: OfferStepProps & { children?: ReactNode; accept?: () => void; cta?: string; blocked?: boolean; link?: string }) {
  const m = words(p), c = p.classNames ?? {}, o = p.offer, own = m.offer.acceptCta[o.type as Kind], cta = p.cta ?? (own || o.copy.cta), go = p.accept ?? (() => void p.onAccept())
  return <div className={cn('rk-step rk-step-offer', `rk-offer-${o.type}`, c.root)}>{p.title && <p className="rk-kicker">{p.title}</p>}<Title className={cn(c.title, c.headline)}>{o.copy.headline}</Title><RichText text={p.description} className={cn('rk-description', c.description)} /><RichText text={o.copy.body} className={cn('rk-description', c.body)} />{p.children && <div className={cn('rk-offer', c.card)}>{p.children}</div>}
    <div className="rk-actions"><button type="button" className={cn('rk-button rk-button-primary', c.acceptButton)} disabled={p.isProcessing || p.blocked} aria-busy={p.isProcessing} onClick={go}>{p.isProcessing ? m.common.processing : cta}</button><button type="button" className={cn('rk-button rk-button-secondary', c.declineButton)} disabled={p.isProcessing} onClick={p.onDecline}>{m.offer.declineCta || o.copy.declineCta}</button></div></div>
}
const main = (p: OfferStepProps) => p.subscriptions.find((s) => s.status.name !== 'canceled')
function DiscountBody(p: OfferStepProps & { of: OfferDecision }) {
  const m = words(p), o = p.of as unknown as DiscountOffer, item = main(p)?.items.length === 1 ? main(p)!.items[0]! : null, was = item ? item.price.amount.value * (item.quantity ?? 1) : 0, phrase = discountPhrase(o, m, p.locale), same = !o.amountOff || !o.currency || o.currency.toLowerCase() === (item?.price.amount.currency ?? 'usd').toLowerCase()
  return <>{phrase !== p.of.copy.headline && <p className={cn('rk-badge', p.classNames?.discountBadge)}>{phrase}</p>}{was > 0 && same && (o.percentOff || o.amountOff) ? <dl className={cn('rk-compare', p.classNames?.priceComparison)}><div><dt>{m.offer.now}</dt><dd><s>{formatMinor(was, item!.price.amount.currency, p.locale)}</s></dd></div><div className="rk-new"><dt>{m.offer.withOffer}</dt><dd>{formatMinor(lessDiscount(was, o), item!.price.amount.currency, p.locale)}</dd></div></dl> : null}</>
}
export const DefaultDiscountOffer = (p: OfferStepProps) => <Frame {...p}><DiscountBody {...p} of={p.offer} /></Frame>
const later = (o: PauseOffer, n: number) => { const d = new Date(); if (o.interval === 'week') d.setDate(d.getDate() + 7 * n); else d.setMonth(d.getMonth() + n); return d }
function PauseBody(p: OfferStepProps & { of: OfferDecision; months: number; onMonths: (n: number) => void }) {
  const m = words(p), o = p.of as unknown as PauseOffer, id = useId(), unit = o.interval === 'week' ? m.common.weeks : m.common.months
  return <><fieldset className={cn('rk-months', p.classNames?.pauseSlider)}><legend>{m.offer.pauseLabel}</legend>{Array.from({ length: Math.max(1, o.months) }, (_, i) => i + 1).map((n) => <label key={n} className="rk-option"><input type="radio" name={id} checked={p.months === n} onChange={() => p.onMonths(n)} /><span>{formatPlural(unit, n, p.locale)}</span></label>)}</fieldset><p className="rk-fact" aria-live="polite">{formatMessage(m.offer.pauseEyebrow, { date: formatDate(later(o, p.months), p.locale) ?? '' })}</p></>
}
export function DefaultPauseOffer(p: OfferStepProps) { const [months, set] = useState(1); return <Frame {...p} accept={() => void p.onAccept({ months })}><PauseBody {...p} of={p.offer} months={months} onMonths={set} /></Frame> }
function PlanBody(p: OfferStepProps & { of: OfferDecision; plan: string | null; onPlan: (id: string) => void; off?: DiscountOffer }) {
  const m = words(p), c = p.classNames ?? {}, plans = (p.of as unknown as PlanChangeOffer).plans, id = useId(), now = new Set(main(p)?.items.map((i) => i.price.id))
  return <div role="radiogroup" aria-label={m.offer.choosePlan} className={cn('rk-plans', c.planGrid)} data-count={Math.min(plans.length, 3)}>{plans.map((x) => { const on = p.plan === x.id, mine = now.has(x.id); return <label key={x.id} className={cn('rk-plan', c.planCard, on && 'rk-plan-selected', on && c.planCardSelected)}><span className="rk-plan-head"><input type="radio" name={id} checked={on} disabled={mine} onChange={() => p.onPlan(x.id)} /><b>{x.name ?? x.id}</b>{mine && <span className="rk-tag">{m.offer.currentPlanBadge}</span>}</span>{x.tagline && <span className="rk-soft">{x.tagline}</span>}<span className="rk-cost">{(p.off || x.msrp) && <s>{p.off ? planPrice({ ...x, priceLabel: undefined }, m, p.locale) : x.msrp}</s>} <b>{planPrice(x, m, p.locale, p.off)}</b></span>{!!x.features?.length && <ul>{x.features.map((f, i) => <li key={i}>{f}</li>)}</ul>}</label> })}</div>
}
export function DefaultPlanChangeOffer(p: OfferStepProps) {
  const m = words(p), plans = (p.offer as unknown as PlanChangeOffer).plans, [plan, set] = useState<string | null>(plans.length === 1 ? plans[0]!.id : null), name = plans.find((x) => x.id === plan)?.name
  return <Frame {...p} blocked={!plan} cta={!plan ? m.offer.choosePlan : name ? formatMessage(m.offer.switchToCta, { planName: name }) : undefined} accept={() => void p.onAccept({ planId: plan })}><PlanBody {...p} of={p.offer} plan={plan} onPlan={set} /></Frame>
}
function TrialBody(p: OfferStepProps & { of: OfferDecision }) {
  const m = words(p), s = main(p), end = s?.status.name === 'trial' ? new Date(s.status.trial.end) : null
  if (!end || Number.isNaN(end.getTime())) return <p className="rk-badge">{formatPlural(m.common.days, (p.of as unknown as TrialExtensionOffer).days, p.locale)}</p>
  end.setDate(end.getDate() + (p.of as unknown as TrialExtensionOffer).days); const date = formatDate(end, p.locale)!
  return <p className="rk-fact">{m.offer.newEndDateLabel.includes('{date}') ? formatMessage(m.offer.newEndDateLabel, { date }) : <>{m.offer.newEndDateLabel} <b>{date}</b></>}</p>
}
export const DefaultTrialExtensionOffer = (p: OfferStepProps) => <Frame {...p}><TrialBody {...p} of={p.offer} /></Frame>
/** Opened during the click itself, so the browser doesn't block it. */
const visit = (url: string, same: boolean) => { if (!/^(https?:|mailto:|tel:|\/)/i.test(url)) return; if (same) setTimeout(() => location.assign(url)); else window.open(url, '_blank', 'noopener') }
export const DefaultContactOffer = (p: OfferStepProps) => { const url = (p.offer as { url?: string }).url; return <Frame {...p} accept={() => { if (url) visit(url, /^(mailto|tel):/i.test(url)); void p.onAccept() }} /> }
export const DefaultRedirectOffer = (p: OfferStepProps) => <Frame {...p} accept={() => { visit((p.offer as unknown as RedirectOffer).url, false); void p.onAccept() }} />
type Give = 'card' | 'credit' | null
function RebateBody(p: OfferStepProps & { of: OfferDecision; give: Give; onGive: (g: Give) => void }) {
  const m = words(p).offer.rebate, o = p.of as unknown as RebateOffer, money = (n: number) => formatMinor(n, o.currency, p.locale), back = o.amountMinor + (o.taxMinor ?? 0), id = useId(), credit = o.creditMinor ?? back, extra = o.bonusMinor ? formatMessage(m.inclBonus, { amount: money(o.bonusMinor) }) : ''
  if (o.giveAs === 'choice') return <fieldset className="rk-give"><legend>{m.choiceLabel}</legend>{([['credit', m.creditLabel, extra, credit], ['card', m.cardLabel, o.taxMinor ? formatMessage(m.inclTax, { amount: money(o.taxMinor) }) : '', back]] as const).map(([k, title, note, sum]) => <label key={k} className="rk-option"><input type="radio" name={id} checked={p.give === k} onChange={() => p.onGive(k)} /><span><b>{title}</b>{note && <small> {note}</small>}</span><b>{money(sum)}</b></label>)}</fieldset>
  if (o.giveAs === 'credit') return <dl className="rk-receipt">{o.amountPaidMinor !== undefined && <><dt>{m.paidLabel}</dt><dd>{money(o.amountPaidMinor)}</dd></>}<dt className="rk-total">{m.creditLabel}{extra && <small> {extra}</small>}</dt><dd className="rk-total">{money(credit)}</dd></dl>
  return <dl className="rk-receipt">{o.amountPaidMinor !== undefined && <><dt>{m.paidLabel}</dt><dd>{money(o.amountPaidMinor)}</dd></>}<dt>{m.moneyBackLabel}{o.taxMinor ? <small> {formatMessage(m.inclTax, { amount: money(o.taxMinor) })}</small> : null}{o.paymentMethodLast4 && <small> {o.paymentMethodBrand} ••{o.paymentMethodLast4}</small>}</dt><dd className="rk-plus">+{money(back)}</dd>{o.netAfterRebateMinor !== undefined && <><dt className="rk-total">{m.netLabel}</dt><dd className="rk-total">{money(o.netAfterRebateMinor)}</dd></>}</dl>
}
const giving = (o?: OfferDecision) => (o as unknown as RebateOffer | undefined)?.giveAs
export function DefaultRebateOffer(p: OfferStepProps) {
  const way = giving(p.offer), [give, set] = useState<Give>(way === 'credit' ? 'credit' : null), wait = way === 'choice' && !give
  return <Frame {...p} blocked={wait} cta={wait ? words(p).offer.rebate.choose : undefined} accept={() => void p.onAccept(way && give ? { as: give } : undefined)}><RebateBody {...p} of={p.offer} give={give} onGive={set} /></Frame>
}
/** Your own kinds of offer, when you gave no component for them. */
export const DefaultCustomOffer = (p: OfferStepProps) => <Frame {...p} />
export function DefaultStackedOffer(p: OfferStepProps) {
  const m = words(p), a = p.offer, b = a.stackedOffer!, both = [a, b], pause = both.find((o) => o.type === 'pause'), plans = both.find((o) => o.type === 'plan_change'), off = both.find((o) => o.type === 'discount'), list = (plans as unknown as PlanChangeOffer | undefined)?.plans, [months, setMonths] = useState(1), [plan, setPlan] = useState<string | null>(list?.length === 1 ? list[0]!.id : null)
  const way = giving(both.find((o) => o.type === 'rebate')), [give, setGive] = useState<Give>(way === 'credit' ? 'credit' : null), pick = way === 'choice' && !give
  const result = { ...(way && give ? { as: give } : {}), ...(pause ? { months } : {}), ...(plans ? { planId: plan } : {}) }, one = a.type === 'plan_change' && !!off, wait = waits(a) ? (a.type === 'pause' ? m.offer.stacked.afterPause : m.offer.stacked.afterTrial) : null
  const body = (o: OfferDecision) => o.type === 'discount' ? <DiscountBody {...p} of={o} /> : o.type === 'pause' ? <PauseBody {...p} of={o} months={months} onMonths={setMonths} /> : o.type === 'plan_change' ? <PlanBody {...p} of={o} plan={plan} onPlan={setPlan} off={one ? (off as unknown as DiscountOffer) : undefined} /> : o.type === 'trial_extension' ? <TrialBody {...p} of={o} /> : o.type === 'rebate' ? <RebateBody {...p} of={o} give={give} onGive={setGive} /> : null
  // A cheaper plan with a discount reads as one offer, so the discount is said once and shown in each price.
  if (one) return <Frame {...p} blocked={!plan} cta={plan ? m.offer.acceptCta.plan_change || a.copy.cta : m.offer.choosePlan} accept={() => void p.onAccept(result)}><p className={cn('rk-badge', p.classNames?.discountBadge)}>{discountPhrase(off as unknown as DiscountOffer, m, p.locale)}</p>{body(a)}</Frame>
  return <Frame {...p} blocked={(!!plans && !plan) || pick} cta={plans && !plan ? m.offer.choosePlan : pick ? m.offer.rebate.choose : m.offer.stacked.acceptCta} accept={() => void p.onAccept(Object.keys(result).length ? result : undefined)}><section className="rk-part">{body(a)}</section><section className="rk-part"><h3>{b.copy.headline}</h3>{wait && <p className="rk-soft">{wait}</p>}<RichText text={b.copy.body} className="rk-description" />{body(b)}</section></Frame>
}
const CARDS: Record<string, (p: OfferStepProps) => React.ReactElement | null> = { discount: DefaultDiscountOffer, pause: DefaultPauseOffer, plan_change: DefaultPlanChangeOffer, trial_extension: DefaultTrialExtensionOffer, contact: DefaultContactOffer, redirect: DefaultRedirectOffer, rebate: DefaultRebateOffer }
const SLOT = { discount: 'DiscountOffer', pause: 'PauseOffer', plan_change: 'PlanChangeOffer', trial_extension: 'TrialExtensionOffer', contact: 'ContactOffer', redirect: 'RedirectOffer', rebate: 'RebateOffer' } as const
/** Picks the right card: a pair, your own component, or ours. */
export function DefaultOffer(p: OfferStepProps) {
  const C = p.offer.stackedOffer ? p.components?.StackedOffer ?? DefaultStackedOffer : p.components?.[SLOT[p.offer.type as Kind]] ?? CARDS[p.offer.type] ?? DefaultCustomOffer
  return <C {...p} />
}
