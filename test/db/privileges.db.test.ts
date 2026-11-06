/**
 * Privilege boundaries on profiles, managers and the internal engine
 * functions (audit SEC-1, SEC-3, SEC-5, SEC-6, SEC-7; migrations 0032, 0033).
 *
 * Every refusal is checked twice: the statement must fail for the reason the
 * guard gives (grant, policy or trigger), and the row must be unchanged when
 * read back as the superuser afterwards. An RLS-filtered update "succeeds"
 * with zero rows, so an error alone proves nothing.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { as, freshDb, grantCapability, makeProfile } from "./harness";

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
});

afterAll(async () => {
  await db?.close();
});

type Row = Record<string, unknown>;

/** Run one statement as a signed-in user. */
function asUser(sub: string, sql: string, params: unknown[] = []) {
  return as(db, { role: "authenticated", sub }, (d) => d.query<Row>(sql, params));
}

async function profile(id: string) {
  const { rows } = await db.query<{
    role: string;
    is_owner: boolean;
    is_super_admin: boolean;
    display_name: string;
    avatar_url: string | null;
  }>(
    "select role, is_owner, is_super_admin, display_name, avatar_url from profiles where id = $1",
    [id],
  );
  return rows[0];
}

async function manager(profileId: string) {
  const { rows } = await db.query<{
    id: string;
    name: string;
    nickname: string | null;
    bio: string | null;
    photo_url: string | null;
    socials: unknown;
    status: string;
  }>(
    "select id, name, nickname, bio, photo_url, socials, status from managers where profile_id = $1",
    [profileId],
  );
  return rows[0];
}

async function hasCapability(sub: string, cap: string): Promise<boolean> {
  const { rows } = await as(db, { role: "authenticated", sub }, (d) =>
    d.query<{ v: boolean }>("select public.has_capability($1::admin_capability) as v", [cap]),
  );
  return rows[0].v;
}

describe("0032 · profiles: privileged columns are not self-service", () => {
  it("SEC-1: a manager cannot make themselves an admin or super admin", async () => {
    const me = await makeProfile(db, { role: "manager" });
    await expect(
      asUser(me, "update profiles set is_super_admin = true, role = 'admin' where id = $1", [me]),
    ).rejects.toThrow(/permission denied for table profiles/);
    const after = await profile(me);
    expect(after.role).toBe("manager");
    expect(after.is_super_admin).toBe(false);
  });

  it("SEC-1: a manager cannot set is_owner on themselves", async () => {
    const me = await makeProfile(db, { role: "manager" });
    await expect(
      asUser(me, "update profiles set is_owner = true where id = $1", [me]),
    ).rejects.toThrow(/permission denied for table profiles/);
    expect((await profile(me)).is_owner).toBe(false);
  });

  it("SEC-3: a managers.manage admin cannot make themselves super admin", async () => {
    const me = await makeProfile(db, { role: "admin" });
    await grantCapability(db, me, "managers.manage");
    await expect(
      asUser(me, "update profiles set is_super_admin = true where id = $1", [me]),
    ).rejects.toThrow(/permission denied for table profiles/);
    expect((await profile(me)).is_super_admin).toBe(false);
  });

  it("SEC-3: managers.manage no longer reaches another account's profile", async () => {
    const actor = await makeProfile(db, { role: "admin" });
    await grantCapability(db, actor, "managers.manage");
    const other = await makeProfile(db, { role: "admin", displayName: "Other admin" });
    const { affectedRows } = await asUser(
      actor,
      "update profiles set display_name = 'Renamed' where id = $1",
      [other],
    );
    expect(affectedRows).toBe(0);
    expect((await profile(other)).display_name).toBe("Other admin");
  });

  it("a signed-in user can still edit their own display name and avatar", async () => {
    const me = await makeProfile(db, { role: "manager" });
    const { affectedRows } = await asUser(
      me,
      "update profiles set display_name = 'New name', avatar_url = 'a.png' where id = $1",
      [me],
    );
    expect(affectedRows).toBe(1);
    const after = await profile(me);
    expect(after.display_name).toBe("New name");
    expect(after.avatar_url).toBe("a.png");
  });

  it("an admins.manage admin can still rename another admin", async () => {
    const actor = await makeProfile(db, { role: "admin" });
    await grantCapability(db, actor, "admins.manage");
    const other = await makeProfile(db, { role: "admin", displayName: "Before" });
    const { affectedRows } = await asUser(
      actor,
      "update profiles set display_name = 'After' where id = $1",
      [other],
    );
    expect(affectedRows).toBe(1);
    expect((await profile(other)).display_name).toBe("After");
  });

  it("an admins.manage admin cannot change another account's role", async () => {
    const actor = await makeProfile(db, { role: "admin" });
    await grantCapability(db, actor, "admins.manage");
    const other = await makeProfile(db, { role: "manager" });
    await expect(
      asUser(actor, "update profiles set role = 'admin' where id = $1", [other]),
    ).rejects.toThrow(/permission denied for table profiles/);
    expect((await profile(other)).role).toBe("manager");
  });

  it("service_role can change role, ownership and super admin", async () => {
    const target = await makeProfile(db, { role: "manager" });
    await as(db, { role: "service_role" }, (d) =>
      d.query("update profiles set role = 'admin', is_super_admin = true where id = $1", [target]),
    );
    let after = await profile(target);
    expect(after.role).toBe("admin");
    expect(after.is_super_admin).toBe(true);

    // setSuperAdmin (owner only, checked in the action) writes through the
    // service client.
    await as(db, { role: "service_role" }, (d) =>
      d.query("update profiles set is_super_admin = false where id = $1", [target]),
    );
    after = await profile(target);
    expect(after.is_super_admin).toBe(false);
  });

  /*
    The trigger is a second wall behind the column grant. A superuser session
    has every grant and bypasses RLS, but is not service_role, so only the
    trigger stands between it and the privileged columns.
  */
  describe("profiles_privilege_guard (behind the grant)", () => {
    async function asSuperuserWithSub<T>(sub: string, fn: () => Promise<T>): Promise<T> {
      await db.exec("begin");
      try {
        await db.query("select set_config('request.jwt.claim.sub', $1, true)", [sub]);
        const result = await fn();
        await db.exec("commit");
        return result;
      } catch (error) {
        await db.exec("rollback");
        throw error;
      }
    }

    it("refuses a role change from anyone but the server", async () => {
      const me = await makeProfile(db, { role: "manager" });
      await expect(
        asSuperuserWithSub(me, () =>
          db.query("update profiles set role = 'admin' where id = $1", [me]),
        ),
      ).rejects.toThrow(/Only the server may change a role or ownership/);
      expect((await profile(me)).role).toBe("manager");
    });

    it("refuses is_super_admin from a non-owner", async () => {
      const me = await makeProfile(db, { role: "admin" });
      await expect(
        asSuperuserWithSub(me, () =>
          db.query("update profiles set is_super_admin = true where id = $1", [me]),
        ),
      ).rejects.toThrow(/Only the owner may grant or remove super admin/);
      expect((await profile(me)).is_super_admin).toBe(false);
    });

    it("lets the owner toggle is_super_admin", async () => {
      const fresh = await freshDb();
      try {
        const owner = await makeProfile(fresh, { role: "admin", isOwner: true });
        const target = await makeProfile(fresh, { role: "admin" });
        await fresh.exec("begin");
        await fresh.query("select set_config('request.jwt.claim.sub', $1, true)", [owner]);
        await fresh.query("update profiles set is_super_admin = true where id = $1", [target]);
        await fresh.exec("commit");
        const { rows } = await fresh.query<{ v: boolean }>(
          "select is_super_admin as v from profiles where id = $1",
          [target],
        );
        expect(rows[0].v).toBe(true);
      } finally {
        await fresh.close();
      }
    });
  });
});

describe("0032 · has_capability needs an admin role (or ownership)", () => {
  it("a manager with a stray super-admin flag holds nothing", async () => {
    const stray = await makeProfile(db, { role: "manager", isSuperAdmin: true });
    expect(await hasCapability(stray, "teams.manage")).toBe(false);
    expect(await hasCapability(stray, "admins.manage")).toBe(false);
  });

  it("a manager with a stray capability row holds nothing", async () => {
    const stray = await makeProfile(db, { role: "manager" });
    await grantCapability(db, stray, "managers.manage");
    expect(await hasCapability(stray, "managers.manage")).toBe(false);
  });

  it("an admin keeps granted capabilities, a super admin keeps everything but reopen", async () => {
    const admin = await makeProfile(db, { role: "admin" });
    await grantCapability(db, admin, "news.manage");
    expect(await hasCapability(admin, "news.manage")).toBe(true);
    expect(await hasCapability(admin, "teams.manage")).toBe(false);

    const superAdmin = await makeProfile(db, { role: "admin", isSuperAdmin: true });
    expect(await hasCapability(superAdmin, "teams.manage")).toBe(true);
    expect(await hasCapability(superAdmin, "season.reopen")).toBe(false);
  });

  it("the owner holds everything even if their profile role is not admin (R4)", async () => {
    const fresh = await freshDb();
    try {
      const owner = await makeProfile(fresh, { role: "manager", isOwner: true });
      const { rows } = await as(fresh, { role: "authenticated", sub: owner }, (d) =>
        d.query<{ v: boolean }>("select public.has_capability('season.reopen') as v"),
      );
      expect(rows[0].v).toBe(true);
    } finally {
      await fresh.close();
    }
  });
});

describe("0032 · managers: a manager edits only their own presentation", () => {
  it("SEC-7: a manager cannot rename themselves", async () => {
    const me = await makeProfile(db, { role: "manager", displayName: "Real Name" });
    await expect(
      asUser(me, "update managers set name = 'Impostor' where profile_id = $1", [me]),
    ).rejects.toThrow(/Managers may only edit their nickname, bio, socials and photo/);
    expect((await manager(me)).name).toBe("Real Name");
  });

  it("SEC-7: a manager cannot retire or reinstate themselves", async () => {
    const me = await makeProfile(db, { role: "manager" });
    await expect(
      asUser(me, "update managers set status = 'retired' where profile_id = $1", [me]),
    ).rejects.toThrow(/Managers may only edit/);
    expect((await manager(me)).status).toBe("active");
  });

  it("SEC-7: a manager cannot move their row to another profile", async () => {
    const me = await makeProfile(db, { role: "manager" });
    const { rows } = await db.query<{ id: string }>(
      "insert into auth.users (id, email) values (gen_random_uuid(), 'x@test.invalid') returning id",
    );
    await db.query(
      "insert into profiles (id, role, display_name) values ($1, 'manager', 'Spare')",
      [rows[0].id],
    );
    await expect(
      asUser(me, "update managers set profile_id = $2 where profile_id = $1", [me, rows[0].id]),
    ).rejects.toThrow(/Managers may only edit/);
    expect(await manager(me)).toBeDefined();
  });

  it("a manager can still edit nickname, bio, socials and photo (updateOwnProfile)", async () => {
    const me = await makeProfile(db, { role: "manager" });
    const { affectedRows } = await asUser(
      me,
      `update managers
         set nickname = 'Nick', bio = 'Bio', photo_url = 'p.png', socials = '{"x":"@me"}'
       where profile_id = $1`,
      [me],
    );
    expect(affectedRows).toBe(1);
    const after = await manager(me);
    expect(after.nickname).toBe("Nick");
    expect(after.bio).toBe("Bio");
    expect(after.photo_url).toBe("p.png");
    expect(after.socials).toEqual({ x: "@me" });
  });

  it("a managers.manage admin can still retire a manager (setManagerStatus)", async () => {
    const actor = await makeProfile(db, { role: "admin" });
    await grantCapability(db, actor, "managers.manage");
    const target = await makeProfile(db, { role: "manager" });
    const { affectedRows } = await asUser(
      actor,
      "update managers set status = 'retired', name = 'Renamed' where profile_id = $1",
      [target],
    );
    expect(affectedRows).toBe(1);
    const after = await manager(target);
    expect(after.status).toBe("retired");
    expect(after.name).toBe("Renamed");
  });

  it("service_role can still rename a manager (updateManager)", async () => {
    const target = await makeProfile(db, { role: "manager" });
    await as(db, { role: "service_role" }, (d) =>
      d.query("update managers set name = 'Service Name' where profile_id = $1", [target]),
    );
    expect((await manager(target)).name).toBe("Service Name");
  });
});

describe("0033 · internal engine functions are not an API (SEC-5)", () => {
  const internal = [
    "select public.recompute_stage_standings(gen_random_uuid())",
    "select public.rank_stage_standings(gen_random_uuid())",
    "select public.apply_stage_adjustments(gen_random_uuid())",
    "select public.played_for_at(gen_random_uuid(), gen_random_uuid(), gen_random_uuid())",
  ];

  for (const sql of internal) {
    const name = sql.match(/public\.(\w+)/)![1];

    it(`anon cannot call ${name}`, async () => {
      await expect(as(db, { role: "anon" }, (d) => d.query(sql))).rejects.toThrow(
        /permission denied for function/,
      );
    });

    it(`a signed-in user cannot call ${name}`, async () => {
      const me = await makeProfile(db, { role: "manager" });
      await expect(asUser(me, sql)).rejects.toThrow(/permission denied for function/);
    });

    it(`service_role can still call ${name}`, async () => {
      await expect(as(db, { role: "service_role" }, (d) => d.query(sql))).resolves.toBeDefined();
    });
  }

  it("the triggers that call them still work for an admin entering a result", async () => {
    // A league stage in Season 9's (active) Premier League, with one fixture
    // between two clubs, built as the server would build it.
    const { stageId, matchId, outsider } = await as(db, { role: "service_role" }, async (d) => {
      const { rows: stage } = await d.query<{ id: string }>(
        `insert into stages (competition_id, name, type)
         select c.id, 'Probe league', 'league'
         from competitions c join seasons s on s.id = c.season_id
         where s.number = 9 and c.code = 'VPL'
         returning id`,
      );
      const { rows: teams } = await d.query<{ id: string }>(
        "select id from teams where name <> 'NR Elite' order by name limit 2",
      );
      const { rows: match } = await d.query<{ id: string }>(
        `insert into matches (competition_id, stage_id, home_team_id, away_team_id)
         select s.competition_id, s.id, $2, $3 from stages s where s.id = $1
         returning id`,
        [stage[0].id, teams[0].id, teams[1].id],
      );
      // A player at neither club, so the MOTM guard has to ask played_for_at().
      const { rows: player } = await d.query<{ id: string }>(
        `select p.id from players p join teams t on t.id = p.team_id
         where t.name = 'NR Elite' limit 1`,
      );
      return { stageId: stage[0].id, matchId: match[0].id, outsider: player[0].id };
    });

    const scorer = await makeProfile(db, { role: "admin" });
    await grantCapability(db, scorer, "results.enter");

    // matches_recompute_standings -> recompute_stage_standings ->
    // apply_stage_adjustments + rank_stage_standings.
    const { affectedRows } = await asUser(
      scorer,
      "update matches set status = 'played', home_score = 2, away_score = 1 where id = $1",
      [matchId],
    );
    expect(affectedRows).toBe(1);
    const { rows: table } = await db.query<{ n: number }>(
      "select count(*)::int as n from standings where stage_id = $1",
      [stageId],
    );
    expect(table[0].n).toBe(2);

    // enforce_motm -> played_for_at: the trigger's own refusal, not a
    // permission error, proves the call went through.
    await expect(
      asUser(scorer, "update matches set motm_player_id = $2 where id = $1", [
        matchId,
        outsider,
      ]),
    ).rejects.toThrow(/Man of the match must play for one of the two clubs/);
  });
});

describe("0033 · schema_migrations is not client-writable (SEC-6)", () => {
  async function ledgerCount() {
    const { rows } = await db.query<{ n: number }>(
      "select count(*)::int as n from public.schema_migrations",
    );
    return rows[0].n;
  }

  it("a manager cannot delete the migration ledger", async () => {
    await db.query(
      "insert into public.schema_migrations (name, checksum) values ('probe.sql', 'abc') on conflict do nothing",
    );
    const before = await ledgerCount();
    expect(before).toBeGreaterThan(0);
    const me = await makeProfile(db, { role: "manager" });
    await expect(
      asUser(me, "delete from public.schema_migrations where name <> ''"),
    ).rejects.toThrow(/permission denied for table schema_migrations/);
    expect(await ledgerCount()).toBe(before);
  });

  it("anon cannot read or write it", async () => {
    await expect(
      as(db, { role: "anon" }, (d) => d.query("select * from public.schema_migrations")),
    ).rejects.toThrow(/permission denied for table schema_migrations/);
    await expect(
      as(db, { role: "anon" }, (d) =>
        d.query("insert into public.schema_migrations (name, checksum) values ('x', 'y')"),
      ),
    ).rejects.toThrow(/permission denied for table schema_migrations/);
  });

  it("new tables no longer give authenticated write access by default", async () => {
    const fresh = await freshDb();
    try {
      await fresh.exec("create table public.probe_default_grants (id int primary key)");
      const { rows } = await fresh.query<{ ins: boolean; upd: boolean; del: boolean; sel: boolean }>(
        `select has_table_privilege('authenticated', 'public.probe_default_grants', 'insert') as ins,
                has_table_privilege('authenticated', 'public.probe_default_grants', 'update') as upd,
                has_table_privilege('authenticated', 'public.probe_default_grants', 'delete') as del,
                has_table_privilege('authenticated', 'public.probe_default_grants', 'select') as sel`,
      );
      expect(rows[0]).toEqual({ ins: false, upd: false, del: false, sel: true });
    } finally {
      await fresh.close();
    }
  });
});
