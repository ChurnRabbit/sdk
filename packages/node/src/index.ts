import { createHmac } from 'node:crypto'

export type Mode = 'live' | 'test' | 'sandbox'
export interface Options {
  /** From Settings, Install. */
  appId: string
  /** A flow API key. Keep it on your server. */
  apiKey: string
  /** The address of your ChurnRabbit, such as https://churnrabbit.com. Only needed to send events. */
  apiBase?: string
  /** Which data the key belongs to. Also the default for `createToken`. */
  mode?: Mode
}
export interface TrackEvent {
  /** Object plus action, such as 'Report Exported'. */
  event: string
  /** The customer's ID in your billing system. Needed unless you give `uid`. */
  customerId?: string
  /** The customer's ID in your own system. */
  uid?: string
  /** The person acting inside the account, when an account has several. */
  userUid?: string
  properties?: Record<string, string | number | boolean | Date>
  /** When it happened. Left out, it is when we receive it. */
  timestamp?: Date
}
/** Thrown by `track` and `trackBatch`. `sent` is how many events are known to be stored. */
export class ApiError extends Error {
  readonly status: number; readonly body: string; readonly sent: number
  constructor(message: string, o: { status: number; body: string; sent: number; cause?: unknown }) { super(message, o.cause === undefined ? undefined : { cause: o.cause }); this.name = 'ApiError'; this.status = o.status; this.body = o.body; this.sent = o.sent }
}
const MODES: Mode[] = ['live', 'test', 'sandbox'], PER_REQUEST = 100
const need = (v: unknown, name: string) => { if (typeof v !== 'string' || !v.trim()) throw new TypeError(`${name} is missing.`); return v }
const modeOf = (m: Mode) => { if (!MODES.includes(m)) throw new TypeError(`mode must be ${MODES.map((x) => `'${x}'`).join(', ')}.`); return m }

export class ChurnRabbit {
  readonly #o: Required<Omit<Options, 'apiBase'>> & { apiBase: string }
  constructor(o: Options) { this.#o = { appId: need(o?.appId, 'appId'), apiKey: need(o.apiKey, 'apiKey'), apiBase: (o.apiBase ?? '').replace(/\/+$/, ''), mode: modeOf(o.mode ?? 'live') } }
  #sign(text: string) { return createHmac('sha256', this.#o.apiKey).update(text).digest('hex') }

  /** For `session` in @churnrabbit/react. Works for a day. Nothing is sent anywhere to make it. */
  createToken(o: { customerId: string; subscriptionId?: string; mode?: Mode }): string {
    const body = Buffer.from(JSON.stringify({ a: this.#o.appId, c: need(o?.customerId, 'customerId'), s: o.subscriptionId || undefined, m: modeOf(o.mode ?? this.#o.mode), t: Date.now() })).toString('base64url')
    return `rk_${body}.${this.#sign(`session.${body}`)}`
  }
  /** For `authHash` in the script version, churnrabbit.init(…). */
  authHash(customerId: string): string { return this.#sign(need(customerId, 'customerId')) }

  /** Everything a cancel button needs. Answer your page with it: `res.json(kit.auth(user.customerId))`. */
  auth(customerId: string, o: { subscriptionId?: string; mode?: Mode } = {}): { appId: string; customerId: string; authHash: string; mode: Mode; subscriptionId?: string } {
    return { appId: this.#o.appId, customerId, authHash: this.authHash(customerId), mode: modeOf(o.mode ?? this.#o.mode), ...(o.subscriptionId ? { subscriptionId: o.subscriptionId } : {}) }
  }

  /** Sends one event. Resolves once it is stored. It does not try again by itself: status 429 means slow down. */
  async track(e: TrackEvent): Promise<void> { await this.#send('new', wire(e), 0, 1) }
  /** Sends many events, 100 at a time and in order. */
  async trackBatch(events: TrackEvent[]): Promise<void> {
    const list = events.map(wire)
    for (let i = 0; i < list.length; i += PER_REQUEST) { const part = list.slice(i, i + PER_REQUEST); await this.#send('bulk', part, i, part.length) }
  }
  async #send(path: 'new' | 'bulk', body: unknown, sent: number, n: number) {
    const { appId, apiKey, apiBase, mode } = this.#o
    if (!apiBase) throw new TypeError('apiBase is missing. Set it to the address of your ChurnRabbit to send events.')
    let r: Response, text = ''
    try { r = await fetch(`${apiBase}/api/v1/api/events/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-app-id': appId, 'x-api-key': apiKey, 'x-mode': mode }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) }); text = (await r.text()).trim() }
    catch (cause) { throw new ApiError('ChurnRabbit did not answer.', { status: 0, body: '', sent, cause }) }
    let j: { verified?: boolean; error?: { message?: string } } | null = null
    try { j = JSON.parse(text) } catch { /* not every error is JSON */ }
    if (!r.ok) throw new ApiError(j?.error?.message ?? `ChurnRabbit answered ${r.status}.`, { status: r.status, body: text, sent })
    if (j?.verified === false) throw new ApiError('The event was stored, but the key was not accepted. Check that it is right, not revoked, and for this mode.', { status: r.status, body: text, sent: sent + n })
  }
}
function wire(e: TrackEvent) {
  need(e?.event, 'event')
  if (!e.customerId && !e.uid) throw new TypeError('Give customerId or uid, so we know who did it.')
  return { event: e.event, customerId: e.customerId, uid: e.uid, user: e.userUid ? { uid: e.userUid } : undefined, eventData: e.properties, eventDate: e.timestamp?.toISOString() }
}
