import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { previewSuffix } from './src/hosts.ts'

export default defineConfig({
  plugins: [vue(), {
    name: 'buppan-offline',
    apply: 'build',
    writeBundle({ dir }) {
      if (!dir) throw new Error('Missing build output directory')
      // Include Vite's hashed bundles and the unversioned catalog photos in public/.
      const revisions: Record<string, string> = {}
      for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' }).sort()) {
        if (file === 'sw.js' || file.startsWith('update/') || !/\.(html|css|js|webmanifest|png|jpe?g|webp|svg|avif|woff2)$/.test(file)) continue
        const path = file === 'index.html' ? '/' : '/' + file.replaceAll('\\', '/')
        revisions[path] = createHash('sha256').update(readFileSync(join(dir, file))).digest('base64')
      }
      const html = readFileSync(join(dir, 'index.html'), 'utf8')
      const worker = readFileSync('src/sw.js', 'utf8')
        .replace('__PREVIEW_SUFFIX__', JSON.stringify(previewSuffix))
        .replace('__PRECACHE__', () => JSON.stringify(revisions))
        .replace('__OFFLINE_HTML__', () => JSON.stringify(html))
      const release = createHash('sha256').update(worker).digest('hex').slice(0, 16)
      writeFileSync(join(dir, 'sw.js'), worker.replace('__RELEASE__', release))

      // This online-only entry must remain reachable even when an older worker
      // serves the old application for every normal navigation.
      const script = Object.keys(revisions).find(path => /^\/assets\/index-[\w-]+\.js$/.test(path))
      if (!script) throw new Error('Missing application entry script')
      mkdirSync(join(dir, 'update'), { recursive: true })
      writeFileSync(join(dir, 'update/index.html'), readFileSync('src/repair.html', 'utf8')
        .replace('__PREVIEW_SUFFIX__', JSON.stringify(previewSuffix))
        .replace('__ENTRY__', JSON.stringify(script))
        .replace('__RELEASE__', release))
    },
  }],
})
