'use client'

import React from 'react'

import { Media } from '@/components/Media'
import type { Media as MediaType } from '@/payload-types'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/utilities/ui'

export type BusinessServiceItem = {
  description?: string | null
  image?: MediaType | number | string | null
  imageUrl?: string | null
  label?: string | null
  serviceItemKey?: string | null
  show?: boolean | null
  url?: string | null
  value?: string | null
}

const ServiceItemImage: React.FC<{
  alt?: string | null
  className?: string
  image?: MediaType | number | string | null
  imageUrl?: string | null
}> = ({ alt, className, image, imageUrl }) => {
  if (image) {
    return <Media imgClassName={className} resource={image} />
  }

  if (imageUrl) {
    return <img alt={alt || ''} className={className} loading="lazy" src={imageUrl} />
  }

  return null
}

const ServiceItemGrid: React.FC<{
  dedupeDescriptionWith?: string | null
  items: BusinessServiceItem[]
  /** Menus: emphasize “View menu” as a button-style CTA (not a tab) */
  variant?: 'default' | 'menu'
}> = ({ dedupeDescriptionWith, items, variant }) => (
  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
    {items.map((item, index) => {
      const key = `${item.serviceItemKey ?? 'row'}-${item.label ?? ''}-${index}`
      const desc = item.description?.trim() ?? ''
      const dedupe = dedupeDescriptionWith?.trim() ?? ''
      const hideDescription = Boolean(dedupe) && desc === dedupe

      const content = (
        <div className="h-full rounded-lg border border-border bg-card p-5 text-card-foreground">
          {item.image || item.imageUrl ? (
            <div className="mb-4 overflow-hidden rounded-md border border-border">
              <ServiceItemImage
                alt={item.label}
                className="aspect-video w-full object-cover"
                image={item.image}
                imageUrl={item.imageUrl}
              />
            </div>
          ) : null}
          {item.label ? <h3 className="text-base font-semibold">{item.label}</h3> : null}
          {item.value ? (
            <p
              className={cn(
                'mt-2 text-sm font-medium',
                variant === 'menu' && item.url
                  ? 'inline-flex rounded-md bg-primary px-4 py-2 text-primary-foreground shadow-sm transition-colors hover:bg-primary/90'
                  : item.url
                    ? 'text-primary'
                    : undefined,
              )}
            >
              {item.value}
            </p>
          ) : null}
          {item.description && !hideDescription ? (
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.description}</p>
          ) : null}
        </div>
      )

      return item.url ? (
        <a
          className={cn(
            'block h-full focus:outline-none focus:ring-2 focus:ring-ring',
            variant === 'menu' && 'rounded-lg focus:ring-offset-2',
          )}
          href={item.url}
          key={key}
          rel="noreferrer"
          target="_blank"
        >
          {content}
        </a>
      ) : (
        <div key={key}>{content}</div>
      )
    })}
  </div>
)

export type DescriptionTabGroup = {
  items: BusinessServiceItem[]
  label: string
  tabId: string
}

export const BusinessServicesTabs: React.FC<{
  descriptionTabGroups: DescriptionTabGroup[]
  menuItems: BusinessServiceItem[]
}> = ({ descriptionTabGroups, menuItems }) => {
  const hasMenus = menuItems.length > 0
  const hasDescriptionGroups = descriptionTabGroups.some((g) => g.items.length > 0)

  if (!hasMenus && !hasDescriptionGroups) {
    return null
  }

  const renderDescriptionSection = () => {
    if (!hasDescriptionGroups) return null

    const nonEmpty = descriptionTabGroups.filter((g) => g.items.length > 0)
    if (nonEmpty.length === 0) return null

    if (nonEmpty.length === 1) {
      const only = nonEmpty[0]
      return (
        <ServiceItemGrid
          dedupeDescriptionWith={only.label === 'Other' ? null : only.label}
          items={only.items}
        />
      )
    }

    const defaultValue = nonEmpty[0].tabId

    return (
      <Tabs className="w-full" defaultValue={defaultValue}>
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {nonEmpty.map((group) => (
            <TabsTrigger
              className="max-w-[min(100%,20rem)] truncate px-3 py-2 text-left text-sm font-medium"
              key={group.tabId}
              title={group.label}
              value={group.tabId}
            >
              {group.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {nonEmpty.map((group) => (
          <TabsContent className="mt-6" key={group.tabId} value={group.tabId}>
            <ServiceItemGrid
              dedupeDescriptionWith={group.label === 'Other' ? null : group.label}
              items={group.items}
            />
          </TabsContent>
        ))}
      </Tabs>
    )
  }

  return (
    <div className="space-y-10">
      {hasMenus ? <ServiceItemGrid items={menuItems} variant="menu" /> : null}
      {renderDescriptionSection()}
    </div>
  )
}
