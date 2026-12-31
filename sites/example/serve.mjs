// Serves the example site for one test worker. KIT_SLOT picks the port.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { slot } from './site.mjs'

const root = path.join(import.meta.dirname, 'public')
const files = { '/': 'index.html', '/about': 'about.html', '/style.css': 'style.css', '/menu.js': 'menu.js', '/sitemap.xml': 'sitemap.xml' }
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml' }

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  if (pathname === '/favicon.ico') return res.writeHead(204).end()
  const file = files[pathname] || '404.html'
  res.writeHead(files[pathname] ? 200 : 404, { 'Content-Type': types[path.extname(file)] })
  res.end(await readFile(path.join(root, file)))
}).listen(slot(Number(process.env.KIT_SLOT || 0)).port, '127.0.0.1')
