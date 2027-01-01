import { translate } from '../../config/language'
import { base } from '../api/http'
import { brand } from '../../config/brand'
import { useEffect, useState } from 'react'
import type { Session } from '../../types/domain'
import { usePrefs } from '../../store/preferences'
import { AlertSocket, type Alert } from './alerts'
import { toast } from 'sonner'
export function useAlerts(session: Session, sync: () => void) {
  const [connection, status] = useState(session.demo ? 'Demo feed' : 'Connecting'),
    [critical, set] = useState('')
  useEffect(() => {
    function receive(a: Alert) {
      const prefs = usePrefs.getState()
      if (a.severity === 'Critical') set(a.id)
      const message = translate(a.severity) + ' ' + translate('Incident').toLowerCase() + ' · ' + a.id
      toast(message)
      if (prefs.desktop && 'Notification' in window && Notification.permission === 'granted')
        try {
          new Notification(brand.name, { body: message })
        } catch {
          /* In-app notification already delivered. */
        }
      if (prefs.sound && window.AudioContext) {
        const ctx = new AudioContext(),
          osc = ctx.createOscillator(),
          gain = ctx.createGain()
        gain.gain.value = 0.05
        osc.connect(gain).connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + 0.2)
        osc.onended = () => void ctx.close()
      }
    }
    if (session.demo) {
      const listener = (e: Event) => receive((e as CustomEvent<Alert>).detail)
      window.addEventListener('simulated-incident', listener)
      return () => window.removeEventListener('simulated-incident', listener)
    }
    const socket = new AlertSocket(
      import.meta.env.VITE_WS_URL || base.replace(/^http/, 'ws') + '/ws/alerts',
      status,
      receive,
      sync,
    )
    socket.connect()
    return () => socket.close()
  }, [session, sync])
  return { connection, critical, dismiss: () => set('') }
}
