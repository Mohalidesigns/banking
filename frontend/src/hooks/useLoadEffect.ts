import { useEffect, type DependencyList } from 'react'

/**
 * Runs an async data-loading callback when the component mounts or the memoised
 * loader changes. Centralises the mount-fetch effect cleanly.
 */
export function useLoadEffect(load: () => Promise<unknown> | void): void {
  useEffect(() => {
    void load()
  }, [load])
}

/**
 * Synchronises local UI state with an external trigger (e.g. URL query param
 * deep-links or modal open transitions).
 */
export function useSyncEffect(sync: () => void, deps: DependencyList): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- caller supplies explicit trigger deps
  useEffect(sync, deps)
}
