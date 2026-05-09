import React from 'react'
import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'
import { cn } from '@/utilities/ui'

import { ContentTestimonials, type ContentTestimonialItem } from '@/components/Content/ContentTestimonials'
import RichText from '@/components/RichText'

type TestimonialsBlockProps = {
  id?: string
  displayMode?: 'single' | 'carousel'
  testimonial?: {
    quote?: DefaultTypedEditorState
    author?: string
    role?: string
    company?: string
  }
  testimonials?: Array<{
    id?: string
    quote?: DefaultTypedEditorState
    author?: string
    role?: string
    company?: string
  }>
  backgroundImage?: string | { url?: string }
  squareBottom?: boolean
  width?: 'content' | 'full'
  blockType?: 'testimonials'
}

export const TestimonialsBlock: React.FC<TestimonialsBlockProps> = (props) => {
  const {
    id,
    displayMode = 'single',
    testimonial,
    testimonials = [],
    backgroundImage,
    squareBottom = false,
    width = 'content',
  } = props

  const sourceItems = displayMode === 'single' ? (testimonial ? [testimonial] : []) : testimonials

  const testimonialItems: ContentTestimonialItem[] = sourceItems
    .filter((item) => item.author && item.quote)
    .map((item) => ({
      id:
        'id' in item && typeof item.id === 'string'
          ? item.id
          : undefined,
      quote: item.quote ? <RichText data={item.quote} enableGutter={false} /> : null,
      author: typeof item.author === 'string' ? item.author : '',
      role: typeof item.role === 'string' ? item.role : undefined,
      company: typeof item.company === 'string' ? item.company : undefined,
    }))

  if (testimonialItems.length === 0) {
    return null
  }

  const backgroundImageUrl =
    typeof backgroundImage === 'object' && backgroundImage && 'url' in backgroundImage
      ? (backgroundImage.url as string)
      : undefined

  return (
    <div className={cn(width === 'content' && 'container')} id={`block-${id}`}>
      <ContentTestimonials
        items={displayMode === 'single' ? [testimonialItems[0]!] : testimonialItems}
        mode={displayMode}
        backgroundImage={backgroundImageUrl}
        squareBottom={squareBottom}
      />
    </div>
  )
}
