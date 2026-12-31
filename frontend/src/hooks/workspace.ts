import { useOutletContext } from 'react-router-dom'
import type { Action, Data, Session } from '../types/domain'
export type Workspace = {
  data: Data
  session: Session
  admin: boolean
  operator: boolean
  save: (action: Action, message?: string) => Promise<boolean>
  busy: boolean
  logout: () => void
}
export const useWorkspace = () => useOutletContext<Workspace>()
