// POST { code } → { deleted, spotify_removed } — the sender deletes a link and its Spotify playlist (ADR 0040).
import { serve } from "../create-link/server.ts";
import { deleteLink } from "../create-link/build.ts";
serve((body, deps) => deleteLink(body, deps));
