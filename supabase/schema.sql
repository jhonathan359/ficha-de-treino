-- Rode no SQL Editor do Supabase.
-- Duas tabelas: logs (cada treino de cada pessoa e o treino em andamento) e cfg (semana, fichas de cada um, vídeos).
-- Nada é apagado de verdade: treino apagado vira {id, del:true} (o outro aparelho fica sabendo).

create table if not exists public.logs (
  id text primary key,
  profile text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.cfg (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.logs enable row level security;
alter table public.cfg enable row level security;

-- Quem pode usar: só os e-mails do casal. A anon key é pública (fica no config.js), então
-- "estar logado" não basta: sem esta lista, qualquer um que criasse conta leria e apagaria os treinos.
-- TROQUE os dois e-mails abaixo pelos de vocês (os mesmos do config.js).
create table if not exists public.casal (email text primary key);
alter table public.casal enable row level security;
insert into public.casal (email) values ('ele@exemplo.com'), ('ela@exemplo.com') on conflict do nothing;

create or replace function public.do_casal() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.casal where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;

-- Desligue também o cadastro público (Authentication > Providers > Email > "Allow new users to sign up" = off)
-- e crie só as duas contas em Authentication > Users.
create policy "casal le logs" on public.logs for select to authenticated using (public.do_casal());
create policy "casal escreve logs" on public.logs for insert to authenticated with check (public.do_casal());
create policy "casal atualiza logs" on public.logs for update to authenticated using (public.do_casal()) with check (public.do_casal());

create policy "casal le cfg" on public.cfg for select to authenticated using (public.do_casal());
create policy "casal escreve cfg" on public.cfg for insert to authenticated with check (public.do_casal());
create policy "casal atualiza cfg" on public.cfg for update to authenticated using (public.do_casal()) with check (public.do_casal());

-- Tempo real: um vê o progresso do outro durante o treino.
alter publication supabase_realtime add table public.logs;
alter publication supabase_realtime add table public.cfg;

-- Vídeos próprios dos exercícios (tocam dentro do app).
insert into storage.buckets (id, name, public) values ('videos', 'videos', true)
on conflict (id) do nothing;
create policy "casal sobe videos" on storage.objects for insert to authenticated with check (bucket_id = 'videos' and public.do_casal());
create policy "casal apaga videos" on storage.objects for delete to authenticated using (bucket_id = 'videos' and public.do_casal());
