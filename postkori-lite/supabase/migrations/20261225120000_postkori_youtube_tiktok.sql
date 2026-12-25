-- YouTube channels and TikTok accounts, and one video per post
alter table public.postkori_channels drop constraint postkori_channels_platform_check;
alter table public.postkori_channels add constraint postkori_channels_platform_check
  check (platform in ('telegram', 'facebook', 'youtube', 'tiktok'));
alter table public.postkori_posts add column options jsonb not null default '{}';

update storage.buckets
  set file_size_limit = 52428800, allowed_mime_types = array['image/jpeg', 'image/png', 'video/mp4']
  where id = 'postkori-media';

-- The user's own Google and TikTok developer apps. The client id is public, the secret stays in Vault.
create table public.postkori_apps (
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('youtube', 'tiktok')),
  client_id text not null,
  secret_id uuid not null,
  primary key (user_id, platform)
);
alter table public.postkori_apps enable row level security;
revoke all on public.postkori_apps from anon, authenticated;
grant select (user_id, platform, client_id) on public.postkori_apps to authenticated;
create policy "own apps" on public.postkori_apps for select to authenticated
  using (user_id = (select auth.uid()) and (select public.postkori_is_member()));
create trigger postkori_app_deleted after delete on public.postkori_apps
  for each row execute function public.postkori_drop_channel_secret();

create function public.postkori_save_app(p_user uuid, p_platform text, p_client_id text, p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_secret uuid;
begin
  if not public.postkori_member_check(p_user) then raise exception 'not_allowed'; end if;
  select secret_id into v_secret from public.postkori_apps
    where user_id = p_user and platform = p_platform for update;
  if v_secret is not null then
    perform vault.update_secret(v_secret, p_secret);
    update public.postkori_apps set client_id = p_client_id where user_id = p_user and platform = p_platform;
  else
    insert into public.postkori_apps (user_id, platform, client_id, secret_id)
    values (p_user, p_platform, p_client_id,
      vault.create_secret(p_secret, 'postkori_app_' || p_platform || '_' || p_user));
  end if;
end $$;

create function public.postkori_get_app(p_user uuid, p_platform text) returns table (client_id text, client_secret text)
language sql stable security definer set search_path = '' as $$
  select a.client_id, s.decrypted_secret from public.postkori_apps a
  join vault.decrypted_secrets s on s.id = a.secret_id
  where a.user_id = p_user and a.platform = p_platform;
$$;

-- TikTok may hand out a new refresh token with each login
create function public.postkori_update_token(p_target uuid, p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform vault.update_secret(ch.secret_id, p_token)
  from public.postkori_targets t join public.postkori_channels ch on ch.id = t.channel_id
  where t.id = p_target;
end $$;

drop function public.postkori_save_post(uuid, text, text[], timestamptz, uuid[]);
create function public.postkori_save_post(
  p_id uuid, p_content text, p_media text[], p_scheduled_at timestamptz, p_channels uuid[], p_options jsonb default '{}'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := p_id;
  v_video boolean := exists (select 1 from unnest(p_media) m where m like '%.mp4');
  v_title text := btrim(coalesce(p_options ->> 'title', ''));
  v_options jsonb;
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
  if v_video and cardinality(p_media) > 1 then raise exception 'one_video'; end if;
  if coalesce(cardinality(p_channels), 0) = 0 or exists (
    select 1 from unnest(p_channels) c where not exists (
      select 1 from public.postkori_channels ch where ch.id = c and ch.user_id = v_user)
  ) then
    raise exception 'bad_channels';
  end if;
  if not v_video and exists (select 1 from public.postkori_channels
      where id = any (p_channels) and platform in ('youtube', 'tiktok')) then
    raise exception 'video_needed';
  end if;
  if (v_title = '' or length(v_title) > 100) and exists (select 1 from public.postkori_channels
      where id = any (p_channels) and platform = 'youtube') then
    raise exception 'title_needed';
  end if;
  v_options := jsonb_build_object(
    'title', left(v_title, 100),
    'privacy', case when p_options ->> 'privacy' in ('unlisted', 'private') then p_options ->> 'privacy' else 'public' end,
    'kids', coalesce(p_options ->> 'kids', '') = 'true');

  if v_id is null then
    insert into public.postkori_posts (user_id, content, media, scheduled_at, options)
    values (v_user, coalesce(p_content, ''), coalesce(p_media, '{}'), p_scheduled_at, v_options)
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
      set content = coalesce(p_content, ''), media = coalesce(p_media, '{}'), scheduled_at = p_scheduled_at,
        options = v_options
      where id = v_id;
    delete from public.postkori_targets where post_id = v_id;
  end if;

  insert into public.postkori_targets (post_id, user_id, channel_id, channel_name, platform, due_at)
  select v_id, v_user, id, name, platform, p_scheduled_at
  from public.postkori_channels where id = any (p_channels) and user_id = v_user;
  return v_id;
end $$;

-- p_uploads: the posts whose video passes through the publisher. Facebook fetches a video by itself.
drop function public.postkori_claim_due(int);
create function public.postkori_claim_due(p_limit int, p_uploads boolean default false) returns table (
  target_id uuid, platform text, external_id text, username text, token text, content text, media text[], attempts int,
  options jsonb, client_id text, client_secret text
)
language plpgsql security definer set search_path = '' as $$
begin
  -- The publisher died halfway: it may have been delivered, so never resend on its own
  update public.postkori_targets t set status = 'failed', error = 'unknown_result'
    where t.status = 'publishing' and t.claimed_at < now() - interval '10 minutes';

  return query
  with due as (
    select t.id from public.postkori_targets t
    join public.postkori_posts p on p.id = t.post_id
    where t.status = 'pending' and t.due_at <= now() and t.channel_id is not null
      and p_uploads = (t.platform <> 'facebook' and coalesce(p.media[1] like '%.mp4', false))
      -- One at a time, two logins at once could cancel each other's TikTok token
      and not (t.platform = 'tiktok' and exists (select 1 from public.postkori_targets o
        where o.channel_id = t.channel_id and o.status = 'publishing'))
    order by t.due_at limit p_limit for update of t skip locked
  ), claimed as (
    update public.postkori_targets t
    set status = 'publishing', claimed_at = now(), attempts = t.attempts + 1
    from due where t.id = due.id
    returning t.id, t.post_id, t.channel_id, t.attempts
  )
  select c.id, ch.platform, ch.external_id, ch.username, s.decrypted_secret, p.content, p.media, c.attempts,
    p.options, a.client_id, app.decrypted_secret
  from claimed c
  join public.postkori_posts p on p.id = c.post_id
  join public.postkori_channels ch on ch.id = c.channel_id
  join vault.decrypted_secrets s on s.id = ch.secret_id
  left join public.postkori_apps a on a.user_id = ch.user_id and a.platform = ch.platform
  left join vault.decrypted_secrets app on app.id = a.secret_id;
end $$;

-- Videos fill the free storage quickly: a day after a video went everywhere, or was left unused, it can go
create function public.postkori_old_videos() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'postkori-media' and o.name like '%.mp4' and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.postkori_posts p join public.postkori_targets t on t.post_id = p.id
      where o.name = any (p.media) and (t.status <> 'published' or t.published_at > now() - interval '1 day'))
  limit 20;
$$;

create or replace function public.postkori_run_due() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.postkori_targets
      where (status = 'pending' and due_at <= now() and channel_id is not null)
        or (status = 'publishing' and claimed_at < now() - interval '10 minutes'))
    or (extract(minute from now()) = 0 and exists (select 1 from public.postkori_old_videos())) then
    perform net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'postkori_publish_url'),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-postkori-cron',
        (select decrypted_secret from vault.decrypted_secrets where name = 'postkori_cron_secret')),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000);
  end if;
end $$;

revoke execute on function
  public.postkori_save_app(uuid, text, text, text), public.postkori_get_app(uuid, text),
  public.postkori_update_token(uuid, text), public.postkori_old_videos(),
  public.postkori_save_post(uuid, text, text[], timestamptz, uuid[], jsonb), public.postkori_claim_due(int, boolean)
from public, anon, authenticated;
grant execute on function public.postkori_save_post(uuid, text, text[], timestamptz, uuid[], jsonb) to authenticated;
grant execute on function
  public.postkori_save_app(uuid, text, text, text), public.postkori_get_app(uuid, text),
  public.postkori_update_token(uuid, text), public.postkori_old_videos(), public.postkori_claim_due(int, boolean)
to service_role;
