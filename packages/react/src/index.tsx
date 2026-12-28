import { useEffect, useMemo, useRef, type ComponentType } from 'react'
import { appearanceToStyle, BUILT_IN_OFFER_TYPES, BUILT_IN_STEP_TYPES, cn, formatDate, formatPeriodEnd } from './format'
import { DefaultBackButton, DefaultCloseButton, DefaultConfirm, DefaultFeedback, DefaultModal, DefaultOffer, DefaultSuccess, DefaultSurvey } from './defaults'
import { useCancelFlow } from './headless'
import { formatMessage, selectTiming } from './messages'
import type { AcceptedOffer, CancelFlowProps, ConfirmClassNames, CustomOfferProps, CustomStepProps, FeedbackClassNames, OfferClassNames, SuccessClassNames, SurveyClassNames } from './types'
export * from './defaults'
export { useCancelFlow } from './headless'
export * from './core'

const RTL = /^(ar|he|fa|ur|yi|ps|dv|ckb)\b/i, SAVED = ['discount', 'pause', 'trial_extension', 'plan_change', 'rebate', 'contact'] as const
/** The whole flow in a window. Show it when someone presses your cancel button, and take it away in `onClose`. */
export function CancelFlow({ appearance, classNames = {}, components = {}, customComponents = {}, ...config }: CancelFlowProps) {
  const kinds = Object.keys(customComponents), pairs = !!components.StackedOffer || (!components.Offer && !kinds.some((k) => BUILT_IN_OFFER_TYPES.has(k)))
  const f = useCancelFlow({ ...config, stackedOffers: pairs, customOfferTypes: components.Offer ? undefined : kinds.filter((k) => !BUILT_IN_OFFER_TYPES.has(k) && !BUILT_IN_STEP_TYPES.has(k)) })
  const m = f.messages, s = f.currentStep, box = useRef<HTMLDivElement>(null), style = useMemo(() => appearanceToStyle(appearance), [appearance]), around = { customer: f.customer, subscriptions: f.subscriptions, messages: m, locale: f.locale }, shell = f.isLoading ? 'loading' : f.loadError ? 'error' : f.askBeforeOffer ? `ask-${f.currentStepId}` : f.currentStepId
  // Each new screen starts at its title, for people who listen to the page or use the keyboard.
  useEffect(() => { const el = box.current; if (!el) return; el.scrollTop = 0; el.querySelector<HTMLElement>('.rk-title')?.focus({ preventScroll: true }) }, [shell])
  const Modal = components.Modal ?? DefaultModal, Close = components.CloseButton ?? DefaultCloseButton, Back = components.BackButton ?? DefaultBackButton, end = f.subscriptions.length ? formatPeriodEnd(f.subscriptions.find((x) => x.status.name !== 'canceled'), f.locale) : null
  function screen() {
    if (f.isLoading) return <div className="rk-loading" role="status"><span className="rk-spinner" aria-hidden="true" /><span className="rk-sr">{m.common.loading}</span></div>
    if (f.loadError) return <div className="rk-step"><h2 className="rk-title" tabIndex={-1}>{m.common.loadError}</h2><div className="rk-actions"><button type="button" className="rk-button rk-button-primary" onClick={f.retry}>{m.common.tryAgain}</button><button type="button" className="rk-button rk-button-secondary" onClick={f.close}>{m.common.close}</button></div></div>
    if (!s) return null
    if (f.askBeforeOffer) return <div className="rk-step"><h2 className="rk-title" tabIndex={-1}>{m.consent.title}</h2><p className="rk-description">{m.consent.body}</p><div className="rk-actions"><button type="button" className="rk-button rk-button-primary" onClick={f.allowOffer}>{m.consent.show}</button><button type="button" className="rk-button rk-button-secondary" onClick={f.decline}>{m.consent.skip}</button></div></div>
    if (s.type === 'survey') { const C = components.Survey ?? DefaultSurvey; return <C {...around} components={components} classNames={s.classNames as SurveyClassNames} title={s.title || m.survey.title} description={s.description} reasons={f.reasons} selectedReason={f.selectedReason} onSelectReason={f.selectReason} selectedFollowup={f.selectedFollowup} onSelectFollowup={f.selectFollowup} followupResponse={f.followupResponse} onFollowupResponseChange={f.setFollowupResponse} canContinue={f.canContinue} onNext={() => f.next()} /> }
    if (s.type === 'offer' && s.offer) {
      const p = { ...around, offer: s.offer, onAccept: f.accept, onDecline: f.decline, isProcessing: f.isProcessing }, Own = customComponents[s.offer.type] as ComponentType<CustomOfferProps> | undefined
      if (Own && !s.offer.stackedOffer) return <Own {...p} />
      const C = components.Offer ?? DefaultOffer; return <C {...p} components={components} classNames={s.classNames as OfferClassNames} title={s.title} description={s.description} />
    }
    if (s.type === 'feedback') { const C = components.Feedback ?? DefaultFeedback; return <C {...around} classNames={s.classNames as FeedbackClassNames} title={s.title || m.feedback.title} description={s.description} placeholder={s.placeholder} required={!!s.required} minLength={s.minLength ?? 0} value={f.feedback} onChange={f.setFeedback} onSubmit={() => f.next()} /> }
    if (s.type === 'confirm') { const C = components.Confirm ?? DefaultConfirm; return <C {...around} classNames={s.classNames as ConfirmClassNames} title={s.title || m.confirm.title} description={s.description} losses={s.losses} lossesLabel={s.lossesLabel || m.confirm.lossesLabel} confirmLabel={s.confirmLabel || selectTiming(m.confirm.cta, f.cancelAtPeriodEnd)} goBackLabel={s.goBackLabel || m.confirm.goBack} periodEndNotice={end ? formatMessage(selectTiming(m.confirm.periodEndNotice, f.cancelAtPeriodEnd), { periodEnd: end }) || undefined : undefined} onConfirm={() => f.cancel()} onGoBack={f.close} isProcessing={f.isProcessing} /> }
    if (s.type === 'success') { const C = components.Success ?? DefaultSuccess, saved = f.outcome === 'saved', w = saved ? thanks(f.acceptedOffer) : { title: selectTiming(m.success.cancelled.title, f.cancelAtPeriodEnd), description: selectTiming(m.success.cancelled.description, f.cancelAtPeriodEnd) }; return <C {...around} classNames={s.classNames as SuccessClassNames} outcome={f.outcome ?? 'saved'} acceptedOffer={f.acceptedOffer ?? undefined} title={(saved ? s.savedTitle : s.cancelledTitle) || w.title} description={(saved ? s.savedDescription : s.cancelledDescription) || w.description} onClose={f.close} /> }
    const Own = customComponents[s.type] as ComponentType<CustomStepProps> | undefined
    // Never a dead end: a step nobody can draw still has a way on.
    return Own ? <Own {...around} key={s.guid} step={s} onNext={f.next} onBack={f.back} /> : <div className="rk-step"><h2 className="rk-title" tabIndex={-1}>{s.title}</h2>{s.description && <p className="rk-description">{s.description}</p>}<div className="rk-actions"><button type="button" className="rk-button rk-button-primary" onClick={() => f.next()}>{m.common.continue}</button></div></div>
  }
  function thanks(a: AcceptedOffer | null): { title: string; description: string } {
    const t = m.success.saved, two = a?.stackedOffer
    if (!a) return t
    if (two) {
      if (two.stackStatus === 'failed') { const { stackedOffer: _s, ...one } = a, { stackedOffer: _t, stackStatus: _u, failedOfferType: _v, ...other } = two, w = thanks((a.type === two.failedOfferType ? other : one) as AcceptedOffer); return { title: w.title, description: `${w.description}\n\n${t.stacked.failedDescription}` } }
      return { title: t.stacked.title, description: two.stackStatus === 'scheduled' ? (a.type === 'pause' ? t.stacked.afterPauseDescription : t.stacked.afterTrialDescription) : t.stacked.description }
    }
    if (a.type === 'plan_change' && f.planChangeAtTermEnd) return t.plan_change.scheduled
    if (a.type === 'pause') { const until = formatDate(a.result?.resumesAt as string, f.locale); return { title: t.pause.title, description: until ? formatMessage(t.pause.resumeDescription, { resumeDate: until }) : t.pause.description } }
    if (a.type === 'rebate' && (a.result?.as === 'credit' || a.result?.givenAs === 'CREDIT')) return t.rebate.credit
    return (SAVED as readonly string[]).includes(a.type) ? t[a.type as (typeof SAVED)[number]] : t
  }
  const note = f.activeOffer && f.stepIndex === 0 && !f.outcome ? formatMessage(m.active[f.activeOffer.type], { until: f.activeOffer.until ? formatMessage(m.active.until, { date: formatDate(f.activeOffer.until, f.locale) ?? '' }) : '' }) : null
  return <div className="rk-root" data-color-scheme={appearance?.colorScheme ?? 'auto'} style={style} lang={f.locale} dir={RTL.test(f.locale) ? 'rtl' : undefined}>
    <Modal open onClose={f.close} className={classNames.modal} overlayClassName={classNames.overlay} label={s?.title || (f.isLoading ? m.common.loading : m.confirm.title)}>
      <div className="rk-head">{f.canGoBack && <Back onBack={f.back} className={classNames.backButton} label={m.common.back} />}{f.totalSteps > 1 && !f.outcome && !f.isLoading && <span className="rk-dots" aria-hidden="true">{Array.from({ length: f.totalSteps }, (_, i) => <i key={i} className={cn(i <= f.stepIndex && 'rk-on')} />)}</span>}<Close onClose={f.close} className={classNames.closeButton} label={m.common.close} /></div>
      <div ref={box} className="rk-body">{note && <p className="rk-fact rk-active">{note}</p>}{screen()}{f.error && <p className="rk-alert" role="alert">{f.error.message || m.common.error}</p>}{f.cancelNow && !f.outcome && !f.isLoading && s?.type !== 'confirm' && <div className="rk-now"><button type="button" className="rk-button rk-button-secondary" disabled={f.isProcessing} onClick={() => void f.cancel({ now: true })}>{m.common.cancelNow}</button></div>}</div>
    </Modal></div>
}
