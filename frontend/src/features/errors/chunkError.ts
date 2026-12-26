export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror|loading chunk/i.test(
    error.message,
  )
}
