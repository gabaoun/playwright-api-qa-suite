import { test, expect, APIRequestContext } from '@playwright/test';

// Testes com estado contra a API local em sut/server.mjs (sobe sozinha via playwright.config.ts).
test.use({ baseURL: 'http://127.0.0.1:4010' });
test.describe.configure({ mode: 'serial' });

const TASK_SHAPE = { id: expect.any(Number), title: expect.any(String), priority: expect.any(Number), done: expect.any(Boolean), version: expect.any(Number) };

async function create(api: APIRequestContext, data: object) {
  return api.post('/tasks', { data });
}

test.beforeEach(async ({ request }) => {
  expect((await request.post('/reset')).status()).toBe(204);
});

test('ciclo completo: criar, ler, atualizar, apagar, ler de novo', async ({ request }) => {
  const created = await create(request, { title: 'Escrever plano de testes', priority: 2 });
  expect(created.status()).toBe(201);
  const task = await created.json();
  expect(task).toEqual({ ...TASK_SHAPE, title: 'Escrever plano de testes', priority: 2, done: false, version: 1 });

  expect(await (await request.get(`/tasks/${task.id}`)).json()).toEqual(task);

  const patched = await request.patch(`/tasks/${task.id}`, { headers: { 'if-match': '1' }, data: { done: true } });
  expect(patched.status()).toBe(200);
  expect(await patched.json()).toMatchObject({ done: true, version: 2, title: task.title });

  expect((await request.delete(`/tasks/${task.id}`)).status()).toBe(204);
  expect((await request.get(`/tasks/${task.id}`)).status()).toBe(404);
  expect((await request.delete(`/tasks/${task.id}`)).status()).toBe(404);
});

test('prioridade padrão é 3', async ({ request }) => {
  expect(await (await create(request, { title: 'sem prioridade' })).json()).toMatchObject({ priority: 3 });
});

// Valores-limite e classes de equivalência, em tabela.
const invalidBodies: [string, object, string][] = [
  ['título vazio', { title: '' }, 'title'],
  ['título só com espaços', { title: '   ' }, 'title'],
  ['título com 81 caracteres', { title: 'x'.repeat(81) }, 'title'],
  ['título numérico', { title: 123 }, 'title'],
  ['sem título', {}, 'title'],
  ['prioridade 0', { title: 'a', priority: 0 }, 'priority'],
  ['prioridade 6', { title: 'a', priority: 6 }, 'priority'],
  ['prioridade fracionária', { title: 'a', priority: 2.5 }, 'priority'],
  ['prioridade como texto', { title: 'a', priority: '2' }, 'priority'],
];
for (const [name, body, field] of invalidBodies) {
  test(`rejeita ${name} com 400 e aponta o campo`, async ({ request }) => {
    const res = await create(request, body);
    expect(res.status()).toBe(400);
    expect(await res.json()).toMatchObject({ field, error: expect.any(String) });
  });
}

for (const [name, body] of [['título com 1 caractere', { title: 'a' }], ['título com 80 caracteres', { title: 'x'.repeat(80) }], ['prioridade 1', { title: 'p1', priority: 1 }], ['prioridade 5', { title: 'p5', priority: 5 }]] as [string, object][]) {
  test(`aceita ${name} (limite válido)`, async ({ request }) => {
    expect((await create(request, body)).status()).toBe(201);
  });
}

test('JSON malformado devolve 400, não 500', async ({ request }) => {
  const res = await request.post('/tasks', { headers: { 'content-type': 'application/json' }, data: '{"title": ' });
  expect(res.status()).toBe(400);
});

test('título duplicado (sem diferenciar maiúsculas) devolve 409', async ({ request }) => {
  await create(request, { title: 'Revisar PR' });
  const dup = await create(request, { title: 'revisar pr' });
  expect(dup.status()).toBe(409);
});

test('concorrência otimista: If-Match ausente, errado e correto', async ({ request }) => {
  const { id } = await (await create(request, { title: 'versionada' })).json();
  expect((await request.patch(`/tasks/${id}`, { data: { done: true } })).status()).toBe(428);
  expect((await request.patch(`/tasks/${id}`, { headers: { 'if-match': '7' }, data: { done: true } })).status()).toBe(409);
  expect((await request.patch(`/tasks/${id}`, { headers: { 'if-match': '1' }, data: { done: true } })).status()).toBe(200);
  // O mesmo If-Match de novo agora está velho: a segunda escrita não pode passar por cima.
  expect((await request.patch(`/tasks/${id}`, { headers: { 'if-match': '1' }, data: { done: false } })).status()).toBe(409);
});

test('atualização inválida não altera o recurso nem a versão', async ({ request }) => {
  const { id } = await (await create(request, { title: 'intacta', priority: 4 })).json();
  const bad = await request.patch(`/tasks/${id}`, { headers: { 'if-match': '1' }, data: { priority: 99 } });
  expect(bad.status()).toBe(400);
  expect(await (await request.get(`/tasks/${id}`)).json()).toMatchObject({ priority: 4, version: 1 });
});

test('renomear para um título que já existe devolve 409', async ({ request }) => {
  await create(request, { title: 'um' });
  const { id } = await (await create(request, { title: 'dois' })).json();
  const res = await request.patch(`/tasks/${id}`, { headers: { 'if-match': '1' }, data: { title: 'UM' } });
  expect(res.status()).toBe(409);
});

test('ids inválidos: 400 para formato, 404 para inexistente', async ({ request }) => {
  for (const bad of ['abc', '0', '-1', '1.5']) {
    expect((await request.get(`/tasks/${bad}`)).status(), bad).toBe(400);
  }
  expect((await request.get('/tasks/9999')).status()).toBe(404);
});

test('listagem: filtro, paginação e total consistentes', async ({ request }) => {
  for (let i = 1; i <= 5; i += 1) await create(request, { title: `tarefa ${i}` });
  const first = await (await request.get('/tasks?limit=2&offset=0')).json();
  const last = await (await request.get('/tasks?limit=2&offset=4')).json();
  expect(first.total).toBe(5);
  expect(first.items).toHaveLength(2);
  expect(last.items).toHaveLength(1);
  expect(new Set([...first.items, ...last.items].map((t: { id: number }) => t.id)).size).toBe(3);

  await request.patch('/tasks/1', { headers: { 'if-match': '1' }, data: { done: true } });
  const done = await (await request.get('/tasks?done=true')).json();
  expect(done).toMatchObject({ total: 1 });
  expect(done.items[0]).toMatchObject({ id: 1, done: true });
});

for (const query of ['limit=0', 'limit=51', 'limit=abc', 'offset=-1']) {
  test(`listagem rejeita ${query}`, async ({ request }) => {
    expect((await request.get(`/tasks?${query}`)).status()).toBe(400);
  });
}
