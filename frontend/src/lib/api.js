import React from 'react'

export async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  const text = await response.text()
  const result = text ? JSON.parse(text) : null

  if (!response.ok) {
    throw new Error(result?.error || `Request failed (${response.status})`)
  }

  return result
}

export function useResource(path) {
  const [data, setData] = React.useState(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [revision, setRevision] = React.useState(0)

  React.useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    request(path)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [path, revision])

  return { data, loading, error, reload: () => setRevision((value) => value + 1) }
}