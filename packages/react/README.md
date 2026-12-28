# @churnrabbit/react

A cancel flow for React 18 and 19. Use it as it is, swap any part, or draw all of it yourself.

```tsx
import { CancelFlow } from '@churnrabbit/react'
import '@churnrabbit/react/styles.css'

{open && (
  <CancelFlow
    steps={[
      { type: 'survey', reasons: [
        { id: 'price', label: 'Too expensive', offer: { type: 'discount', percentOff: 20, durationInMonths: 3 } },
        { id: 'break', label: 'I need a break', offer: { type: 'pause', months: 3 } },
        { id: 'other', label: 'Something else' },
      ] },
      { type: 'feedback' },
      { type: 'confirm' },
    ]}
    onAccept={async (offer) => { await myApi.apply(offer) }}
    onCancel={async () => { await myApi.cancel() }}
    onClose={() => setOpen(false)}
  />
)}
```

## Three ways to use it

| | You give | Who does the billing | Results |
|---|---|---|---|
| **On its own** | `steps` | Your code, in `onAccept` and `onCancel` | None |
| **With results** | also `appId`, `apiBaseUrl`, `customer.id` | Your code | In your dashboard, marked "Your React app" |
| **From the dashboard** | `session` (from `@churnrabbit/node`) and `apiBaseUrl` | ChurnRabbit | In your dashboard |

With `session`, the flow is the one you published. Steps you also pass change ours of the same type; new types go in before the last question. A page can't add offers of its own there: the server applies only what it offered.

Without `session`, nothing proves who the customer is, so those visits only add to your results. They never touch billing or anyone's offer limits.

## Doing the work, or hearing about it

- `handleDiscount`, `handlePause`, `handlePlanChange`, `handleTrialExtension`, `handleRebate`, `handleCancel` **do the work**, in place of ChurnRabbit.
- `onAccept`, `onCancel` run after it. If one throws, the customer sees the message and can try again. What already worked isn't repeated.
- `onDiscount`, `onPause`, … only listen. Their errors are logged.
- `onStepChange(step, before)` and `onClose()`.

`offer.result` holds what the customer picked: `{ months }`, `{ planId }`, `{ as: 'credit' }` or `{ as: 'card' }`, or what your own component passed on.

## Offers

`discount`, `pause`, `plan_change`, `trial_extension`, `rebate`, `contact`, `redirect`, or a type of your own with `data`. Amounts are in the smallest unit, such as cents. Give `copy` to change the words. An offer can carry a second one in `stackedOffer`, taken with the same click.

A `rebate` goes back to the card. Set `giveAs` to `'credit'` for credit on the next bills, or `'choice'` to let the customer pick. `creditMinor` is what they get as credit, and `bonusMinor` is how much of that is extra.

A pair whose second half has to wait, after a pause or a trial, needs `session`: only the server can hold it back until then. Without one, it is left out.

## Your own look

```tsx
<CancelFlow appearance={{ colorScheme: 'auto', variables: { colorPrimary: '#7c3aed', borderRadius: '12px' } }} … />
```

`classNames` on the flow and on each step add your own classes. `components` swaps any part: `Modal`, `CloseButton`, `BackButton`, `Survey`, `ReasonButton`, `Offer`, one for each offer type, `StackedOffer`, `Feedback`, `Confirm`, `Success`. `customComponents` draws your own step and offer types. If you change the brand colour and it is light, set `colorOnPrimary` too, so the button text stays readable.

`@churnrabbit/react/recipes` has two ready offers: `TermExtensionOffer` (more days, from `data.days`) and `PassthroughOffer`.

## Other languages

The words ship in English. Pass your own with `i18n={{ locale: 'fr', messages: { fr: { … } } }}`; `defaultMessages` shows them all. With `session`, languages you turned on in the dashboard arrive by themselves. Dates and amounts follow the language, and Arabic, Hebrew and the like run right to left.

## Your own screens

```tsx
import { useCancelFlow } from '@churnrabbit/react/headless'
const flow = useCancelFlow({ session, apiBaseUrl })
// flow.step, flow.currentStep, flow.reasons, flow.selectReason(id), flow.next(), flow.accept(result), flow.decline(), flow.cancel() …
```

Two things to respect here, because the law in some places asks for them: when `cancelNow` is true, show a button on every screen that calls `cancel({ now: true })`. When `askBeforeOffer` is true, ask first, then call `allowOffer()` or `decline()`. `CancelFlow` does both.

Pass `stackedOffers: true` once your screens show `offer.stackedOffer`, and `customOfferTypes` for the types you can draw. `@churnrabbit/react/core` has the same flow with no React at all.
