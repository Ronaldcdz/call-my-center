import { expect, test, type Locator, type Page } from '@playwright/test'
import { openWithData } from './helpers'

const SCREENS = [
  '/?dia=2026-12-17',
  '/?dia=2026-12-18',
  '/?dia=2026-12-19',
  '/agregar?tipo=break',
  '/agregar?tipo=extra',
  '/agregar?tipo=dispo',
  '/agregar?tipo=shift',
  '/quincena?dia=2026-12-17',
  '/ajustes',
  '/privacidad',
]

/** What someone could notice: the address, what is on screen and what the fields say. */
const look = (page: Page) =>
  page.evaluate(() =>
    [
      location.href,
      document.body.innerHTML,
      ...[...document.querySelectorAll('input, textarea')].map(
        (field) => (field as HTMLInputElement).value,
      ),
    ].join('\n'),
  )

async function settled(page: Page) {
  let last = ''
  await expect
    .poll(
      async () => {
        const before = last
        last = await look(page)
        return last === before
      },
      { intervals: [150] },
    )
    .toBe(true)
  return last
}

/** Everything that can be pressed, except what is already chosen or is this same screen. */
const pressable = (page: Page) =>
  page
    .locator('button, a[href], [role=switch]')
    .and(page.locator(':not([aria-pressed=true]):not([aria-current]):not([type=file])'))
    .filter({ visible: true })

/** A note can lie over the middle of its block, so this looks for a spot that is in sight. */
const spotOf = (item: Locator) =>
  item.evaluate((element) => {
    element.scrollIntoView({ block: 'center' })
    const box = element.getBoundingClientRect()
    for (const down of [0.5, 0.1, 0.9, 0.3, 0.7])
      for (const across of [0.5, 0.1, 0.9]) {
        const x = box.width * across
        const y = box.height * down
        const top = document.elementFromPoint(box.left + x, box.top + y)
        if (top?.closest('button, a[href], [role=switch]') === element) return { x, y }
      }
    return null
  })

for (const path of SCREENS) {
  test(`todo lo que se toca hace algo: ${path}`, async ({ page }, info) => {
    test.setTimeout(300_000)
    await openWithData(page)
    let answered = false
    page.on('filechooser', () => (answered = true))
    page.on('download', () => (answered = true))
    page.context().on('page', () => (answered = true))

    const tried = new Set<string>()
    const idle: string[] = []
    const disabled = new Set<string>()
    for (;;) {
      // What the last press left half written would come back.
      await page.evaluate(() => sessionStorage.clear())
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      const before = await settled(page)
      const items = await pressable(page).evaluateAll((all) =>
        all.map((item) => ({
          name: `${item.tagName} ${(item.getAttribute('aria-label') ?? item.textContent ?? '').replace(/\s+/g, ' ').trim()}`,
          off:
            (item as HTMLButtonElement).disabled || item.getAttribute('aria-disabled') === 'true',
        })),
      )
      for (const { name, off } of items)
        if (off) {
          const reason = page.getByTestId('effect')
          disabled.add(name === 'BUTTON Guardar' ? await reason.innerText() : name)
        }
      const next = items.findIndex(({ name, off }) => !off && !tried.has(name))
      if (next < 0) break
      const { name } = items[next]!
      tried.add(name)
      answered = false
      const position = await spotOf(pressable(page).nth(next))
      if (!position) {
        idle.push(`${name} (tapado)`)
        continue
      }
      await pressable(page).nth(next).click({ position, timeout: 5000 })
      await expect
        .poll(async () => answered || (await look(page)) !== before, { timeout: 3000 })
        .toBe(true)
        .catch(() => idle.push(name))
    }
    await info.attach('probados', { body: [...tried].join('\n') })
    expect(tried.size).toBeGreaterThan(0)
    expect(idle).toEqual([])
    // Google waits for its key. Saving the same extra twice is not possible, and the form says why.
    const explained = /^BUTTON Entrar con Google$|Esa hora se cruza con tu hora extra/
    expect([...disabled].filter((name) => !explained.test(name))).toEqual([])
  })
}
