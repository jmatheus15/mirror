// Fluxos reais no navegador (ADR 0025). Cada teste cria uma conta nova.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

let counter = 0;

/** Cadastra pela tela e espera o painel. */
async function signUp(page, name = 'Pessoa E2E') {
  counter += 1;
  const email = `e2e${counter}-${Date.now()}@mirror.test`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Não tem conta? Criar conta' }).click();
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('senha-de-teste-123');
  await page.getByRole('button', { name: 'CRIAR CONTA' }).click();
  await expect(page.locator('mr-task-terminal form')).toBeVisible();
  return email;
}

/** Cria uma tarefa só com o teclado: título, Tab até a dificuldade, Enter. */
async function createTask(page, title, effort = /MÉDIA/) {
  const terminal = page.locator('mr-task-terminal');
  await terminal.getByLabel('Título').fill(title);
  await terminal.getByRole('button', { name: effort }).click();
  await terminal.getByLabel('Título').press('Enter');
  await expect(page.locator('mr-task-list').getByText(title, { exact: true })).toBeVisible();
}

// Qualquer erro de JavaScript ou violação de CSP falha o teste.
test.beforeEach(async ({ page }, testInfo) => {
  const problems = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) problems.push(msg.text());
  });
  testInfo.problems = problems;
});
test.afterEach(async ({}, testInfo) => {
  expect(testInfo.problems, 'erros no console').toEqual([]);
});

test('cadastro, criar, concluir com QUICK, editar e a sessão sobrevive ao recarregar', async ({ page }) => {
  await signUp(page, 'Ana');
  // Dia sem tarefas não mostra 0% de foco nem 100% pendente.
  await expect(page.locator('mr-performance-card')).toContainText('—');
  await createTask(page, 'Estudar JS');

  await page.getByRole('button', { name: 'Concluir tarefa: Estudar JS' }).click();
  const list = page.locator('mr-task-list');
  await expect(list.getByText('QUICK')).toBeVisible();
  await expect(list.getByText('+50 XP')).toBeVisible();
  await expect(page.locator('mr-progression-card')).toContainText('50 / 150');

  await page.getByRole('button', { name: 'Editar tarefa: Estudar JS' }).click();
  const edit = list.getByLabel('Novo título da tarefa');
  await expect(edit).toBeFocused();
  await edit.fill('Estudar JS e Node');
  await edit.press('Enter');
  await expect(list.getByText('Estudar JS e Node', { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator('.app-header__name')).toHaveText('Ana');
  await expect(list.getByText('Estudar JS e Node', { exact: true })).toBeVisible();
});

test('tarefa com horário e descrição aparece com os dois e vem antes das sem horário', async ({ page }) => {
  await signUp(page);
  await createTask(page, 'Sem horário');

  const terminal = page.locator('mr-task-terminal');
  await terminal.getByLabel('Título').fill('Prova de cálculo');
  await terminal.getByLabel('HORÁRIO').fill('08:30');
  await terminal.getByLabel('DESCRIÇÃO').fill('Sala 12, levar calculadora');
  await terminal.getByRole('button', { name: /PESADA/ }).click();
  await terminal.getByLabel('Título').press('Enter');

  const list = page.locator('mr-task-list');
  await expect(list.getByText('Sala 12, levar calculadora')).toBeVisible();
  await expect(list.getByText('08:30')).toBeVisible();
  await expect(list.locator('.task__title').first()).toHaveText('Prova de cálculo');
  await expect(terminal.getByLabel('HORÁRIO')).toHaveValue('');
  await expect(terminal.getByLabel('DESCRIÇÃO')).toHaveValue('');
});

test('XSS no título aparece como texto e não executa', async ({ page }) => {
  await signUp(page);
  let alerted = false;
  page.on('dialog', async (dialog) => { alerted = true; await dialog.dismiss(); });
  await createTask(page, '<img src=x onerror=alert(1)>');
  expect(alerted).toBe(false);
  await expect(page.locator('mr-task-list img')).toHaveCount(0);
});

test('hábito criado aparece sozinho no painel com a etiqueta HÁBITO', async ({ page }) => {
  await signUp(page);
  await page.getByRole('link', { name: 'HÁBITOS' }).click();
  const form = page.locator('mr-habit-form');
  await form.getByLabel('Título').fill('Ler 10 páginas');
  await form.getByRole('button', { name: /LEVE/ }).click();
  await form.getByRole('button', { name: /CRIAR HÁBITO/ }).click();
  await expect(page.locator('mr-habit-list')).toContainText('TODOS OS DIAS');

  await page.getByRole('link', { name: 'PAINEL' }).click();
  const task = page.locator('mr-task-list .task').filter({ hasText: 'Ler 10 páginas' });
  await expect(task).toContainText('HÁBITO');
});

test('histórico mostra o dia de hoje e exportar baixa um JSON com as tarefas', async ({ page }) => {
  await signUp(page);
  await createTask(page, 'Para exportar', /PESADA/);
  await page.getByRole('button', { name: 'Concluir tarefa: Para exportar' }).click();

  await page.getByRole('link', { name: 'HISTÓRICO' }).click();
  await expect(page.locator('mr-history-summary')).toContainText('DIAS DE SUCESSO');
  await expect(page.locator('.chart__bar')).toHaveCount(1);

  await page.getByRole('button', { name: 'PERFIL' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'BAIXAR MEUS DADOS (JSON)' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^mirror-\d{4}-\d{2}-\d{2}\.json$/);
  const file = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(file.format).toBe('mirror-export');
  expect(file.tasks.map((t) => t.title)).toContain('Para exportar');
});

test('sessão segura: cookie HttpOnly e Strict, nada no localStorage, sair encerra', async ({ page, context }) => {
  await signUp(page);
  const [cookie] = (await context.cookies()).filter((c) => c.name === 'mirror_session');
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/api' });
  expect(await page.evaluate(() => document.cookie)).not.toContain('mirror_session');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);

  await page.getByRole('button', { name: 'SAIR' }).click();
  await expect(page.getByRole('button', { name: 'ENTRAR' })).toBeVisible();
  expect((await page.request.get('/api/me')).status()).toBe(401);
});

test('teclado: o primeiro Tab é "Pular para o conteúdo" e leva ao conteúdo', async ({ page }) => {
  await signUp(page);
  // Página recém-aberta: o foco começa do topo, como para quem chega pelo teclado.
  await page.reload();
  await expect(page.locator('mr-task-terminal form')).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('button', { name: 'Pular para o conteúdo' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('celular: sem rolagem horizontal e terminal primeiro', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signUp(page);
  await createTask(page, 'No celular');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const terminalTop = (await page.locator('mr-task-terminal').boundingBox()).y;
  const performanceTop = (await page.locator('mr-performance-card').boundingBox()).y;
  expect(terminalTop).toBeLessThan(performanceTop);
});
