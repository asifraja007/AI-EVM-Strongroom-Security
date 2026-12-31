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
            <Dialog.Close aria-label="Close" className="icon">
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
      {value}
    </span>
  )
}
export function Empty({ children = 'No matching records.' }: { children?: ReactNode }) {
  return <p className="empty">{children}</p>
}
export function Loading() {
  return (
    <div className="stack p-6" role="status">
      <div className="row micro">
        <img src={brand.symbol} width="24" height="26" alt="" />
        {brand.name} · Loading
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
  return (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {items.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  )
}
