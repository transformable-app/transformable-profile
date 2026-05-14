import { NextResponse } from 'next/server'

import { getServerSideURL } from '@/utilities/getURL'

/** Resolves at request time (Docker `SERVER_URL`); admin client config can be build-inlined. */
export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json({ url: getServerSideURL() })
}
