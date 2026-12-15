---
name: novo-backend
description: Cria um novo recurso no backend NestJS + Prisma do projeto Trinus Migração (model, SQL de migration, DTOs, service, controller, module). Use quando o usuário pedir para criar ou ampliar backend, módulo, recurso, endpoint, tabela, importação de Excel ou etapa de fluxo de migração UAU/Sienge, por exemplo "vamos criar o back de contas a receber com os campos...". Não cria telas; para isso use novo-frontend.
argument-hint: "<nome do recurso> com os campos: campo (tipo, obrigatório?), ..."
---

# Novo recurso no backend

Pedido: $ARGUMENTS

Responda em português. Crie só o que foi pedido, só em `backend/`. Não mexa no frontend, não corrija código alheio ao pedido (aponte no resumo) e não faça commit sem pedido.

## Contexto

O sistema migra dados entre ERPs, sempre gravando no destino pelas APIs deles. Destinos: UAU e Sienge. Origens: UAU, Sienge ou Excel. Toda combinação origem → destino é possível, inclusive Sienge → Sienge e UAU → UAU. Cada destino tem suas particularidades, tratadas como etapas de um fluxo:

`origem → lote → staging (dado bruto em Json) → validação/aprovação → tabela oficial → envio ao destino`

O que existe no código hoje: extração de contas a pagar (UAU por consulta geral, Sienge por `/bills`), staging, aprovação por registro e tabela oficial. O **envio ao destino ainda não existe neste repositório**. Confira o código atual antes de confiar neste parágrafo.

## 1. Entender o pedido

Leia `backend/prisma/schema.prisma`, `backend/src/app.module.ts` e o módulo mais parecido:

| Tipo de pedido | Referência |
|---|---|
| Cadastro simples (CRUD) | `src/contas-pagar/` e [modelos.md](modelos.md) |
| Lista com busca e paginação | `findAll` de `src/api-integrations/api-integrations.service.ts` |
| Etapa de fluxo (extração, staging, aprovação, envio) | `src/extracao/` e [fluxo-migracao.md](fluxo-migracao.md) |
| Importação de Excel | `syncSiengeExcel` em `src/dashboard-licencas/` e [fluxo-migracao.md](fluxo-migracao.md) |

Pergunte somente o que muda o resultado e não dá para deduzir: campos ausentes, origem/destino de um fluxo, endpoint ou payload do ERP. Para o resto use os padrões abaixo e declare a escolha no resumo.

| Campo pedido | Prisma | DTO |
|---|---|---|
| texto | `String` | `@IsString()` |
| dinheiro | `Decimal @db.Decimal(15, 2)` | `@IsNumber({ maxDecimalPlaces: 2 })` |
| inteiro | `Int` | `@IsInt()` |
| data | `DateTime` | `@IsDateString()` (string) |
| sim/não | `Boolean @default(...)` | `@IsBoolean()` |
| lista fechada | `String` | `@IsIn([...])` |
| dado bruto do ERP | `Json` | `@IsObject()` |
| CPF/CNPJ, códigos de ERP | `String` (preserva zeros à esquerda) | `@IsString()` |

Sem indicação, o campo é obrigatório. Todo model novo tem `id Int @id @default(autoincrement())`, `createdAt` e `updatedAt`.

## 2. Criar

Arquivos em `backend/src/<nome-kebab>/`, a partir de [modelos.md](modelos.md):

```
<nome>.module.ts   <nome>.controller.ts   <nome>.service.ts
dto/create-<nome>.dto.ts   dto/update-<nome>.dto.ts   dto/query-<nome>.dto.ts (se houver lista paginada)
```

Depois acrescente o model no `schema.prisma` e registre o module em `src/app.module.ts`.

Nomes de domínio em português sem acento (`ContaReceber`, `contas-receber`, `dataVencimento`); métodos padrão em inglês (`create`, `findAll`, `findOne`, `update`, `remove`); mensagens ao usuário em português.

Regras que evitam erros já vistos neste projeto:

- **Autenticação:** todo controller usa `@UseGuards(JwtAuthGuard, RolesGuard)`, e o module importa `AuthModule` e `DatabaseModule`. Há controllers antigos sem guard; não os copie.
- **Perfis:** leitura para qualquer usuário logado. Criar, editar, excluir, importar e enviar levam `@Roles('ADMIN')`, conforme `src/auth/user-role.ts`, salvo pedido diferente.
- **Body sempre com classe DTO.** O `ValidationPipe` global usa `whitelist` e `forbidNonWhitelisted`: campo fora do DTO devolve 400, e tipo inline não valida nada.
- **Sem valor inicial em propriedade de DTO** (`origem = 'MANUAL'`). O `PartialType` herda esse valor e todo PATCH sobrescreve o campo. Ponha o padrão no service ou no Prisma.
- **Decimal vira string no JSON.** Converta com `Number()` em todo retorno, inclusive create e update.
- **Datas** chegam como `YYYY-MM-DD` e são gravadas em UTC com `new Date(valor)`.
- **Ids** com `@Param('id', ParseIntPipe)`.
- **Erros** com exceções do Nest (`NotFoundException`, `ConflictException`, `BadRequestException`); `throw new Error` vira 500 sem mensagem útil. Log com `Logger`, nunca `console.log`.
- **Segredos:** senha e token de ERP só cifrados com `CryptoService`, nunca em log, resposta ou valor padrão no código.
- **SQL bruto** só parametrizado (`$queryRaw` com template). Não concatene valores.

## 3. Banco de dados

**O `backend/.env` aponta para o mesmo banco do `docker-compose.yml` de produção.** Portanto:

- Nunca rode `migrate dev`, `migrate reset`, `db push` ou `db execute`. O schema pode estar à frente das migrations, e nesse caso `migrate dev` propõe apagar o banco.
- Nunca aplique migration por conta própria. Gere o SQL, mostre e deixe a aplicação para o usuário ou para quando ele confirmar.
- Os comandos abaixo não conectam em banco nenhum. Rode-os da **raiz do repositório**, com o Prisma 7 de lá: o CLI 8 RC que pode estar em `backend/node_modules` não tem `generate` nem `migrate`.

Antes de editar o schema, copie-o para a pasta temporária. Depois de editar:

```bash
P=node_modules/prisma/build/index.js
C=.claude/skills/novo-backend/prisma-offline.config.mjs
node $P validate --config $C --schema backend/prisma/schema.prisma
node $P migrate diff --config $C --from-schema <copia-anterior> --to-schema backend/prisma/schema.prisma --script
node $P generate --config $C --schema backend/prisma/schema.prisma
```

Salve o SQL em `backend/prisma/migrations/<AAAAMMDDHHMMSS>_<descricao>/migration.sql` com timestamp maior que o da última pasta. Confira que só contém o recurso novo; se aparecer `DROP` ou alteração em outra tabela, pare e avise.

## 4. Verificar

Em `backend/`:

```bash
npx tsc --noEmit --incremental false -p tsconfig.build.json
npx oxlint src/<nome-kebab>
```

O typecheck precisa passar sem erros. Não suba a aplicação para testar sem avisar: ela conecta no banco real e grava usuários na inicialização.

## 5. Entregar

Resumo curto com:

1. Arquivos criados e alterados.
2. Contrato para o front: rota, método, perfil exigido, campos (tipo, obrigatório) e formato da resposta, em tabela.
3. SQL da migration e o aviso de que **ainda não foi aplicada**.
4. Padrões assumidos e o que não foi testado.

Termine lembrando que a tela pode ser criada com `/novo-frontend <nome>`. Não a crie agora.
