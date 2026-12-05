import { useEffect, useState } from 'react'
import type { MouseEvent, ReactNode } from 'react'

export interface RouteLocation {
  path: string
  query: URLSearchParams
}

function parseHash(): RouteLocation {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, queryPart = ''] = raw.split('?')
  const withSlash = pathPart.startsWith('/') ? pathPart : `/${pathPart}`
  const path = withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash
  return { path, query: new URLSearchParams(queryPart) }
}

export function useLocation(): RouteLocation {
  const [location, setLocation] = useState<RouteLocation>(parseHash)

  useEffect(() => {
    const onChange = () => setLocation(parseHash())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return location
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  const hash = `#${to.startsWith('/') ? to : `/${to}`}`

  if (options.replace) {
    window.history.replaceState(null, '', hash)
    window.dispatchEvent(new Event('hashchange'))
  } else if (window.location.hash === hash) {
    window.dispatchEvent(new Event('hashchange'))
  } else {
    window.location.hash = hash
  }

  window.scrollTo({ top: 0 })
}

export function matchPath(
  pattern: string,
  path: string,
): Record<string, string> | null {
  const patternParts = pattern.split('/').filter(Boolean)
  const pathParts = path.split('/').filter(Boolean)

  if (patternParts.length !== pathParts.length) return null

  const params: Record<string, string> = {}
  for (let index = 0; index < patternParts.length; index += 1) {
    const patternPart = patternParts[index]
    const pathPart = pathParts[index]

    if (patternPart.startsWith(':')) {
      params[patternPart.slice(1)] = decodeURIComponent(pathPart)
    } else if (patternPart !== pathPart) {
      return null
    }
  }

  return params
}

interface LinkProps {
  to: string
  children: ReactNode
  className?: string
  title?: string
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
}

export function Link({ to, children, className, title, onClick }: LinkProps) {
  return (
    <a href={`#${to}`} className={className} title={title} onClick={onClick}>
      {children}
    </a>
  )
}
