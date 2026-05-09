'use client'

import React, { Fragment, useCallback, useState } from 'react'
import { toast } from '@payloadcms/ui'

import './index.scss'

type RepairResult = {
  repairedCount: number
  scannedCount: number
  skippedCount: number
}

const SuccessMessage: React.FC<{ result: RepairResult | null }> = ({ result }) => {
  if (!result) return <div>Missing media repair completed.</div>

  return (
    <div>
      Missing media repair completed. Repaired {result.repairedCount} of {result.scannedCount} media records.
    </div>
  )
}

export const RepairMissingMediaButton: React.FC = () => {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<RepairResult | null>(null)
  const [error, setError] = useState<null | string>(null)

  const handleClick = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()

      if (loading) {
        toast.info('Missing media repair is already in progress.')
        return
      }

      if (error) {
        toast.error('An error occurred, please refresh and try again.')
        return
      }

      const confirmed = window.confirm(
        'This will scan media records for broken file references and restore them when matching files exist on disk. Continue?'
      )

      if (!confirmed) return

      setLoading(true)
      setError(null)

      try {
        await toast.promise(
          fetch('/next/repair-missing-media', { method: 'POST', credentials: 'include' }).then(async (res) => {
            if (!res.ok) {
              throw new Error('An error occurred while repairing missing media.')
            }

            const payload = (await res.json()) as RepairResult
            setResult(payload)
            return payload
          }),
          {
            loading: 'Repairing missing media references...',
            success: (payload) => <SuccessMessage result={payload} />,
            error: 'An error occurred while repairing missing media.',
          },
        )
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLoading(false)
      }
    },
    [error, loading],
  )

  let message = ''
  if (loading) message = ' (repairing...)'
  if (!loading && result) {
    message = ` (repaired ${result.repairedCount}, skipped ${result.skippedCount})`
  }
  if (error) message = ` (error: ${error})`

  return (
    <Fragment>
      <button className="seedButton" onClick={handleClick}>
        Repair missing media references when files already exist on disk.
      </button>
      {message}
    </Fragment>
  )
}
