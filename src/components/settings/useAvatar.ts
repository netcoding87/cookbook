import { useCallback, useEffect, useState } from 'react'

type AvatarState = {
  sessionId: string
  url: string | null
  loading: boolean
}

export function useAvatar(sessionId: string) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<AvatarState>({
    sessionId,
    url: null,
    loading: true,
  })

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | null = null
    let active = true
    setState({ sessionId, url: null, loading: true })

    async function load() {
      try {
        const response = await fetch('/api/avatar', {
          cache: 'no-store',
          headers: { 'X-Cookbook-Session': sessionId },
          signal: controller.signal,
        })
        if (response.status === 404) {
          if (active) setState({ sessionId, url: null, loading: false })
          return
        }
        if (!response.ok)
          throw new Error(`Avatar request failed (${response.status})`)
        const blob = await response.blob()
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setState({ sessionId, url: objectUrl, loading: false })
      } catch (error) {
        if (!active) return
        console.error('Avatar konnte nicht geladen werden:', error)
        setState({
          sessionId,
          url: null,
          loading: false,
        })
      }
    }

    void load()
    return () => {
      active = false
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [sessionId, revision])

  const mutate = useCallback(
    async (method: 'PUT' | 'DELETE', image?: Blob) => {
      const response = await fetch('/api/avatar', {
        method,
        cache: 'no-store',
        headers: {
          'X-Cookbook-Session': sessionId,
          ...(image ? { 'Content-Type': image.type } : {}),
        },
        body: image,
      })
      if (!response.ok)
        throw new Error(`Avatar request failed (${response.status})`)
      setRevision((value) => value + 1)
    },
    [sessionId],
  )

  return {
    ...(state.sessionId === sessionId
      ? state
      : { sessionId, url: null, loading: true }),
    save: (image: Blob) => mutate('PUT', image),
    remove: () => mutate('DELETE'),
  }
}
