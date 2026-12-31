import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDb } from './db.js'
import { createApp, seed } from './app.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), local = path.join(root, 'data/local')
const onRender = !!process.env.RENDER, url = process.env.DATABASE_URL || ''
let adminPassword = process.env.ADMIN_PASSWORD || ''
if (!adminPassword && !onRender) {
  const f = path.join(local, 'admin-password.txt')
  fs.mkdirSync(local, { recursive: true })
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(6).toString('hex'), { mode: 0o600 })
  adminPassword = fs.readFileSync(f, 'utf8').trim()
}
const db = await openDb({ url, dir: onRender ? '' : path.join(local, 'db') })
await seed(db)
const port = Number(process.env.PORT) || 3000
const app = createApp({ db, adminPassword, temp: onRender && !url, origin: (process.env.SITE_URL || '').replace(/\/$/, '') })
const server = app.listen(port, () => {
  console.log(`\nWebsite:  http://localhost:${port}\nAdmin:    http://localhost:${port}/admin`)
  if (!onRender && !process.env.ADMIN_PASSWORD) console.log(`Admin password: ${adminPassword}\n`)
  if (onRender && !url) console.warn('DATABASE_URL is empty: orders will be lost when the server restarts.')
  if (onRender && adminPassword.length < 8) console.warn('ADMIN_PASSWORD must have 8 or more characters: admin login is off.')
})
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Close the other window and try again.` : e); process.exit(1) })
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(async () => { await db.close(); process.exit(0) }); server.closeAllConnections() })
