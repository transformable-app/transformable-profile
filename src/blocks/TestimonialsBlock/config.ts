import type { Block } from 'payload'

import {
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

export const TestimonialsBlock: Block = {
  slug: 'testimonials',
  interfaceName: 'TestimonialsBlock',
  fields: [
    {
      name: 'displayMode',
      type: 'select',
      label: 'Display Mode',
      defaultValue: 'single',
      options: [
        {
          label: 'Single Testimonial',
          value: 'single',
        },
        {
          label: 'Carousel',
          value: 'carousel',
        },
      ],
    },
    {
      name: 'testimonial',
      type: 'group',
      label: 'Single Testimonial',
      admin: {
        condition: (_, siblingData) => siblingData.displayMode === 'single',
      },
      fields: [
        {
          name: 'quote',
          type: 'richText',
          label: 'Quote',
          required: true,
          editor: lexicalEditor({
            features: ({ rootFeatures }) => {
              return [
                ...rootFeatures,
                HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
                HorizontalRuleFeature(),
                FixedToolbarFeature(),
                InlineToolbarFeature(),
              ]
            },
          }),
        },
        {
          name: 'author',
          type: 'text',
          label: 'Author Name',
          required: true,
        },
        {
          name: 'role',
          type: 'text',
          label: 'Role',
        },
        {
          name: 'company',
          type: 'text',
          label: 'Company',
        },
      ],
    },
    {
      name: 'testimonials',
      type: 'array',
      label: 'Carousel Testimonials',
      minRows: 2,
      admin: {
        condition: (_, siblingData) => siblingData.displayMode === 'carousel',
      },
      fields: [
        {
          name: 'quote',
          type: 'richText',
          label: 'Quote',
          required: true,
          editor: lexicalEditor({
            features: ({ rootFeatures }) => {
              return [
                ...rootFeatures,
                HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
                HorizontalRuleFeature(),
                FixedToolbarFeature(),
                InlineToolbarFeature(),
              ]
            },
          }),
        },
        {
          name: 'author',
          type: 'text',
          label: 'Author Name',
          required: true,
        },
        {
          name: 'role',
          type: 'text',
          label: 'Role',
        },
        {
          name: 'company',
          type: 'text',
          label: 'Company',
        },
      ],
    },
    {
      name: 'backgroundImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Background Image (optional)',
    },
    {
      name: 'squareBottom',
      type: 'checkbox',
      label: 'Remove bottom border radius',
      defaultValue: false,
    },
    {
      name: 'width',
      type: 'select',
      label: 'Width',
      defaultValue: 'content',
      options: [
        {
          label: 'Content Width',
          value: 'content',
        },
        {
          label: 'Full Width',
          value: 'full',
        },
      ],
    },
  ],
  admin: {
    components: {
      Block: '@/components/Admin/TestimonialsBlockPreview',
    },
  },
  labels: {
    plural: 'Testimonials',
    singular: 'Testimonial',
  },
}
