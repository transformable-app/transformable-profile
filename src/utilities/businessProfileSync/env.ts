const TRUE_VALUES = new Set(['1', 'on', 'true', 'yes'])

export const parseBusinessProfileSyncEnabled = (value: unknown): boolean => {
  if (typeof value !== 'string') return false

  return TRUE_VALUES.has(value.trim().toLowerCase())
}

export const getBusinessProfileSyncEnabledFromEnv = (): boolean =>
  parseBusinessProfileSyncEnabled(Reflect.get(process.env, 'BUSINESS_PROFILE_SYNC_ENABLED'))
