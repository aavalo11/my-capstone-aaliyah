// POST { code, remove, add } → { code, tracks } — the sender edits a link already sent (ADR 0032).
import { serve } from "../create-link/server.ts";
import { editLink } from "../create-link/build.ts";
serve((body, deps) => editLink(body, deps));
