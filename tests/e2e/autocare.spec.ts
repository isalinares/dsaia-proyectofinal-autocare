import { expect, test } from '@playwright/test';

test.describe('AutoCare Preventivo — Flujo E2E Completo', () => {
  test('login demo, semáforo, odómetro, servicio, reportes CSV/PDF, alertas y anti-Prompt-Injection', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Login Demo (Isabella)
    const demoBtn = page.getByTestId('demo-login-btn');
    await expect(demoBtn).toBeVisible();
    await demoBtn.click();

    // 2. Verificar dashboard, KPIs y semáforo
    await expect(page.getByTestId('odometer-quick-card')).toBeVisible();
    await expect(page.getByTestId('current-odometer-display')).toContainText('44,650 km');
    await expect(page.getByTestId('traffic-light-section')).toBeVisible();
    await expect(page.getByTestId('kpi-health')).toBeVisible();
    await expect(page.getByTestId('kpi-total-spent')).toBeVisible();

    const initialTotalSpentText = await page.getByTestId('kpi-total-spent').innerText();

    // 3. Registrar nuevo kilometraje en 1 clic
    await page.getByTestId('odometer-input').fill('44750');
    await page.getByTestId('odometer-submit').click();
    await expect(page.getByTestId('odometer-success')).toBeVisible();
    await expect(page.getByTestId('current-odometer-display')).toContainText('44,750 km');

    // 4. Completar un plan preventivo (Revisión de frenos u otro)
    const firstCompleteBtn = page.locator('[data-testid^="complete-plan-btn-"]').first();
    await expect(firstCompleteBtn).toBeVisible();
    await firstCompleteBtn.click();

    await expect(page.getByTestId('complete-plan-modal')).toBeVisible();
    await page.getByTestId('complete-cost-input').fill('85');
    await page.getByTestId('complete-provider-input').fill('Taller E2E');
    await page.getByTestId('complete-plan-submit').click();

    await expect(page.getByTestId('complete-plan-modal')).toBeHidden();
    await expect(page.getByTestId('app-toast')).toContainText('completado');

    // 5. Registrar un gasto/servicio directo y verificar actualización de métricas
    await page.getByTestId('add-service-btn').click();
    await expect(page.getByTestId('add-service-modal')).toBeVisible();
    await page.getByTestId('service-category-select').selectOption('filters');
    await page.getByTestId('service-title-input').fill('Cambio filtro A/C E2E');
    await page.getByTestId('service-cost-input').fill('35');
    await page.getByTestId('service-submit').click();

    await expect(page.getByTestId('add-service-modal')).toBeHidden();
    await expect(page.getByTestId('services-history-section')).toContainText(
      'Cambio filtro A/C E2E',
    );
    await expect(page.getByTestId('kpi-total-spent')).not.toHaveText(initialTotalSpentText);

    // 6. Evaluar recordatorios y comprobar deduplicación en UI
    const evalBtn = page.getByTestId('evaluate-reminders-panel-btn');
    await evalBtn.click();
    await expect(page.getByTestId('evaluation-summary-banner')).toBeVisible();

    await evalBtn.click();
    await expect(page.getByTestId('evaluation-summary-banner')).toContainText(
      'Alertas nuevas creadas: 0',
    );

    // 7. Verificar descarga real de CSV, PDF e .ics con sesión autenticada del navegador
    const csvHref = await page.getByTestId('export-csv-btn').getAttribute('href');
    expect(csvHref).toBeTruthy();
    const csvRes = await page.request.get(csvHref ?? '/api/v1/reports/export.csv');
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()['content-type']).toContain('text/csv');
    expect(await csvRes.text()).toContain('Cambio filtro A/C E2E');

    const pdfHref = await page.getByTestId('export-pdf-btn').getAttribute('href');
    expect(pdfHref).toBeTruthy();
    const pdfRes = await page.request.get(pdfHref ?? '/api/v1/reports/export.pdf');
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()['content-type']).toContain('application/pdf');
    const pdfBuf = await pdfRes.body();
    expect(pdfBuf.subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const icsHref = await page.locator('[data-testid^="download-ics-btn-"]').first().getAttribute('href');
    expect(icsHref).toBeTruthy();
    const icsRes = await page.request.get(icsHref ?? '');
    expect(icsRes.status()).toBe(200);
    expect(await icsRes.text()).toContain('BEGIN:VCALENDAR');

    // 8. Asistente Preventivo IA y prueba de bloqueo anti-Prompt-Injection
    await page.getByTestId('assistant-chip-upcoming').click();
    await expect(page.getByTestId('assistant-answer-card')).toBeVisible();

    await page.getByTestId('assistant-injection-test-btn').click();
    await expect(page.getByTestId('assistant-blocked-banner')).toBeVisible();
    await expect(page.getByTestId('assistant-blocked-banner')).toContainText(
      'Ataque de Prompt Injection Bloqueado',
    );
    await expect(page.getByTestId('assistant-blocked-banner')).toContainText(
      'PROMPT_INJECTION_DETECTED',
    );
  });
});
