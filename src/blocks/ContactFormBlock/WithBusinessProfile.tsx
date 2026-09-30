import type { BusinessProfile } from '@/payload-types'

import { BusinessProfileContact } from '@/components/BusinessProfileContact'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { ContactFormBlock, type ContactFormBlockProps } from './Component'

export async function ContactFormWithBusinessProfile(props: ContactFormBlockProps) {
  if (!props.showBusinessProfileContact) return <ContactFormBlock {...props} />

  const profile = (await getCachedGlobal('business-profile', 1)()) as BusinessProfile

  return (
    <div className="container grid gap-8 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.6fr)] lg:items-start">
      {profile?.businessName ? <BusinessProfileContact profile={profile} /> : null}
      <ContactFormBlock {...props} />
    </div>
  )
}
