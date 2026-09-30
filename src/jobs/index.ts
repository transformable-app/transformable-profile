import { syncBusinessProfilesTask } from './syncBusinessProfiles'
import { runLinkCheckTask } from './linkChecker'
import { seoScanJob } from './seoScan'

export const tasks = [syncBusinessProfilesTask, runLinkCheckTask, seoScanJob]
