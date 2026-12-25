import { expect, type Page, test } from '@playwright/test'

const TARGET = process.env.TARGET_URL ?? 'http://127.0.0.1:8000/api/v1/health'

const openPage = (page: Page, name: RegExp | string) =>
  page.getByRole('navigation').getByRole('link', { name }).click()

const inDialog = (page: Page, name: string) => page.getByRole('dialog', { name })

async function createAccount(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Create an account' }).click()
  await page.getByLabel('Your name').fill('Leyla')
  await page.getByLabel('Email').fill(`${crypto.randomUUID()}@example.com`)
  await page.getByLabel('Password').fill('a-long-password')
  await page.getByLabel('Team').fill('Silk Road Travel')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Nothing is watched yet' })).toBeVisible()
}

async function addChannel(page: Page, name: string) {
  await openPage(page, 'Alerts')
  await page.getByRole('button', { name: 'Add a channel' }).click()
  const dialog = inDialog(page, 'Add a channel')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Webhook address').fill(TARGET)
  await dialog.getByLabel('Secret').fill('a-long-secret')
  await dialog.getByRole('button', { name: 'Add channel' }).click()
  await expect(page.getByRole('switch', { name: `Send alerts to ${name}` })).toBeChecked()
}

test('an outage is found, handled and closed', async ({ page }) => {
  await createAccount(page)
  await addChannel(page, '#ops')

  await openPage(page, 'Monitors')
  await page.getByRole('button', { name: 'Add a monitor' }).click()
  const form = inDialog(page, 'Add a monitor')
  await form.getByLabel('Name').fill('Checkout API')
  await form.getByLabel('Address').fill(TARGET)
  await form.getByRole('checkbox', { name: '#ops' }).click()
  await form.getByRole('button', { name: 'More options' }).click()
  await form.getByLabel('Good status codes').fill('204')
  await form.getByLabel('Failures before an incident').fill('1')
  await form.getByRole('button', { name: 'Add monitor' }).click()
  await expect(form).toBeHidden()

  await page.getByRole('table').getByRole('link', { name: 'Checkout API' }).click()
  await page.getByRole('button', { name: 'Run a check' }).click()
  await expect(page.getByText(/^Down/).first()).toBeVisible()

  await openPage(page, 'Monitors')
  await expect(page.getByText(/It started answering 200 at .* Alerts go to #ops\./)).toBeVisible()
  await page.getByRole('button', { name: 'Acknowledge' }).click()
  const note = inDialog(page, 'Acknowledge the incident')
  await note.getByLabel('Note for the team').fill('Looking at it')
  await note.getByRole('button', { name: 'Acknowledge' }).click()

  await page.getByRole('link', { name: 'Open the incident' }).click()
  await expect(page.getByText('Leyla acknowledged it')).toBeVisible()
  await expect(page.getByText('Looking at it')).toBeVisible()

  await page.getByRole('link', { name: 'Open the monitor' }).click()
  await page.getByRole('button', { name: 'Edit' }).click()
  const edit = inDialog(page, 'Edit Checkout API')
  await edit.getByRole('button', { name: 'More options' }).click()
  await edit.getByLabel('Good status codes').fill('200')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  for (const _ of [1, 2]) {
    const answered = page.waitForResponse(/checks\/run$/)
    await page.getByRole('button', { name: 'Run a check' }).click()
    await answered
  }
  await expect(page.getByText('Up', { exact: true })).toBeVisible()

  await openPage(page, /^Incidents/)
  await page.getByRole('link', { name: 'Checkout API' }).click()
  await expect(page.getByText('The monitor answers again')).toBeVisible()
})

test('maintenance is planned, switched off and deleted', async ({ page }) => {
  await createAccount(page)
  await openPage(page, 'Maintenance')
  await page.getByRole('button', { name: 'Plan maintenance' }).click()
  const form = inDialog(page, 'Plan maintenance')
  await form.getByRole('button', { name: 'Every week' }).click()
  await form.getByLabel('Starts at, UTC').fill('25:00')
  await form.getByLabel('Reason').fill('Weekly release')
  await form.getByRole('button', { name: 'Plan maintenance' }).click()
  await expect(form.getByText('Write a time like 09:30')).toBeVisible()
  await form.getByLabel('Starts at, UTC').fill('02:30')
  await form.getByRole('button', { name: 'Plan maintenance' }).click()
  await expect(page.getByText('Every Sunday at 02:30 UTC, 1 h')).toBeVisible()

  await page.getByRole('switch', { name: 'Use Weekly release' }).click()
  await expect(page.getByText('Off', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Delete Weekly release' }).click()
  await page.getByRole('button', { name: 'Delete maintenance' }).click()
  await expect(page.getByRole('heading', { name: 'No maintenance planned' })).toBeVisible()

  await openPage(page, 'Activity')
  await expect(page.getByText('Deleted maintenance')).toBeVisible()
})
