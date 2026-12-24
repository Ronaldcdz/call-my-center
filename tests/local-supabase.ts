import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

/** The copy of Supabase that runs in Docker on this machine. Never the published one. */
function readStatus() {
  let output: string
  try {
    output = execFileSync('bunx', ['supabase', 'status', '--output-format', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    throw new Error('Supabase local no está corriendo. Usa: bun run supabase')
  }
  const status = JSON.parse(output.trim().split('\n').at(-1)!) as Record<string, string>
  const url = status.API_URL!
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error(`No es local: ${url}`)
  return { url, key: status.PUBLISHABLE_KEY!, secret: status.SECRET_KEY! }
}

let cached: ReturnType<typeof readStatus> | undefined
export const localSupabase = () => (cached ??= readStatus())

const quiet = { auth: { persistSession: false, autoRefreshToken: false } }

export interface TestUser {
  id: string
  email: string
  session: Session
  client: SupabaseClient
}

/** A new person with an account of their own, already signed in. */
export async function createUser(): Promise<TestUser> {
  const { url, key, secret } = localSupabase()
  const email = `${randomUUID()}@example.com`
  const password = randomUUID()
  const admin = createClient(url, secret, quiet)
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw created.error
  return { id: created.data.user.id, email, ...(await signIn(email, password, url, key)) }
}

async function signIn(email: string, password: string, url: string, key: string) {
  const client = createClient(url, key, quiet)
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
  return { client, session: data.session }
}

export const anonymous = () => createClient(localSupabase().url, localSupabase().key, quiet)

export async function userExists(id: string) {
  const { url, secret } = localSupabase()
  const { data } = await createClient(url, secret, quiet).auth.admin.getUserById(id)
  return data.user !== null
}
