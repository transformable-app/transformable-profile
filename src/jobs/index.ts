import type { TaskConfig } from 'payload'

import { syncBusinessProfilesTask } from './syncBusinessProfiles'

export const tasks: TaskConfig[] = [syncBusinessProfilesTask]
