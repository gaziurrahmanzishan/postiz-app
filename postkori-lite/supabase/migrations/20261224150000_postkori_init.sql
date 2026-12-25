-- PostKori Lite. Every object is prefixed so it can share a Supabase project with other apps.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault;

create table public.postkori_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.postkori_channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('telegram', 'facebook')),
  external_id text not null,
  name text not null,
  username text,
  secret_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, platform, external_id)
);

create table public.postkori_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  content text not null default '',
  media text[] not null default '{}',
  scheduled_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index postkori_posts_user_time on public.postkori_posts (user_id, scheduled_at);

create table public.postkori_targets (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.postkori_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel_id uuid references public.postkori_channels (id) on delete set null,
  channel_name text not null,
  platform text not null,
  status text not null default 'pending'
    check (status in ('pending', 'publishing', 'published', 'failed')),
  due_at timestamptz not null,
  claimed_at timestamptz,
  attempts int not null default 0,
  published_at timestamptz,
  url text,
  error text
);
create index postkori_targets_post on public.postkori_targets (post_id);
create index postkori_targets_channel on public.postkori_targets (channel_id);
create index postkori_targets_user on public.postkori_targets (user_id);
create index postkori_targets_due on public.postkori_targets (due_at) where status = 'pending';

create function public.postkori_is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.postkori_members where user_id = (select auth.uid()));
$$;

-- Reads go through RLS, every write goes through the functions below
alter table public.postkori_members enable row level security;
alter table public.postkori_channels enable row level security;
alter table public.postkori_posts enable row level security;
alter table public.postkori_targets enable row level security;

revoke all on public.postkori_members, public.postkori_channels,
  public.postkori_posts, public.postkori_targets from anon, authenticated;
grant select on public.postkori_members, public.postkori_posts, public.postkori_targets to authenticated;
grant select (id, user_id, platform, name, username, created_at) on public.postkori_channels to authenticated;

create policy "own membership" on public.postkori_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own channels" on public.postkori_channels for select to authenticated
  using (user_id = (select auth.uid()) and (select public.postkori_is_member()));
create policy "own posts" on public.postkori_posts for select to authenticated
  using (user_id = (select auth.uid()) and (select public.postkori_is_member()));
create policy "own targets" on public.postkori_targets for select to authenticated
  using (user_id = (select auth.uid()) and (select public.postkori_is_member()));

-- Images: private bucket, one folder per user
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('postkori-media', 'postkori-media', false, 5242880, array['image/jpeg', 'image/png']);

create policy "postkori read own media" on storage.objects for select to authenticated
  using (bucket_id = 'postkori-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.postkori_is_member()));
create policy "postkori upload own media" on storage.objects for insert to authenticated
  with check (bucket_id = 'postkori-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.postkori_is_member()));

create function public.postkori_save_post(
  p_id uuid, p_content text, p_media text[], p_scheduled_at timestamptz, p_channels uuid[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := p_id;
begin
  if v_user is null or not public.postkori_is_member() then raise exception 'not_allowed'; end if;
  if p_scheduled_at is null then raise exception 'missing_time'; end if;
  if btrim(coalesce(p_content, '')) = '' and coalesce(cardinality(p_media), 0) = 0 then
    raise exception 'empty_post';
  end if;
  if coalesce(cardinality(p_media), 0) > 10
    or exists (select 1 from unnest(p_media) m where m is null or split_part(m, '/', 1) <> v_user::text) then
    raise exception 'bad_media';
  end if;
  if coalesce(cardinality(p_channels), 0) = 0 or exists (
    select 1 from unnest(p_channels) c where not exists (
      select 1 from public.postkori_channels ch where ch.id = c and ch.user_id = v_user)
  ) then
    raise exception 'bad_channels';
  end if;

  if v_id is null then
    insert into public.postkori_posts (user_id, content, media, scheduled_at)
    values (v_user, coalesce(p_content, ''), coalesce(p_media, '{}'), p_scheduled_at)
    returning id into v_id;
  else
    perform 1 from public.postkori_posts where id = v_id and user_id = v_user for update;
    if not found then raise exception 'not_found'; end if;
    -- locks out the publisher, which skips locked rows
    perform 1 from public.postkori_targets where post_id = v_id for update;
    if exists (select 1 from public.postkori_targets where post_id = v_id and (status <> 'pending' or attempts > 0)) then
      raise exception 'already_sent';
    end if;
    update public.postkori_posts
      set content = coalesce(p_content, ''), media = coalesce(p_media, '{}'), scheduled_at = p_scheduled_at
      where id = v_id;
    delete from public.postkori_targets where post_id = v_id;
  end if;

  insert into public.postkori_targets (post_id, user_id, channel_id, channel_name, platform, due_at)
  select v_id, v_user, id, name, platform, p_scheduled_at
  from public.postkori_channels where id = any (p_channels) and user_id = v_user;
  return v_id;
end $$;

create function public.postkori_delete_post(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.postkori_is_member() then raise exception 'not_allowed'; end if;
  perform 1 from public.postkori_posts where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  perform 1 from public.postkori_targets where post_id = p_id for update;
  if exists (select 1 from public.postkori_targets where post_id = p_id and status = 'publishing') then
    raise exception 'publishing_now';
  end if;
  delete from public.postkori_posts where id = p_id;
end $$;

create function public.postkori_retry_target(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.postkori_is_member() then raise exception 'not_allowed'; end if;
  update public.postkori_targets
    set status = 'pending', due_at = now(), attempts = 0, error = null
    where id = p_id and user_id = auth.uid() and status = 'failed' and channel_id is not null;
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.postkori_delete_channel(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.postkori_is_member() then raise exception 'not_allowed'; end if;
  perform 1 from public.postkori_channels where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  perform 1 from public.postkori_targets where channel_id = p_id for update;
  if exists (select 1 from public.postkori_targets where channel_id = p_id and status = 'publishing') then
    raise exception 'publishing_now';
  end if;
  with gone as (
    delete from public.postkori_targets where channel_id = p_id and status = 'pending' returning post_id, id
  )
  delete from public.postkori_posts p where p.id in (select post_id from gone)
    and not exists (select 1 from public.postkori_targets t
      where t.post_id = p.id and t.id not in (select id from gone));
  delete from public.postkori_channels where id = p_id;
end $$;

create function public.postkori_drop_channel_secret() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.secret_id;
  return old;
end $$;
create trigger postkori_channel_deleted after delete on public.postkori_channels
  for each row execute function public.postkori_drop_channel_secret();

-- Below: only for the edge functions (service_role) and cron

create function public.postkori_member_check(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.postkori_members where user_id = p_user);
$$;

create function public.postkori_cron_check(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets
    where name = 'postkori_cron_secret' and decrypted_secret = p_secret);
$$;

create function public.postkori_add_channel(
  p_user uuid, p_platform text, p_external_id text, p_name text, p_username text, p_token text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_secret uuid;
begin
  if not public.postkori_member_check(p_user) then raise exception 'not_allowed'; end if;
  select id, secret_id into v_id, v_secret from public.postkori_channels
    where user_id = p_user and platform = p_platform and external_id = p_external_id for update;
  if v_id is not null then
    perform vault.update_secret(v_secret, p_token);
    update public.postkori_channels set name = p_name, username = p_username where id = v_id;
    return v_id;
  end if;
  v_id := gen_random_uuid();
  v_secret := vault.create_secret(p_token, 'postkori_channel_' || v_id);
  insert into public.postkori_channels (id, user_id, platform, external_id, name, username, secret_id)
  values (v_id, p_user, p_platform, p_external_id, p_name, p_username, v_secret);
  return v_id;
end $$;

create function public.postkori_claim_due(p_limit int) returns table (
  target_id uuid, platform text, external_id text, username text, token text, content text, media text[], attempts int
)
language plpgsql security definer set search_path = '' as $$
begin
  -- The publisher died halfway: it may have been delivered, so never resend on its own
  update public.postkori_targets t set status = 'failed', error = 'unknown_result'
    where t.status = 'publishing' and t.claimed_at < now() - interval '10 minutes';

  return query
  with due as (
    select t.id from public.postkori_targets t
    where t.status = 'pending' and t.due_at <= now() and t.channel_id is not null
    order by t.due_at limit p_limit for update skip locked
  ), claimed as (
    update public.postkori_targets t
    set status = 'publishing', claimed_at = now(), attempts = t.attempts + 1
    from due where t.id = due.id
    returning t.id, t.post_id, t.channel_id, t.attempts
  )
  select c.id, ch.platform, ch.external_id, ch.username, s.decrypted_secret, p.content, p.media, c.attempts
  from claimed c
  join public.postkori_posts p on p.id = c.post_id
  join public.postkori_channels ch on ch.id = c.channel_id
  join vault.decrypted_secrets s on s.id = ch.secret_id;
end $$;

create function public.postkori_finish(
  p_target uuid, p_status text, p_url text, p_error text, p_retry_seconds int
) returns void
language sql security definer set search_path = '' as $$
  update public.postkori_targets set
    status = p_status, url = p_url, error = p_error,
    published_at = case when p_status = 'published' then now() end,
    due_at = case when p_status = 'pending' then now() + make_interval(secs => p_retry_seconds) else due_at end
  where id = p_target and status = 'publishing';
$$;

-- Calls the publisher only when there is something to do
create function public.postkori_run_due() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.postkori_targets
      where (status = 'pending' and due_at <= now() and channel_id is not null)
        or (status = 'publishing' and claimed_at < now() - interval '10 minutes')) then
    perform net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'postkori_publish_url'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-postkori-cron',
        (select decrypted_secret from vault.decrypted_secrets where name = 'postkori_cron_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000);
  end if;
end $$;

revoke execute on function
  public.postkori_is_member(),
  public.postkori_save_post(uuid, text, text[], timestamptz, uuid[]),
  public.postkori_delete_post(uuid), public.postkori_retry_target(uuid), public.postkori_delete_channel(uuid),
  public.postkori_drop_channel_secret(), public.postkori_member_check(uuid), public.postkori_cron_check(text),
  public.postkori_add_channel(uuid, text, text, text, text, text), public.postkori_claim_due(int),
  public.postkori_finish(uuid, text, text, text, int), public.postkori_run_due()
from public, anon, authenticated;

grant execute on function
  public.postkori_is_member(),
  public.postkori_save_post(uuid, text, text[], timestamptz, uuid[]),
  public.postkori_delete_post(uuid), public.postkori_retry_target(uuid), public.postkori_delete_channel(uuid)
to authenticated;

grant execute on function
  public.postkori_member_check(uuid), public.postkori_cron_check(text),
  public.postkori_add_channel(uuid, text, text, text, text, text), public.postkori_claim_due(int),
  public.postkori_finish(uuid, text, text, text, int)
to service_role;

-- Nobody ever sees this value: cron sends it, the publisher asks the database to compare it
select vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'postkori_cron_secret');
select cron.schedule('postkori-publish', '* * * * *', 'select public.postkori_run_due()');
