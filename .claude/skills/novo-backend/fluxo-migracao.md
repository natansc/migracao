# Recursos que fazem parte do fluxo de migração

Leia junto com `backend/src/extracao/`. Implemente apenas as etapas pedidas.

## Antes de codificar, defina

- Domínio (contas a receber, clientes...), origem e destino.
- Integração de origem e de destino, cada uma com seu `apiIntegrationId`. Em Sienge → Sienge ou UAU → UAU são dois cadastros do mesmo ERP, então **nunca escolha a integração pelo nome**. O código atual do Sienge faz isso (`findFirst` por nome) e não serve de modelo.
- Endpoint, payload e resposta do ERP. Se o usuário não passou e o código não tem, peça a documentação ou um exemplo. Não invente endpoint nem nome de campo.
- O que identifica o registro na origem, para não duplicar em nova execução.

## Etapas

1. **Lote:** `LoteExtracao` com status `PENDENTE` → `AGUARDANDO_ANALISE` ou `ERRO`. Crie antes de extrair e marque `ERRO` no `catch`, relançando a exceção.
2. **Staging:** uma tabela por domínio (`<Dominio>Staging`), com `origem`, `dadosBrutos Json`, `status` e relação com o lote em `onDelete: Cascade`. `ContaPagarStaging` é só de contas a pagar. Grave a linha original sem alterar.
3. **Aprovação:** converte `dadosBrutos` para a tabela oficial, em `$transaction` com a mudança de status. Não aprove de novo um registro já `APROVADO`. Campo essencial ausente é erro para o usuário; não preencha com data de hoje, zero ou nome fictício.
4. **Oficial:** formato neutro, com `origem`, `chaveOrigem` e `detalhesOrigem Json?`.
5. **Envio:** grave por registro o status, o id devolvido pelo destino e a mensagem de erro. Uma falha não derruba o lote, e reenviar não duplica o que já foi.

`LoteExtracao` não guarda domínio nem destino, e `GET /extracao/lotes` devolve todos. Ao criar o segundo domínio, proponha ao usuário um campo para separá-los antes de alterar a tabela.

## Particularidades por ERP

Conversão de campos de cada ERP fica em função ou classe própria, não em `if` espalhado pelo service. O acesso HTTP fica em `src/extracao/integrations/`, implementando ou ampliando `ErpIntegration`.

| | UAU | Sienge |
|---|---|---|
| Autenticação | POST `/api/v1.0/Autenticador/AutenticarUsuario`, depois `Authorization` com o token puro | Basic Auth (usuário:senha) |
| Cabeçalho extra | `X-INTEGRATION-Authorization` com o token de integração | não há |
| Leitura usada hoje | POST `/api/v1.0/RotinasGerais/ExecutarConsultaGeral`, `Parameters` como lista `[chave, valor, ...]` | GET `{host}/bills`, dados em `results` |
| Configuração | `configuracaoExtracao` (`idConsulta`, `parametros`) | período fixo no código; em recurso novo, receba por parâmetro |

A extração atual do Sienge lê só a primeira página (`limit: 200`). Em extração nova, percorra todas as páginas conforme a documentação do endpoint.

## Origem Excel

- `@UseInterceptors(FileInterceptor('file'))` e `XLSX.read(file.buffer, { type: 'buffer', cellDates: true })`.
- Limite o tamanho no interceptor e recuse arquivo ausente, aba inexistente ou cabeçalho diferente com `BadRequestException`.
- Localize colunas pelo nome do cabeçalho, não pela posição. Peça ao usuário o modelo da planilha.
- Informe linha e motivo de cada registro inválido; não descarte em silêncio.
- Entra no mesmo fluxo: lote com `origem: 'EXCEL'` e depois staging.
