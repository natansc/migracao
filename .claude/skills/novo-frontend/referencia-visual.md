# Referência visual

Extraída das telas atuais. Tailwind 4, tema claro, fonte Plus Jakarta Sans. As telas usam as cores em hexadecimal direto na classe; mantenha assim.

## Cores

| Uso | Cor |
|---|---|
| Primária / hover | `#1A6EE8` / `#1656C0` |
| Texto / secundário / apagado | `#191A1C` / `#6B7280` / `#9A9B9E` |
| Borda / fundo de cabeçalho e rodapé | `#E2E4E7` / `#F9FAFB` |
| Hover neutro | `#F0F4F8` |
| Erro / hover | `#E53E3E` / `#C53030` |
| Sucesso / alerta / destaque | `#02D95F` / `#D97706` / `#C261FA` |

O layout `(app)` já envolve a página em cartão branco. A tela começa em:

```tsx
<section className="p-6 max-w-7xl mx-auto">
```

Não repita o fundo cinza com `min-h-screen` de `dashboard-licencas`.

## Cabeçalho e botões

```tsx
<div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
  <div>
    <h1 className="text-xl font-bold text-[#191A1C] tracking-tight">Título</h1>
    <p className="text-sm text-[#6B7280] mt-0.5">Subtítulo.</p>
  </div>
  <button className="inline-flex items-center justify-center rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1656C0] disabled:opacity-60">
    + Novo Item
  </button>
</div>
```

- Secundário: `rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]`
- Perigo: `rounded-lg bg-[#E53E3E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C53030]`
- Ação na tabela: `text-sm font-medium text-[#1A6EE8] hover:underline` (excluir: `text-[#E53E3E]`)

## Formulário

```tsx
const inputClass =
  "mt-1.5 w-full rounded-lg border border-[#E2E4E7] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#191A1C] placeholder:text-[#9A9B9E] transition focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20";
const labelClass = "block text-xs font-semibold uppercase tracking-wider text-[#6B7280]";
```

Lista fechada usa `<select>` com `inputClass`, não texto livre. Busca: a mesma classe com `max-w-md` no lugar de `mt-1.5`.

Caixa de erro:

```tsx
<div role="alert" className="rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E] whitespace-pre-line">
```

## Tabela

```tsx
<div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
  <div className="overflow-x-auto">
    <table className="w-full text-left border-collapse">
      <thead>
        <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
          <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Nome</th>
          <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Ações</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E2E4E7]">
        <tr className="transition hover:bg-[#F9FAFB]/60">
          <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">Principal</td>
          <td className="px-5 py-4 text-right space-x-3">...</td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
```

Demais células: `text-sm text-[#6B7280]`. Vazio: `<td colSpan={n} className="px-6 py-12 text-center text-sm text-[#6B7280]">`.

Status: `px-2 py-1 rounded text-xs font-bold` com `bg-green-100 text-green-700` (concluído), `bg-orange-100 text-orange-700` (pendente) ou `bg-red-100 text-red-700` (erro).

Paginação, dentro do cartão, abaixo da tabela:

```tsx
<div className="flex items-center justify-between border-t border-[#E2E4E7] bg-[#F9FAFB] px-5 py-3 text-sm text-[#6B7280]">
  <span>{total} registros · página {page} de {Math.max(totalPages, 1)}</span>
  <div className="flex gap-2">
    <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 font-medium hover:bg-[#F0F4F8] disabled:opacity-50">Anterior</button>
    <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 font-medium hover:bg-[#F0F4F8] disabled:opacity-50">Próxima</button>
  </div>
</div>
```

## Abas

Contêiner `flex border-b border-gray-200 mt-6`. Botão `py-3 px-6 text-sm font-medium border-b-2 transition-colors`, ativo com `border-[#1A6EE8] text-[#1A6EE8]` e inativo com `border-transparent text-gray-500 hover:text-gray-700`.

## Modal e toast

Copie de `apis/page.tsx` os dois modais (cadastro `max-w-lg`, exclusão `max-w-sm`) e o toast (canto superior direito, `z-[100]`, some em 3,5 s). Acrescente `role="dialog"` e `aria-modal="true"`.

As classes `animate-in`, `fade-in` e `zoom-in-95` não têm efeito: o plugin não está instalado. Não as inclua em telas novas.

## Formatos

```ts
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatarData = (valor: string) => new Date(valor).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
const formatarDataHora = (valor: string) => new Date(valor).toLocaleString('pt-BR');
const paraInputDate = (valor: string) => valor.slice(0, 10);
```

Data sem hora (vencimento, emissão) é gravada em UTC. Sem `timeZone: 'UTC'`, aparece um dia antes no Brasil.

## Carga de dados

Este formato atualiza o estado só depois da resposta, o que atende à regra `react-hooks/set-state-in-effect`:

```tsx
const load = useCallback(async () => {
  try {
    const res = await centrosCustoApi.list({ page, search });
    setItems(res.data);
    setTotal(res.total);
    setTotalPages(res.totalPages);
    setError(null);
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Não foi possível carregar os dados.');
  } finally {
    setLoading(false);
  }
}, [page, search]);

useEffect(() => {
  const timer = setTimeout(() => void load(), 300);
  return () => clearTimeout(timer);
}, [load]);
```

Leitura do perfil sem erro de hidratação, como no `layout.tsx`:

```tsx
const isAdmin = useSyncExternalStore(
  () => () => {},
  () => window.localStorage.getItem('tm_role') === 'ADMIN',
  () => false,
);
```

## Gráficos

`recharts` dentro de `ResponsiveContainer`, em contêiner `h-72 w-full`, com as cores da tabela acima e mensagem quando não houver dados.
