import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceDirectory = join(root, 'src')
const outputDirectory = join(root, 'dist')
const assetsDirectory = join(outputDirectory, 'assets')

await rm(outputDirectory, { force: true, recursive: true })
await mkdir(assetsDirectory, { recursive: true })

for (const fileName of await readdir(sourceDirectory)) {
  if (fileName.endsWith('.test.ts')) {
    continue
  }

  if (!fileName.endsWith('.ts')) {
    await copyFile(join(sourceDirectory, fileName), join(assetsDirectory, fileName))
    continue
  }

  const source = await readFile(join(sourceDirectory, fileName), 'utf8')
  const javascript = stripTypeScriptTypes(source)
    .replaceAll(/from ('|\")(\.\/.+?)\.ts\1/g, 'from $1$2.js$1')

  await writeFile(join(assetsDirectory, fileName.replace(/\.ts$/, '.js')), javascript)
}

await copyFile(join(root, 'index.html'), join(outputDirectory, 'index.html'))

console.log('Built static app in dist/')
