import * as React from 'react'

export interface CreatePreset { topic?: string; notes?: string; tone?: string; length?: number; themes?: string[]; draft?: boolean; series?: 'what-if' | 'in-city' | 'try-to-best'; genre?: string }

interface UI {
  openLog: (jobId: string) => void
  openCreate: (pre?: CreatePreset) => void
  openSetup: () => void
}

export const UIContext = React.createContext<UI>({ openLog: () => {}, openCreate: () => {}, openSetup: () => {} })
export const useUI = () => React.useContext(UIContext)
