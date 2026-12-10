/** OTC-Den mark: a "D" that doubles as a den/arch with a swap symbol cut into it. */
export function LogoMark({ className = 'h-7 w-auto' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 88" className={className} aria-hidden focusable="false">
      <path fill="var(--color-primary)" fillRule="evenodd" d="M0 0H54A46 46 0 0 1 100 46V88H0Z M19 78V42A24 24 0 0 1 43 18H55A24 24 0 0 1 79 42V78Z M33 38.5H58V33L68 41L58 49V43.5H33Z M66 53.5H42V48L32 56L42 64V58.5H66Z" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-xl font-semibold tracking-tight">
        OTC-<span className="text-primary">Den</span>
      </span>
    </span>
  )
}
