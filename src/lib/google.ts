// Transforme un lien Google (Docs, Sheets, Slides, Drive) en URL d'aperçu intégrable.
export interface GoogleLink { kind: 'doc' | 'sheet' | 'slides' | 'drive_file' | 'drive_folder' | 'other'; embedUrl: string; label: string }

export function googleEmbed(raw: string): GoogleLink {
  let u: URL
  try { u = new URL(raw.trim()) } catch { return { kind: 'other', embedUrl: raw, label: 'Lien' } }
  const id = u.pathname.match(/\/d\/([\w-]+)/)?.[1] ?? u.searchParams.get('id') ?? undefined
  const host = u.hostname
  if (host === 'docs.google.com' && id) {
    if (u.pathname.startsWith('/document')) return { kind: 'doc', embedUrl: `https://docs.google.com/document/d/${id}/preview`, label: 'Google Docs' }
    if (u.pathname.startsWith('/spreadsheets')) return { kind: 'sheet', embedUrl: `https://docs.google.com/spreadsheets/d/${id}/preview`, label: 'Google Sheets' }
    if (u.pathname.startsWith('/presentation')) return { kind: 'slides', embedUrl: `https://docs.google.com/presentation/d/${id}/preview`, label: 'Google Slides' }
  }
  if (host === 'drive.google.com') {
    const folder = u.pathname.match(/\/folders\/([\w-]+)/)?.[1]
    if (folder) return { kind: 'drive_folder', embedUrl: `https://drive.google.com/embeddedfolderview?id=${folder}#grid`, label: 'Dossier Drive' }
    if (id) return { kind: 'drive_file', embedUrl: `https://drive.google.com/file/d/${id}/preview`, label: 'Fichier Drive' }
  }
  return { kind: 'other', embedUrl: u.toString(), label: host }
}
