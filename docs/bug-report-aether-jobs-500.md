# BUG: GET /jobs/{id} devolve 500 para id malformado

> **Registro histórico.** O Project Aether removeu depois a fila de ingestão e as rotas `/jobs`. Os passos abaixo não se reproduzem na versão atual, e o teste de regressão e a requisição Postman citados foram removidos junto.

- **Projeto:** Project Aether (API pública)
- **Status:** corrigido (commit 355d9ee no Aether, teste de regressão em `tests/test_api.py`)
- **Severidade:** média. Não vaza dados, mas um erro do cliente aparece como falha do servidor e polui alertas e métricas.

## Passos para reproduzir

1. `GET {baseUrl}/jobs/not-a-uuid`

## Resultado esperado

Resposta 4xx (422 do FastAPI) com o campo `detail` apontando o parâmetro inválido.

## Resultado obtido (antes da correção)

`500 Internal Server Error`. A rota passava o texto direto à consulta, que esperava um UUID.

## Causa

O parâmetro de rota era tipado como `str`. A validação acontecia só dentro da consulta ao banco, onde o erro de conversão virava exceção não tratada.

## Correção

Tipar o parâmetro como `uuid.UUID`, deixando o FastAPI rejeitar o formato antes da consulta, e cobrir com um teste de regressão.

## Verificação

A requisição Postman `GET /jobs/{id} with malformed id is rejected` confirma 4xx e nunca 5xx.
