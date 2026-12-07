import { useEffect, useState } from 'react'
import { backend } from '../data/backend'

/** Réduit les photos du téléphone (souvent 4–8 Mo) à ~2000 px, JPEG. */
export async function compressImage(file: File, max = 2000, quality = 0.82): Promise<{ blob: Blob; name: string }> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return { blob: file, name: file.name }
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality))
    if (!blob || blob.size >= file.size) return { blob: file, name: file.name }
    return { blob, name: file.name.replace(/\.\w+$/, '') + '.jpg' }
  } catch {
    return { blob: file, name: file.name }
  }
}

export function useFileUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    let created: string | null = null
    setUrl(null); setError(null)
    if (path) backend.fileUrl(path).then((u) => { created = u; if (alive) setUrl(u) }).catch((e) => alive && setError(e.message))
    return () => { alive = false; if (created?.startsWith('blob:')) URL.revokeObjectURL(created) }
  }, [path])
  return { url, error }
}

export const isImage = (mime: string | null | undefined, name = '') => /^image\//.test(mime ?? '') || /\.(jpe?g|png|webp|gif)$/i.test(name)
export const isPdf = (mime: string | null | undefined, name = '') => mime === 'application/pdf' || /\.pdf$/i.test(name)
export const isSheet = (mime: string | null | undefined, name = '') => /sheet|excel|csv/.test(mime ?? '') || /\.(xlsx?|csv|ods)$/i.test(name)
