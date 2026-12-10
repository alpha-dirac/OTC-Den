const STEPS = ['Amount', 'Your address', 'Pay', 'Done']

/** 0-based current step. */
export function Stepper({ current }: { current: number }) {
  return (
    <ol className="steps w-full text-xs" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s} className={`step ${i <= current ? 'step-primary' : ''}`} aria-current={i === current ? 'step' : undefined}>
          {s}
        </li>
      ))}
    </ol>
  )
}
