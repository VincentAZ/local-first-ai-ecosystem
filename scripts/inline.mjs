// Inlines the standalone build's JS and CSS into a single standalone.html.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const dir = new URL('../dist-standalone/', import.meta.url)
let html = readFileSync(new URL('index.html', dir), 'utf8')
const js = readFileSync(new URL('assets/app.js', dir), 'utf8').replace(/<\/script/gi, '<\\/script')
// With an IIFE build Vite usually injects the CSS from the script; inline a CSS file only if one was emitted.
const cssUrl = new URL('assets/app.css', dir)
const css = existsSync(cssUrl) ? readFileSync(cssUrl, 'utf8') : ''

html = html
  .replace(/\s*<script[^>]*src="\.\/assets\/app\.js"[^>]*><\/script>/, '')
  .replace(/\s*<link[^>]*href="\.\/assets\/app\.css"[^>]*>/, () => `\n    <style>${css}</style>`)
  .replace('</body>', () => `  <script>${js}</script>\n  </body>`)

if (html.includes('./assets/')) throw new Error('An asset reference was not inlined')
writeFileSync(new URL('../standalone.html', import.meta.url), html)
console.log('standalone.html written:', (html.length / 1024).toFixed(0), 'KB')
