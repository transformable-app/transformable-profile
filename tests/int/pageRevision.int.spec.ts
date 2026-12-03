// @vitest-environment node
import { randomUUID } from 'node:crypto'
import {
  commitTransaction,
  createLocalReq,
  getPayload,
  handleEndpoints,
  initTransaction,
  killTransaction,
  type Payload,
} from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const mongoURL = process.env.PROFILE_PAGE_REVISION_TEST_MONGODB_URL
const layout = [{ blockType: 'code' as const, code: 'const example = true' }]

describe.skipIf(!mongoURL)('page revision REST contract', () => {
  const cacheKey = randomUUID()
  let payload: Payload
  let authorization: string
  let standalone: boolean

  beforeAll(async () => {
    const url = new URL(mongoURL!)
    standalone = !url.searchParams.has('replicaSet')
    url.pathname = `/profile_revision_test_${cacheKey.replaceAll('-', '')}`
    vi.stubEnv('DATABASE_URL', url.toString())
    vi.stubEnv('PAYLOAD_SECRET', randomUUID())
    vi.stubEnv('PAYLOAD_JOBS_AUTORUN', 'false')
    const { default: config } = await import('@/payload.config')
    payload = await getPayload({ config, key: cacheKey })
    // A new database can still be building its indexes when Payload connects.
    await Promise.all(
      [
        ...Object.values(payload.db.collections),
        ...Object.values(payload.db.versions),
        payload.db.globals,
      ].map((model) => model.init()),
    )
    const role = await payload.create({
      collection: 'roles',
      data: { name: 'Admin' },
      disableTransaction: true,
    })
    const credentials = { email: 'admin@example.test', password: randomUUID() }
    await payload.create({
      collection: 'users',
      data: { ...credentials, roles: [role.id] },
      disableTransaction: true,
    })
    const { token } = await payload.login({ collection: 'users', data: credentials })
    authorization = `JWT ${token}`
  }, 30000)

  afterAll(async () => {
    try {
      if (payload) {
        await payload.db.connection.dropDatabase()
        await payload.destroy()
      }
    } finally {
      vi.unstubAllEnvs()
    }
  })

  const rest = (path: string, init?: RequestInit) =>
    handleEndpoints({
      config: payload.config,
      payloadInstanceCacheKey: cacheKey,
      request: new Request(`http://localhost/api/pages/${path}`, init),
    })

  const draft = (id: string) =>
    rest(`${id}?draft=true&depth=0`, { headers: { Authorization: authorization } })

  const patch = (path: string, data: Record<string, unknown>, etag?: string) =>
    rest(path, {
      method: 'PATCH',
      headers: {
        Authorization: authorization,
        'Content-Type': 'application/json',
        ...(etag === undefined ? {} : { 'If-Match': etag }),
      },
      body: JSON.stringify(data),
    })

  async function createPage() {
    return payload.create({
      collection: 'pages',
      draft: true,
      data: { title: 'Original', slug: randomUUID(), layout },
    })
  }

  async function readRevision(id: string, title: string) {
    const response = await draft(id)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ id, title })
    const etag = response.headers.get('etag')
    expect(etag).toMatch(/^"profile-draft-[a-f0-9]{64}"$/)
    return etag!
  }

  it('keeps ordinary writes working and fails closed when transactions are disabled', async ({
    skip,
  }) => {
    skip(!standalone)
    const { id } = await createPage()
    const response = await draft(id)
    expect(response.status).toBe(200)
    expect(response.headers.get('etag')).toBeNull()
    const conditional = await patch(`${id}?draft=true`, { title: 'Blocked' }, '"old"')
    expect(conditional.status).toBe(503)
    expect((await (await draft(id)).json()).title).toBe('Original')
    expect((await patch(`${id}?draft=true`, { title: 'Legacy edit' })).status).toBe(200)
    expect((await (await draft(id)).json()).title).toBe('Legacy edit')
  })

  it('returns quoted tags and rejects stale edits and publishes after admin autosaves', async ({
    skip,
  }) => {
    skip(standalone)
    const { id } = await createPage()
    expect((await rest(`${id}?draft=true&depth=0`)).headers.get('etag')).toBeNull()
    const initial = await readRevision(id, 'Original')
    expect(await readRevision(id, 'Original')).toBe(initial)
    expect((await patch(`${id}?draft=true`, { title: 'Wildcard edit' }, '*')).status).toBe(412)
    const agent = await patch(`${id}?draft=true&depth=0`, { title: 'Agent draft' }, initial)
    expect(agent.status).toBe(200)
    const agentTag = await readRevision(id, 'Agent draft')
    expect(agent.headers.get('etag')).toBe(agentTag)
    expect(agentTag).not.toBe(initial)

    // Payload can update the same autosave record in place.
    for (const title of ['Admin autosave', 'Latest admin autosave']) {
      expect((await patch(`${id}?draft=true&autosave=true`, { title })).status).toBe(200)
    }
    const staleDraft = await patch(`${id}?draft=true`, { title: 'Stale draft' }, agentTag)
    const stalePublish = await patch(id, { title: 'Stale publish', _status: 'published' }, agentTag)
    expect(staleDraft.status).toBe(412)
    expect(stalePublish.status).toBe(412)
    expect(staleDraft.headers.get('etag')).toBeNull()
    expect(stalePublish.headers.get('etag')).toBeNull()

    const adminTag = await readRevision(id, 'Latest admin autosave')
    const publish = await patch(id, { _status: 'published' }, adminTag)
    expect(publish.status).toBe(200)
    const publicPage = await rest(id)
    expect(await publicPage.json()).toMatchObject({
      title: 'Latest admin autosave',
      _status: 'published',
    })
    expect(publicPage.headers.get('etag')).toBeNull()
    expect(publish.headers.get('etag')).toBe(await readRevision(id, 'Latest admin autosave'))
    expect(publish.headers.get('etag')).not.toBe(adminTag)
  })

  it('rejects an overlapping agent write while an admin draft transaction holds the revision', async ({
    skip,
  }) => {
    skip(standalone)
    const { id } = await createPage()
    const initial = await readRevision(id, 'Original')
    const req = await createLocalReq({}, payload)
    expect(await initTransaction(req)).toBe(true)
    try {
      await payload.update({
        id,
        collection: 'pages',
        data: { title: 'Concurrent admin edit' },
        draft: true,
        req,
      })
      expect(await readRevision(id, 'Original')).toBe(initial)
      const agent = await patch(`${id}?draft=true`, { title: 'Overlapping agent edit' }, initial)
      expect(agent.status).toBe(409)
      expect(agent.headers.get('etag')).toBeNull()
      await commitTransaction(req)
    } finally {
      await killTransaction(req)
    }
    expect(await readRevision(id, 'Concurrent admin edit')).not.toBe(initial)
  })

  it('rejects an earlier draft tag after an ordinary admin publish', async ({ skip }) => {
    skip(standalone)
    const { id } = await createPage()
    const initial = await readRevision(id, 'Original')
    const publish = await patch(id, { title: 'Admin published', _status: 'published' })
    expect(publish.status).toBe(200)
    expect((await patch(`${id}?draft=true`, { title: 'Stale draft' }, initial)).status).toBe(412)
    expect(await readRevision(id, 'Admin published')).not.toBe(initial)
  })
})
