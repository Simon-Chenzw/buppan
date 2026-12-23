import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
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
        if (file === 'sw.js' || !/\.(html|css|js|webmanifest|png|jpe?g|webp|svg|avif|woff2)$/.test(file)) continue
        const path = file === 'index.html' ? '/' : '/' + file.replaceAll('\\', '/')
        revisions[path] = createHash('sha256').update(readFileSync(join(dir, file))).digest('base64')
      }
      const worker = readFileSync('src/sw.js', 'utf8')
      writeFileSync(join(dir, 'sw.js'), worker
        .replace('__PREVIEW_SUFFIX__', JSON.stringify(previewSuffix))
        .replace('__PRECACHE__', JSON.stringify(revisions)))
    },
  }],
})
