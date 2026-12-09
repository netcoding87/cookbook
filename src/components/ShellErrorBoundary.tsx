import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { confirmDiscardRecipeDraft } from '@/components/recipes/RecipeDraftContext'

/**
 * Client-side boundary around the outer application shell. Its fallback must
 * not depend on Chakra because the visual provider itself may have failed.
 */
export class ShellErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(
      'Die Anwendungsoberfläche konnte nicht dargestellt werden:',
      error,
      info.componentStack,
    )
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div
        style={{
          fontFamily: 'system-ui, sans-serif',
          margin: '0 auto',
          maxWidth: '32rem',
          padding: '4rem 1.5rem',
          textAlign: 'center',
        }}
      >
        <div role="alert">
          <h1 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>
            Da ist etwas schiefgelaufen.
          </h1>
          <p style={{ marginBottom: '1.5rem' }}>
            Die Anwendung konnte nicht dargestellt werden. Bitte lade die Seite
            neu.
          </p>
        </div>
        <button
          onClick={() => {
            if (confirmDiscardRecipeDraft()) window.location.reload()
          }}
          style={{
            backgroundColor: '#ca6041',
            border: 'none',
            borderRadius: '0.375rem',
            color: '#ffffff',
            cursor: 'pointer',
            fontSize: '1rem',
            padding: '0.5rem 1rem',
          }}
          type="button"
        >
          Seite neu laden
        </button>
      </div>
    )
  }
}
