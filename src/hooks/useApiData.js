import { useCallback, useEffect, useRef, useState } from 'react'

export function useApiData(fetcher) {
  const fetcherRef = useRef(fetcher)

  useEffect(() => {
    fetcherRef.current = fetcher
  })

  const [state, setState] = useState({
    data: null,
    loading: true,
    error: null,
    source: null,
  })
  const [reloadToken, setReloadToken] = useState(0)

  const reload = useCallback(() => {
    setState((prev) => ({
      ...prev,
      loading: true,
      error: null,
    }))
    setReloadToken((prev) => prev + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    fetcherRef
      .current({ signal: controller.signal })
      .then((result) => {
        if (!active) return
        setState({
          data: result.data,
          loading: false,
          error: result.error || null,
          source: result.source,
        })
      })
      .catch((err) => {
        if (!active || err?.code === 'REQUEST_ABORTED') return
        setState({
          data: null,
          loading: false,
          error: err?.message || 'Failed to load data.',
          source: null,
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadToken])

  return {
    ...state,
    reload,
  }
}
