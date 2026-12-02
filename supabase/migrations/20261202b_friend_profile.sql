-- A friend's profile (ADR 0037): their public profile, how you're linked, and, only between
-- friends (or for yourself), when you became friends and the playlists they made.
-- Needs 20261202_friends.sql first. Safe to run again.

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
      -- null (not friends: nothing to show) is different from [] (friends, no playlists yet).
      'playlists', case when rel in ('friend', 'self') then coalesce((
        select jsonb_agg(jsonb_build_object('code', l.code, 'title', l.title, 'apple_name', l.apple_name,
            'owner', l.apple_owner, 'artwork_url', l.artwork_url, 'track_count', l.track_count,
            'matched_count', l.matched_count, 'created_at', l.created_at) order by l.created_at desc)
        from public.links l where l.owner_id = them and l.deleted_at is null), '[]'::jsonb) end);
end $$;

revoke all on function public.friend_profile(text) from public, anon;
grant execute on function public.friend_profile(text) to authenticated;
