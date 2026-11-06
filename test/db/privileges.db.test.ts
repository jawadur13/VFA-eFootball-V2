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
