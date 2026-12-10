import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** QR of a plain address. Always black-on-white with a quiet zone so every scanner reads it. */
export function Qr({ value, size = 200 }: { value: string; size?: number }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let live = true
    QRCode.toDataURL(value, { margin: 2, width: size * 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((u) => live && setSrc(u))
      .catch(() => live && setSrc(undefined))
    return () => { live = false }
  }, [value, size])
  if (!src) return <div className="skeleton rounded-sm" style={{ width: size, height: size }} aria-hidden />
  return <img src={src} width={size} height={size} alt="QR code of the deposit address" className="rounded-sm bg-white" />
}
