export function backendBasePath(pathname = window.location.pathname): string {
  return pathname === '/hgs-apex' || pathname.startsWith('/hgs-apex/') ? '' : '/backend'
}

export function backendUrl(path: string): string {
  const apiPath = path.startsWith('/backend/') ? path.slice('/backend'.length) : path
  return `${backendBasePath()}${apiPath}`
}
