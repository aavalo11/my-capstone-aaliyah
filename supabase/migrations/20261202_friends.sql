-- Friends (ADR 0036): find people by username, ask to be friends, send a friend a link.
-- Safe to run again. Like links (ADR 0031), the tables have no grants: the app reaches them
-- only through the security-definer functions below, which check auth.uid() themselves.

create table if not exists public.friendships (
  requester uuid not null references auth.users (id) on delete cascade,
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- One row per pair, whichever way round it was asked.
create unique index if not exists friendships_pair on public.friendships
  (least(requester, addressee), greatest(requester, addressee));

create table if not exists public.link_shares (
  link_id bigint not null references public.links (id) on delete cascade,
  from_id uuid not null references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (link_id, to_id)
);
create index if not exists link_shares_to on public.link_shares (to_id, created_at desc);

alter table public.friendships enable row level security;
alter table public.link_shares enable row level security;
revoke all on public.friendships, public.link_shares from anon, authenticated;

-- Whoever is asking, by username: { username, display_name, avatar_url } or null.
create or replace function public.person(p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url)
  from public.profiles p where p.id = p_id;
$$;

-- How the caller and p_other are linked: 'friend', 'requested' (I asked), 'incoming' (they asked), or 'none'.
create or replace function public.relation(p_other uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when f.status = 'accepted' then 'friend'
                when f.requester = (select auth.uid()) then 'requested' else 'incoming' end
    from public.friendships f
    where least(f.requester, f.addressee) = least((select auth.uid()), p_other)
      and greatest(f.requester, f.addressee) = greatest((select auth.uid()), p_other)), 'none');
$$;

-- Search people with a username, by username or display name. Never by email.
create or replace function public.search_people(p_q text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := trim(coalesce(p_q, ''));
begin
  if (select auth.uid()) is null then raise exception 'signed-out' using errcode = '42501'; end if;
  if char_length(q) < 2 or char_length(q) > 50 then return '[]'::jsonb; end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return coalesce((
    select jsonb_agg(public.person(r.id) || jsonb_build_object('relation', public.relation(r.id)) order by r.rank, r.username_key)
    from (select p.id, p.username_key, case when p.username_key = lower(trim(p_q)) then 0
                 when p.username_key like lower(q) || '%' then 1 else 2 end as rank
          from public.profiles p
          where p.id <> (select auth.uid())
            and (p.username_key like '%' || lower(q) || '%' or p.display_name ilike '%' || q || '%')
          order by rank, p.username_key limit 10) r), '[]'::jsonb);
end $$;

-- The caller's friends page: { me, friends, incoming, outgoing }. me is null without a username.
create or replace function public.my_friends()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'me', public.person((select auth.uid())),
    'friends', coalesce((select jsonb_agg(public.person(case when f.requester = (select auth.uid()) then f.addressee else f.requester end)
        || jsonb_build_object('since', f.accepted_at) order by f.accepted_at desc)
      from public.friendships f where f.status = 'accepted'
        and (select auth.uid()) in (f.requester, f.addressee)), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(public.person(f.requester) || jsonb_build_object('since', f.created_at) order by f.created_at desc)
      from public.friendships f where f.status = 'pending' and f.addressee = (select auth.uid())), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(public.person(f.addressee) || jsonb_build_object('since', f.created_at) order by f.created_at desc)
      from public.friendships f where f.status = 'pending' and f.requester = (select auth.uid())), '[]'::jsonb));
$$;

-- Add friend: 'requested', or 'friend' when they had already asked you.
create or replace function public.add_friend(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); them uuid;
begin
  if me is null then raise exception 'signed-out' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = me) then raise exception 'no-username' using errcode = '22023'; end if;
  select id into them from public.profiles where username_key = lower(trim(coalesce(p_username, '')));
  if them is null then raise exception 'not-found' using errcode = 'P0002'; end if;
  if them = me then raise exception 'self' using errcode = '22023'; end if;
  update public.friendships set status = 'accepted', accepted_at = now()
    where requester = them and addressee = me and status = 'pending';
  if found then return 'friend'; end if;
  insert into public.friendships (requester, addressee) values (me, them) on conflict do nothing;
  return public.relation(them);
end $$;

-- Accept or decline a request someone sent you. Declining removes it; they can ask again.
create or replace function public.answer_friend(p_username text, p_accept boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); them uuid;
begin
  select id into them from public.profiles where username_key = lower(trim(coalesce(p_username, '')));
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now()
      where requester = them and addressee = me and status = 'pending';
  else
    delete from public.friendships where requester = them and addressee = me and status = 'pending';
  end if;
  return found;
end $$;

-- Remove a friend, or cancel a request you sent. Links already sent stay sent.
create or replace function public.remove_friend(p_username text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); them uuid;
begin
  select id into them from public.profiles where username_key = lower(trim(coalesce(p_username, '')));
  delete from public.friendships
    where (requester = me and addressee = them) or (requester = them and addressee = me and status = 'accepted');
  return found;
end $$;

-- Send one of your links to friends. Only your own live link, only to friends. Returns how many got it.
create or replace function public.send_link(p_code text, p_usernames text[])
returns int language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); lid bigint; n int;
begin
  if me is null then raise exception 'signed-out' using errcode = '42501'; end if;
  select id into lid from public.links where code = p_code and owner_id = me and deleted_at is null;
  if lid is null then raise exception 'not-found' using errcode = 'P0002'; end if;
  if coalesce(array_length(p_usernames, 1), 0) not between 1 and 50 then raise exception 'bad-friends' using errcode = '22023'; end if;
  insert into public.link_shares (link_id, from_id, to_id)
    select lid, me, p.id from public.profiles p
    where p.username_key = any (select lower(trim(u)) from unnest(p_usernames) u)
      and public.relation(p.id) = 'friend'
  on conflict (link_id, to_id) do update set created_at = now();
  get diagnostics n = row_count;
  return n;
end $$;

-- Links friends sent you, newest first. A link its sender deleted drops out.
create or replace function public.shared_with_me()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'code', l.code, 'title', l.title, 'apple_name', l.apple_name, 'owner', l.apple_owner,
      'artwork_url', l.artwork_url, 'track_count', l.track_count, 'matched_count', l.matched_count,
      'sender', (select p.username from public.profiles p where p.id = s.from_id), 'shared_at', s.created_at)
      order by s.created_at desc), '[]'::jsonb)
  from public.link_shares s join public.links l on l.id = s.link_id
  where s.to_id = (select auth.uid()) and l.deleted_at is null;
$$;

revoke all on function public.person(uuid), public.relation(uuid), public.search_people(text), public.my_friends(),
  public.add_friend(text), public.answer_friend(text, boolean), public.remove_friend(text),
  public.send_link(text, text[]), public.shared_with_me() from public, anon;
grant execute on function public.search_people(text), public.my_friends(), public.add_friend(text),
  public.answer_friend(text, boolean), public.remove_friend(text), public.send_link(text, text[]),
  public.shared_with_me() to authenticated;
-- person() and relation() are helpers for the functions above, not for the app.
revoke execute on function public.person(uuid), public.relation(uuid) from authenticated;
