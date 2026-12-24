// =====================================================================
// 花蓮業務中心 營運管理系統｜邀請成員（Supabase Edge Function，名稱要叫 invite）
// 用途：主管在平台建立邀請連結，對方打開連結、自己設定密碼就能登入。
//   ・不寄信：連結由主管自己貼到 LINE 給對方
//   ・主管動作（建立、重發、取消）每次都會確認呼叫的人是啟用中的最高管理員
//   ・連結 7 天有效、只能用一次；資料庫只存連結的雜湊值，不存連結本身
//   ・金鑰由 Supabase 自動提供，這份程式裡沒有任何密碼，請不要自己貼金鑰進來
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2'

const VERSION = 1
const DAYS = 7
const URL_ = Deno.env.get('SUPABASE_URL')!
const pick = (dict: string, legacy: string) => {
  try {
    const d = JSON.parse(Deno.env.get(dict) || '{}')
    if (d.default) return d.default as string
  } catch (_) { /* 舊專案沒有這個變數 */ }
  return Deno.env.get(legacy) || ''
}
const SECRET = pick('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
const PUBLIC = pick('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
const opt = { auth: { persistSession: false, autoRefreshToken: false } }
const db = createClient(URL_, SECRET, opt)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
class Stop extends Error {}
const reply = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
const secret = () => hex(crypto.getRandomValues(new Uint8Array(24)).buffer as ArrayBuffer)
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

type Invite = { h: string; exp: number; kind: 'join' | 'reset' }

async function newInvite(kind: Invite['kind']) {
  const s = secret()
  const exp = Date.now() + DAYS * 864e5
  return { s, exp, meta: { hl_invite: { h: await sha(s), exp, kind } } }
}
async function profile(id: string) {
  const { data, error } = await db.from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}
async function user(id: string) {
  if (!UUID.test(id || '')) throw new Stop('找不到這個帳號')
  const { data, error } = await db.auth.admin.getUserById(id)
  if (error || !data.user) throw new Stop('找不到這個帳號')
  return data.user
}
/* 呼叫的人必須是啟用中的最高管理員；回傳用他自己身分連線的 client（之後改角色仍受資料庫規則管制） */
async function admin(req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { data } = await db.auth.getUser(token)
  const p = data?.user && (await profile(data.user.id))
  if (!p || p.role !== 'admin' || !p.active) throw new Stop('只有最高管理員可以邀請成員')
  return createClient(URL_, PUBLIC, { ...opt, global: { headers: { Authorization: 'Bearer ' + token } } })
}
/* 對方打開的連結：代碼＝帳號ID.密碼字串 */
async function byCode(code: string) {
  const bad = new Stop('這個連結已經失效，請向單位主管要一個新的連結')
  const [id, s] = String(code || '').split('.')
  if (!UUID.test(id || '') || !/^[0-9a-f]{48}$/.test(s || '')) throw bad
  const { data } = await db.auth.admin.getUserById(id)
  const inv = data?.user?.app_metadata?.hl_invite as Invite | undefined
  if (!data?.user || !inv || inv.exp < Date.now() || inv.h !== (await sha(s))) throw bad
  const p = await profile(id)
  if (!p || !p.active || p.role === 'admin') throw bad
  return { u: data.user, p, inv }
}

const ACTIONS: Record<string, (b: Record<string, string>, req: Request) => Promise<unknown>> = {
  /* ---- 主管 ---- */
  async list(_b, req) {
    await admin(req)
    const users: Record<string, unknown> = {}
    for (let page = 1; ; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 })
      if (error) throw error
      for (const u of data.users) {
        const i = u.app_metadata?.hl_invite as Invite | undefined
        users[u.id] = { kind: i?.kind || '', exp: i?.exp || 0, last: u.last_sign_in_at || '' }
      }
      if (data.users.length < 200) break
    }
    return { v: VERSION, users }
  },
  async create(b, req) {
    const as = await admin(req)
    const email = String(b.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Stop('Email 格式不正確')
    if (b.role !== 'leader' && b.role !== 'member') throw new Stop('請選擇角色')
    const i = await newInvite('join')
    const { data, error } = await db.auth.admin.createUser({
      email,
      password: secret(),
      email_confirm: true,
      user_metadata: { display_name: String(b.name || '').trim().slice(0, 40) },
      app_metadata: i.meta,
    })
    if (error) throw new Stop(/already|exists/i.test(error.message) ? '這個 Email 已經有帳號了，請在下面的清單找到對方' : error.message)
    const id = data.user.id
    const up = await as.from('profiles').update({
      role: b.role,
      group_key: b.role === 'leader' ? b.group : null,
      title: String(b.title || '').trim().slice(0, 40),
    }).eq('id', id).select('id')
    if (up.error || !up.data?.length) {
      await db.auth.admin.deleteUser(id) // 角色沒設定成功就整筆取消，不留下半套帳號
      throw new Stop('設定角色失敗：' + (up.error?.message || '沒有權限'))
    }
    return { id, code: id + '.' + i.s, exp: i.exp }
  },
  /* 重發邀請，或替忘記密碼的人產生重設連結；舊連結立刻失效 */
  async link(b, req) {
    await admin(req)
    const u = await user(b.id)
    const p = await profile(u.id)
    if (!p || p.role === 'admin') throw new Stop('最高管理員的密碼請到 Supabase 後台處理')
    if (!p.active) throw new Stop('這個帳號停用中，請先啟用')
    const kind = u.app_metadata?.hl_invite?.kind === 'join' || !u.last_sign_in_at ? 'join' : 'reset'
    const i = await newInvite(kind)
    const { error } = await db.auth.admin.updateUserById(u.id, { app_metadata: i.meta })
    if (error) throw error
    return { id: u.id, code: u.id + '.' + i.s, exp: i.exp, kind }
  },
  /* 取消還沒加入的邀請：只刪除從來沒登入過的帳號 */
  async cancel(b, req) {
    await admin(req)
    const u = await user(b.id)
    if (u.last_sign_in_at || u.app_metadata?.hl_invite?.kind !== 'join') throw new Stop('對方已經加入，請改用「停用」')
    const { error } = await db.auth.admin.deleteUser(u.id)
    if (error) throw error
    return {}
  },
  /* ---- 收到連結的人（不用登入，靠連結裡的代碼） ---- */
  async peek(b) {
    const { p, inv } = await byCode(b.code)
    return { kind: inv.kind, email: p.email, name: p.display_name, role: p.role, group: p.group_key }
  },
  async accept(b) {
    const { u, p, inv } = await byCode(b.code)
    if (String(b.password || '').length < 8) throw new Stop('密碼至少 8 碼')
    const { error } = await db.auth.admin.updateUserById(u.id, { password: b.password, app_metadata: { hl_invite: null } })
    if (error) throw new Stop(/weak|password/i.test(error.message) ? '這組密碼不夠安全，請換一組' : error.message)
    const name = String(b.name || '').trim().slice(0, 40)
    if (inv.kind === 'join' && name && name !== p.display_name) {
      await db.from('profiles').update({ display_name: name }).eq('id', u.id)
    }
    return { email: p.email }
  },
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const b = await req.json().catch(() => ({}))
    const fn = Object.hasOwn(ACTIONS, b.action) ? ACTIONS[b.action] : null
    if (!fn) return reply({ ok: false, error: '不支援的動作' })
    return reply({ ok: true, ...(await fn(b, req) as object) })
  } catch (e) {
    if (e instanceof Stop) return reply({ ok: false, error: e.message })
    console.error(e)
    return reply({ ok: false, error: '系統忙線中，請稍後再試' }, 500)
  }
})
