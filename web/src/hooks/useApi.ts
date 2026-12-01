import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '@/api/client'
import type { ActionName, ApiActions } from '@core/types'

/** Loads one action and reloads when `key` changes. Pass `null` as payload to skip. */
export function useApi<A extends ActionName>(action: A, payload: ApiActions[A]['req'] | null, key: unknown[] = []) {
  const [data, setData] = useState<ApiActions[A]['res'] | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(payload !== null)
  const seq = useRef(0)
  const payloadRef = useRef(payload)
  payloadRef.current = payload

  const load = useCallback(() => {
    const p = payloadRef.current
    if (p === null) return
    const n = ++seq.current
    setLoading(true)
    setError(null)
    api(action, p)
      .then((d) => n === seq.current && setData(d))
      .catch((e) => n === seq.current && setError(e instanceof ApiError ? e : new ApiError('INTERNAL', String(e))))
      .finally(() => n === seq.current && setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, JSON.stringify(key)])

  useEffect(load, [load])
  return { data, error, loading, reload: load, setData }
}
