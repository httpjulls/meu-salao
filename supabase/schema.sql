-- =====================================================================
-- Meu Salão: banco de dados na nuvem (Supabase)
-- Cole este arquivo inteiro no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo quando o app for atualizado: ele não apaga dados.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Dados privados de cada salão (sincronizados entre os aparelhos)
-- ---------------------------------------------------------------------
create table if not exists public.saloes (
  owner_id   uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados      jsonb not null,
  versao     bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.saloes enable row level security;

drop policy if exists "saloes: só a dona" on public.saloes;
create policy "saloes: só a dona" on public.saloes
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 2. Catálogo público (o que aparece em meusalao.app/<link>)
--    Só tem o que a dona escolheu mostrar. Nada de clientes ou valores
--    recebidos: "ocupados" guarda só os horários já tomados, sem nomes.
-- ---------------------------------------------------------------------
create table if not exists public.catalogos (
  owner_id   uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  slug       text not null unique
             check (slug ~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$'
                    and slug not in ('app', 'api', 'admin', 'entrar', 'login', 'conta', 'assets', 'catalogo', 'meusalao', 'meu-salao')),
  publicado  boolean not null default false,
  dados      jsonb not null default '{}'::jsonb,
  ocupados   jsonb not null default '[]'::jsonb, -- [{"d":"2026-12-15","i":540,"f":600}] em minutos do dia
  updated_at timestamptz not null default now()
);

alter table public.catalogos enable row level security;

drop policy if exists "catalogos: todos veem os publicados" on public.catalogos;
create policy "catalogos: todos veem os publicados" on public.catalogos
  for select to anon, authenticated
  using (publicado or owner_id = (select auth.uid()));

drop policy if exists "catalogos: dona cria" on public.catalogos;
create policy "catalogos: dona cria" on public.catalogos
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "catalogos: dona edita" on public.catalogos;
create policy "catalogos: dona edita" on public.catalogos
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "catalogos: dona apaga" on public.catalogos;
create policy "catalogos: dona apaga" on public.catalogos
  for delete to authenticated using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Pedidos de horário feitos pelo catálogo
--    A cliente não escreve direto na tabela: ela chama a função
--    fazer_pedido, que confere serviço, preço, horário e limites.
-- ---------------------------------------------------------------------
create table if not exists public.pedidos (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.catalogos (owner_id) on delete cascade,
  nome        text not null check (char_length(nome) between 2 and 80),
  telefone    text not null check (telefone ~ '^[0-9]{10,13}$'),
  servicos    jsonb not null, -- [{"id","name","price","durationMin"}] copiados do catálogo
  data        date not null,
  inicio      int not null check (inicio between 0 and 1439),   -- minutos do dia
  duracao     int not null check (duracao between 5 and 720),
  observacao  text not null default '' check (char_length(observacao) <= 300),
  status      text not null default 'pendente' check (status in ('pendente', 'aceito', 'recusado')),
  created_at  timestamptz not null default now()
);

create index if not exists pedidos_owner_status on public.pedidos (owner_id, status, data);
create index if not exists pedidos_telefone_recentes on public.pedidos (owner_id, telefone, created_at);

alter table public.pedidos enable row level security;

drop policy if exists "pedidos: dona vê" on public.pedidos;
create policy "pedidos: dona vê" on public.pedidos
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "pedidos: dona responde" on public.pedidos;
create policy "pedidos: dona responde" on public.pedidos
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "pedidos: dona apaga" on public.pedidos;
create policy "pedidos: dona apaga" on public.pedidos
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Acesso pela API (as regras acima continuam valendo linha a linha)
grant select, insert, update, delete on public.saloes to authenticated;
grant select on public.catalogos to anon, authenticated;
grant insert, update, delete on public.catalogos to authenticated;
grant select, update, delete on public.pedidos to authenticated;
revoke insert on public.pedidos from anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Funções públicas usadas pela página do catálogo
-- ---------------------------------------------------------------------

-- Horários tomados de um catálogo: agenda do salão + pedidos ainda sem resposta.
create or replace function public.horarios_ocupados(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(c.ocupados, '[]'::jsonb) || coalesce((
      select jsonb_agg(jsonb_build_object('d', p.data, 'i', p.inicio, 'f', p.inicio + p.duracao))
      from public.pedidos p
      where p.owner_id = c.owner_id and p.status = 'pendente' and p.data >= current_date
    ), '[]'::jsonb)
  from public.catalogos c
  where c.slug = p_slug and c.publicado;
$$;

-- Cria um pedido de horário. Retorna o id do pedido.
create or replace function public.fazer_pedido(
  p_slug        text,
  p_nome        text,
  p_telefone    text,
  p_servicos    text[],
  p_data        date,
  p_inicio      int,
  p_observacao  text default ''
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cat       public.catalogos%rowtype;
  tel       text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  itens     jsonb;
  qtd       int;
  dur       int;
  fim       int;
  novo_id   uuid;
  dia_semana int := extract(dow from p_data);
  horario   jsonb;
  antecedencia int;
  hoje_local timestamp;
begin
  -- trava o catálogo até o fim: dois pedidos ao mesmo tempo não pegam o mesmo horário
  select * into cat from public.catalogos where slug = p_slug and publicado for update;
  if not found then
    raise exception 'catalogo_indisponivel' using errcode = 'P0001';
  end if;
  if coalesce((cat.dados ->> 'aceitaPedidos')::boolean, true) = false then
    raise exception 'pedidos_desligados' using errcode = 'P0001';
  end if;

  if char_length(btrim(coalesce(p_nome, ''))) < 2 then
    raise exception 'nome_invalido' using errcode = 'P0001';
  end if;
  if tel !~ '^[0-9]{10,13}$' then
    raise exception 'telefone_invalido' using errcode = 'P0001';
  end if;
  if p_servicos is null or cardinality(p_servicos) = 0 or cardinality(p_servicos) > 6 then
    raise exception 'servicos_invalidos' using errcode = 'P0001';
  end if;

  -- serviços, preços e duração vêm do catálogo, não do que a página mandou
  select jsonb_agg(s), count(*), coalesce(sum((s ->> 'durationMin')::int), 0)
    into itens, qtd, dur
  from jsonb_array_elements(coalesce(cat.dados -> 'servicos', '[]'::jsonb)) s
  where s ->> 'id' = any (p_servicos);
  if qtd is distinct from cardinality(p_servicos) or dur <= 0 then
    raise exception 'servicos_invalidos' using errcode = 'P0001';
  end if;

  -- dia e horário dentro do expediente
  hoje_local := now() at time zone coalesce(cat.dados ->> 'fuso', 'America/Sao_Paulo');
  antecedencia := coalesce((cat.dados ->> 'antecedenciaHoras')::int, 2);
  if p_data > (hoje_local::date + coalesce((cat.dados ->> 'diasAbertos')::int, 30)) then
    raise exception 'data_invalida' using errcode = 'P0001';
  end if;
  if (p_data + make_interval(mins => p_inicio)) < hoje_local + make_interval(hours => antecedencia) then
    raise exception 'horario_passou' using errcode = 'P0001';
  end if;
  horario := cat.dados -> 'horarios' -> dia_semana;
  if horario is null or jsonb_typeof(horario) <> 'object' or not coalesce((horario ->> 'aberto')::boolean, false) then
    raise exception 'dia_fechado' using errcode = 'P0001';
  end if;
  fim := p_inicio + dur;
  if p_inicio < (horario ->> 'inicio')::int or fim > (horario ->> 'fim')::int then
    raise exception 'fora_do_expediente' using errcode = 'P0001';
  end if;

  -- não pode bater com outro horário
  if exists (
    select 1 from jsonb_array_elements(public.horarios_ocupados(p_slug)) o
    where (o ->> 'd')::date = p_data and (o ->> 'i')::int < fim and (o ->> 'f')::int > p_inicio
  ) then
    raise exception 'horario_ocupado' using errcode = 'P0001';
  end if;

  -- limites contra abuso
  if (select count(*) from public.pedidos
      where owner_id = cat.owner_id and telefone = tel and status = 'pendente') >= 3 then
    raise exception 'muitos_pedidos' using errcode = 'P0001';
  end if;
  if (select count(*) from public.pedidos
      where owner_id = cat.owner_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'muitos_pedidos' using errcode = 'P0001';
  end if;

  insert into public.pedidos (owner_id, nome, telefone, servicos, data, inicio, duracao, observacao)
  values (cat.owner_id, left(btrim(p_nome), 80), tel, itens, p_data, p_inicio, dur, left(coalesce(p_observacao, ''), 300))
  returning id into novo_id;
  return novo_id;
end;
$$;

revoke all on function public.horarios_ocupados(text) from public;
revoke all on function public.fazer_pedido(text, text, text, text[], date, int, text) from public;
grant execute on function public.horarios_ocupados(text) to anon, authenticated;
grant execute on function public.fazer_pedido(text, text, text, text[], date, int, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Fotos do catálogo (logo, capa e galeria)
--    Pasta própria por dona: catalogo/<id da dona>/arquivo.webp
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "catalogo: dona envia fotos" on storage.objects;
create policy "catalogo: dona envia fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'catalogo' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "catalogo: dona troca fotos" on storage.objects;
create policy "catalogo: dona troca fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'catalogo' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "catalogo: dona apaga fotos" on storage.objects;
create policy "catalogo: dona apaga fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'catalogo' and (storage.foldername(name))[1] = (select auth.uid())::text);
