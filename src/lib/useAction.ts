import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { ApiError, errorMessage } from '../api/client'

/**
 * Runs a write, then refreshes every query (plan edits ripple into schedules, sessions and logs). Failures
 * are kept in {@code error} for display; {@code run} resolves to undefined instead of throwing.
 */
export function useAction() {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true)
      setError(null)
      try {
        const result = await action()
        await queryClient.invalidateQueries()
        return result
      } catch (e) {
        setError(errorMessage(e))
        if (e instanceof ApiError && e.type === 'stale-version') {
          // Someone else changed it: show the latest so the user can redo their change on top.
          await queryClient.invalidateQueries()
        }
        return undefined
      } finally {
        setBusy(false)
      }
    },
    [queryClient],
  )
  return { run, error, busy, clearError: () => setError(null) }
}

/**
 * PATCH bodies treat an explicit null as "clear this field" and an omitted one as "leave it". The generated
 * types only allow undefined, so this marks an intentional null.
 */
export function cleared<T>(value: T | undefined | ''): T {
  return (value === '' || value === undefined ? null : value) as T
}
