import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'
import {
  authenticatedAndNotContentManager,
  publicReadUnlessContentManager,
  userHasRestrictedManagerRole,
} from '@/access/contentManagerRestrictions'
import { revalidateFooter } from './hooks/revalidateFooter'

export const Footer: GlobalConfig = {
  slug: 'footer',
  admin: {
    hidden: ({ user }) => Boolean(user && userHasRestrictedManagerRole(user)),
  },
  access: {
    read: publicReadUnlessContentManager,
    update: authenticatedAndNotContentManager,
  },
  fields: [
    {
      name: 'brandName',
      type: 'text',
      admin: {
        description: 'Optional site name used for page titles and Open Graph metadata.',
      },
    },
    {
      name: 'brandDescription',
      type: 'textarea',
      admin: {
        description: 'Optional site description used as a metadata fallback.',
      },
    },
    {
      name: 'logo',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Logo displayed in the footer. If not set, the default Payload logo will be used.',
      },
    },
    {
      name: 'jsonLd',
      type: 'code',
      admin: {
        description: 'JSON-LD structured data for SEO.',
        language: 'json',
      },
    },
    {
      name: 'navItems',
      type: 'array',
      fields: [
        link({
          appearances: false,
        }),
      ],
      maxRows: 6,
      admin: {
        initCollapsed: true,
        components: {
          RowLabel: '@/Footer/RowLabel#RowLabel',
        },
      },
    },
    {
      name: 'socialIcons',
      type: 'array',
      fields: [
        {
          name: 'platform',
          type: 'select',
          required: true,
          options: [
            { label: 'Facebook', value: 'facebook' },
            { label: 'Twitter', value: 'twitter' },
            { label: 'Instagram', value: 'instagram' },
            { label: 'LinkedIn', value: 'linkedin' },
            { label: 'YouTube', value: 'youtube' },
            { label: 'GitHub', value: 'github' },
            { label: 'TikTok', value: 'tiktok' },
            { label: 'Pinterest', value: 'pinterest' },
            { label: 'Snapchat', value: 'snapchat' },
            { label: 'Discord', value: 'discord' },
            { label: 'Email', value: 'email' },
            { label: 'Website', value: 'website' },
          ],
        },
        {
          name: 'url',
          type: 'text',
          required: true,
          admin: {
            description: 'Full URL to the social media profile or page.',
          },
        },
        {
          name: 'newTab',
          type: 'checkbox',
          defaultValue: true,
          label: 'Open in new tab',
        },
      ],
      maxRows: 10,
      admin: {
        initCollapsed: true,
        description: 'Social media icons with links to display in the footer.',
      },
    },
  ],
  hooks: {
    afterChange: [revalidateFooter],
  },
}
