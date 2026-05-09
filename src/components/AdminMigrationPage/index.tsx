'use client'

import { useMemo, useState } from 'react'
import { useConfig } from '@payloadcms/ui'

type ApiResult = {
  error?: string
  [key: string]: unknown
}

const sectionStyle: React.CSSProperties = {
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 8,
  marginBottom: 20,
  padding: 20,
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 8,
  marginBottom: 12,
}

const buttonStyle: React.CSSProperties = {
  border: '1px solid var(--theme-elevation-300)',
  borderRadius: 6,
  cursor: 'pointer',
  marginTop: 8,
  padding: '8px 12px',
}

const listCollectionSlugs = (config: unknown): string[] => {
  if (!config || typeof config !== 'object' || !Array.isArray((config as { collections?: unknown[] }).collections)) {
    return []
  }

  return (config as { collections: Array<{ slug?: unknown }> }).collections
    .map((collection) => collection.slug)
    .filter((slug): slug is string => typeof slug === 'string')
    .sort((a, b) => a.localeCompare(b))
}

const AdminMigrationPage = () => {
  const { config } = useConfig()
  const collectionSlugs = useMemo(() => listCollectionSlugs(config), [config])

  const [exportCollection, setExportCollection] = useState(collectionSlugs[0] ?? 'posts')
  const [importCollection, setImportCollection] = useState(collectionSlugs[0] ?? 'posts')
  const [xmlCollection, setXmlCollection] = useState('posts')
  const [includeMediaFilesOnExport, setIncludeMediaFilesOnExport] = useState(false)
  const [includeMediaFilesOnImport, setIncludeMediaFilesOnImport] = useState(false)

  const [jsonFile, setJsonFile] = useState<File | null>(null)
  const [xmlFile, setXmlFile] = useState<File | null>(null)

  const [busy, setBusy] = useState<string | null>(null)
  const [result, setResult] = useState<ApiResult | null>(null)
  const exportIsMediaMigration = exportCollection === 'media' && includeMediaFilesOnExport
  const importIsMediaMigration = importCollection === 'media' && includeMediaFilesOnImport

  const onExport = async () => {
    setBusy('export')
    setResult(null)

    try {
      const res = await fetch(
        `/api/migration/export?collection=${encodeURIComponent(exportCollection)}&includeMediaFiles=${String(exportIsMediaMigration)}`,
        {
          credentials: 'include',
        },
      )

      if (!res.ok) {
        const data = (await res.json()) as ApiResult
        setResult(data)
        return
      }

      const blob = exportIsMediaMigration
        ? await res.blob()
        : new Blob([JSON.stringify((await res.json()) as ApiResult, null, 2)], {
            type: 'application/json',
          })
      const link = document.createElement('a')
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')

      link.href = URL.createObjectURL(blob)
      link.download = exportIsMediaMigration
        ? `${exportCollection}-media-export-${timestamp}.tar`
        : `${exportCollection}-export-${timestamp}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()

      setResult({
        message: exportIsMediaMigration
          ? `Exported media archive for ${exportCollection}.`
          : `Exported ${exportCollection} to JSON.`,
      })
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : 'Export failed' })
    } finally {
      setBusy(null)
    }
  }

  const onImportJson = async () => {
    if (!jsonFile) {
      setResult({ error: importIsMediaMigration ? 'Select a tar file first.' : 'Select a JSON file first.' })
      return
    }

    const confirmed = window.confirm(
      importIsMediaMigration
        ? `Import media migration archive "${jsonFile.name}" into "${importCollection}"? This will restore media files and upsert media documents.`
        : `Import JSON file "${jsonFile.name}" into "${importCollection}"? This will create documents in that collection.`,
    )
    if (!confirmed) return

    setBusy('import-json')
    setResult(null)

    try {
      const formData = new FormData()
      formData.append('collection', importCollection)
      formData.append('file', jsonFile)
      formData.append('includeMediaFiles', String(importIsMediaMigration))

      const res = await fetch('/api/migration/import', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })

      const data = (await res.json()) as ApiResult
      setResult(data)
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : 'Import failed' })
    } finally {
      setBusy(null)
    }
  }

  const onImportXml = async () => {
    if (!xmlFile) {
      setResult({ error: 'Select an XML file first.' })
      return
    }

    const confirmed = window.confirm(
      `Import XML file "${xmlFile.name}" into "${xmlCollection}"? This will create post records in that collection.`,
    )
    if (!confirmed) return

    setBusy('import-xml')
    setResult(null)

    try {
      const formData = new FormData()
      formData.append('collection', xmlCollection)
      formData.append('file', xmlFile)

      const res = await fetch('/api/migration/import-xml', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })

      const data = (await res.json()) as ApiResult
      setResult(data)
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : 'XML import failed' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div
      style={{
        margin: 'var(--base) 0',
        maxWidth: 960,
        padding: '0 var(--base) calc(var(--base) * 2) calc(var(--base) * 2)',
      }}
    >
      <h1>Collection Import / Export</h1>
      <p style={{ marginBottom: 28 }}>
        Export any collection to JSON, import JSON into any collection, or import WordPress/Squarespace XML posts.
      </p>

      <section style={sectionStyle}>
        <h2>Export Collection to JSON</h2>
        <p style={{ marginTop: 0 }}>
          When exporting the <code>media</code> collection, you can optionally package the uploaded files from{' '}
          <code>public/media</code> into a tar archive alongside the database entries.
        </p>
        <label htmlFor="export-collection">Collection</label>
        <select
          id="export-collection"
          style={inputStyle}
          value={exportCollection}
          onChange={(e) => setExportCollection(e.target.value)}
        >
          {collectionSlugs.map((slug) => (
            <option key={slug} value={slug}>
              {slug}
            </option>
          ))}
        </select>

        <label htmlFor="export-include-media-files" style={{ alignItems: 'center', display: 'flex', gap: 8 }}>
          <input
            id="export-include-media-files"
            type="checkbox"
            checked={includeMediaFilesOnExport}
            disabled={exportCollection !== 'media'}
            onChange={(e) => setIncludeMediaFilesOnExport(e.target.checked)}
          />
          Include media files in tar archive {exportCollection !== 'media' ? '(available for media only)' : ''}
        </label>

        <button style={buttonStyle} type="button" onClick={onExport} disabled={busy !== null}>
          {busy === 'export'
            ? 'Exporting...'
            : exportIsMediaMigration
              ? 'Export Media Tar'
              : 'Export JSON'}
        </button>
      </section>

      <section style={sectionStyle}>
        <h2>Import JSON to Collection</h2>
        <p style={{ marginTop: 0 }}>
          Use the media tar option when restoring the <code>media</code> collection so both files and media records
          move together.
        </p>
        <label htmlFor="import-collection">Collection</label>
        <select
          id="import-collection"
          style={inputStyle}
          value={importCollection}
          onChange={(e) => setImportCollection(e.target.value)}
        >
          {collectionSlugs.map((slug) => (
            <option key={slug} value={slug}>
              {slug}
            </option>
          ))}
        </select>

        <label htmlFor="import-include-media-files" style={{ alignItems: 'center', display: 'flex', gap: 8 }}>
          <input
            id="import-include-media-files"
            type="checkbox"
            checked={includeMediaFilesOnImport}
            disabled={importCollection !== 'media'}
            onChange={(e) => setIncludeMediaFilesOnImport(e.target.checked)}
          />
          Import media tar archive {importCollection !== 'media' ? '(available for media only)' : ''}
        </label>

        <label htmlFor="import-json-file">{importIsMediaMigration ? 'Tar file' : 'JSON file'}</label>
        <input
          id="import-json-file"
          style={inputStyle}
          type="file"
          accept={importIsMediaMigration ? 'application/x-tar,.tar' : 'application/json,.json'}
          onChange={(e) => setJsonFile(e.target.files?.[0] ?? null)}
        />

        <button style={buttonStyle} type="button" onClick={onImportJson} disabled={busy !== null}>
          {busy === 'import-json'
            ? 'Importing...'
            : importIsMediaMigration
              ? 'Import Media Tar'
              : 'Import JSON'}
        </button>
      </section>

      <section style={sectionStyle}>
        <h2>Import WordPress / Squarespace XML</h2>
        <label htmlFor="import-xml-collection">Target collection</label>
        <select
          id="import-xml-collection"
          style={inputStyle}
          value={xmlCollection}
          onChange={(e) => setXmlCollection(e.target.value)}
        >
          {collectionSlugs.map((slug) => (
            <option key={slug} value={slug}>
              {slug}
            </option>
          ))}
        </select>

        <label htmlFor="import-xml-file">XML file</label>
        <input
          id="import-xml-file"
          style={inputStyle}
          type="file"
          accept="application/xml,text/xml,.xml"
          onChange={(e) => setXmlFile(e.target.files?.[0] ?? null)}
        />

        <button style={buttonStyle} type="button" onClick={onImportXml} disabled={busy !== null}>
          {busy === 'import-xml' ? 'Importing...' : 'Import XML'}
        </button>
      </section>

      {result && (
        <section style={sectionStyle}>
          <h2>Result</h2>
          <pre style={{ margin: 0, overflowX: 'auto' }}>{JSON.stringify(result, null, 2)}</pre>
        </section>
      )}
    </div>
  )
}

export default AdminMigrationPage
