import type { AcceptedOffer, Appearance, DirectSubscription, DiscountOffer, OfferDecision, OfferConfig, OfferCopy, PlanOption, When } from './types'
import { formatMessage, formatPlural, type CancelFlowMessages } from './messages'
export const cn = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ')
/** An amount in whole units, such as 29 for $29. */
export function formatPrice(amount: number, currency = 'usd', locale?: string) {
  const o = { style: 'currency', currency: currency.toUpperCase(), currencyDisplay: 'narrowSymbol' } as const, whole = Number.isInteger(amount) ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}
  try { return new Intl.NumberFormat(locale, { ...o, ...whole }).format(amount) } catch { return `${amount} ${currency.toUpperCase()}` }
}
/** Cents to dollars, and the right thing for currencies without cents. */
export function toMajor(minor: number, currency = 'usd') { let digits = 2; try { digits = new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).resolvedOptions().maximumFractionDigits ?? 2 } catch { /* two is usual */ } return minor / 10 ** digits }
export const formatMinor = (minor: number, currency = 'usd', locale?: string) => formatPrice(toMajor(minor, currency), currency, locale)
export const calculateDiscountedPrice = (price: number, percentOff: number) => Math.round(price * (100 - percentOff)) / 100
export function formatDate(v: When | null | undefined, locale?: string) { if (!v) return null; const d = new Date(v); if (Number.isNaN(d.getTime())) return null; try { return d.toLocaleDateString(locale, { dateStyle: 'long' }) } catch { return d.toISOString().slice(0, 10) } }
export function formatPeriodEnd(s: DirectSubscription | undefined, locale?: string) { return s && s.status.name !== 'canceled' ? formatDate(s.status.currentPeriod?.end ?? (s.status.name === 'trial' ? s.status.trial.end : null), locale) : null }
/** "30% off for 3 months" */
export function discountPhrase(o: Pick<DiscountOffer, 'percentOff' | 'amountOff' | 'currency' | 'duration' | 'durationInMonths'>, m: CancelFlowMessages, locale?: string) {
  const t = m.offer.discount, discount = o.percentOff ? formatMessage(t.percentOff, { percent: o.percentOff }) : o.amountOff ? formatMessage(t.amountOff, { amount: formatMinor(o.amountOff, o.currency, locale) }) : t.unspecified
  if (o.duration === 'forever') return formatMessage(t.forLife, { discount })
  if (o.duration === 'once') return formatMessage(t.nextRenewal, { discount })
  return o.durationInMonths ? formatPlural(t.forMonths, o.durationInMonths, locale, { discount }) : discount
}
export const lessDiscount = (minor: number, o: Pick<DiscountOffer, 'percentOff' | 'amountOff'>) => Math.max(0, Math.round(o.percentOff ? minor * (1 - o.percentOff / 100) : minor - (o.amountOff ?? 0)))
export function planPrice(p: PlanOption, m: CancelFlowMessages, locale?: string, off?: DiscountOffer) {
  if (p.priceLabel && !off) return p.priceLabel
  const n = p.duration?.intervalCount ?? 1, i = p.duration?.interval
  return `${formatMinor(off ? lessDiscount(p.amount.value, off) : p.amount.value, p.amount.currency, locale)}${i ? `/${n > 1 && i !== 'year' ? formatPlural({ day: m.common.days, week: m.common.weeks, month: m.common.months }[i], n, locale) : `${n > 1 ? `${n} ` : ''}${m.offer.planInterval[i]}`}` : ''}`
}
export const BUILT_IN_STEP_TYPES: ReadonlySet<string> = new Set(['survey', 'offer', 'feedback', 'confirm', 'success'])
export const BUILT_IN_OFFER_TYPES: ReadonlySet<string> = new Set(['discount', 'pause', 'plan_change', 'trial_extension', 'contact', 'redirect', 'rebate'])
export const waits = (o: OfferConfig) => o.type === 'pause' || o.type === 'trial_extension'
export function defaultCopy(o: OfferConfig, m: CancelFlowMessages, locale?: string): OfferCopy {
  const d = m.offer.defaultCopy, k = BUILT_IN_OFFER_TYPES.has(o.type) ? (o.type as keyof Omit<typeof d, 'declineCta'>) : 'custom', p = d[k], n = o.type === 'pause' ? (o as { months: number }).months : o.type === 'trial_extension' ? (o as { days: number }).days : 0
  return { headline: o.type === 'discount' ? discountPhrase(o as DiscountOffer, m, locale) : p.headline, body: typeof p.body === 'string' ? p.body : formatPlural(p.body, n, locale), cta: ((o.type === 'contact' || o.type === 'redirect') && (o as { label?: string }).label) || p.cta, declineCta: d.declineCta }
}
type Input = OfferConfig & { copy?: Partial<OfferCopy>; decisionId?: string; stackedOffer?: Input }
export function decide(o: Input, m: CancelFlowMessages, locale?: string): OfferDecision {
  const base = defaultCopy(o, m, locale), own = o.copy ?? {}, copy = { headline: own.headline || base.headline, body: own.body ?? base.body, cta: own.cta || base.cta, declineCta: own.declineCta || base.declineCta }
  return { ...o, copy, stackedOffer: o.stackedOffer && decide(o.stackedOffer, m, locale) } as OfferDecision
}
/** What the customer took, without the wording. */
export function taken(o: OfferDecision, result: Record<string, unknown> | undefined, reasonId?: string): AcceptedOffer { const { copy: _c, decisionId: _d, stackedOffer: _s, ...config } = o; return { ...config, ...(reasonId ? { reasonId } : {}), ...(result ? { result } : {}) } as AcceptedOffer }
const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
export const appearanceToStyle = (a?: Appearance) => Object.fromEntries(Object.entries(a?.variables ?? {}).filter(([, v]) => v).map(([k, v]) => [`--rk-${kebab(k)}`, v])) as Record<`--rk-${string}`, string>
/** The day billing starts again. From December 31, two months is the last day of February, never March 3. */
export const pauseEnds = (o: { interval?: string }, n: number, from = new Date()) => { const d = new Date(from), day = d.getDate(); if (o.interval === 'week') d.setDate(day + 7 * n); else { d.setMonth(d.getMonth() + n); if (d.getDate() !== day) d.setDate(0) } return d }
