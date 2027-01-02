// Lists pictures, fonts and other files that no code, style or page names, with their size.
// Usage: node assets.mjs <app-folder> [other folders whose code may name them, such as ../backend]
import fs from 'node:fs'
import path from 'node:path'

const folders = process.argv.slice(2)
if (!folders.length) { console.error('Give the app folder.'); process.exit(2) }
const files = folder => fs.readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name)).filter(f => !/(^|\/)(node_modules|dist|build|coverage|\.git|\.next)\//.test(f))
const all = folders.flatMap(files)
const isAsset = f => /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|mp3|pdf)$/i.test(f)
const text = all.filter(f => !isAsset(f) && !/package-lock|\.(md|txt|log)$/.test(f) && fs.statSync(f).size < 2e6).map(f => fs.readFileSync(f, 'utf8')).join('\n')
let bytes = 0
for (const file of files(folders[0]).filter(isAsset)) {
  const base = path.basename(file), name = base.replace(/\.\w+$/, '')
  // `/payments/${name}.svg` names a whole folder, so files in such a folder are marked as unsure.
  if (text.includes(base)) continue
  const unsure = text.includes(`${path.basename(path.dirname(file))}/\${`) || new RegExp(`['"\`]${name.replace(/\W/g, '\\$&')}['"\`]`).test(text)
  const size = fs.statSync(file).size
  if (!unsure) bytes += size
  console.log(`${unsure ? 'unsure' : 'unused'}  ${(size / 1024).toFixed(0).padStart(6)} kB  ${file}`)
}
console.log(`${(bytes / 1024).toFixed(0)} kB is used by nothing`)
