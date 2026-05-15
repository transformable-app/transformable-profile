import type { GlobalConfig, TextFieldValidation } from 'payload'

import {
  authenticatedAndNotContentManager,
  publicReadUnlessContentManager,
  userHasRestrictedManagerRole,
} from '@/access/contentManagerRestrictions'

import { revalidateDesign } from './hooks/revalidateDesign'

const colorValueValidation: TextFieldValidation = (value) => {
  if (!value) return true

  const colorValue = String(value).trim()
  const isHex = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(colorValue)
  const isHslTriplet = /^\d{1,3}(?:\.\d+)?\s+\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%$/.test(
    colorValue,
  )

  return isHex || isHslTriplet || 'Use a hex color like #fff5d0 or an HSL triplet like 47 100% 91%.'
}

const colorField = (name: string, label: string, defaultValue: string) => ({
  name,
  label,
  type: 'text' as const,
  defaultValue,
  validate: colorValueValidation,
  admin: {
    description: 'Hex colors are converted to the HSL triplets used by the frontend theme.',
  },
})

const fontOptions = [
  { label: 'Geist Sans', value: 'geistSans' },
  { label: 'Inter', value: 'inter' },
  { label: 'Anton', value: 'anton' },
  { label: 'Geist Mono', value: 'geistMono' },
  { label: 'System sans', value: 'systemSans' },
  { label: 'System serif', value: 'systemSerif' },
]

export const Design: GlobalConfig = {
  slug: 'design',
  label: 'Design',
  admin: {
    description: 'Frontend theme colors and font choices.',
    group: 'System',
    hidden: ({ user }) => Boolean(user && userHasRestrictedManagerRole(user)),
  },
  access: {
    read: publicReadUnlessContentManager,
    update: authenticatedAndNotContentManager,
  },
  hooks: {
    afterChange: [revalidateDesign],
  },
  fields: [
    {
      type: 'collapsible',
      label: 'Light theme colors',
      admin: {
        initCollapsed: false,
        description: 'Core frontend color tokens for the default light theme.',
      },
      fields: [
        colorField('background', 'Background', '#fff5d0'),
        colorField('foreground', 'Foreground', '222.2 84% 4.9%'),
        colorField('card', 'Card', '240 5% 96%'),
        colorField('cardForeground', 'Card foreground', '222.2 84% 4.9%'),
        colorField('primary', 'Primary', '222.2 47.4% 11.2%'),
        colorField('primaryForeground', 'Primary foreground', '210 40% 98%'),
        colorField('secondary', 'Secondary', '210 40% 96.1%'),
        colorField('secondaryForeground', 'Secondary foreground', '222.2 47.4% 11.2%'),
        colorField('muted', 'Muted', '210 40% 96.1%'),
        colorField('mutedForeground', 'Muted foreground', '215.4 16.3% 46.9%'),
        colorField('accent', 'Accent', '210 40% 96.1%'),
        colorField('accentForeground', 'Accent foreground', '222.2 47.4% 11.2%'),
        colorField('border', 'Border', '240 6% 80%'),
        colorField('input', 'Input', '214.3 31.8% 91.4%'),
        colorField('ring', 'Ring', '222.2 84% 4.9%'),
      ],
    },
    {
      type: 'collapsible',
      label: 'Dark theme colors',
      admin: {
        initCollapsed: true,
        description: 'Overrides used when the frontend is in dark mode.',
      },
      fields: [
        colorField('darkBackground', 'Background', '46 90% 8%'),
        colorField('darkForeground', 'Foreground', '43 33% 96%'),
        colorField('darkCard', 'Card', '0 0% 4%'),
        colorField('darkCardForeground', 'Card foreground', '210 40% 98%'),
        colorField('darkPrimary', 'Primary', '210 40% 98%'),
        colorField('darkPrimaryForeground', 'Primary foreground', '222.2 47.4% 11.2%'),
        colorField('darkSecondary', 'Secondary', '217.2 32.6% 17.5%'),
        colorField('darkSecondaryForeground', 'Secondary foreground', '210 40% 98%'),
        colorField('darkMuted', 'Muted', '217.2 32.6% 17.5%'),
        colorField('darkMutedForeground', 'Muted foreground', '215 20.2% 65.1%'),
        colorField('darkAccent', 'Accent', '217.2 32.6% 17.5%'),
        colorField('darkAccentForeground', 'Accent foreground', '210 40% 98%'),
        colorField('darkBorder', 'Border', '0 0% 15%'),
        colorField('darkInput', 'Input', '217.2 32.6% 17.5%'),
        colorField('darkRing', 'Ring', '212.7 26.8% 83.9%'),
      ],
    },
    {
      type: 'collapsible',
      label: 'Typography',
      admin: {
        initCollapsed: false,
        description:
          'Choose from fonts already bundled by the frontend. Arbitrary runtime font loading is intentionally not supported here.',
      },
      fields: [
        {
          name: 'bodyFont',
          label: 'Body font',
          type: 'select',
          defaultValue: 'geistSans',
          options: fontOptions,
        },
        {
          name: 'headingFont',
          label: 'Heading font',
          type: 'select',
          defaultValue: 'anton',
          options: fontOptions,
        },
        {
          name: 'accentFont',
          label: 'Accent font',
          type: 'select',
          defaultValue: 'inter',
          options: fontOptions,
        },
      ],
    },
  ],
}
