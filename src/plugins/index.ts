import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { searchPlugin } from '@payloadcms/plugin-search'
import { Plugin } from 'payload'
import { revalidateRedirects } from '@/hooks/revalidateRedirects'
import { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { searchFields } from '@/search/fieldOverrides'
import { beforeSyncWithSearch } from '@/search/beforeSync'
import { recaptchaField } from '@/forms/fields/recaptcha'
import { verifyRecaptchaSubmission } from '@/hooks/verifyRecaptchaSubmission'
import {
  adminAuthenticatedAndNotPostsManager,
  userHasPostsManagerRole,
} from '@/access/contentManagerRestrictions'

import { Page, Post } from '@/payload-types'
import { getSiteMetadata } from '@/utilities/getSiteMetadata'
import { getServerSideURL } from '@/utilities/getURL'

const generateTitle: GenerateTitle<Post | Page> = async ({ doc }) => {
  const { siteName } = await getSiteMetadata()

  return doc?.title || siteName
}

const generateURL: GenerateURL<Post | Page> = ({ doc }) => {
  const url = getServerSideURL()

  return doc?.slug ? `${url}/${doc.slug}` : url
}

export const plugins: Plugin[] = [
  redirectsPlugin({
    collections: ['pages', 'posts'],
    overrides: {
      access: {
        admin: adminAuthenticatedAndNotPostsManager,
      },
      admin: {
        hidden: ({ user }) => Boolean(user && userHasPostsManagerRole(user)),
      },
      // @ts-expect-error - This is a valid override, mapped fields don't resolve to the same type
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'from') {
            return {
              ...field,
              admin: {
                description: 'You will need to rebuild the website when changing this field.',
              },
            }
          }
          return field
        })
      },
      hooks: {
        afterChange: [revalidateRedirects],
      },
    },
  }),
  seoPlugin({
    generateTitle,
    generateURL,
  }),
  formBuilderPlugin({
    fields: {
      payment: false,
      recaptcha: recaptchaField,
    },
    formOverrides: {
      access: {
        admin: adminAuthenticatedAndNotPostsManager,
      },
      admin: {
        hidden: ({ user }) => Boolean(user && userHasPostsManagerRole(user)),
      },
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'confirmationMessage') {
            return {
              ...field,
              editor: lexicalEditor({
                features: ({ rootFeatures }) => {
                  return [
                    ...rootFeatures,
                    FixedToolbarFeature(),
                    HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
                  ]
                },
              }),
            }
          }
          return field
        })
      },
    },
    formSubmissionOverrides: {
      access: {
        admin: adminAuthenticatedAndNotPostsManager,
      },
      admin: {
        hidden: ({ user }) => Boolean(user && userHasPostsManagerRole(user)),
      },
      hooks: {
        beforeChange: [verifyRecaptchaSubmission],
      },
    },
  }),
  searchPlugin({
    collections: ['posts'],
    beforeSync: beforeSyncWithSearch,
    searchOverrides: {
      access: {
        admin: adminAuthenticatedAndNotPostsManager,
      },
      admin: {
        hidden: ({ user }) => Boolean(user && userHasPostsManagerRole(user)),
      },
      fields: ({ defaultFields }) => {
        return [...defaultFields, ...searchFields]
      },
    },
  }),
]
