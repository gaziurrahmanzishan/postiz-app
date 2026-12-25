-- A brand holds one channel of each platform, so a post is aimed at a brand instead of at loose channels
create table public.postkori_brands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index postkori_brands_user on public.postkori_brands (user_id);
alter table public.postkori_brands enable row level security;
revoke all on public.postkori_brands from anon, authenticated;
grant select on public.postkori_brands to authenticated;
create policy "own brands" on public.postkori_brands for select to authenticated
  using (user_id = (select auth.uid()) and (select public.postkori_is_member()));

alter table public.postkori_channels add column brand_id uuid references public.postkori_brands (id) on delete set null;
grant select (brand_id) on public.postkori_channels to authenticated;
-- Every channel that is there already starts a brand of its own
insert into public.postkori_brands (id, user_id, name, created_at)
  select id, user_id, coalesce(nullif(left(name, 80), ''), platform), created_at from public.postkori_channels;
update public.postkori_channels set brand_id = id;
create unique index postkori_channels_brand on public.postkori_channels (brand_id, platform);

create function public.postkori_save_brand(p_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null or not public.postkori_is_member() then raise exception 'not_allowed'; end if;
  if length(v_name) not between 1 and 80 then raise exception 'brand_name'; end if;
  if p_id is null then
    insert into public.postkori_brands (user_id, name) values (auth.uid(), v_name) returning id into v_id;
  else
    update public.postkori_brands set name = v_name where id = p_id and user_id = auth.uid() returning id into v_id;
    if v_id is null then raise exception 'not_found'; end if;
  end if;
  return v_id;
end $$;

create function public.postkori_delete_brand(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.postkori_is_member() then raise exception 'not_allowed'; end if;
  perform 1 from public.postkori_brands where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'not_found'; end if;
  if exists (select 1 from public.postkori_channels where brand_id = p_id) then raise exception 'brand_not_empty'; end if;
  delete from public.postkori_brands where id = p_id;
end $$;

drop function public.postkori_add_channel(uuid, text, text, text, text, text);
create function public.postkori_add_channel(
  p_user uuid, p_platform text, p_external_id text, p_name text, p_username text, p_token text, p_brand uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_secret uuid;
  v_brand uuid;
begin
  if not public.postkori_member_check(p_user) then raise exception 'not_allowed'; end if;
  select id, secret_id, brand_id into v_id, v_secret, v_brand from public.postkori_channels
    where user_id = p_user and platform = p_platform and external_id = p_external_id for update;
  if p_brand is not null then
    perform 1 from public.postkori_brands where id = p_brand and user_id = p_user for update;
    if not found then raise exception 'not_found'; end if;
    if exists (select 1 from public.postkori_channels
        where brand_id = p_brand and platform = p_platform and external_id <> p_external_id) then
      raise exception 'slot_taken';
    end if;
    v_brand := p_brand;
  elsif v_brand is null then
    insert into public.postkori_brands (user_id, name)
    values (p_user, coalesce(nullif(left(p_name, 80), ''), p_platform)) returning id into v_brand;
  end if;
  if v_id is not null then
    perform vault.update_secret(v_secret, p_token);
    update public.postkori_channels set name = p_name, username = p_username, brand_id = v_brand where id = v_id;
    return v_id;
  end if;
  v_id := gen_random_uuid();
  v_secret := vault.create_secret(p_token, 'postkori_channel_' || v_id);
  insert into public.postkori_channels (id, user_id, platform, external_id, name, username, secret_id, brand_id)
  values (v_id, p_user, p_platform, p_external_id, p_name, p_username, v_secret, v_brand);
  return v_id;
end $$;

revoke execute on function
  public.postkori_save_brand(uuid, text), public.postkori_delete_brand(uuid),
  public.postkori_add_channel(uuid, text, text, text, text, text, uuid)
from public, anon, authenticated;
grant execute on function public.postkori_save_brand(uuid, text), public.postkori_delete_brand(uuid) to authenticated;
grant execute on function public.postkori_add_channel(uuid, text, text, text, text, text, uuid) to service_role;
