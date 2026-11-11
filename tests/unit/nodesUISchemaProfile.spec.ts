import { slugField, type Config, type PayloadRequest } from 'payload'
import { describe, expect, it } from 'vitest'

import { nodesUICompanionPlugin } from '../../packages/nodesui-companion-plugin/src'

describe('NodesUI schema profile', () => {
  it('follows Payload field paths through tabs, rows, collapsibles, and blocks', async () => {
    const config: Config = {
      db: {} as Config['db'],
      secret: 'test',
      collections: [
        {
          slug: 'pages',
          versions: { drafts: true },
          fields: [
            slugField(),
            {
              type: 'tabs',
              tabs: [
                {
                  label: 'Content',
                  fields: [
                    {
                      name: 'layout',
                      type: 'blocks',
                      required: true,
                      blocks: [
                        {
                          slug: 'content',
                          fields: [
                            {
                              type: 'collapsible',
                              label: 'Content',
                              fields: [{ name: 'heading', type: 'text', required: true }],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  name: 'meta',
                  fields: [
                    { name: 'title', type: 'text' },
                    { name: 'overview', type: 'ui', admin: {} },
                  ],
                },
              ],
            },
          ],
        },
        { slug: 'media', upload: true, fields: [] },
        { slug: 'users', auth: true, fields: [] },
      ],
    }

    const configured = await nodesUICompanionPlugin()(config)
    const endpoint = configured.endpoints?.find(({ path }) => path === '/nodesui/schema-profile')
    if (!endpoint) throw new Error('Schema profile endpoint is missing')

    const response = await endpoint.handler({} as PayloadRequest)
    const { schemaProfile } = await response.json()

    expect(schemaProfile.capabilities).toEqual({ drafts: true, uploads: true })
    expect(schemaProfile.collections.map(({ slug }: { slug: string }) => slug)).toEqual([
      'pages',
      'media',
    ])
    const [pages] = schemaProfile.collections
    expect(pages.fieldPaths).toEqual(
      expect.arrayContaining(['slug', 'layout', 'meta', 'meta.title']),
    )
    expect(pages.fieldPaths).not.toContain('meta.overview')
    expect(pages.fields).toContainEqual({ name: 'layout', type: 'blocks', required: true })
    expect(pages.blocks).toEqual([
      {
        slug: 'content',
        fields: [{ name: 'heading', type: 'text', required: true }],
      },
    ])
  })
})
