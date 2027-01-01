import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDb } from './db.js'
import { createApp } from './app.js'
import { seed } from './seed.js'

const local = path.join(path.dirname(fileURLToPath(import.meta.url)), '../data/local'), onRender = !!process.env.RENDER, url = process.env.DATABASE_URL || ''
if (onRender && !url) { console.error('DATABASE_URL is empty.'); process.exit(1) }
const clean = s => (s || '').replace(/\/$/, '')
const db = await openDb({ url, dir: path.join(local, 'db') })
const first = await seed(db); if (first) console.log('first shop', JSON.stringify(first))
const port = Number(process.env.PORT) || 3000, appUrl = clean(process.env.APP_URL)
const server = createApp({ db, origin: clean(process.env.SITE_URL), appUrl }).listen(port, () => console.log(`\nWebsite:  http://localhost:${port}\nAdmin:    ${appUrl ? appUrl + '/admin' : 'APP_URL is empty'}`))
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Close the other window and try again.` : e); process.exit(1) })
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(async () => { await db.close(); process.exit(0) }); server.closeAllConnections() })
