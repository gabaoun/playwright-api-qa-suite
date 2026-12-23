# Plano de testes (resumo)

## Escopo

1. **API de tarefas local** (`sut/server.mjs`): contrato, validação, estado e concorrência.
2. **Site de portfólio**: rotas, SEO (`noindex`), isolamento entre frentes, 404.
3. **API pública do Aether**: saúde, lista de rotas do OpenAPI, página de demo, validação de entrada e contrato de erro. Sem perguntas ao LLM (limite de 10 por minuto e cota gratuita), então a qualidade das respostas fica de fora.

Fora de escopo: carga, acessibilidade, segurança, navegadores além do Chromium.

## Técnicas

| Técnica | Onde |
|---|---|
| Análise de valor-limite e classes de equivalência | título 0/1/80/81 caracteres, prioridade 0/1/5/6, `limit` 0/1/50/51 |
| Teste com estado (criar, ler, atualizar, apagar, reler) | `tasks-api.spec.ts`, ciclo completo |
| Concorrência otimista | `If-Match` ausente (428), velho (409), correto (200) |
| Teste de contrato de erro | status e campo `field` apontado |
| Regressão de contrato | o OpenAPI do Aether lista exatamente as rotas esperadas |
| Validação negativa de isolamento | `/qa` não linka outras frentes, nem por URL absoluta |

## Critérios

- **Entrada:** serviço no ar (a API local sobe via `webServer` do Playwright).
- **Saída:** todos os testes verdes; falha em qualquer um bloqueia o merge no CI.

## Riscos conhecidos

- Testes do site e do Aether dependem de serviços externos e do cold start do Render.
- A API local é um alvo escrito para o estudo; não substitui experiência com um sistema real.
