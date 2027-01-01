import { expect, test } from '@playwright/test'

test('registra gastos sin saldo, crea presupuesto y confirma un borrador', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`
  await page.goto('./')
  await page.getByRole('tab', { name: 'Crear cuenta' }).click()
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill('Password123!')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(
    page.getByRole('heading', { name: 'Movimientos', exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: '+ Nuevo gasto' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo gasto' })
  await dialog.getByLabel('Monto').fill('214')
  await dialog.getByRole('button', { name: 'Guardar gasto' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(/214\.00/).first()).toBeVisible()

  await page.getByRole('link', { name: 'Cuentas' }).click()
  await page.getByRole('button', { name: '+ Nueva cuenta' }).click()
  const accountDialog = page.getByRole('dialog', { name: 'Nueva cuenta' })
  await accountDialog.getByLabel('Nombre').fill('Débito E2E')
  await accountDialog.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(accountDialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Débito E2E' })).toBeVisible()

  await page.getByRole('link', { name: 'Movimientos' }).click()
  await page.getByRole('button', { name: '+ Nuevo gasto' }).click()
  const secondDialog = page.getByRole('dialog', { name: 'Nuevo gasto' })
  await secondDialog.getByLabel('Monto').fill('500')
  await secondDialog.getByLabel('Cuenta').selectOption({ label: 'Débito E2E' })
  await secondDialog.getByRole('button', { name: 'Guardar gasto' }).click()
  await expect(secondDialog).toBeHidden()
  await expect(page.getByText(/500\.00/).first()).toBeVisible()

  await page.getByRole('link', { name: 'Cuentas' }).click()
  await expect(page.getByText('Por conciliar').first()).toBeVisible()

  await page.getByRole('link', { name: 'Presupuestos' }).click()
  await page.getByRole('button', { name: '+ Nuevo presupuesto' }).click()
  const budgetDialog = page.getByRole('dialog', { name: 'Nuevo presupuesto' })
  await budgetDialog.getByLabel('Nombre').fill('Presupuesto E2E')
  await budgetDialog.getByLabel('Límite').fill('300')
  await budgetDialog
    .getByLabel('Filtro de cuenta (opcional)')
    .selectOption({ label: 'Débito E2E' })
  await budgetDialog.getByRole('button', { name: 'Crear presupuesto' }).click()
  await expect(budgetDialog).toBeHidden()
  const budgetCard = page.locator('.budget-card', {
    hasText: 'Presupuesto E2E',
  })
  await expect(budgetCard).toBeVisible()
  await expect(budgetCard).toContainText('Excedido')
  await expect(budgetCard).toContainText(/500\.00/)

  const draftResponse = await page.request.post('/api/v1/drafts/batch', {
    data: {
      drafts: [
        {
          client_draft_id: crypto.randomUUID(),
          dedupe_key: `e2e:${Date.now()}`,
          source_channel: 'android_notification',
          bank_key: 'nu',
          amount: 88,
          currency: 'MXN',
          merchant_name: 'Cafe E2E',
          occurred_at: new Date().toISOString(),
          parse_confidence: 'high',
        },
      ],
    },
  })
  expect(draftResponse.ok()).toBeTruthy()

  await page.getByRole('link', { name: /Borradores/ }).click()
  const draftCard = page.locator('.draft-card', { hasText: 'Cafe E2E' })
  await expect(draftCard).toBeVisible()
  await draftCard
    .getByRole('button', { name: 'Guardar y confirmar gasto' })
    .click()
  await expect(draftCard).toBeHidden()
  await expect(page.getByText('Nada pendiente por revisar')).toBeVisible()
})
