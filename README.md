# Playwright API QA suite

Testes de API e ponta a ponta que escrevi contra meus próprios projetos, mais uma suíte com estado contra uma API local.

> **English summary.** API and end-to-end tests I wrote against my own projects: a Playwright suite for my portfolio site, a Postman/Newman collection for a public API, and a stateful Playwright API suite (CRUD, validation, boundary values, optimistic concurrency) against a small local service built for this purpose. Personal portfolio work, not client work.

## O que há aqui

| Pasta | O que é | Como rodar |
|---|---|---|
| `tests/portfolio.spec.ts` | Playwright no site gabrielpenha.vercel.app: rotas, `noindex`, isolamento entre frentes, 404; desktop e mobile | `npm run test:e2e` |
| `tests/tasks-api.spec.ts` | 26 testes com estado contra `sut/server.mjs`: ciclo criar/ler/atualizar/apagar, valores-limite em tabela, erro de contrato (campo apontado), `If-Match`, paginação | `npm run test:e2e` (a API local sobe sozinha) |
| `sut/server.mjs` | O sistema sob teste: API de tarefas em memória, sem dependências, escrita só para esta suíte | `node sut/server.mjs` |
| `postman/` | Coleção Newman com asserções para a API pública do Project Aether (health, contrato de rotas, página de demo, validação de entrada, erros); não faz perguntas ao LLM | `npm run test:api` |
| `docs/` | Plano de testes e um bug report no formato de mercado | |

## Como rodar

```powershell
npm ci
npx playwright install chromium
npm run test:e2e     # 44 testes (9 do site x 2 projetos = 18, mais 26 da API local)
npm run test:api     # requer o Aether público no ar (Render free: o primeiro request pode demorar)
```

## Limites honestos

- A API de tarefas é um alvo que eu mesmo escrevi. Ela serve para mostrar a técnica de teste (estado, limites, concorrência), não para afirmar experiência com um sistema de produção.
- Conferi que a suíte não é vazia por mutação manual: removendo a checagem de versão do servidor, o teste de concorrência falha.
- Os testes do site rodam contra produção ao vivo, então dependem da rede e do estado do deploy. O Postman depende do cold start do Render.
- Não há testes de carga, de acessibilidade nem de segurança.

## Bug encontrado escrevendo estes testes

`GET /jobs/{id}` no Project Aether devolvia 500 para um id malformado. Corrigido com validação de UUID e teste de regressão. A rota foi removida depois, junto com a fila de ingestão, então o relatório fica como registro e a coleção atual não a testa. Detalhes em [`docs/bug-report-aether-jobs-500.md`](docs/bug-report-aether-jobs-500.md) ([English version](docs/bug-report-aether-jobs-500.en.md)).
