---
name: novo-frontend
description: Cria a tela do frontend Next.js do projeto Trinus Migração para um backend que já existe (tipos, cliente de API, página e item de menu), seguindo o layout, as cores e os formatos das telas atuais. Use quando o usuário pedir para criar front, tela, página, formulário ou listagem de um recurso, normalmente depois de novo-backend, por exemplo "agora cria o front de contas a receber". Não altera o backend.
argument-hint: "<nome do recurso> + regras da tela (colunas, filtros, abas, permissões...)"
---

# Nova tela no frontend

Pedido e regras do usuário: $ARGUMENTS

Responda em português. Crie só o que foi pedido, só em `frontend/`. As regras passadas pelo usuário nesta chamada valem mais que os padrões desta skill. Não refatore telas existentes e não faça commit sem pedido.

## 1. Levantar o contrato

O código do backend é a fonte da verdade, não a memória da conversa. Leia em `backend/src/<recurso>/` o controller, os DTOs e o service e anote:

- rotas, métodos e `@Roles`;
- campos, tipos, obrigatoriedade e mensagens de validação;
- formato da lista: array puro (`contas-pagar`) ou paginado `{ data, total, page, limit, totalPages }` (`api-integrations`).

Se o backend não existir ou faltar uma rota necessária, pare e avise (`/novo-backend`). Não simule dados nem crie botão sem função.

Pergunte apenas o que muda a tela e não dá para deduzir. Sem instrução contrária: a lista mostra os campos principais e o formulário mostra todos os editáveis.

## 2. Ler as referências

- [referencia-visual.md](referencia-visual.md): cores, classes e trechos prontos.
- A tela atual mais próxima:

| Tela pedida | Referência em `frontend/src/app/(app)/` |
|---|---|
| Lista + modal de cadastro + exclusão | `apis/page.tsx` (modelo principal) |
| Abas, lotes, staging, tabela dinâmica | `contas-pagar/page.tsx` |
| Indicadores, gráficos, período, upload | `dashboard-licencas/page.tsx` |

Copie o visual dessas telas, mas a comunicação com a API segue a seção 3.

O Next instalado é recente e tem mudanças incompatíveis. Antes de usar uma API do Next que não apareça no projeto, consulte `frontend/node_modules/next/dist/docs/` (exigência de `frontend/AGENTS.md`).

## 3. Criar

```
src/types/<recurso>.ts          tipos da entidade e do payload
src/lib/api/<recurso>.ts        objeto <recurso>Api usando fetchClient
src/app/(app)/<rota>/page.tsx   tela, "use client"
src/app/(app)/layout.tsx        item no menu (sections)
```

```ts
import type { PaginatedResponse } from '@/types/api-integration';
import type { CentroCusto, CentroCustoPayload } from '@/types/centro-custo';
import { fetchClient } from './api-integrations';

export const centrosCustoApi = {
  list: (params: { page?: number; limit?: number; search?: string }) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', String(params.page));
    if (params.limit) query.append('limit', String(params.limit));
    if (params.search) query.append('search', params.search);
    return fetchClient<PaginatedResponse<CentroCusto>>(`/centros-custo?${query.toString()}`);
  },
  create: (data: CentroCustoPayload) =>
    fetchClient<CentroCusto>('/centros-custo', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<CentroCustoPayload>) =>
    fetchClient<CentroCusto>(`/centros-custo/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: number) =>
    fetchClient<{ message: string }>(`/centros-custo/${id}`, { method: 'DELETE' }),
};
```

Regras:

- **Sempre `fetchClient`.** Ele envia o token, trata 401 e servidor fora do ar e aceita `FormData`. Não repita `API_BASE_URL` e `authHeaders` das telas antigas.
- **O build gera um site estático** (`output: 'export'`). Nada de Server Actions, route handlers dinâmicos, `cookies()`, proxy ou rota `[id]`. Detalhe e edição abrem em modal; se precisar de URL própria, use `?id=`, com `useSearchParams` dentro de `<Suspense>`.
- **`localStorage` só em efeito ou evento**, nunca no corpo do componente.
- **Envie só campos do DTO.** Campo extra (`id`, `createdAt`) devolve 400. Campo opcional vazio é omitido; para limpar um valor na edição, confirme que o DTO aceita `null`.
- **Números** de input viram `Number` antes do envio.
- **Permissão:** esconda as ações conforme `tm_role` e os `@Roles` do backend. É só conforto visual; quem protege é o backend.
- **Tipos:** sem `any`. Em `catch`, use `err instanceof Error ? err.message : '...'`. Ignore as mensagens `Sessão expirada` e `Servidor offline`, que o `fetchClient` já trata com redirecionamento.
- **Sem bibliotecas novas** sem perguntar. Ícones são SVG inline, como no `layout.tsx`.

**Menu:** veja antes se o item já existe. Contas a Receber (`/modulos/receber`), Carteira (`/modulos/carteira`) e De-Para (`/admin/depara`) já estão no menu sem página: use a rota que está lá. O item ativo é decidido por `pathname.startsWith(href)`, então evite rota cujo início seja igual ao de outra. Restrinja com `roles` se a tela for só de ADMIN.

## 4. Toda tela precisa ter

- Título, subtítulo e ação principal no cabeçalho.
- Estados de carregando, erro com "Tentar novamente" e lista vazia.
- Toast de sucesso e erro, e erro de validação dentro do modal.
- Botões desabilitados e com texto de progresso enquanto salvam.
- Confirmação em modal antes de excluir, não `window.confirm`.
- Paginação quando a API pagina. O limite padrão é 10, e sem controles o resto some.
- Busca com espera de 300 ms, voltando à página 1.
- Textos em português; tabela com `overflow-x-auto`; `label` ligado ao input por `htmlFor`.

## 5. Verificar

Em `frontend/`:

```bash
npx tsc --noEmit --incremental false
npx eslint "src/app/(app)/<rota>/page.tsx" src/lib/api/<recurso>.ts src/types/<recurso>.ts
```

Sem erros nos arquivos novos. As telas antigas têm erros de lint conhecidos; não os corrija. Rode `npm run build` se usou recurso novo do Next ou `useSearchParams`.

## 6. Entregar

Resumo curto: arquivos, rota da tela, o que cada perfil vê, escolhas assumidas e o que não foi testado no navegador. Se a migration do backend ainda não foi aplicada, avise que a tela dará erro até lá.

Se o usuário disser que uma regra vale para todas as telas, ofereça registrá-la nesta skill.
