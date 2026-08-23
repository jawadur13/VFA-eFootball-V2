-- VFA Platform — 0009 · the rulebook, moved out of the component
--
-- /rules used to render four hardcoded sections in a React component. The tree
-- editor replaces it, which would have left the page empty on the day it
-- shipped — so the same text is seeded here as a real draft and published, and
-- the admin can now edit it without a deploy.
--
-- Only runs on an empty rulebook, so it can never overwrite real editing.

do $$
declare
  s1 uuid; s2 uuid; s3 uuid; s4 uuid; s5 uuid;
  n  uuid;
begin
  if exists (select 1 from rule_nodes) then
    raise notice 'rulebook already has content — seed skipped';
    return;
  end if;

  perform set_config('vfa.internal_write', 'on', true);

  -- 1 · Season structure ----------------------------------------------------
  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (null, 0, 0, 'numbered', 'Season structure', '')
    returning id into s1;

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s1, 0, 1, 'numbered', null,
      'A VFA season runs four competitions in parallel: the **Premier League** (VPL), **Champions League** (VCL), **Crown Cup** (VCC) and **Super Shield** (VSS). A season may run fewer of them, but all four always exist.');

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s1, 1, 1, 'numbered', null,
      'Every match belongs to a numbered Gameweek with a fixed submission deadline.')
    returning id into n;

  insert into rule_nodes (parent_id, position, depth, style, heading, body) values
    (n, 0, 2, 'numbered', null,
     'A deadline is informational. Results submitted after it are still recorded; the admins may mark a match postponed at their discretion.'),
    (n, 1, 2, 'bullet', null,
     'Exactly one Gameweek is current at a time, and the admins set which.');

  -- 2 · Match results -------------------------------------------------------
  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (null, 1, 0, 'numbered', 'Match results', '')
    returning id into s2;

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s2, 0, 1, 'numbered', null,
      'Admins record the final score for every match. The winner of a knockout tie is derived automatically from the score, the away-goals rule where enabled, and penalties — it is never typed in.');

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s2, 1, 1, 'numbered', null,
      'A two-legged knockout tie is decided on aggregate across both legs.')
    returning id into n;

  insert into rule_nodes (parent_id, position, depth, style, heading, body) values
    (n, 0, 2, 'numbered', null,
     'If the aggregate is level, the away-goals rule applies where the competition has it enabled.'),
    (n, 1, 2, 'numbered', null,
     'If the tie is still level, it goes to a penalty shoot-out.');

  -- 3 · Standings and tie-breakers ------------------------------------------
  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (null, 2, 0, 'numbered', 'Standings and tie-breakers', '')
    returning id into s3;

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s3, 0, 1, 'numbered', null,
      'League and group tables award **3 points** for a win and **1** for a draw.');

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s3, 1, 1, 'numbered', null,
      'Teams are ranked by points, then goal difference, then goals scored, then the head-to-head record among the teams that are level.')
    returning id into n;

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (n, 0, 2, 'numbered', null,
      'Clubs that remain exactly level after all four are ordered by a decision of the admins. That decision is discarded automatically as soon as a result separates them.');

  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (s3, 2, 1, 'numbered', null,
      'Standings are derived from results, not edited. They update the moment a score is entered.');

  -- 4 · Player statistics ---------------------------------------------------
  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (null, 3, 0, 'numbered', 'Player statistics', '')
    returning id into s4;

  insert into rule_nodes (parent_id, position, depth, style, heading, body) values
    (s4, 0, 1, 'numbered', null,
     'Goals and assists are recorded per player, per match. A player can only be credited in a match one of their clubs played in.'),
    (s4, 1, 1, 'numbered', null,
     'Leaderboards aggregate those into top scorers, top assisters and goal involvement — per competition and combined across the season.');

  -- 5 · Seasons and the archive ---------------------------------------------
  insert into rule_nodes (parent_id, position, depth, style, heading, body)
    values (null, 4, 0, 'numbered', 'Seasons and the archive', '')
    returning id into s5;

  insert into rule_nodes (parent_id, position, depth, style, heading, body) values
    (s5, 0, 1, 'numbered', null,
     'Seasons are kept, not reset. Clubs, players and managers carry across; only competition data belongs to a season.'),
    (s5, 1, 1, 'numbered', null,
     'When a season closes, its honours and squads are recorded and the season becomes read-only. Nothing in a closed season can change afterwards.'),
    (s5, 2, 1, 'plain', null,
     'Closed seasons stay browsable at their own permanent addresses, and the rulebook as it stood at the close is kept with them.');

  perform set_config('vfa.internal_write', 'off', true);

  -- Publish it, so /rules is not empty on the day the editor ships.
  insert into rule_publications (content)
  select jsonb_build_object(
    'version', 1,
    'nodes', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'parentId', parent_id,
          'position', position,
          'depth', depth,
          'style', style,
          'heading', heading,
          'body', body
        )
        order by depth, position
      ),
      '[]'::jsonb
    )
  )
  from rule_nodes;
end $$;
