import { Banner } from '@payloadcms/ui/elements/Banner'
import React from 'react'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { getServerSideURL } from '@/utilities/getURL'
import RichText from '@/components/RichText'
import { RepairMissingMediaButton } from './RepairMissingMediaButton'
import { SeedButton } from './SeedButton'
import './index.scss'

const baseClass = 'before-dashboard'

function hasLexicalTextContent(node: { children?: unknown[]; text?: string }): boolean {
  if (typeof node.text === 'string' && node.text.trim().length > 0) return true
  if (Array.isArray(node.children)) {
    return node.children.some((child) => hasLexicalTextContent(child as { children?: unknown[]; text?: string }))
  }
  return false
}

const BeforeDashboard: React.FC = async () => {
  const payload = await getPayload({ config: configPromise })
  const adminSettings = await payload.findGlobal({
    slug: 'admin-settings',
    depth: 0,
  })

  const siteURL = getServerSideURL()
  const showSeedLink = process.env.SHOW_ADMIN_SEED_LINK !== 'false'
  const showRepairMissingMediaLink = process.env.SHOW_ADMIN_FIX_MISSING_MEDIA_LINK === 'true'

  const bannerStyle: React.CSSProperties & Record<string, string> = {}
  if (adminSettings?.bannerBg) bannerStyle['--banner-bg'] = adminSettings.bannerBg
  if (adminSettings?.bannerText) bannerStyle['--banner-text'] = adminSettings.bannerText
  if (adminSettings?.bannerLink) bannerStyle['--banner-link'] = adminSettings.bannerLink
  if (adminSettings?.bannerLink) bannerStyle['--banner-link-hover'] = adminSettings.bannerLink
  if (adminSettings?.bannerBgDark) bannerStyle['--banner-bg-dark'] = adminSettings.bannerBgDark
  if (adminSettings?.bannerTextDark) bannerStyle['--banner-text-dark'] = adminSettings.bannerTextDark
  if (adminSettings?.bannerLinkDark) bannerStyle['--banner-link-dark'] = adminSettings.bannerLinkDark

  const bannerExtraContent = adminSettings?.dashboardBannerExtraContent
  const hasBannerExtra =
    bannerExtraContent?.root &&
    Array.isArray(bannerExtraContent.root.children) &&
    bannerExtraContent.root.children.length > 0 &&
    hasLexicalTextContent(bannerExtraContent.root as { children?: unknown[]; text?: string })

  return (
    <div className={baseClass} style={Object.keys(bannerStyle).length > 0 ? bannerStyle : undefined}>
      <Banner className={`${baseClass}__banner`} type="success">
        <h4>
          Welcome to your CMS dashboard for{' '}
          <a href={siteURL} target="_blank" rel="noopener noreferrer">
            {siteURL}
          </a>
          !
        </h4>
        {hasBannerExtra ? (
          <div className={`${baseClass}__banner-extra`}>
            <RichText data={bannerExtraContent as never} enableGutter={false} enableProse={true} />
          </div>
        ) : null}
      </Banner>
      <p>
        For support, please contact{' '}
        <a href="mailto:support@3twenty9.com">support@3twenty9.com</a>
        {' or at '}
        <a href="https://3twenty9.com/contact" target="_blank" rel="noopener noreferrer">
          https://3twenty9.com/contact
        </a>
      </p>
      {showSeedLink && (
        <p className={`${baseClass}__seed-link`}>
          <SeedButton />
        </p>
      )}
      {showRepairMissingMediaLink && (
        <p className={`${baseClass}__seed-link`}>
          <RepairMissingMediaButton />
        </p>
      )}
    </div>
  )
}

export default BeforeDashboard
