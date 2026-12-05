/* Prerender the single page into dist/index.html after `vite build`,
   so crawlers and link previews get real content instead of an empty #root.
   The browser still mounts React normally on top of it (see src/main.jsx). */
import { readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'

const OUT = new URL('../dist/index.html', import.meta.url)
const MOUNT = '<div id="root"></div>'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
  const html = await readFile(OUT, 'utf8')
  if (!html.includes(MOUNT)) throw new Error('prerender: mount point not found in dist/index.html')
  const markup = renderToString(createElement(App))
  await writeFile(OUT, html.replace(MOUNT, () => `<div id="root">${markup}</div>`))
  console.log(`prerendered dist/index.html (${(markup.length / 1024).toFixed(1)} kB of markup)`)
} finally {
  await vite.close()
}
