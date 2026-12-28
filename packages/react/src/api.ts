import type { FlowState } from './types'
export class FlowError extends Error { readonly code: string; constructor(message: string, code: string) { super(message); this.name = 'FlowError'; this.code = code } }
/** What the server answers when a flow opens. */
export interface Opened {
  token: string; mode: string; language?: string; translation?: string; messages?: Record<string, string>; cancelNow: boolean; askFirst: boolean; activeOffer: { type: string; until: string | null } | null
  sdk: { steps: Record<string, unknown>[]; customer: FlowState['customer']; subscriptions: FlowState['subscriptions']; cancelAtPeriodEnd: boolean; planChangeAtTermEnd: boolean }
}
export interface Accepted { offerType: string; result: Record<string, unknown>; second?: { offerType: string; status: 'APPLIED' | 'SCHEDULED' | 'FAILED'; failed?: string; result?: Record<string, unknown> } }
export function connect(base: string) {
  const root = `${base.replace(/\/+$/, '')}/api/embed/`
  return async <T>(action: string, body: unknown, token?: string, last = false): Promise<T> => {
    const text = JSON.stringify(body)
    let r: Response
    // `keepalive` lets the last word through while the page is closing.
    try { r = await fetch(root + action, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: text, keepalive: last && text.length < 60_000 }) } catch { throw new FlowError('You seem to be offline. Check your connection and try again.', 'network') }
    const j = await r.json().catch(() => null)
    if (!r.ok) throw new FlowError(j?.error?.message ?? 'Something went wrong. Please try again.', j?.error?.code ?? 'server_error')
    return j as T
  }
}
