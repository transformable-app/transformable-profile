import { createHash, randomUUID } from 'node:crypto'
import {
  APIError,
  commitTransaction,
  type CollectionAfterErrorHook,
  type CollectionAfterOperationHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeOperationHook,
  type PayloadRequest,
} from 'payload'

// Keep the marker on the parent MongoDB document, outside Payload's content and version fields.
const revisionField = '__profilePageRevision'
const draftReads = new WeakSet<PayloadRequest>()
const updatedRevisions = new WeakMap<PayloadRequest, string>()
type PageRevision = { [revisionField]?: string }

function revisionETag(id: string, revision?: string) {
  const hash = createHash('sha256')
    .update(`${id.toLowerCase()}:${revision ?? 'initial'}`)
    .digest('hex')
  return `"profile-draft-${hash}"`
}

async function getSession(req: PayloadRequest) {
  const transactionID = await req.transactionID
  if (transactionID == null) return undefined
  const session = req.payload.db.sessions[transactionID]
  return session?.inTransaction() ? session : undefined
}

function setRevisionHeader(req: PayloadRequest, etag: string) {
  req.responseHeaders ??= new Headers()
  req.responseHeaders.set('ETag', etag)
  req.responseHeaders.set('Cache-Control', 'private, no-store')
}

function conditionalTag(req: PayloadRequest, id: string) {
  const routeID = req.routeParams?.id
  if (
    req.payloadAPI === 'REST' &&
    req.method === 'PATCH' &&
    typeof routeID === 'string' &&
    routeID.toLowerCase() === id.toLowerCase()
  ) {
    return req.headers.get('If-Match')
  }
  return null
}

export const beginPageRevisionRead: CollectionBeforeOperationHook<'pages'> = async ({
  args,
  operation,
  req,
}) => {
  if (
    operation !== 'read' ||
    req.payloadAPI !== 'REST' ||
    req.method !== 'GET' ||
    !req.user ||
    !('id' in args && args.id === req.routeParams?.id) ||
    !('draft' in args && args.draft && args.depth === 0 && !args.data && !args.select)
  ) {
    return
  }

  req.responseHeaders ??= new Headers()
  req.responseHeaders.set('Cache-Control', 'private, no-store')
  if (!req.payload.db.transactionOptions || req.transactionID) return

  // The draft and its parent marker must come from the same database snapshot.
  const id = await req.payload.db.beginTransaction({
    readConcern: { level: 'snapshot' },
    readPreference: 'primary',
  })
  if (id != null) {
    req.transactionID = id
    draftReads.add(req)
  }
}

export const advancePageRevision: CollectionBeforeChangeHook = async ({
  operation,
  originalDoc,
  req,
}) => {
  if (operation !== 'update' || typeof originalDoc?.id !== 'string') return
  const id = originalDoc.id
  const expected = conditionalTag(req, id)
  const session = await getSession(req)
  if (!session) {
    if (expected !== null || req.payload.db.transactionOptions) {
      throw new APIError('Page revision checks require MongoDB transactions.', 503, null, true)
    }
    return
  }

  // Draft saves and restores can write only to the versions collection. Make every page
  // update write the parent too, so overlapping transactions must contend on the same row.
  const revision = randomUUID()
  const previous = await req.payload.db.collections.pages
    .findOneAndUpdate(
      { _id: id },
      { $set: { [revisionField]: revision } },
      {
        projection: { [revisionField]: 1 },
        returnDocument: 'before',
        session,
        strict: false,
        timestamps: false,
      },
    )
    .lean<PageRevision | null>()

  if (!previous || (expected !== null && expected !== revisionETag(id, previous[revisionField]))) {
    throw new APIError('The page revision changed. Read the current draft before retrying.', 412)
  }
  if (expected !== null) updatedRevisions.set(req, revisionETag(id, revision))
}

export const sendPageRevision: CollectionAfterOperationHook<'pages'> = async ({
  args,
  operation,
  req,
  result,
}) => {
  if (operation === 'findByID' && draftReads.has(req) && args.id === req.routeParams?.id) {
    const session = await getSession(req)
    if (!session) throw new APIError('The page revision snapshot is unavailable.', 503, null, true)
    const parent = await req.payload.db.collections.pages
      .findById(args.id, { [revisionField]: 1 }, { session })
      .lean<PageRevision | null>()
    await commitTransaction(req)
    draftReads.delete(req)
    // Pages use MongoDB ObjectIds. A missing parent has no revision to give the caller.
    if (parent) setRevisionHeader(req, revisionETag(String(args.id), parent[revisionField]))
  }

  if (operation === 'updateByID') {
    const etag = updatedRevisions.get(req)
    if (etag) setRevisionHeader(req, etag)
  }
  return result
}

export const handlePageRevisionError: CollectionAfterErrorHook = ({ error, req }) => {
  if (updatedRevisions.has(req)) req.responseHeaders?.delete('ETag')
  const isWriteConflict =
    ('code' in error && error.code === 112) ||
    ('hasErrorLabel' in error &&
      typeof error.hasErrorLabel === 'function' &&
      error.hasErrorLabel('TransientTransactionError'))
  if (
    isWriteConflict &&
    typeof req.routeParams?.id === 'string' &&
    conditionalTag(req, req.routeParams.id) !== null
  ) {
    return {
      status: 409,
      response: {
        errors: [
          { message: 'The page update conflicted. Read the current draft before retrying.' },
        ],
      },
    }
  }
}
