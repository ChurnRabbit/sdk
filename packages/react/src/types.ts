import type { ComponentType, ReactElement, ReactNode } from 'react'
import type { CancelFlowMessages, I18nConfig } from './messages'
export type When = Date | string
export type BillingInterval = 'day' | 'week' | 'month' | 'year'
export type Mode = 'live' | 'test' | 'sandbox'

// ---- Who the customer is. All amounts are in the smallest unit of the currency, such as cents. ----
export interface DirectAddress { line1?: string; line2?: string; city?: string; state?: string; postalCode?: string; /** Two letters, such as FR. */ country?: string }
export interface DirectCustomer { id: string; email?: string; name?: string; lastName?: string; phone?: string; currency?: string; addresses?: DirectAddress[]; metadata?: Record<string, unknown> }
export interface DirectPrice { id: string; type?: 'standalone' | 'product'; active?: boolean; productId?: string; name?: string; description?: string; duration?: { interval: BillingInterval; intervalCount?: number }; amount: { model?: 'fixed' | 'tiered'; value: number; currency?: string }; metadata?: Record<string, unknown> }
export interface DirectCoupon { id?: string; name?: string; percentOff?: number; amountOff?: number; currency?: string; duration?: 'once' | 'repeating' | 'forever'; durationInMonths?: number; metadata?: Record<string, unknown> }
interface Period { start: When; end: When }
export type SubscriptionStatus = { name: 'active'; currentPeriod: Period } | { name: 'trial'; trial: Period; currentPeriod?: Period } | { name: 'paused'; pause: { start: When; end?: When }; currentPeriod?: Period } | { name: 'canceled'; canceledAt: When } | { name: 'unpaid'; currentPeriod?: Period } | { name: 'future'; currentPeriod?: Period }
export interface DirectSubscriptionItem { id?: string; price: DirectPrice; quantity?: number }
export interface DirectSubscription { id: string; customerId?: string; start: When; status: SubscriptionStatus; items: DirectSubscriptionItem[]; duration?: { interval: BillingInterval; intervalCount?: number }; end?: When; discounts?: { id?: string; coupon?: DirectCoupon; start?: When; end?: When }[]; metadata?: Record<string, unknown> }

// ---- Offers ----
export interface DiscountOffer { type: 'discount'; couponId?: string; percentOff?: number; amountOff?: number; currency?: string; duration?: 'once' | 'repeating' | 'forever'; durationInMonths?: number }
export interface PauseOffer { type: 'pause'; /** The longest pause on offer. The customer picks. */ months: number; interval?: 'month' | 'week' }
/** A plan to switch to, with a few extras that are only for show. */
export interface PlanOption extends DirectPrice { tagline?: string; features?: string[]; /** A "before" price, shown crossed out. */ msrp?: string; /** Shown in place of the price. */ priceLabel?: string }
export interface PlanChangeOffer { type: 'plan_change'; plans: PlanOption[] }
export interface TrialExtensionOffer { type: 'trial_extension'; days: number }
export interface ContactOffer { type: 'contact'; url?: string; label?: string }
export interface RedirectOffer { type: 'redirect'; url: string; label: string }
export interface RebateOffer { type: 'rebate'; amountMinor: number; currency: string; taxMinor?: number; amountPaidMinor?: number; netAfterRebateMinor?: number; /** Credit for the next bills in place of money, or the customer's choice. */ giveAs?: 'card' | 'credit' | 'choice'; /** What they get as credit, with the extra. */ creditMinor?: number; bonusMinor?: number; paymentMethodBrand?: string; paymentMethodLast4?: string }
export interface CustomOfferConfig { type: string; data?: Record<string, unknown> }
export type BuiltInOfferConfig = DiscountOffer | PauseOffer | PlanChangeOffer | TrialExtensionOffer | ContactOffer | RedirectOffer | RebateOffer
export type OfferConfig = BuiltInOfferConfig | CustomOfferConfig
/** `body` may hold **bold**, [links](https://…) and blank lines between paragraphs. Draw it with `RichText`. */
export interface OfferCopy { headline: string; body: string; cta: string; declineCta: string }
/** An offer that is ready to show. */
export type OfferDecision = OfferConfig & { copy: OfferCopy; decisionId?: string; /** A second offer on the same card, accepted with the same click. */ stackedOffer?: OfferDecision }
type OfferInput = OfferConfig & { copy?: Partial<OfferCopy>; decisionId?: string; stackedOffer?: OfferInput }
export type AcceptedOffer = OfferConfig & {
  /** The reason that led here. Not set for an offer with its own step. */
  reasonId?: string
  /** What the customer picked: `{ months }`, `{ planId }`, or whatever your own component gave to `onAccept`. */
  result?: Record<string, unknown>
  stackedOffer?: AcceptedOffer & { /** `scheduled`: it starts when the pause or trial ends. `failed`: one of the two couldn't be applied. */ stackStatus: 'applied' | 'scheduled' | 'failed'; failedOfferType?: string }
}

// ---- Steps ----
export interface FollowUpConfig { question?: string; options?: { id: string; label: string; offer?: OfferInput }[]; /** Also lets people type. */ freeform?: boolean; placeholder?: string; required?: boolean; minLength?: number }
export interface ReasonConfig { id: string; label: string; /** Shows a text box under this reason. */ freeform?: boolean; /** A second question about this reason, with its own answers. */ followUp?: FollowUpConfig; offer?: OfferInput }
interface StepBase { guid?: string; title?: string; description?: string }
export interface SurveyStep extends StepBase { type: 'survey'; reasons?: ReasonConfig[]; classNames?: SurveyClassNames }
export interface OfferStep extends StepBase { type: 'offer'; offer?: OfferInput; classNames?: OfferClassNames }
export interface FeedbackStep extends StepBase { type: 'feedback'; placeholder?: string; required?: boolean; minLength?: number; classNames?: FeedbackClassNames }
export interface ConfirmStep extends StepBase { type: 'confirm'; /** What the customer gives up. */ losses?: string[]; lossesLabel?: string; confirmLabel?: string; goBackLabel?: string; classNames?: ConfirmClassNames }
export interface SuccessStep extends StepBase { type: 'success'; savedTitle?: string; savedDescription?: string; cancelledTitle?: string; cancelledDescription?: string; classNames?: SuccessClassNames }
export interface CustomStepConfig extends StepBase { type: string; data?: Record<string, unknown> }
export type BuiltInStep = SurveyStep | OfferStep | FeedbackStep | ConfirmStep | SuccessStep
export type BuiltInStepType = BuiltInStep['type']
export type Step = BuiltInStep | CustomStepConfig
/** One screen of the flow, with everything filled in. */
export interface ResolvedStep extends StepBase {
  guid: string; type: string; reasons?: ReasonConfig[]; offer?: OfferDecision; /** This offer belongs to a reason, and shares its place in the progress count. */ surveyOffer?: boolean
  placeholder?: string; required?: boolean; minLength?: number; losses?: string[]; lossesLabel?: string; confirmLabel?: string; goBackLabel?: string
  savedTitle?: string; savedDescription?: string; cancelledTitle?: string; cancelledDescription?: string; data?: Record<string, unknown>; classNames?: unknown
}

// ---- Looks ----
type Names<K extends string> = Partial<Record<K, string>>
export type SurveyClassNames = Names<'root' | 'title' | 'description' | 'reasonList' | 'reasonButton' | 'reasonButtonSelected' | 'reasonLabel' | 'followupInput' | 'continueButton'>
export type OfferClassNames = Names<'root' | 'title' | 'description' | 'card' | 'headline' | 'body' | 'acceptButton' | 'declineButton' | 'discountBadge' | 'priceComparison' | 'pauseSlider' | 'planGrid' | 'planCard' | 'planCardSelected'>
export type FeedbackClassNames = Names<'root' | 'title' | 'description' | 'textarea' | 'characterCount' | 'submitButton'>
export type ConfirmClassNames = Names<'root' | 'title' | 'description' | 'lossList' | 'lossLabel' | 'lossItem' | 'lossBullet' | 'confirmButton' | 'goBackButton' | 'periodEndNotice'>
export type SuccessClassNames = Names<'root' | 'icon' | 'title' | 'description' | 'closeButton'>
export type StructuralClassNames = Names<'overlay' | 'modal' | 'closeButton' | 'backButton'>
/** Each one sets a CSS variable: `colorPrimary` is `--rk-color-primary`. */
export type AppearanceVariables = Record<'colorBackground' | 'colorSurface' | 'colorSurfaceMuted' | 'colorBorder' | 'colorBorderStrong' | 'colorText' | 'colorTextSecondary' | 'colorTextMuted' | 'colorPrimary' | 'colorPrimaryHover' | 'colorPrimarySoft' | 'colorOnPrimary' | 'colorSuccess' | 'colorSuccessSoft' | 'colorDanger' | 'colorDangerHover' | 'colorDangerSoft' | 'fontFamily' | 'fontFamilyMono' | 'fontFamilyDisplay' | 'fontSize' | 'fontWeightDisplay' | 'letterSpacingDisplay' | 'borderRadius' | 'radiusSm' | 'radiusMd' | 'radiusLg' | 'radiusXl' | 'shadowModal' | 'shadowCard' | 'overlayColor', string>
export interface Appearance { /** `auto` follows the customer's device. */ colorScheme?: 'auto' | 'light' | 'dark'; variables?: Partial<AppearanceVariables> }

// ---- Components people can swap ----
interface Around { customer: DirectCustomer | null; subscriptions: DirectSubscription[]; messages?: CancelFlowMessages; locale?: string }
export interface CustomStepProps extends Around { step: CustomStepConfig; onNext: (result?: Record<string, unknown>) => void; onBack: () => void }
export interface CustomOfferProps extends Around { offer: OfferDecision; onAccept: (result?: Record<string, unknown>) => Promise<void>; onDecline: () => void; isProcessing: boolean }
export interface OfferStepProps extends CustomOfferProps { title?: string; description?: string; classNames?: OfferClassNames; components?: Partial<ComponentOverrides> }
export interface SurveyStepProps extends Around {
  title: string; description?: string; reasons: ReasonConfig[]; selectedReason: string | null; onSelectReason: (id: string) => void; selectedFollowup: string | null; onSelectFollowup: (id: string) => void
  followupResponse: string; onFollowupResponseChange: (text: string) => void; canContinue: boolean; onNext: () => void; classNames?: SurveyClassNames; components?: Partial<ComponentOverrides>
}
export interface FeedbackStepProps extends Around { title: string; description?: string; placeholder?: string; required: boolean; minLength: number; value: string; onChange: (text: string) => void; onSubmit: () => void; classNames?: FeedbackClassNames }
export interface ConfirmStepProps extends Around { title: string; description?: string; losses?: string[]; lossesLabel?: string; confirmLabel: string; goBackLabel: string; periodEndNotice?: string; onConfirm: () => Promise<void>; onGoBack: () => void; isProcessing: boolean; classNames?: ConfirmClassNames }
export interface SuccessStepProps extends Around { outcome: 'saved' | 'cancelled'; offer?: OfferDecision; acceptedOffer?: AcceptedOffer; title: string; description?: string; onClose: () => void; classNames?: SuccessClassNames }
export interface ReasonButtonProps { reason: ReasonConfig; index: number; isSelected: boolean; onSelect: (id: string) => void }
export interface ModalProps { open: boolean; onClose: () => void; children: ReactNode; className?: string; overlayClassName?: string; /** What screen readers call the window. */ label?: string }
export interface CloseButtonProps { onClose: () => void; className?: string; label?: string }
export interface BackButtonProps { onBack: () => void; className?: string; label?: string }
type Draw<P> = (props: P) => ReactElement | null
export interface ComponentOverrides {
  Modal?: Draw<ModalProps>; CloseButton?: Draw<CloseButtonProps>; BackButton?: Draw<BackButtonProps>
  Survey?: Draw<SurveyStepProps>; Offer?: Draw<OfferStepProps>; Feedback?: Draw<FeedbackStepProps>; Confirm?: Draw<ConfirmStepProps>; Success?: Draw<SuccessStepProps>; ReasonButton?: Draw<ReasonButtonProps>
  DiscountOffer?: Draw<OfferStepProps>; PauseOffer?: Draw<OfferStepProps>; PlanChangeOffer?: Draw<OfferStepProps>; TrialExtensionOffer?: Draw<OfferStepProps>; ContactOffer?: Draw<OfferStepProps>; RedirectOffer?: Draw<OfferStepProps>; RebateOffer?: Draw<OfferStepProps>
  /** Two offers together, whatever they are. */
  StackedOffer?: Draw<OfferStepProps>
}
export type CustomComponents = Record<string, ComponentType<CustomStepProps> | ComponentType<CustomOfferProps>>

// ---- The flow ----
export type OfferCallback = (offer: AcceptedOffer, customer: DirectCustomer | null) => Promise<void> | void
export type CancelCallback = (customer: DirectCustomer | null) => Promise<void> | void
/**
 * `handle…` does the work, in place of ChurnRabbit. `on…` hears about it afterwards.
 * An error in `onAccept`, `onCancel` or a handler is shown to the customer, who can try again. Errors in the other listeners are not.
 */
export interface FlowCallbacks {
  handleDiscount?: OfferCallback; handlePause?: OfferCallback; handlePlanChange?: OfferCallback; handleTrialExtension?: OfferCallback; handleRebate?: OfferCallback; handleCancel?: CancelCallback
  /** After any offer. For your own kinds of offer, this is where the work happens. */
  onAccept?: OfferCallback; onDiscount?: OfferCallback; onPause?: OfferCallback; onPlanChange?: OfferCallback; onTrialExtension?: OfferCallback; onRebate?: OfferCallback; onCancel?: CancelCallback
  onClose?: () => void; onStepChange?: (step: string, prevStep: string) => void
}
export interface FlowConfig extends FlowCallbacks {
  /** Turns on results in your dashboard. Needs `customer.id` and `apiBaseUrl`. */
  appId?: string
  customer?: DirectCustomer; subscriptions?: DirectSubscription[]
  /** Facts only your app knows, such as `{ videosCreated: 28 }`. Audience rules and merge fields can use them. */
  customerAttributes?: Record<string, unknown>
  /** A token from @churnrabbit/node. The flow then comes from your dashboard, and ChurnRabbit does the billing. */
  session?: string
  /** The address of your ChurnRabbit, such as https://churnrabbit.com. */
  apiBaseUrl?: string
  steps?: Step[]
  /** Keeps test traffic out of your live results. With `session`, the token decides. */
  mode?: Mode
  i18n?: I18nConfig
  /** Whether cancelling waits for the end of the paid period. With `session`, your settings decide. */
  cancelAtPeriodEnd?: boolean
  /** Say yes once your own screens show `offer.stackedOffer`. `CancelFlow` does this by itself. */
  stackedOffers?: boolean
  /** Your own kinds of offer that you can show. `CancelFlow` works this out from `customComponents`. */
  customOfferTypes?: string[]
}
export interface FlowState {
  step: string; currentStepId: string; selectedReason: string | null; selectedFollowup: string | null; followupResponse: string; feedback: string
  outcome: 'saved' | 'cancelled' | null; acceptedOffer: AcceptedOffer | null; isProcessing: boolean; error: Error | null; isLoading: boolean; loadError: Error | null
  customer: DirectCustomer | null; subscriptions: DirectSubscription[]
  /** Null when we don't know. The wording then assumes the end of the period. */
  cancelAtPeriodEnd: boolean | null; planChangeAtTermEnd: boolean
  /** The law where this customer lives asks for a way to cancel on every screen. Show one that calls `cancel({ now: true })`. */
  cancelNow: boolean
  /** The law asks for a yes before an offer is shown. Ask, then call `allowOffer()`, or `decline()`. */
  askBeforeOffer: boolean
  /** A discount or pause they already have. Worth a mention on the first screen. */
  activeOffer: { type: 'discount' | 'pause'; until: string | null } | null
  /** The date it all ends, once cancelled. */
  endsAt: string | null
}
export interface CancelFlowProps extends Omit<FlowConfig, 'stackedOffers' | 'customOfferTypes'> { appearance?: Appearance; classNames?: StructuralClassNames; components?: Partial<ComponentOverrides>; customComponents?: CustomComponents }
