/**
 * Real RLS + constraint tests against a real Postgres engine (PGlite, in-memory).
 * Applies every migration in order, seeds fixtures, then switches into the
 * `authenticated` role per user — exactly what Supabase does at request time.
 *
 * Run: pnpm test:rls
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, "..", "migrations");

const db = new PGlite();
const results = [];

function check(name, fn) {
  return (async () => {
    try {
      await fn();
      results.push({ name, ok: true });
    } catch (error) {
      results.push({ name, ok: false, error: error.message });
    }
  })();
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectError(promise, fragment) {
  try {
    await promise;
  } catch (error) {
    assert(
      error.message.toLowerCase().includes(fragment.toLowerCase()),
      `expected error containing "${fragment}", got "${error.message}"`,
    );
    return;
  }
  throw new Error(`expected an error containing "${fragment}", but the query succeeded`);
}

async function asUser(uid, fn) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

// ---------------------------------------------------------------- bootstrap
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb default '{}'::jsonb,
    email_confirmed_at timestamptz
  );
`);

const files = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
for (const file of files) {
  await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
}

const AYU = "11111111-1111-1111-1111-111111111111";
const BAGAS = "22222222-2222-2222-2222-222222222222";
const CITRA = "33333333-3333-3333-3333-333333333333";
const DIMAS = "44444444-4444-4444-4444-444444444444";
const EKA = "55555555-5555-5555-5555-555555555555";
const FIKA = "66666666-6666-6666-6666-666666666666";
const OUTSIDER = "77777777-7777-7777-7777-777777777777";
const GITA = "88888888-8888-8888-8888-888888888888";
const WS = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OTHER_WS = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
const PROJECT = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const OTHER_PROJECT = "ffffffff-ffff-ffff-ffff-ffffffffff01";

await db.query(
  `insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
   values ($1,'ayu@campus.ac.id','{"full_name":"Ayu"}',now()),
          ($2,'bagas@campus.ac.id','{"full_name":"Bagas"}',now()),
          ($3,'citra@campus.ac.id','{"full_name":"Citra"}',now()),
          ($4,'dimas@campus.ac.id','{"full_name":"Dimas"}',now()),
          ($5,'eka@campus.ac.id','{"full_name":"Eka"}',now()),
          ($6,'fika@campus.ac.id','{"full_name":"Fika"}',now()),
          ($7,'outsider@campus.ac.id','{"full_name":"Outsider"}',now()),
          ($8,'gita@campus.ac.id','{"full_name":"Gita"}',now())`,
  [AYU, BAGAS, CITRA, DIMAS, EKA, FIKA, OUTSIDER, GITA],
);

const profiles = await db.query("select count(*)::int as n from public.profiles");
assert(profiles.rows[0].n === 8, "signup trigger should create one profile per user");

// Workspace A: Ayu owner, Bagas admin, Citra member. Workspace B: Bagas owner.
await db.query(
  `insert into public.workspaces (id, name, slug, owner_id) values ($1,'Tim Riset UX','tim-riset-ux',$2)`,
  [WS, AYU],
);
await db.query(
  `insert into public.workspace_members (workspace_id, user_id, role) values ($1,$2,'admin'),($1,$3,'member')`,
  [WS, BAGAS, CITRA],
);
await db.query(
  `insert into public.workspaces (id, name, slug, owner_id) values ($1,'Proyek Banding','proyek-banding',$2)`,
  [OTHER_WS, BAGAS],
);
await db.query(
  `insert into public.projects (id, workspace_id, name, created_by) values ($1,$2,'Riset Pengguna Awal',$3)`,
  [PROJECT, WS, AYU],
);
await db.query(
  `insert into public.projects (id, workspace_id, name, created_by) values ($1,$2,'Proyek Lain',$3)`,
  [OTHER_PROJECT, OTHER_WS, BAGAS],
);

// ------------------------------------------------------------------- tests
await check("anon cannot read workspaces", async () => {
  await db.exec("set role anon");
  try {
    const rows = await db.query("select * from public.workspaces");
    assert(rows.rows.length === 0, "anon should see no rows");
  } catch (error) {
    assert(/permission denied/.test(error.message), `unexpected error: ${error.message}`);
  } finally {
    await db.exec("reset role");
  }
});

await check("member sees own workspace only", async () => {
  const rows = await asUser(CITRA, () => db.query("select id from public.workspaces"));
  const ids = rows.rows.map((r) => r.id);
  assert(ids.includes(WS), "Citra should see workspace A");
  assert(!ids.includes(OTHER_WS), "Citra must not see workspace B");
});

await check("outsider cannot read tasks", async () => {
  const rows = await asUser(OUTSIDER, () => db.query("select * from public.tasks"));
  assert(rows.rows.length === 0, "outsider should see no tasks");
});

await check("member can create a task in own workspace", async () => {
  const rows = await asUser(CITRA, () =>
    db.query(
      `insert into public.tasks (project_id, title, created_by, workspace_id)
       values ($1,'Tugas baru',$2,$3) returning id, workspace_id`,
      [PROJECT, CITRA, WS],
    ),
  );
  assert(rows.rows[0].workspace_id === WS, "workspace_id should be derived from the project");
});

await check("member cannot create a task in another workspace", async () => {
  await expectError(
    asUser(CITRA, () =>
      db.query(
        `insert into public.tasks (project_id, title, created_by, workspace_id)
         values ($1,'Tugas ilegal',$2,$3)`,
        [OTHER_PROJECT, CITRA, OTHER_WS],
      ),
    ),
    "row-level security",
  );
});

await check("assignee must be a workspace member", async () => {
  await expectError(
    asUser(AYU, () =>
      db.query(
        `insert into public.tasks (project_id, title, created_by, workspace_id, assignee_id)
         values ($1,'Tugas salah orang',$2,$3,$4)`,
        [PROJECT, AYU, WS, OUTSIDER],
      ),
    ),
    "assignee_not_a_member",
  );
});

await check("member cannot update workspace settings", async () => {
  const rows = await asUser(CITRA, () =>
    db.query("update public.workspaces set name = 'Hacked' where id = $1 returning id", [WS]),
  );
  assert(rows.rows.length === 0, "RLS should filter the row out of the update");
  const name = await db.query("select name from public.workspaces where id = $1", [WS]);
  assert(name.rows[0].name === "Tim Riset UX", "name must be unchanged");
});

await check("owner can update workspace settings", async () => {
  const rows = await asUser(AYU, () =>
    db.query("update public.workspaces set name = 'Tim Riset UX 2' where id = $1 returning id", [WS]),
  );
  assert(rows.rows.length === 1, "owner should update exactly one row");
});

await check("only owner may change member roles", async () => {
  const adminTry = await asUser(BAGAS, () =>
    db.query("update public.workspace_members set role = 'admin' where workspace_id = $1 and user_id = $2 returning user_id", [WS, CITRA]),
  );
  assert(adminTry.rows.length === 0, "admin must not change roles");
  const ownerTry = await asUser(AYU, () =>
    db.query("update public.workspace_members set role = 'admin' where workspace_id = $1 and user_id = $2 returning user_id", [WS, CITRA]),
  );
  assert(ownerTry.rows.length === 1, "owner should be able to promote a member");
  await asUser(AYU, () =>
    db.query("update public.workspace_members set role = 'member' where workspace_id = $1 and user_id = $2", [WS, CITRA]),
  );
});

await check("member cannot read invitations, admin can", async () => {
  await db.query(
    `insert into public.invitations (workspace_id, email, token_hash, invited_by)
     values ($1,'fika@campus.ac.id','hash-1',$2)`,
    [WS, AYU],
  );
  const asMember = await asUser(CITRA, () => db.query("select * from public.invitations"));
  assert(asMember.rows.length === 0, "member should not see invitations");
  const asAdmin = await asUser(BAGAS, () => db.query("select * from public.invitations"));
  assert(asAdmin.rows.length === 1, "admin should see invitations");
});

await check("invitation token accepts once for the right email", async () => {
  const token = "invite-token-abc";
  await db.query("delete from public.invitations");
  await db.query(
    `insert into public.invitations (workspace_id, email, token_hash, invited_by, expires_at)
     values ($1,'fika@campus.ac.id', encode(sha256(convert_to($2,'UTF8')),'hex'), $3, now() + interval '2 days')`,
    [WS, token, AYU],
  );
  await expectError(asUser(OUTSIDER, () => db.query("select public.accept_invitation($1)", [token])), "invitation_email_mismatch");
  const rows = await asUser(FIKA, () => db.query("select public.accept_invitation($1) as ws", [token]));
  assert(rows.rows[0].ws === WS, "accepting should return the workspace id");
  await expectError(asUser(FIKA, () => db.query("select public.accept_invitation($1)", [token])), "invitation_not_found");
});

await check("free plan allows 2 owned workspaces, then blocks", async () => {
  await asUser(AYU, async () => {
    await db.query("select public.create_workspace('Workspace Kedua')");
  });
  await expectError(
    asUser(AYU, () => db.query("select public.create_workspace('Workspace Ketiga')")),
    "workspace_limit_reached",
  );
});

await check("free plan caps members at 5", async () => {
  const fifth = await asUser(AYU, () =>
    db.query(
      `insert into public.workspace_members (workspace_id, user_id, role) values ($1,$2,'member') returning user_id`,
      [WS, DIMAS],
    ),
  );
  assert(fifth.rows.length === 1, "fifth member should fit on the free plan");
  await expectError(
    asUser(AYU, () =>
      db.query(
        `insert into public.workspace_members (workspace_id, user_id, role) values ($1,$2,'member')`,
        [WS, EKA],
      ),
    ),
    "workspace_member_limit_reached",
  );
});

await check("plan cannot be changed from the client", async () => {
  await expectError(
    asUser(AYU, () => db.query("update public.workspaces set plan = 'pro' where id = $1", [WS])),
    "plan_change_requires_billing",
  );
});

await check("member can leave, admin cannot remove the owner", async () => {
  const leave = await asUser(CITRA, () =>
    db.query("delete from public.workspace_members where workspace_id = $1 and user_id = $2 returning user_id", [WS, CITRA]),
  );
  assert(leave.rows.length === 1, "member should be able to leave");
  const removeOwner = await asUser(BAGAS, () =>
    db.query("delete from public.workspace_members where workspace_id = $1 and user_id = $2 returning user_id", [WS, AYU]),
  );
  assert(removeOwner.rows.length === 0, "admin must not remove the owner");
});

await check("notifications are private to their user", async () => {
  await db.query(
    `insert into public.notifications (user_id, workspace_id, type, title)
     values ($1,$2,'task_assigned','Private')`,
    [BAGAS, WS],
  );
  const own = await asUser(BAGAS, () => db.query("select * from public.notifications"));
  const other = await asUser(AYU, () => db.query("select * from public.notifications"));
  assert(own.rows.length >= 1, "owner of the notification sees it");
  assert(other.rows.length === 0, "nobody else sees it");
});

await check("workspace_metrics is membership-guarded", async () => {
  const ok = await asUser(AYU, () => db.query("select public.workspace_metrics($1) as m", [WS]));
  assert(ok.rows[0].m.tasks >= 0, "member gets metrics");
  await expectError(asUser(GITA, () => db.query("select public.workspace_metrics($1)", [WS])), "not_a_workspace_member");
});

await check("project roster follows workspace roles", async () => {
  const added = await asUser(BAGAS, () =>
    db.query(
      `insert into public.project_members (project_id, user_id, workspace_id, added_by)
       values ($1,$2,$3,$4) returning user_id`,
      [PROJECT, DIMAS, WS, BAGAS],
    ),
  );
  assert(added.rows.length === 1, "admin can add a workspace member to the project");

  await expectError(
    asUser(FIKA, () =>
      db.query(
        `insert into public.project_members (project_id, user_id, workspace_id)
         values ($1,$2,$3)`,
        [PROJECT, FIKA, WS],
      ),
    ),
    "row-level security",
  );

  const outsider = await asUser(GITA, () => db.query("select * from public.project_members"));
  assert(outsider.rows.length === 0, "non-members cannot read the roster");
});

await check("subscription is member-readable and billing-only to change", async () => {
  const member = await asUser(AYU, () => db.query("select plan, status from public.subscriptions where workspace_id = $1", [WS]));
  assert(member.rows.length === 1, "members can read their workspace subscription");

  const outsider = await asUser(GITA, () => db.query("select * from public.subscriptions"));
  assert(outsider.rows.length === 0, "non-members cannot read subscriptions");

  await expectError(
    asUser(AYU, () => db.query("update public.workspaces set plan = 'pro' where id = $1", [WS])),
    "plan_change_requires_billing",
  );

  await expectError(
    asUser(AYU, () => db.query("insert into public.webhook_events (provider, event_id, payload) values ('midtrans','x','{}')")),
    "row-level security",
  );
});

// ------------------------------------------------------------------ report
const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : `\n      ${r.error}`}`);
}
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
await db.close();
process.exit(failed.length === 0 ? 0 : 1);
