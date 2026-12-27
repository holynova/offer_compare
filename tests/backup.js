import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkTransfer(browser, source, destination = source) {
  const contexts = await Promise.all(
    [0, 1].map(() => browser.newContext({ viewport: { width: 360, height: 800 } })),
  )
  try {
    const [oldSite, newSite] = await Promise.all(contexts.map((c) => c.newPage()))
    const network = []
    for (const p of [oldSite, newSite]) {
      p.setDefaultTimeout(4500)
      p.on('request', (r) => network.push([r.method(), r.url(), r.postData()]))
    }
    await Promise.all([
      oldSite.goto(source, { waitUntil: 'domcontentloaded', timeout: 20000 }),
      newSite.goto(destination, { waitUntil: 'domcontentloaded', timeout: 20000 }),
    ])
    const transfer = async (p) => {
      await p.click('.workspace')
      await p.click('[data-act=transfer]')
      assert.equal(await p.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth), true)
    }
    const add = async (p, name, salary) => {
      await p.click('[data-act=add]')
      await p.fill('#f-company', name)
      await p.fill('#f-monthly', salary)
      await p.click('#editor [type=submit]')
    }
    const choose = async (buffer) => {
      const picker = newSite.waitForEvent('filechooser')
      await newSite.click('[data-act=import]')
      await (await picker).setFiles({ name: 'plans.json', mimeType: 'application/json', buffer })
    }
    await add(oldSite, 'LocalBackupCheck', '28k × 13 + 2')
    await oldSite.reload({ waitUntil: 'domcontentloaded', timeout: 20000 })
    assert.match(await oldSite.innerText('.card'), /42.00/)
    await transfer(oldSite)
    const download = oldSite.waitForEvent('download')
    await oldSite.click('[data-act=backup]')
    const file = await download
    const backup = await readFile(await file.path())
    assert.equal(JSON.parse(backup).offers.length, 1)
    await add(newSite, '保存原件', '30k')
    await transfer(newSite)
    const invalid = JSON.parse(backup)
    invalid.offers[0].hours = -1
    await choose(Buffer.from(JSON.stringify(invalid)))
    await newSite.waitForSelector('#transfer-info:text("无法读取")')
    assert.equal(await newSite.locator('.card').count(), 1)
    await choose(backup)
    await newSite.waitForSelector('.card:nth-child(2)')
    assert.match(await newSite.locator('.card').nth(1).innerText(), /42.00/)
    await newSite.click('header [data-act=undo]')
    assert.match(await newSite.innerText('.card'), /保存原件/)
    await newSite.click('header [data-act=redo]')
    await transfer(newSite)
    await choose(backup)
    await newSite.waitForSelector('#transfer-info:text("已经存在")')
    assert.equal(await newSite.locator('.card').count(), 2)
    assert.ok(!JSON.stringify(network).includes('LocalBackupCheck'))
    console.log(
      browser.browserType().name(),
      source,
      destination,
      '迁移、校验、去重、原件保留、撤销和重做通过',
    )
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
  }
}
