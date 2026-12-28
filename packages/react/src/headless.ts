import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CancelFlowMachine } from './machine'
import type { FlowConfig } from './types'
/** The flow without any screens. Draw each step yourself, and call these to move on. */
export function useCancelFlow(config: FlowConfig) {
  const [machine, setMachine] = useState(() => new CancelFlowMachine(config)), latest = useRef(config)
  latest.current = config
  const state = useSyncExternalStore(machine.subscribe, machine.getSnapshot, machine.getSnapshot)
  useEffect(() => { machine.update(latest.current) })
  // React may unmount and mount again right away while developing. Only a real goodbye ends the visit.
  const ending = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => { if (ending.current) { clearTimeout(ending.current); ending.current = null } void machine.start(); return () => { ending.current = setTimeout(() => machine.destroy()) } }, [machine])
  // Another customer, or a new token, is another visit.
  const who = `${config.session ?? ''}|${config.customer?.id ?? ''}|${config.appId ?? ''}`, was = useRef(who)
  useEffect(() => { if (was.current !== who) { was.current = who; machine.destroy(); setMachine(new CancelFlowMachine(latest.current)) } }, [who, machine])
  return {
    ...state, retry: machine.retry, messages: machine.messages, locale: machine.locale, reasons: machine.reasons, currentStep: machine.currentStep, currentOffer: machine.currentOffer, stepIndex: machine.stepIndex, totalSteps: machine.totalSteps, canGoBack: machine.canGoBack, canContinue: machine.canContinue,
    selectReason: machine.selectReason, selectFollowup: machine.selectFollowup, setFollowupResponse: machine.setFollowupResponse, setFeedback: machine.setFeedback, accept: machine.accept, decline: machine.decline, allowOffer: machine.allowOffer, cancel: machine.cancel, next: machine.next, back: machine.back, close: machine.close,
  }
}
