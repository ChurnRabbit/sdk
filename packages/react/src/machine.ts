import { connect, type Accepted, type Opened } from './api'
import { BUILT_IN_OFFER_TYPES, BUILT_IN_STEP_TYPES, decide, taken, waits } from './format'
import { buildMessages, fromServer, type CancelFlowMessages } from './messages'
import type { AcceptedOffer, DirectSubscription, FlowConfig, FlowState, OfferCallback, OfferDecision, ReasonConfig, ResolvedStep, Step, When } from './types'

const HANDLE: Record<string, 'handleDiscount' | 'handlePause' | 'handlePlanChange' | 'handleTrialExtension' | 'handleRebate'> = { discount: 'handleDiscount', pause: 'handlePause', plan_change: 'handlePlanChange', trial_extension: 'handleTrialExtension', rebate: 'handleRebate' }
const HEAR: Record<string, 'onDiscount' | 'onPause' | 'onPlanChange' | 'onTrialExtension' | 'onRebate'> = { discount: 'onDiscount', pause: 'onPause', plan_change: 'onPlanChange', trial_extension: 'onTrialExtension', rebate: 'onRebate' }
const WIRE: Record<string, string> = { DISCOUNT: 'discount', PAUSE: 'pause', PLAN_CHANGE: 'plan_change', TRIAL_EXTENSION: 'trial_extension', REBATE: 'rebate' }
const ASKED = new Set(['discount', 'rebate', 'trial_extension', 'redirect'])
const asError = (e: unknown) => (e instanceof Error ? e : new Error(String(e)))
const quietly = async (fn?: () => unknown) => { try { await fn?.() } catch (e) { console.error('[churnrabbit]', e) } }
const iso = (v?: When) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined }
const CHOICE = { months: 'pause', planId: 'plan_change', as: 'rebate' } as const
/** Each offer of a pair hears only its own choice, plus anything else that was passed. */
function own(o: OfferDecision, result?: Record<string, unknown>) { if (!result) return undefined; const mine = Object.fromEntries(Object.entries(result).filter(([k]) => !(k in CHOICE) || CHOICE[k as keyof typeof CHOICE] === o.type)); return Object.keys(mine).length ? mine : undefined }
interface Shown { id: string; offer: OfferDecision; surveyOffer: boolean; presentedAt: string; acceptedAt?: string; declinedAt?: string }

/** The whole flow without any screen: what comes next, what was chosen, and who does the billing. */
export class CancelFlowMachine {
  private state: FlowState; private listeners = new Set<() => void>(); private steps: ResolvedStep[] = []; private history: string[] = []; private text: CancelFlowMessages; private words = 'en'; private translated: string | null = null
  private call: ReturnType<typeof connect> | null; private token: string | null = null; private loading: Promise<void> | null = null; private dead = false; private asked = false; private needsAsk = false; private recorded = false
  private shown: Shown[] = []; private answers: Record<string, unknown> = {}; private surveySeen = false; private queue: Promise<unknown> = Promise.resolve()
  /** What already went through, so trying again after an error never does it twice. */
  private done = new Set<string>(); private kept: Accepted | null = null; private took: AcceptedOffer | null = null

  constructor(private config: FlowConfig) {
    this.call = config.apiBaseUrl !== undefined ? connect(config.apiBaseUrl) : null; this.text = buildMessages(config.i18n); this.words = this.pickLocale()
    this.state = { step: '', currentStepId: '', selectedReason: null, selectedFollowup: null, followupResponse: '', feedback: '', outcome: null, acceptedOffer: null, isProcessing: false, error: null, isLoading: !!config.session, loadError: null, customer: config.customer ?? null, subscriptions: config.subscriptions ?? [], cancelAtPeriodEnd: config.cancelAtPeriodEnd ?? null, planChangeAtTermEnd: false, cancelNow: false, askBeforeOffer: false, activeOffer: null, endsAt: null }
    if (!config.session) { this.steps = this.build(config.steps?.length ? config.steps : [{ type: 'survey' }, { type: 'feedback' }, { type: 'confirm' }]); this.enter(this.steps[0]?.guid, true) }
  }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  getSnapshot = () => this.state
  /** New callbacks and wording on each render. Who the customer is, and the steps, stay as they were when the flow opened. */
  update(config: FlowConfig) {
    const was = this.config; this.config = { ...config, session: was.session, steps: was.steps, appId: was.appId }
    if (JSON.stringify(was.i18n) !== JSON.stringify(config.i18n)) { this.text = buildMessages(config.i18n, this.pack); this.words = this.pickLocale(); this.set({}) }
  }
  private pack: Parameters<typeof buildMessages>[1]
  private pickLocale() { const l = this.config.i18n?.locale ?? this.translated ?? 'en', short = l.split('-')[0]!; return short === 'en' || this.translated || this.config.i18n?.messages?.[l] || this.config.i18n?.messages?.[short] ? l : 'en' }
  private set(patch: Partial<FlowState>) { this.state = { ...this.state, ...patch }; this.listeners.forEach((f) => f()) }

  // ---- Opening ----
  /** Fetches the flow from the dashboard. Does nothing without `session`. */
  start(): Promise<void> {
    if (!this.config.session || this.token) return Promise.resolve()
    return (this.loading ??= this.open().finally(() => { this.loading = null }))
  }
  private async open() {
    const c = this.config
    this.set({ isLoading: true, loadError: null })
    try {
      if (!this.call) throw new Error('apiBaseUrl is missing. Set it to the address of your ChurnRabbit.')
      const handlers = Object.values(HANDLE).filter((k) => c[k]) as string[]
      if (c.customOfferTypes?.length) handlers.push('handleCustomOffer')
      const o = await this.call<Opened>('sdk-start', { session: c.session, pairs: !!c.stackedOffers, customTypes: c.customOfferTypes ?? [], customerAttributes: plain(c.customerAttributes), handlers, hasSupportHandler: !!c.onAccept, locale: c.i18n?.locale ?? (typeof navigator === 'undefined' ? 'en' : navigator.language) })
      if (this.dead) { void this.call('close', {}, o.token, true).catch(() => {}); return }
      this.token = o.token; this.translated = o.translation && o.translation !== 'DEFAULT' ? o.language ?? null : null
      this.pack = fromServer(o.messages); this.text = buildMessages({ ...c.i18n, locale: c.i18n?.locale ?? this.translated ?? undefined }, this.pack); this.words = this.pickLocale()
      this.steps = this.build(this.blend(o.sdk.steps as unknown as Step[], c.steps ?? [])); this.needsAsk = o.askFirst
      this.set({ isLoading: false, customer: { ...o.sdk.customer!, ...c.customer, id: o.sdk.customer!.id }, subscriptions: o.sdk.subscriptions.length ? o.sdk.subscriptions : c.subscriptions ?? [], cancelAtPeriodEnd: o.sdk.cancelAtPeriodEnd, planChangeAtTermEnd: o.sdk.planChangeAtTermEnd, cancelNow: o.cancelNow, activeOffer: o.activeOffer && { type: o.activeOffer.type === 'PAUSE' ? 'pause' : 'discount', until: o.activeOffer.until } })
      this.enter(this.steps[0]?.guid, true)
    } catch (e) { if (!this.dead) this.set({ isLoading: false, loadError: asError(e) }) }
  }
  retry = () => { void this.start() }
  /** Your own steps change ours of the same type. New ones go in before the last question, so nobody misses them. */
  private blend(server: Step[], local: Step[]): Step[] {
    const out = [...server], used = new Set<number>(), extra: Step[] = []
    for (const l of local) {
      const i = out.findIndex((s, k) => !used.has(k) && (l.guid ? s.guid === l.guid : s.type === l.type))
      if (i < 0) { extra.push(l); continue }
      const s = out[i]!, mine = Object.fromEntries(Object.entries(l).filter(([k, v]) => v !== undefined && k !== 'guid'))
      used.add(i); out[i] = { ...s, ...mine } as Step
      // Reasons the server doesn't know can't be recorded, so ours stay and only what they say changes.
      if (l.type === 'survey' && 'reasons' in l && l.reasons) (out[i] as { reasons?: ReasonConfig[] }).reasons = ((s as { reasons?: ReasonConfig[] }).reasons ?? []).map((r) => ({ ...r, ...(l.reasons as ReasonConfig[]).find((x) => x.id === r.id) }))
    }
    const at = out.findIndex((s) => s.type === 'confirm')
    out.splice(at < 0 ? out.length : at, 0, ...extra.filter((s) => s.type !== 'success')); out.push(...extra.filter((s) => s.type === 'success')); return out
  }
  private build(list: Step[]): ResolvedStep[] {
    const seen: Record<string, number> = {}, out = list.map((s) => {
      const n = (seen[s.type] = (seen[s.type] ?? 0) + 1), r = { ...s, guid: s.guid ?? (n > 1 ? `${s.type}-${n}` : s.type) } as ResolvedStep, o = (s as { offer?: Parameters<typeof decide>[0] }).offer
      if (r.type === 'offer') r.offer = o && this.usable(o) ? decide(o, this.text, this.words) : undefined
      return r
    }).filter((s) => s.type !== 'offer' || s.offer), end = out.filter((s) => s.type === 'success')
    return [...out.filter((s) => s.type !== 'success'), end[0] ?? { type: 'success', guid: 'success' }]
  }
  /** Only the server can hold a second offer back until a pause or trial ends. */
  private usable(o: { type: string; stackedOffer?: { type: string } }) { return !!this.config.session || !o.stackedOffer || !waits(o as never) }

  // ---- Where we are ----
  get messages() { return this.text }
  get locale() { return this.words }
  get customer() { return this.state.customer }
  get reasons(): ReasonConfig[] { return this.survey?.reasons ?? [] }
  private get survey() { return this.currentStep?.type === 'survey' ? this.currentStep : this.steps.find((s) => s.type === 'survey') }
  private get reason() { return this.reasons.find((r) => r.id === this.state.selectedReason) }
  /** The steps as they stand now, with the offer for the chosen reason in its place. */
  private get path(): ResolvedStep[] {
    const s = this.steps.find((x) => x.type === 'survey'), r = s?.reasons?.find((x) => x.id === this.state.selectedReason), pick = r?.followUp?.options?.find((o) => o.id === this.state.selectedFollowup), offer = pick?.offer ?? r?.offer
    if (!s || !offer || !this.usable(offer)) return this.steps
    const extra: ResolvedStep = { type: 'offer', guid: `${s.guid}:${pick?.offer ? pick.id : r!.id}`, surveyOffer: true, offer: decide(offer, this.text, this.words) }
    return this.steps.flatMap((x) => (x === s ? [x, extra] : [x]))
  }
  get currentStep(): ResolvedStep | undefined { return this.path.find((s) => s.guid === this.state.currentStepId) }
  get currentOffer(): OfferDecision | null { return this.currentStep?.offer ?? null }
  getStepConfig(type: string) { return this.path.find((s) => s.type === type) }
  get canGoBack() { return this.history.length > 0 && this.state.step !== 'success' && !this.state.isProcessing }
  private get counted() { return this.path.filter((s) => s.type !== 'success' && !s.surveyOffer) }
  get stepIndex() { const s = this.currentStep; if (!s) return 0; if (s.type === 'success') return this.counted.length; const id = s.surveyOffer ? s.guid.slice(0, s.guid.lastIndexOf(':')) : s.guid; return this.counted.findIndex((x) => x.guid === id) }
  get totalSteps() { return this.counted.length }
  /** Whether the survey has all it needs. */
  get canContinue() {
    const r = this.reason, f = r?.followUp, typed = this.state.followupResponse.trim()
    if (this.currentStep?.type === 'feedback') { const s = this.currentStep, n = this.state.feedback.trim().length; return n ? n >= (s.minLength ?? 0) : !s.required }
    if (this.currentStep?.type !== 'survey') return true
    if (!r) return false
    if (!f) return true
    if (typed && typed.length < (f.minLength ?? 0)) return false
    return !f.required || !!this.state.selectedFollowup || (!!f.freeform && !!typed)
  }

  private enter(guid: string | undefined, first = false) {
    const next = this.path.find((s) => s.guid === guid), prev = this.state.step
    if (!next) return
    this.set({ step: next.type, currentStepId: next.guid, error: null, askBeforeOffer: false })
    if (next.type === 'survey' && !this.surveySeen) { this.surveySeen = true; this.tell({ type: 'survey_shown' }) }
    if (next.offer) { if (this.needsAsk && !this.asked && [next.offer, next.offer.stackedOffer].some((o) => o && ASKED.has(o.type))) this.set({ askBeforeOffer: true }); else this.show(next) }
    if (!first) void quietly(() => this.config.onStepChange?.(next.type, prev))
  }
  private show(s: ResolvedStep) {
    if (this.shown.some((x) => x.id === s.guid)) return
    this.shown.push({ id: s.guid, offer: s.offer!, surveyOffer: !!s.surveyOffer, presentedAt: new Date().toISOString() }); if (s.offer!.decisionId) this.tell({ type: 'offer_shown', offerId: s.offer!.decisionId })
  }
  /** Small notes to the server, in order. A lost one never stops the customer. */
  private tell(e: Record<string, unknown>) { if (this.token && this.call) { const t = this.token, call = this.call; this.queue = this.queue.then(() => call('event', e, t, true)).catch(() => {}) } }
  private forward() { const p = this.path, i = p.findIndex((s) => s.guid === this.state.currentStepId), next = p[i + 1]; if (next && next.type !== 'success') { this.history.push(this.state.currentStepId); this.enter(next.guid) } else void this.cancel() }

  // ---- What the customer does ----
  selectReason = (id: string) => { if (this.reasons.some((r) => r.id === id) && id !== this.state.selectedReason) this.set({ selectedReason: id, selectedFollowup: null, followupResponse: '' }) }
  selectFollowup = (id: string) => { if (this.reason?.followUp?.options?.some((o) => o.id === id)) this.set({ selectedFollowup: id }) }
  setFollowupResponse = (text: string) => this.set({ followupResponse: text.slice(0, 5000) })
  setFeedback = (text: string) => this.set({ feedback: text.slice(0, 10_000) })
  next = (result?: Record<string, unknown>) => {
    const s = this.currentStep
    if (!s || this.state.isProcessing || this.state.outcome || !this.canContinue) return
    if (s.type === 'survey') this.tell({ type: 'survey', choiceId: this.state.selectedReason, followUpChoiceId: this.state.selectedFollowup, followUpResponse: this.state.followupResponse || null })
    else if (s.type === 'feedback') this.tell({ type: 'feedback', text: this.state.feedback })
    else if (s.type === 'offer') return this.decline()
    // A click passes its own event to `onNext`. That is not an answer.
    else if (!BUILT_IN_STEP_TYPES.has(s.type) && result && !('nativeEvent' in result)) { this.answers[s.type] = result; this.tell({ type: 'custom_step', step: s.type, result }) }
    this.forward()
  }
  back = () => { const to = this.canGoBack ? this.history.pop() : undefined; if (to) this.enter(to) }
  allowOffer = () => { const s = this.currentStep; if (this.state.askBeforeOffer && s) { this.asked = true; this.set({ askBeforeOffer: false }); this.show(s) } }
  decline = () => {
    const s = this.currentStep
    if (!s?.offer || this.state.isProcessing || this.state.outcome) return
    const x = this.shown.find((y) => y.id === s.guid)
    if (x) { x.declinedAt = new Date().toISOString(); if (s.offer.decisionId) this.tell({ type: 'offer_declined', offerId: s.offer.decisionId }) } else this.asked = true
    this.forward()
  }
  private async once(key: string, fn: () => unknown) { if (!this.done.has(key)) { await fn(); this.done.add(key) } }
  accept = async (raw?: Record<string, unknown>) => {
    const s = this.currentStep, o = s?.offer, c = this.config
    if (!s || !o || this.state.isProcessing || this.state.outcome || this.state.askBeforeOffer) return
    const result = raw && !('nativeEvent' in raw) ? raw : undefined, two = o.stackedOffer, reason = s.surveyOffer ? this.state.selectedReason ?? undefined : undefined, key = s.guid
    this.set({ isProcessing: true, error: null })
    try {
      let a = taken(o, two ? own(o, result) : result, reason), b = two ? taken(two, own(two, result), reason) : null, status: 'applied' | 'scheduled' | 'failed' = 'applied', failed: string | undefined, why: string | undefined
      if (this.took) { a = this.took; b = this.took.stackedOffer ?? null; status = this.took.stackedOffer?.stackStatus ?? 'applied'; failed = this.took.stackedOffer?.failedOfferType }
      else {
        const run = (x: AcceptedOffer) => { const h = HANDLE[x.type] ? (c[HANDLE[x.type]!] as OfferCallback | undefined) : undefined; return h && (() => h(x, this.state.customer)) }, ha = run(a), hb = b && run(b), custom = !BUILT_IN_OFFER_TYPES.has(o.type)
        // A refund can't be taken back, so it goes last.
        const order = b ? (a.type === 'rebate' ? [[b, hb], [a, ha]] as const : [[a, ha], [b, hb]] as const) : [[a, ha]] as const
        for (const [i, [x, h]] of order.entries()) { if (!h) continue; try { await this.once(`${key}:${x.type}`, h) } catch (e) { if (!i) throw e; status = 'failed'; failed = x.type; why = asError(e).message.slice(0, 400) || 'It failed.'; console.error('[churnrabbit]', e) } }
        if (this.token && this.call) {
          // For your own kinds of offer, `onAccept` is what does the work, so it comes before we write anything down.
          if (custom) await this.once(`${key}:heard`, () => c.onAccept?.(a, this.state.customer))
          await this.queue
          if (!this.kept) this.kept = await this.call<Accepted>('accept', { offerId: o.decisionId, months: num(result?.months), planId: str(result?.planId), as: result?.as === 'credit' ? 'CREDIT' : result?.as === 'card' ? 'CARD' : undefined, ...(custom ? { handledBy: 'handleCustomOffer', customResult: result } : { handledBy: ha ? HANDLE[a.type] : undefined, secondHandledBy: hb ? HANDLE[b!.type] : undefined, secondFailed: why }) }, this.token)
          const k = this.kept
          if (!custom && k.result) a = { ...a, result: { ...pretty(k.result), ...a.result } }
          if (b && k.second) { b = { ...b, result: { ...pretty(k.second.result ?? {}), ...b.result } }; status = k.second.status.toLowerCase() as typeof status; failed = k.second.failed ? WIRE[k.second.failed] ?? k.second.failed : undefined }
        }
        this.took = b ? { ...a, stackedOffer: { ...b, stackStatus: status, ...(failed ? { failedOfferType: failed } : {}) } } : a
      }
      // Each offer that went through is heard on its own.
      const heard = [a, b].filter((x): x is AcceptedOffer => !!x && !(status === 'failed' && x.type === failed)).map((x, i) => (i === 0 && x === a ? this.took! : x))
      for (const [i, x] of heard.entries()) await this.once(i ? `${key}:heard:${i}` : `${key}:heard`, () => c.onAccept?.(x, this.state.customer))
      for (const x of heard) { const f = HEAR[x.type] ? (c[HEAR[x.type]!] as OfferCallback | undefined) : undefined; if (f) void quietly(() => f(x, this.state.customer)) }
      const x = this.shown.find((y) => y.id === s.guid); if (x) x.acceptedAt = new Date().toISOString()
      this.finish('saved', this.took, HANDLE[o.type] && c[HANDLE[o.type]!] ? HANDLE[o.type] : undefined)
    } catch (e) { this.set({ isProcessing: false, error: asError(e) }) }
  }
  cancel = async (how?: { now?: boolean }) => {
    const c = this.config
    if (this.state.isProcessing || this.state.outcome || this.state.isLoading) return
    this.set({ isProcessing: true, error: null })
    try {
      if (c.handleCancel) await this.once('cancel', () => c.handleCancel!(this.state.customer))
      let endsAt = this.state.endsAt
      if (this.token && this.call) { await this.queue; await this.once('cancelled', async () => { endsAt = (await this.call!<{ endsAt: string | null }>('cancel', { ...(c.handleCancel ? { handledBy: 'handleCancel' } : {}), ...(how?.now === true ? { now: true } : {}) }, this.token!)).endsAt; this.set({ endsAt }) }) }
      await this.once('cancel-heard', () => c.onCancel?.(this.state.customer))
      this.finish('cancelled', null, c.handleCancel ? 'handleCancel' : undefined)
    } catch (e) { this.set({ isProcessing: false, error: asError(e) }) }
  }
  private finish(outcome: 'saved' | 'cancelled', offer: AcceptedOffer | null, by?: string) { this.set({ outcome, acceptedOffer: offer, isProcessing: false }); this.note(by); this.enter(this.steps[this.steps.length - 1]!.guid) }
  close = () => {
    if (this.state.isProcessing) return
    this.leave(); void quietly(() => this.config.onClose?.())
  }
  /** Writes the visit down as left, unless it has an ending. */
  private leave() {
    if (this.dead) return
    this.dead = true
    if (this.state.outcome) return
    if (this.token && this.call) { const t = this.token, call = this.call; void this.queue.then(() => call('close', {}, t, true)).catch(() => {}) } else if (!this.state.isLoading) this.note()
  }
  /** Call this when the screen goes away for good. */
  destroy() { this.leave(); this.listeners.clear() }

  /** For flows without a token: one record for your results pages. */
  private note(by?: string) {
    const c = this.config, s = this.state
    if (this.token || c.session || this.recorded || !c.appId) return
    if (!this.call || !c.customer?.id) { console.warn('[churnrabbit] Results aren’t recorded: set apiBaseUrl and customer.id.'); return }
    this.recorded = true
    const offer = (o: OfferDecision | AcceptedOffer, id?: string) => { const { copy: _c, stackedOffer: _s, result, reasonId: _r, decisionId, type, ...config } = o as unknown as Record<string, unknown>; return { type, id: (decisionId as string) ?? id, config: type === 'plan_change' ? { plans: (config.plans as { id: string; name?: string }[]).map((p) => ({ id: p.id, name: p.name })) } : config, ...(result ? { result } : {}) } }
    const r = this.steps.find((x) => x.type === 'survey')?.reasons?.find((x) => x.id === s.selectedReason), pick = r?.followUp?.options?.find((o) => o.id === s.selectedFollowup), a = s.acceptedOffer
    void this.call('sdk-session', {
      appId: c.appId, mode: c.mode ?? 'live', customer: { id: c.customer.id, email: c.customer.email, metadata: c.customer.metadata }, customerAttributes: plain(c.customerAttributes), subscriptions: (c.subscriptions ?? []).map(wireSub), canceled: s.outcome === 'cancelled',
      accepted: a ? { ...offer(a, s.currentStepId), ...(a.stackedOffer ? { second: { ...offer(a.stackedOffer), failed: a.stackedOffer.stackStatus === 'failed' } } : {}) } : null, reason: r ? { id: r.id, label: r.label } : null, followUp: r && (pick || s.followupResponse.trim()) ? { question: r.followUp?.question, id: pick?.id, label: pick?.label, text: s.followupResponse.trim() || null } : null, feedback: s.feedback.trim() || null, surveyShown: this.surveySeen,
      presented: this.shown.map((x) => ({ ...offer(x.offer, x.id), surveyOffer: x.surveyOffer, presentedAt: x.presentedAt, acceptedAt: x.acceptedAt, declinedAt: x.declinedAt })), customSteps: this.answers, handledBy: by, language: this.words,
    }, undefined, true).catch((e) => console.warn('[churnrabbit] This visit wasn’t recorded.', e))
  }
}
const num = (v: unknown) => (typeof v === 'number' ? v : undefined), str = (v: unknown) => (typeof v === 'string' ? v : undefined)
/** Dates become text, and what can't be sent is left out. */
const plain = (o?: Record<string, unknown>) => Object.fromEntries(Object.entries(o ?? {}).flatMap(([k, v]) => (v instanceof Date ? [[k, v.toISOString()]] : v === null || ['string', 'number', 'boolean'].includes(typeof v) ? [[k, v]] : [])))
const pretty = (r: Record<string, unknown>) => ({ ...r, ...(typeof r.pauseDuration === 'number' ? { months: r.pauseDuration } : {}) })
const wireSub = (s: DirectSubscription) => ({ id: s.id, start: iso(s.start), status: s.status.name, trialEnd: s.status.name === 'trial' ? iso(s.status.trial.end) : undefined, items: s.items.map((i) => ({ id: i.price.id, name: i.price.name, amount: i.price.amount.value, currency: i.price.amount.currency, interval: i.price.duration?.interval ?? s.duration?.interval, intervalCount: i.price.duration?.intervalCount ?? s.duration?.intervalCount, quantity: i.quantity })) })
