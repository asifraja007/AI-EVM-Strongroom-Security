import { locale } from '../config/language'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
export type Preferences = {
  site: string
  timezone: string
  compact: boolean
  motion: boolean
  sound: boolean
  desktop: boolean
  alias: string
  seen: number
  collapsed: boolean
}
export const usePrefs = create<Preferences & { set: (p: Partial<Preferences>) => void }>()(
  persist(
    (set) => ({
      site: 'All sites',
      timezone: 'Asia/Kolkata',
      compact: false,
      motion: false,
      sound: false,
      desktop: false,
      alias: '',
      seen: 0,
      collapsed: false,
      set,
    }),
    { name: 'sentinel-view' },
  ),
)
export function format(time: number, clock = false, timezone = usePrefs.getState().timezone) {
  return new Intl.DateTimeFormat(locale(), {
    timeZone: timezone,
    ...(clock ? {} : { day: '2-digit', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(time)
}
export function dateKey(time: number, zone = usePrefs.getState().timezone) {
  return new Date(time).toLocaleDateString('sv-SE', { timeZone: zone })
}
