/** Wording that depends on when a cancellation takes effect. */
export interface TimingVariants { immediate: string; atPeriodEnd: string }
export type TimingAware = string | TimingVariants
/** One message in each plural form a language has. `{count}` is the number. */
export interface PluralForms { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string }
export interface SavedOfferCopy { title: string; description: string }
interface Pitch { headline: string; body: string; cta: string }
type PluralPitch = Omit<Pitch, 'body'> & { body: PluralForms }
export interface CancelFlowMessages {
  common: Record<'continue' | 'back' | 'close' | 'done' | 'processing' | 'tryAgain' | 'loading' | 'loadError' | 'error' | 'cancelNow', string> & { days: PluralForms; months: PluralForms; weeks: PluralForms }
  survey: { title: string; followupPlaceholder: string; followupAriaLabel: string }
  feedback: { title: string; placeholder: string; /** With `{minLength}`. */ placeholderWithMin: string }
  confirm: { title: string; lossesLabel: string; cta: TimingAware; goBack: string; /** With `{periodEnd}`. */ periodEndNotice: TimingAware }
  consent: { title: string; body: string; show: string; skip: string }
  active: { discount: string; pause: string; /** With `{date}`. */ until: string }
  success: {
    saved: SavedOfferCopy & { discount: SavedOfferCopy; pause: SavedOfferCopy & { /** With `{resumeDate}`. */ resumeDescription: string }; trial_extension: SavedOfferCopy; plan_change: SavedOfferCopy & { scheduled: SavedOfferCopy }; rebate: SavedOfferCopy & { credit: SavedOfferCopy }; contact: SavedOfferCopy; stacked: SavedOfferCopy & { afterPauseDescription: string; afterTrialDescription: string; failedDescription: string } }
    cancelled: { title: TimingAware; description: TimingAware }
  }
  offer: {
    pauseLabel: string; /** With `{date}`. */ pauseEyebrow: string; newEndDateLabel: string; currentPlanBadge: string; choosePlan: string; /** With `{planName}`. */ switchToCta: string
    /** Left empty, the offer's own button text is used. */
    acceptCta: Record<'discount' | 'pause' | 'trial_extension' | 'plan_change' | 'contact' | 'redirect' | 'rebate', string>
    declineCta: string
    rebate: { paidLabel: string; moneyBackLabel: string; /** With `{amount}`. */ inclTax: string; netLabel: string; creditLabel: string; cardLabel: string; /** With `{amount}`. */ inclBonus: string; choiceLabel: string; choose: string }
    stacked: { acceptCta: string; afterPause: string; afterTrial: string }
    discount: { /** With `{percent}`. */ percentOff: string; /** With `{amount}`. */ amountOff: string; unspecified: string; /** The next three are with `{discount}`. */ nextRenewal: string; forLife: string; forMonths: PluralForms }
    planInterval: Record<'day' | 'week' | 'month' | 'year', string>
    now: string; withOffer: string
    defaultCopy: { discount: Pitch; pause: PluralPitch; plan_change: Pitch; trial_extension: PluralPitch; contact: Pitch; redirect: Pitch; rebate: Pitch; custom: Pitch; declineCta: string }
  }
}
export type MessagesPatch<T = CancelFlowMessages> = { [K in keyof T]?: T[K] extends string ? string : T[K] extends TimingAware ? string | Partial<TimingVariants> : T[K] extends PluralForms ? string | Partial<PluralForms> : MessagesPatch<T[K]> }
export interface I18nConfig { /** Such as 'fr' or 'pt-BR'. Also sets how dates and amounts look. */ locale?: string; /** Your own wording, by language: `{ en: { confirm: { cta: 'Turn off auto-renew' } } }`. */ messages?: Record<string, MessagesPatch> }

export const defaultMessages: CancelFlowMessages = {
  common: { continue: 'Continue', back: 'Back', close: 'Close', done: 'Done', processing: 'One moment…', tryAgain: 'Try again', loading: 'Loading…', loadError: 'We couldn’t open this. Please try again, or contact support and we’ll help you.', error: 'That didn’t work. Please try again.', cancelNow: 'Cancel now', days: { one: '{count} day', other: '{count} days' }, months: { one: '{count} month', other: '{count} months' }, weeks: { one: '{count} week', other: '{count} weeks' } },
  survey: { title: 'Why are you leaving?', followupPlaceholder: 'Tell us a little more', followupAriaLabel: 'Tell us a little more' },
  feedback: { title: 'Is there anything we could do better?', placeholder: 'Your thoughts', placeholderWithMin: 'Your thoughts, at least {minLength} characters' },
  confirm: { title: 'Cancel your subscription?', lossesLabel: 'You’ll lose access to:', cta: 'Cancel my subscription', goBack: 'Keep my subscription', periodEndNotice: { immediate: '', atPeriodEnd: 'You can keep using it until {periodEnd}.' } },
  consent: { title: 'Would you like to see an offer first?', body: 'You can cancel right now, or look at an offer before you decide. Looking changes nothing.', show: 'Show me the offer', skip: 'No thanks, continue' },
  active: { discount: 'Your discount is already on{until}.', pause: 'Your subscription is paused{until}. You won’t be charged.', until: ' until {date}' },
  success: {
    saved: {
      title: 'You’re all set', description: 'Thank you for staying with us.', discount: { title: 'Your discount is on', description: 'You’ll see it on your next invoice.' }, pause: { title: 'Your subscription is paused', description: 'You won’t be charged while it’s paused.', resumeDescription: 'You won’t be charged until {resumeDate}.' }, trial_extension: { title: 'Your trial is longer now', description: 'Take the time you need.' },
      plan_change: { title: 'You’ve switched plans', description: 'Your new plan is active.', scheduled: { title: 'Your plan change is set', description: 'You move to your new plan when this billing period ends.' } }, rebate: { title: 'Your money is on its way', description: 'Refunds usually take 5 to 10 days to reach your card.', credit: { title: 'Your credit is ready', description: 'We’ll take it off your next bills.' } }, contact: { title: 'We’ll take it from here', description: 'Your subscription hasn’t changed.' },
      stacked: { title: 'Both offers are yours', description: 'We’ve applied them to your subscription.', afterPauseDescription: 'The second one starts when your subscription resumes.', afterTrialDescription: 'The second one starts when your trial ends.', failedDescription: 'We couldn’t apply your other offer. Please contact support.' },
    },
    cancelled: { title: 'Your subscription is cancelled', description: { immediate: 'You won’t be charged again.', atPeriodEnd: 'You won’t be charged again. You can keep using it until your paid time runs out.' } },
  },
  offer: {
    pauseLabel: 'Pause for', pauseEyebrow: 'Billing starts again {date}', newEndDateLabel: 'Your trial would run until', currentPlanBadge: 'Your plan now', choosePlan: 'Choose a plan', switchToCta: 'Switch to {planName}',
    acceptCta: { discount: '', pause: '', trial_extension: '', plan_change: '', contact: '', redirect: '', rebate: '' }, declineCta: '',
    rebate: { paidLabel: 'You paid', moneyBackLabel: 'Money back', inclTax: 'includes {amount} tax', netLabel: 'Your cost for this period', creditLabel: 'Credit for your next bills', cardLabel: 'Back to your card', inclBonus: 'includes {amount} extra', choiceLabel: 'How would you like it?', choose: 'Choose one' }, stacked: { acceptCta: 'Accept both offers', afterPause: 'Starts when your subscription resumes', afterTrial: 'Starts when your trial ends' },
    discount: { percentOff: '{percent}% off', amountOff: '{amount} off', unspecified: 'A discount', nextRenewal: '{discount} your next invoice', forLife: '{discount} for good', forMonths: { one: '{discount} for {count} month', other: '{discount} for {count} months' } },
    planInterval: { day: 'day', week: 'week', month: 'month', year: 'year' }, now: 'Now', withOffer: 'With this offer',
    defaultCopy: {
      discount: { headline: 'Stay for less', body: 'Keep everything you have, at a lower price.', cta: 'Take the discount' }, pause: { headline: 'Take a break', body: { one: 'Pause for {count} month. You won’t be charged, and nothing is deleted.', other: 'Pause for up to {count} months. You won’t be charged, and nothing is deleted.' }, cta: 'Pause my subscription' }, plan_change: { headline: 'Would another plan fit better?', body: 'Switch now and keep your account.', cta: 'Switch plan' },
      trial_extension: { headline: 'Need more time?', body: { one: 'Have {count} more day to try everything, free.', other: 'Have {count} more days to try everything, free.' }, cta: 'Extend my trial' }, contact: { headline: 'Can we help?', body: 'Tell us what’s wrong and we’ll try to fix it.', cta: 'Contact us' }, redirect: { headline: 'Before you go', body: '', cta: 'Take a look' }, rebate: { headline: 'Get some money back', body: 'Stay, and we’ll refund part of your last payment.', cta: 'Accept the refund' }, custom: { headline: 'We have an offer for you', body: '', cta: 'Accept' }, declineCta: 'No thanks',
    },
  },
}
/** Where the wording has plural forms, or depends on when a cancellation takes effect. */
export const PLURAL_PATHS: ReadonlySet<string> = new Set(['common.days', 'common.months', 'common.weeks', 'offer.discount.forMonths', 'offer.defaultCopy.pause.body', 'offer.defaultCopy.trial_extension.body'])
export const TIMING_AWARE_PATHS: ReadonlySet<string> = new Set(['confirm.cta', 'confirm.periodEndNotice', 'success.cancelled.title', 'success.cancelled.description'])

type Any = Record<string, unknown>
const languages = new WeakMap<object, string>(), isObj = (v: unknown): v is Any => !!v && typeof v === 'object' && !Array.isArray(v)
function merge(base: Any, patch: unknown, lang: string, at = ''): Any {
  if (!isObj(patch)) return base
  const out: Any = { ...base }
  for (const [k, v] of Object.entries(patch)) {
    const path = at ? `${at}.${k}` : k, was = base[k]
    if (v === undefined || v === '' || !(k in base)) continue
    if (PLURAL_PATHS.has(path)) {
      // A new `other` replaces every form, so two languages never mix in one sentence.
      const next = typeof v === 'string' ? { other: v } : isObj(v) ? (v.other ? { ...v } : { ...(was as Any), ...v }) : was
      if (typeof v === 'string' || (isObj(v) && v.other)) languages.set(next as object, lang); else if (isObj(was) && languages.has(was)) languages.set(next as object, languages.get(was)!)
      out[k] = next
    } else if (TIMING_AWARE_PATHS.has(path)) out[k] = typeof v === 'string' ? v : { ...(typeof was === 'string' ? { immediate: was, atPeriodEnd: was } : (was as Any)), ...Object.fromEntries(Object.entries(v as Any).filter(([, x]) => x)) }
    else if (isObj(was)) out[k] = merge(was, v, lang, path)
    else if (typeof v === 'string') out[k] = v
  }
  return out
}
/** English first, then the server's translation, then your own wording: the plain language before the regional one. */
export function buildMessages(i18n?: I18nConfig, pack?: MessagesPatch): CancelFlowMessages {
  const locale = i18n?.locale ?? 'en', short = locale.split('-')[0]!, own = i18n?.messages ?? {}
  let m = merge(defaultMessages as unknown as Any, pack, locale)
  for (const k of new Set([short, locale])) m = merge(m, own[k], k)
  return m as unknown as CancelFlowMessages
}
export const selectTiming = (v: TimingAware, atPeriodEnd: boolean | null) => (typeof v === 'string' ? v : atPeriodEnd === false ? v.immediate : v.atPeriodEnd)
export const formatMessage = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all))
export function formatPlural(forms: PluralForms, count: number, locale = 'en', vars: Record<string, string | number> = {}) {
  let kind: Intl.LDMLPluralRule = 'other'
  try { kind = new Intl.PluralRules(languages.get(forms) ?? (Object.values(defaultForms()).includes(forms) ? 'en' : locale)).select(count) } catch { /* an unknown language uses the general form */ }
  return formatMessage(forms[kind] ?? forms.other, { count, ...vars })
}
const defaultForms = () => ({ a: defaultMessages.common.days, b: defaultMessages.common.months, c: defaultMessages.common.weeks, d: defaultMessages.offer.discount.forMonths, e: defaultMessages.offer.defaultCopy.pause.body, f: defaultMessages.offer.defaultCopy.trial_extension.body })

/** The server translates the pop-up's wording. This puts it where this package keeps the same sentences. */
export function fromServer(m: Record<string, string> | undefined): MessagesPatch | undefined {
  if (!m || !Object.keys(m).length) return undefined
  const s = (k: string, vars: Record<string, string> = {}) => (m[k] ? formatMessage(m[k]!, vars) : undefined), pair = (title: string, description: string, vars?: Record<string, string>) => ({ title: s(title), description: s(description, vars) })
  return {
    common: { continue: s('next'), back: s('back'), close: s('close'), done: s('goToAccount'), loading: s('loading'), tryAgain: s('tryAgain'), loadError: s('errorBody'), cancelNow: s('cancelNow'), months: m.months ? { one: s('month'), other: s('months', { n: '{count}' }) } : undefined },
    confirm: { cta: s('confirmCancel'), goBack: s('keep'), lossesLabel: s('losing'), periodEndNotice: { atPeriodEnd: s('okCancelBody', { date: '{periodEnd}' }) } }, consent: { title: s('askTitle'), body: s('askBody'), show: s('showOffer'), skip: s('declineAsked') },
    active: { discount: s('discountActiveBody'), pause: s('pauseActiveBody'), until: s('until') },
    success: { saved: { title: s('okCustom'), discount: pair('okDiscount', 'okDiscountBody'), pause: { ...pair('okPause', 'okPauseBody'), resumeDescription: s('okPauseBody', { date: '{resumeDate}' }) }, trial_extension: { title: s('okTrial') }, plan_change: { description: s('okPlanBody') }, rebate: { description: s('okRebateBody'), credit: { description: s('okCreditBody') } }, contact: pair('okContact', 'okContactBody'), stacked: { title: s('okBoth'), failedDescription: s('pairFailed') } }, cancelled: { title: s('okCancel'), description: s('okCancelNow') } },
    offer: { pauseLabel: s('pauseFor'), pauseEyebrow: s('resumes'), newEndDateLabel: s('newTrialEnd', { date: '{date}' }), choosePlan: s('choosePlanFirst'), switchToCta: s('choosePlan', { plan: '{planName}' }), now: s('now'), withOffer: s('withOffer'), rebate: { paidLabel: s('youPaid'), moneyBackLabel: s('moneyBack'), inclTax: s('includesTax', { tax: '{amount}' }), netLabel: s('yourNet'), creditLabel: s('asCredit'), cardLabel: s('toCard'), inclBonus: s('includesBonus', { bonus: '{amount}' }), choiceLabel: s('giveChoice'), choose: s('chooseOption') }, stacked: { acceptCta: s('acceptBoth'), afterPause: s('startsResume'), afterTrial: s('startsTrial') } },
  }
}
