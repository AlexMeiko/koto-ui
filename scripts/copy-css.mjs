import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const distDir = resolve(root, 'dist')
mkdirSync(distDir, { recursive: true })

copyFileSync(resolve(root, 'src/theme/tokens.css'), resolve(distDir, 'theme.css'))
copyFileSync(resolve(root, 'src/theme/reset.css'), resolve(distDir, 'reset.css'))
copyFileSync(resolve(root, 'src/global.d.ts'), resolve(distDir, 'global.d.ts'))
console.log('[koto-ui] Copied theme.css, reset.css, global.d.ts into dist/')
