import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { Button } from '@/components/ui/Button'
import { ApiNetworkError, ApiRequestError } from '@/services/api/apiClient'

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror|loading chunk/i.test(
    error.message,
  )
}

function describeError(error: unknown): { title: string; detail: string; isChunk: boolean } {
  if (isChunkLoadError(error)) {
    return {
      title: 'Application updated',
      detail: 'A newer version of this screen was deployed. Reload the page to load the latest bundle.',
      isChunk: true,
    }
  }
  if (isRouteErrorResponse(error)) {
    return {
      title: error.status === 404 ? 'Page not found' : `Unable to open screen (${error.status})`,
      detail: typeof error.data === 'string' && error.data ? error.data : error.statusText || 'The requested page could not be loaded.',
      isChunk: false,
    }
  }
  if (error instanceof ApiNetworkError) {
    return {
      title: 'Connection unavailable',
      detail: error.message,
      isChunk: false,
    }
  }
  if (error instanceof ApiRequestError) {
    return {
      title: error.status === 403 ? 'Access restricted' : `Request error (${error.status})`,
      detail: error.message,
      isChunk: false,
    }
  }
  if (error instanceof Error && error.message) {
    return {
      title: 'Something went wrong',
      detail: error.message,
      isChunk: false,
    }
  }
  return {
    title: 'Something went wrong',
    detail: 'An unexpected error prevented this screen from rendering.',
    isChunk: false,
  }
}

export function RouteErrorBoundary({ inline = false }: { inline?: boolean }) {
  const error = useRouteError()
  const { title, detail, isChunk } = describeError(error)

  const content = (
    <div
      role="alert"
      className="w-full max-w-md rounded-xl border border-line bg-card p-8 text-center shadow-card"
    >
      <span
        aria-hidden="true"
        className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-tint-amber text-warning"
      >
        <AlertTriangle className="h-6 w-6" />
      </span>
      <h1 className="text-lg font-bold text-primary">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-ink-secondary">{detail}</p>
      <div className="mt-6 flex flex-col gap-2.5">
        <Button
          variant="primary"
          className="w-full py-2.5"
          onClick={() => window.location.reload()}
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {isChunk ? 'Reload latest version' : 'Reload page'}
        </Button>
        <Link to="/app/dashboard">
          <Button variant="outline" className="w-full py-2.5">
            Go to Command Centre
          </Button>
        </Link>
      </div>
    </div>
  )

  if (inline) {
    return <div className="flex min-h-[60vh] items-center justify-center p-6">{content}</div>
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-page p-6">
      <BrandLogo variant="light" />
      {content}
    </div>
  )
}
