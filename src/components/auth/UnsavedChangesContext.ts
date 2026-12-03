import { createContext } from 'react'

export const UnsavedChangesContext = createContext<(dirty: boolean) => void>(
  () => {},
)

export const discardChangesMessage = 'Ungespeicherte Änderungen verwerfen?'
