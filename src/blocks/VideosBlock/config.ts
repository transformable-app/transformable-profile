import type { Block, Field } from 'payload'

import {
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

const videoFields: Field[] = [
  {
    name: 'videoType',
    type: 'select',
    label: 'Video Type',
    required: true,
    defaultValue: 'youtube',
    options: [
      {
        label: 'YouTube',
        value: 'youtube',
      },
      {
        label: 'Vimeo',
        value: 'vimeo',
      },
      {
        label: 'Direct Video',
        value: 'direct',
      },
    ],
  },
  {
    name: 'videoId',
    type: 'text',
    label: 'Video ID',
    admin: {
      description: 'YouTube or Vimeo video ID (e.g., "dQw4w9WgXcQ" for YouTube)',
      condition: (_: unknown, siblingData: { videoType?: string }) =>
        siblingData.videoType === 'youtube' || siblingData.videoType === 'vimeo',
    },
  },
  {
    name: 'videoFile',
    type: 'upload',
    relationTo: 'media',
    label: 'Video File',
    admin: {
      description: 'Optional Media library file for direct video playback.',
      condition: (_: unknown, siblingData: { videoType?: string }) => siblingData.videoType === 'direct',
    },
  },
  {
    name: 'videoUrl',
    type: 'text',
    label: 'Video URL',
    admin: {
      description: 'Optional direct URL to a video file (e.g., .mp4, .webm).',
      condition: (_: unknown, siblingData: { videoType?: string }) => siblingData.videoType === 'direct',
    },
  },
  {
    name: 'title',
    type: 'text',
    label: 'Title',
  },
  {
    name: 'description',
    type: 'richText',
    label: 'Description',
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
    name: 'aspectRatio',
    type: 'select',
    label: 'Aspect Ratio',
    defaultValue: '16:9',
    options: [
      {
        label: '16:9',
        value: '16:9',
      },
      {
        label: '4:3',
        value: '4:3',
      },
      {
        label: '1:1',
        value: '1:1',
      },
    ],
  },
  {
    name: 'autoplay',
    type: 'checkbox',
    label: 'Autoplay',
    defaultValue: false,
  },
]

export const VideosBlock: Block = {
  slug: 'videos',
  interfaceName: 'VideosBlock',
  fields: [
    {
      name: 'videos',
      type: 'array',
      label: 'Videos',
      minRows: 1,
      fields: videoFields,
    },
    {
      name: 'columns',
      type: 'select',
      label: 'Number of Columns',
      defaultValue: '2',
      options: [
        {
          label: '1 Column',
          value: '1',
        },
        {
          label: '2 Columns',
          value: '2',
        },
        {
          label: '3 Columns',
          value: '3',
        },
      ],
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
      Block: '@/components/Admin/VideosBlockPreview',
    },
  },
  labels: {
    plural: 'Video Grids',
    singular: 'Video Grid',
  },
}
