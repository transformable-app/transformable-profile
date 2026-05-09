import React from 'react'
import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'

import RichText from '@/components/RichText'
import { ContentVideo } from '@/components/Content/ContentVideo'
import { cn } from '@/utilities/ui'

type VideoItem = {
  id?: string
  videoType?: 'youtube' | 'vimeo' | 'direct'
  videoId?: string
  videoUrl?: string
  videoFile?: string | { url?: string | null; filename?: string | null; updatedAt?: string | null }
  title?: string
  description?: DefaultTypedEditorState
  aspectRatio?: '16:9' | '4:3' | '1:1'
  autoplay?: boolean
}

type VideosBlockProps = {
  id?: string
  videos?: VideoItem[]
  columns?: string | number
  width?: 'content' | 'full'
  blockType?: 'videos'
}

const gridClassNames: Record<1 | 2 | 3, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
}

export const VideosBlock: React.FC<VideosBlockProps> = (props) => {
  const { id, videos, columns, width = 'content' } = props

  const validVideos = (videos || []).filter((video) => {
    if (!video.videoType) return false
    if ((video.videoType === 'youtube' || video.videoType === 'vimeo') && !video.videoId) return false
    if (video.videoType === 'direct' && !video.videoUrl && !video.videoFile) return false
    return true
  })

  if (validVideos.length === 0) {
    return null
  }

  const parsedColumns = typeof columns === 'string' ? Number.parseInt(columns, 10) : columns
  const validColumns = (parsedColumns && parsedColumns >= 1 && parsedColumns <= 3 ? parsedColumns : 2) as
    | 1
    | 2
    | 3

  return (
    <div className={cn('my-16', width === 'content' && 'container')} id={`block-${id}`}>
      <div className={cn('grid gap-8', gridClassNames[validColumns])}>
        {validVideos.map((video, index) => (
          <ContentVideo
            key={video.id || `${video.videoType}-${video.videoId || video.videoUrl || index}`}
            videoType={video.videoType as NonNullable<VideoItem['videoType']>}
            videoId={video.videoId}
            videoUrl={video.videoUrl}
            videoFile={video.videoFile}
            title={video.title}
            description={
              video.description ? <RichText data={video.description} enableGutter={false} /> : undefined
            }
            aspectRatio={video.aspectRatio}
            autoplay={video.autoplay}
          />
        ))}
      </div>
    </div>
  )
}
