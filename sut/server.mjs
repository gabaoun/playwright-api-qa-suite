// Sistema sob teste: uma API de tarefas em memória, escrita só para esta suíte.
// Existe para exercitar testes COM ESTADO (criar, ler, atualizar, apagar), contrato de erro,
// valores-limite e concorrência otimista, sem depender de um serviço de terceiros.
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 4010);
let tasks = new Map();
let nextId = 1;

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(body === undefined ? undefined : JSON.stringify(body));
};
const fail = (res, status, error, field) => send(res, status, { error, ...(field ? { field } : {}) });

function validate(input, { partial }) {
  const out = {};
  if (!partial || 'title' in input) {
    if (typeof input.title !== 'string' || input.title.trim().length < 1 || input.title.length > 80) {
      return { error: 'title must be a string with 1 to 80 characters', field: 'title' };
    }
    out.title = input.title.trim();
  }
  if ('priority' in input) {
    if (!Number.isInteger(input.priority) || input.priority < 1 || input.priority > 5) {
      return { error: 'priority must be an integer from 1 to 5', field: 'priority' };
    }
    out.priority = input.priority;
  }
  if ('done' in input) {
    if (typeof input.done !== 'boolean') return { error: 'done must be a boolean', field: 'done' };
    out.done = input.done;
  }
  return { value: out };
}

const titleTaken = (title, exceptId) =>
  [...tasks.values()].some((t) => t.id !== exceptId && t.title.toLowerCase() === title.toLowerCase());

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const parts = url.pathname.split('/').filter(Boolean);
  try {
    if (req.method === 'POST' && url.pathname === '/reset') {
      tasks = new Map();
      nextId = 1;
      return send(res, 204);
    }
    if (parts[0] !== 'tasks') return fail(res, 404, 'not found');

    if (parts.length === 1 && req.method === 'POST') {
      const { value, error, field } = validate(await readJson(req), { partial: false });
      if (error) return fail(res, 400, error, field);
      if (titleTaken(value.title)) return fail(res, 409, 'title already exists', 'title');
      const task = { id: nextId++, title: value.title, priority: value.priority ?? 3, done: false, version: 1 };
      tasks.set(task.id, task);
      return send(res, 201, task);
    }
    if (parts.length === 1 && req.method === 'GET') {
      const limit = Number(url.searchParams.get('limit') ?? 10);
      const offset = Number(url.searchParams.get('offset') ?? 0);
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) return fail(res, 400, 'limit must be 1 to 50', 'limit');
      if (!Number.isInteger(offset) || offset < 0) return fail(res, 400, 'offset must be >= 0', 'offset');
      let items = [...tasks.values()];
      const done = url.searchParams.get('done');
      if (done !== null) items = items.filter((t) => String(t.done) === done);
      return send(res, 200, { total: items.length, items: items.slice(offset, offset + limit) });
    }
    if (parts.length === 2) {
      const id = Number(parts[1]);
      if (!Number.isInteger(id) || id < 1) return fail(res, 400, 'id must be a positive integer', 'id');
      const task = tasks.get(id);
      if (!task) return fail(res, 404, 'task not found');
      if (req.method === 'GET') return send(res, 200, task);
      if (req.method === 'DELETE') {
        tasks.delete(id);
        return send(res, 204);
      }
      if (req.method === 'PATCH') {
        const ifMatch = req.headers['if-match'];
        if (!ifMatch) return fail(res, 428, 'If-Match header with the current version is required');
        if (Number(ifMatch) !== task.version) return fail(res, 409, 'version conflict');
        const { value, error, field } = validate(await readJson(req), { partial: true });
        if (error) return fail(res, 400, error, field);
        if (value.title && titleTaken(value.title, id)) return fail(res, 409, 'title already exists', 'title');
        const updated = { ...task, ...value, version: task.version + 1 };
        tasks.set(id, updated);
        return send(res, 200, updated);
      }
    }
    return fail(res, 405, 'method not allowed');
  } catch (e) {
    if (e instanceof SyntaxError) return fail(res, 400, 'invalid JSON body');
    return fail(res, 500, 'internal error');
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`SUT listening on ${PORT}`));
