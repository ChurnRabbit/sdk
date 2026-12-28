import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CancelFlow } from '@churnrabbit/react'
import '@churnrabbit/react/styles.css'

function Account() {
  const [open, setOpen] = useState(false)
  const [plan, setPlan] = useState('Pro, $29 a month')

  return (
    <main style={{ font: '18px/1.5 system-ui', maxWidth: 520, margin: '80px auto', padding: 20 }}>
      <h1>Your plan</h1>
      <p>{plan}</p>
      <button onClick={() => setOpen(true)}>Cancel subscription</button>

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
          // Here you would call your own server, which changes the subscription.
          onAccept={async (offer) => setPlan(offer.type === 'pause' ? 'Paused' : 'Pro, 20% off for 3 months')}
          onCancel={async () => setPlan('Cancelled')}
          onClose={() => setOpen(false)}
        />
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Account />)
