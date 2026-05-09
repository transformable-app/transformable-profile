import type { GlobalConfig } from 'payload'

import {
  authenticatedAndNotContentManager,
  publicReadUnlessContentManager,
  userHasRestrictedManagerRole,
} from '@/access/contentManagerRestrictions'

export const MigrationTools: GlobalConfig = {
  slug: 'migration-tools',
  label: 'Import / Export',
  admin: {
    description: 'Export/import collections and import WordPress or Squarespace XML posts.',
    group: 'Settings',
    hidden: ({ user }) => Boolean(user && userHasRestrictedManagerRole(user)),
    hideAPIURL: true,
    components: {
      views: {
        edit: {
          root: {
            Component: '@/components/AdminMigrationPage',
          },
        },
      },
    },
  },
  access: {
    read: publicReadUnlessContentManager,
    update: authenticatedAndNotContentManager,
  },
  fields: [],
}
