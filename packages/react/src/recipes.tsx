import { RichText } from './defaults'
import type { CustomOfferProps } from './types'
function Card({ offer, isProcessing, onAccept, onDecline, messages, result, more }: CustomOfferProps & { result?: Record<string, unknown>; more?: string }) {
  return <div className="rk-step rk-step-offer"><h2 className="rk-title">{offer.copy.headline}</h2><RichText text={offer.copy.body} className="rk-description" />{more && <p className="rk-fact">{more}</p>}
    <div className="rk-actions"><button type="button" className="rk-button rk-button-primary" disabled={isProcessing} onClick={() => void onAccept(result)}>{isProcessing ? messages?.common.processing ?? offer.copy.cta : offer.copy.cta}</button><button type="button" className="rk-button rk-button-secondary" disabled={isProcessing} onClick={onDecline}>{offer.copy.declineCta}</button></div></div>
}
/** More days on the current period. Reads `offer.data.days`, and gives `{ days }` to `onAccept`. */
export function TermExtensionOffer(p: CustomOfferProps) {
  const days = Number((p.offer as { data?: { days?: unknown } }).data?.days) || 0
  return <Card {...p} result={{ days }} />
}
/** Shows the offer's words, and gives everything in `offer.data` to `onAccept`. */
export function PassthroughOffer(p: CustomOfferProps) { return <Card {...p} result={(p.offer as { data?: Record<string, unknown> }).data ?? {}} /> }
