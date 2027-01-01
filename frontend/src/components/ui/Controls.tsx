import { useT } from '../../config/language'
import { brand } from '../../config/brand'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, CheckCircle2, CircleDot, X } from 'lucide-react'
import type { ReactNode } from 'react'
export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const t = useT()

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content aria-describedby={undefined} className={'modal ' + (drawer ? 'drawer' : '')}>
          <div className="row between mb-5">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label={t('Close')} className="icon">
              <X size={18} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Badge({ value }: { value: string }) {
  const t = useT()

  const ok = ['Online', 'Resolved', 'Enabled', 'Connected'].includes(value),
    alert = ['Critical', 'High', 'New', 'Maintenance', 'Reconnecting', 'Disconnected'].includes(value)
  const Icon = ok ? CheckCircle2 : alert ? AlertTriangle : CircleDot
  return (
    <span
      className={
        'badge ' +
        (ok
          ? 'ok'
          : value === 'Critical'
            ? 'critical'
            : alert
              ? 'warning'
              : value === 'Offline'
                ? 'offline'
                : '')
      }
    >
      <Icon size={13} />
      {t(value)}
    </span>
  )
}
export function Empty({ children = 'No matching records.' }: { children?: ReactNode }) {
  const t = useT()

  return <p className="empty">{typeof children === 'string' ? t(children) : children}</p>
}
export function Loading() {
  const t = useT()
  return (
    <div className="stack p-6" role="status">
      <div className="row micro">
        <img src={brand.symbol} width="24" height="26" alt="" />
        {brand.name} · {t('Loading')}
      </div>
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  )
}
export function Select({
  label,
  value,
  set,
  items,
}: {
  label: string
  value: string
  set: (v: string) => void
  items: readonly string[]
}) {
  const t = useT()

  return (
    <select aria-label={t(label)} value={value} onChange={(e) => set(e.target.value)}>
      {items.map((x) => (
        <option value={x} key={x}>
          {t(x)}
        </option>
      ))}
    </select>
  )
}
