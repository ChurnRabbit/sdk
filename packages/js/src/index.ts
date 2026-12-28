export type Mode = 'live' | 'test' | 'sandbox'
/** Who the customer is. `authHash` is made on your server. */
export interface Who { customerId: string; authHash: string; appId?: string; subscriptionId?: string; mode?: Mode; customerAttributes?: Record<string, unknown> }
export interface Customer { id: string; email?: string; name?: string; subscriptionId?: string }
export interface Results { result: string; surveyResponse?: string; followupResponse?: string; feedback?: string; acceptedOffer?: Record<string, unknown> }
/** What your own code may answer with: words to show the customer. */
export type Handled = { title?: string; message?: string } | void
export interface Setup {
  /** From Settings, Install. */
  appId: string
  /** The address of your ChurnRabbit, such as https://churnrabbit.com */
  url: string
}
export interface CancelFlow {
  /** An address on your server that answers with a `Who`, or the `Who` itself, or a function that finds it. */
  auth: string | Who | (() => Who | Promise<Who>)
  mode?: Mode
  onClose?(r: Results): void
  onCancel?(c: Customer, reason?: string): void
  onPause?(c: Customer, o: { pauseDuration: number }): void
  onDiscount?(c: Customer, coupon: unknown): void
  onPlanChange?(c: Customer, o: { planId: string }): void
  onTrialExtension?(c: Customer, o: { trialExtensionDays: number }): void
  onError?(message: string): void
  handleSupportRequest?(c: Customer): void
  /** Give one of these and your code does the work in place of ChurnRabbit. */
  handleCancel?(c: Customer, reason?: string, feedback?: string): Promise<Handled>
  handlePause?(c: Customer, o: { pauseDuration: number }): Promise<Handled>
  handleDiscount?(c: Customer, coupon: unknown): Promise<Handled>
  handlePlanChange?(c: Customer, o: { plan: string }): Promise<Handled>
  handleTrialExtension?(c: Customer, o: { trialExtensionDays: number }): Promise<Handled>
  /** Any other option the script understands. */
  [more: string]: unknown
}
interface Script { init?(what: 'show', o: Record<string, unknown>): void; check?(what: 'pause' | 'failed-payment', o: Record<string, unknown>): Promise<void> | void; hide?(): void; armAnnualUpsell?(o: Record<string, unknown>): Promise<void>; checkPulse?(o: Record<string, unknown>): Promise<void>; identify?(id: string, o: Record<string, unknown>): void }
const there = () => (window as unknown as { churnrabbit?: Script }).churnrabbit
let loading: Promise<Script> | null = null

/** Loads the script once, however often it is called. Safe to call early, so the flow opens faster later. */
function load({ appId, url }: Setup): Promise<Script> {
  if (typeof document === 'undefined') return Promise.reject(new Error('ChurnRabbit runs in the browser. Call it after the page has loaded.'))
  const now = there(); if (now?.init) return Promise.resolve(now)
  return (loading ??= new Promise<Script>((ok, no) => {
    const s = document.createElement('script'); s.async = true; s.src = `${url.replace(/\/+$/, '')}/embed.js?appId=${encodeURIComponent(appId)}`
    s.onload = () => { const x = there(); if (x?.init) ok(x); else { loading = null; no(new Error('ChurnRabbit loaded, but did not start.')) } }
    s.onerror = () => { loading = null; s.remove(); no(new Error(`ChurnRabbit could not load from ${s.src}`)) }
    document.head.append(s)
  }))
}
async function whoIs(auth: CancelFlow['auth']): Promise<Who> {
  if (typeof auth === 'function') return auth()
  if (typeof auth !== 'string') return auth
  const r = await fetch(auth, { headers: { accept: 'application/json' }, credentials: 'same-origin', cache: 'no-store' })
  if (!r.ok) throw new Error(`${auth} answered ${r.status}.`)
  return r.json() as Promise<Who>
}
export function churnRabbit(setup: Setup) {
  if (!setup?.appId || !setup.url) throw new TypeError('Give appId and url.')
  const ready = async (auth: CancelFlow['auth'], more: Record<string, unknown>) => { const [s, who] = await Promise.all([load(setup), whoIs(auth)]); return { s, o: { appId: setup.appId, ...more, ...who } } }
  return {
    /** Loads the script ahead of time. */
    load: async () => { await load(setup) },
    /** Opens the cancel flow you published. Resolves once it is on screen; `onClose` says how it ended. */
    openCancelFlow: async ({ auth, ...more }: CancelFlow) => { const { s, o } = await ready(auth, more); s.init!('show', o) },
    /** Covers the page for a paused customer, with a way back in. Does nothing for anyone else. */
    checkPaused: async ({ auth, ...more }: CancelFlow) => { const { s, o } = await ready(auth, more); await s.check!('pause', o) },
    /** Covers the page when a payment has failed, with a way to pay. Does nothing for anyone else. */
    checkPayment: async ({ auth, ...more }: CancelFlow) => { const { s, o } = await ready(auth, more); await s.check!('failed-payment', o) },
    /** Closes whatever is open. */
    close: () => there()?.hide?.(),
  }
}
