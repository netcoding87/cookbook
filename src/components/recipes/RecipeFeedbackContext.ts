import { createContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'

export const RecipeFeedbackContext = createContext<{
  message: string
  setMessage: Dispatch<SetStateAction<string>>
} | null>(null)
