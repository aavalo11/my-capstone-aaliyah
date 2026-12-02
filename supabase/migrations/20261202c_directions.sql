-- ADR 0038: a link can come from Apple Music, YouTube or songs copied from Spotify, and go to
-- Spotify (a real playlist), Apple Music (each song's page) or YouTube Music (a search per song).
-- Needs 20261119_links_builds.sql, 20261202_friends.sql and 20261202b_friend_profile.sql first.
-- Existing links are all Apple Music → Spotify, which the defaults say. Safe to run again.

alter table public.links add column if not exists source text not null default 'apple';
alter table public.links add column if not exists destination text not null default 'spotify';
alter table public.links alter column spotify_playlist_id drop not null;
alter table public.links drop constraint if exists links_directions;
alter table public.links add constraint links_directions check (
  source in ('apple', 'spotify', 'youtube') and destination in ('apple', 'spotify', 'youtube')
  and source <> destination
  -- A Spotify link always has its playlist; the others never do.
  and (destination = 'spotify') = (spotify_playlist_id is not null));
comment on column public.links.source_url is 'The playlist link that was pasted, or spotify:tracks:<ids> for copied songs (ADR 0038)';
comment on column public.links.apple_name is 'The source playlist''s name, whichever app it came from (ADR 0038)';

alter table public.link_tracks add column if not exists dest_id text;      -- the Apple Music song id
alter table public.link_tracks add column if not exists dest_url text;     -- the friend's button
alter table public.link_tracks add column if not exists dest_title text;
alter table public.link_tracks add column if not exists dest_artists text;
alter table public.link_tracks drop constraint if exists link_tracks_tier;
alter table public.link_tracks add constraint link_tracks_tier check (tier in ('exact', 'close', 'unmatched', 'added', 'search'));
-- The friend page puts dest_url in a link: only Apple Music and YouTube Music pages, over https.
alter table public.link_tracks drop constraint if exists link_tracks_dest_url;
alter table public.link_tracks add constraint link_tracks_dest_url check (
  dest_url is null or dest_url ~ '^https://(music\.apple\.com|music\.youtube\.com)/');

-- The friend page: as before, plus where the link goes and each song's button there.
create or replace function public.get_link(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when l.id is null then null
    when l.deleted_at is not null then jsonb_build_object('removed', true)
    else jsonb_build_object(
      'code', l.code, 'name', l.title, 'apple_name', l.apple_name, 'owner', l.apple_owner, 'artwork_url', l.artwork_url,
      'spotify_playlist_id', l.spotify_playlist_id, 'created_at', l.created_at,
      'source', l.source, 'destination', l.destination,
      'sender', (select p.username from public.profiles p where p.id = l.owner_id),
      'tracks', coalesce((select jsonb_agg(jsonb_build_object(
          'position', t.position, 'source_title', t.source_title, 'source_artist', t.source_artist,
          'tier', t.tier, 'spotify_track_id', t.spotify_track_id, 'spotify_title', t.spotify_title,
          'spotify_artists', t.spotify_artists, 'artwork_url', t.artwork_url, 'duration_ms', t.duration_ms,
          'near_track_id', t.near_track_id, 'near_title', t.near_title, 'near_artists', t.near_artists,
          'dest_id', t.dest_id, 'dest_url', t.dest_url, 'dest_title', t.dest_title, 'dest_artists', t.dest_artists)
          order by t.position) from public.link_tracks t where t.link_id = l.id), '[]'::jsonb))
    end
  from (select 1) one left join public.links l on l.code = p_code;
$$;

create or replace function public.my_links()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'code', l.code, 'title', l.title, 'apple_url', l.source_url, 'apple_name', l.apple_name, 'owner', l.apple_owner,
      'artwork_url', l.artwork_url, 'spotify_playlist_id', l.spotify_playlist_id,
      'source', l.source, 'destination', l.destination,
      'track_count', l.track_count, 'matched_count', l.matched_count,
      'created_at', l.created_at, 'updated_at', l.updated_at)
      order by l.created_at desc), '[]'::jsonb)
  from public.links l where l.owner_id = (select auth.uid()) and l.deleted_at is null;
$$;

create or replace function public.shared_with_me()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'code', l.code, 'title', l.title, 'apple_name', l.apple_name, 'owner', l.apple_owner,
      'artwork_url', l.artwork_url, 'track_count', l.track_count, 'matched_count', l.matched_count,
      'source', l.source, 'destination', l.destination,
      'sender', (select p.username from public.profiles p where p.id = s.from_id), 'shared_at', s.created_at)
      order by s.created_at desc), '[]'::jsonb)
  from public.link_shares s join public.links l on l.id = s.link_id
  where s.to_id = (select auth.uid()) and l.deleted_at is null;
$$;

create or replace function public.friend_profile(p_username text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  them uuid;
  rel text;
  since timestamptz;
begin
  if me is null then raise exception 'signed-out' using errcode = '42501'; end if;
  select id into them from public.profiles where username_key = lower(trim(coalesce(p_username, '')));
  if them is null then return null; end if;
  rel := case when them = me then 'self' else public.relation(them) end;
  if rel = 'friend' then
    select f.accepted_at into since from public.friendships f
      where least(f.requester, f.addressee) = least(me, them) and greatest(f.requester, f.addressee) = greatest(me, them);
  end if;
  return (select jsonb_build_object('username', p.username, 'display_name', p.display_name,
      'avatar_url', p.avatar_url, 'bio', p.bio) from public.profiles p where p.id = them)
    || jsonb_build_object('relation', rel, 'since', since,
      'playlists', case when rel in ('friend', 'self') then coalesce((
        select jsonb_agg(jsonb_build_object('code', l.code, 'title', l.title, 'apple_name', l.apple_name,
            'owner', l.apple_owner, 'artwork_url', l.artwork_url, 'track_count', l.track_count,
            'matched_count', l.matched_count, 'source', l.source, 'destination', l.destination,
            'created_at', l.created_at) order by l.created_at desc)
        from public.links l where l.owner_id = them and l.deleted_at is null), '[]'::jsonb) end);
end $$;

-- An edit to an Apple Music or YouTube Music link keeps each song's button.
create or replace function public.replace_link_tracks(p_code text, p_tracks jsonb, p_track_count int, p_matched_count int)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  select id into v_id from public.links where code = p_code and deleted_at is null for update;
  if v_id is null then raise exception 'no-such-link' using errcode = 'P0002'; end if;
  delete from public.link_tracks where link_id = v_id;
  insert into public.link_tracks (link_id, position, source_title, source_artist, isrc, tier,
    spotify_track_id, spotify_title, spotify_artists, artwork_url, duration_ms, near_track_id, near_title, near_artists,
    dest_id, dest_url, dest_title, dest_artists)
  select v_id, (t->>'position')::int, t->>'source_title', t->>'source_artist', null, t->>'tier',
    t->>'spotify_track_id', t->>'spotify_title', t->>'spotify_artists', t->>'artwork_url',
    nullif(t->>'duration_ms', '')::int, t->>'near_track_id', t->>'near_title', t->>'near_artists',
    t->>'dest_id', t->>'dest_url', t->>'dest_title', t->>'dest_artists'
  from jsonb_array_elements(p_tracks) t;
  update public.links set track_count = p_track_count, matched_count = p_matched_count, updated_at = now() where id = v_id;
end $$;

-- "create or replace" keeps each function's grants; restated so a fresh run ends the same.
revoke all on function public.get_link(text), public.my_links(), public.shared_with_me(),
  public.friend_profile(text), public.replace_link_tracks(text, jsonb, int, int) from public;
grant execute on function public.get_link(text) to anon, authenticated;
grant execute on function public.my_links(), public.shared_with_me(), public.friend_profile(text) to authenticated;
revoke execute on function public.my_links(), public.shared_with_me(), public.friend_profile(text) from anon;
revoke all on function public.replace_link_tracks(text, jsonb, int, int) from anon, authenticated;
grant execute on function public.replace_link_tracks(text, jsonb, int, int) to service_role;
