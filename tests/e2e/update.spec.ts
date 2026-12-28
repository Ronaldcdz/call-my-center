import { cp, readFile, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { extname, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { openWithData, total } from './helpers'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

/** A copy of the app on its own address, so publishing a new version does not reach other tests. */
async function serve(folder: string): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost')
    const name = extname(pathname) ? pathname : '/index.html'
    readFile(join(folder, name)).then(
      (body) => response.writeHead(200, { 'content-type': TYPES[extname(name)] ?? '' }).end(body),
      () => response.writeHead(404).end(),
    )
  })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  return { server, url: `http://localhost:${(server.address() as { port: number }).port}` }
}

test('una versión nueva avisa, y actualizar no pierde lo que se escribía', async ({
  browser,
}, info) => {
  const folder = info.outputPath('app')
  await cp('dist-e2e', folder, { recursive: true })
  const { server, url } = await serve(folder)
  const context = await browser.newContext({ ...info.project.use, baseURL: url })
  const page = await context.newPage()
  try {
    await openWithData(page, '/agregar?tipo=note')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    // Opened before the worker was ready, a page is not under its control, and then a new version
    // takes over with nothing to ask. Everyone who comes back to the app starts from here.
    await page.reload()
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
    await page.getByLabel('Nota', { exact: true }).fill('A medio escribir')

    const index = join(folder, 'index.html')
    const worker = join(folder, 'sw.js')
    const html = await readFile(index, 'utf8')
    await writeFile(index, html.replace('<title>', '<meta name="version" content="2"><title>'))
    const code = await readFile(worker, 'utf8')
    const changed = code.replace(/(url:"index\.html",revision:")[^"]+/, '$1version-2')
    expect(changed).not.toBe(code)
    await writeFile(worker, changed)
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })

    await expect(page.getByText('Hay una versión nueva.')).toBeVisible()
    await expect(page.locator('meta[name=version]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Actualizar' }).click()
    await expect(page.locator('meta[name=version]')).toHaveCount(1)
    await expect(page.getByLabel('Nota', { exact: true })).toHaveValue('A medio escribir')
    await expect(page.getByText('Hay una versión nueva.')).toHaveCount(0)
    await page.goto('/')
    await expect(total(page)).toHaveText('RD$18,860')
  } finally {
    await context.close()
    server.close()
  }
})
