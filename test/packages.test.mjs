// Tests the built packages, the way people install them.
import { createHmac } from 'node:crypto'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { churnRabbit } from '@churnrabbit/js'
import { ApiError, ChurnRabbit } from '@churnrabbit/node'
import { CancelFlow } from '@churnrabbit/react'
import { CancelFlowMachine } from '@churnrabbit/react/core'
const kit = new ChurnRabbit({ appId: 'app_1', apiKey: 'secret', apiBase: 'https://churnrabbit.example', mode: 'test' })
const steps = [{ type: 'survey', reasons: [{ id: 'price', label: 'Too expensive', offer: { type: 'discount', percentOff: 20, durationInMonths: 3 } }, { id: 'other', label: 'Something else' }] }, { type: 'confirm' }]

it('signs a customer the way the server checks it', () => {
  const hash = createHmac('sha256', 'secret').update('cus_1').digest('hex')
  expect(kit.auth('cus_1')).toEqual({ appId: 'app_1', customerId: 'cus_1', authHash: hash, mode: 'test' })
  const [body, sign] = kit.createToken({ customerId: 'cus_1' }).slice(3).split('.'); expect(sign).toBe(createHmac('sha256', 'secret').update(`session.${body}`).digest('hex'))
  expect(() => kit.auth('')).toThrow('customerId is missing')
  expect(JSON.stringify(kit)).not.toContain('secret')
})
it('says how many events arrived when sending fails', async () => {
  let n = 0; vi.stubGlobal('fetch', async () => (++n === 1 ? new Response('{}') : new Response('{"error":{"message":"Slow down"}}', { status: 429 })))
  const e = await kit.trackBatch(Array.from({ length: 150 }, () => ({ event: 'Report Exported', customerId: 'cus_1' }))).catch((x) => x); vi.unstubAllGlobals()
  expect(e).toBeInstanceOf(ApiError); expect(e).toMatchObject({ status: 429, sent: 100, message: 'Slow down' })
})
it('offers what fits the reason, and lets people leave', async () => {
  const took = [], left = [], open = () => new CancelFlowMachine({ steps, onAccept: (o) => { took.push(o.type) }, onCancel: () => { left.push(1) } })
  const a = open(); a.selectReason('price'); a.next(); expect(a.currentOffer.type).toBe('discount'); await a.accept(); expect(a.getSnapshot().outcome).toBe('saved')
  const b = open(); b.selectReason('price'); b.next(); b.decline(); expect(b.getSnapshot().step).toBe('confirm'); await b.cancel(); expect(b.getSnapshot().outcome).toBe('cancelled')
  expect([took, left]).toEqual([['discount'], [1]])
})
it('loads on a server without a browser', async () => {
  expect(() => renderToString(createElement(CancelFlow, { steps, onClose() {} }))).not.toThrow()
  await expect(churnRabbit({ appId: 'app_1', url: 'https://churnrabbit.example' }).load()).rejects.toThrow('runs in the browser')
})
it('works with require too', () => { const need = createRequire(import.meta.url); expect(new (need('@churnrabbit/node').ChurnRabbit)({ appId: 'a', apiKey: 'k' }).authHash('c')).toHaveLength(64); expect(need('@churnrabbit/react').CancelFlow).toBeTypeOf('function'); expect(need('@churnrabbit/js').churnRabbit).toBeTypeOf('function') })
