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

-- Só usuários logados leem e escrevem. Desligue o cadastro público
-- (Authentication > Providers > Email > "Allow new users to sign up" = off)
-- e crie só as duas contas do casal em Authentication > Users.
create policy "logados leem logs" on public.logs for select to authenticated using (true);
create policy "logados escrevem logs" on public.logs for insert to authenticated with check (true);
create policy "logados atualizam logs" on public.logs for update to authenticated using (true) with check (true);

create policy "logados leem cfg" on public.cfg for select to authenticated using (true);
create policy "logados escrevem cfg" on public.cfg for insert to authenticated with check (true);
create policy "logados atualizam cfg" on public.cfg for update to authenticated using (true) with check (true);

-- Tempo real: um vê o progresso do outro durante o treino.
alter publication supabase_realtime add table public.logs;
alter publication supabase_realtime add table public.cfg;

-- Vídeos próprios dos exercícios (tocam dentro do app).
insert into storage.buckets (id, name, public) values ('videos', 'videos', true)
on conflict (id) do nothing;
create policy "logados sobem videos" on storage.objects for insert to authenticated with check (bucket_id = 'videos');
create policy "logados apagam videos" on storage.objects for delete to authenticated using (bucket_id = 'videos');
