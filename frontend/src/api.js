const KEY = 'sl_token'
export const getToken = () => localStorage.getItem(KEY)
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY))

export async function api(path, { json, form, raw } = {}) {
  const headers = {}
  if (getToken()) headers.Authorization = 'Bearer ' + getToken()
  const opts = { headers }
  if (json) { headers['Content-Type'] = 'application/json'; opts.method = 'POST'; opts.body = JSON.stringify(json) }
  if (form) { opts.method = 'POST'; opts.body = form }
  if (!json && !form && raw === undefined && path.endsWith('/analyze')) opts.method = 'POST'
  const res = await fetch('/api' + path, opts)
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed')
  return raw ? res : res.json()
}
