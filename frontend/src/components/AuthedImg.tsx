import { useEffect, useState } from 'react'

interface Props {
  src: string
  alt?: string
  className?: string
  openOnClick?: boolean
}

export default function AuthedImg({ src, alt = '', className, openOnClick }: Props) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let blobUrl: string | null = null
    const token = localStorage.getItem('token')
    fetch(src, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(r => r.blob())
      .then(blob => {
        if (!cancelled) {
          blobUrl = URL.createObjectURL(blob)
          setObjectUrl(blobUrl)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [src])

  if (!objectUrl) {
    return <div className={className} style={{ background: '#f3f4f6', display: 'inline-block' }} />
  }
  const img = <img src={objectUrl} alt={alt} className={className} />
  return openOnClick
    ? <a href={objectUrl} target="_blank" rel="noreferrer">{img}</a>
    : img
}
