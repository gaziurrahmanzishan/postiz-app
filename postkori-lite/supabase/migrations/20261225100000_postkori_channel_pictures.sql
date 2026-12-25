-- The app needs the public page id to show the page's picture
grant select (external_id) on public.postkori_channels to authenticated;
