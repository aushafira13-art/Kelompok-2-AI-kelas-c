-- TeamSync — helper functions, plan limits, triggers, RPCs

-- auth.uid() exists in Supabase; provide the same contract locally for tests.
create or replace function public.current_user_id()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger workspaces_updated_at before update on public.workspaces
  for each row execute function public.set_updated_at();
create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();
create trigger meetings_updated_at before update on public.meetings
  for each row execute function public.set_updated_at();
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------ membership
create or replace function public.is_workspace_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = public.current_user_id()
  );
$$;

create or replace function public.member_role(ws uuid)
returns public.workspace_role
language sql
stable
security definer
set search_path = public
as $$
  select m.role from public.workspace_members m
  where m.workspace_id = ws and m.user_id = public.current_user_id();
$$;

create or replace function public.has_workspace_role(ws uuid, roles public.workspace_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.member_role(ws) = any (roles), false);
$$;

-- --------------------------------------------------------------- plans
-- Limits are data, not code: change them in one place.
create or replace function public.plan_limits(p public.plan_tier)
returns table (max_workspaces integer, max_members integer, ai_enabled boolean)
language sql
immutable
as $$
  select t.max_workspaces, t.max_members, t.ai_enabled from (values
    ('free'::public.plan_tier, 2, 5, false),
    ('pro'::public.plan_tier, 20, 20, true),
    ('organization'::public.plan_tier, null::integer, 100, true)
  ) as t(plan, max_workspaces, max_members, ai_enabled)
  where t.plan = p;
$$;

create or replace function public.workspace_plan(ws uuid)
returns public.plan_tier
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select s.plan from public.subscriptions s
      where s.workspace_id = ws and s.status = 'active'),
    (select w.plan from public.workspaces w where w.id = ws),
    'free'::public.plan_tier
  );
$$;

-- A user may own at most `max_workspaces` workspaces on the free plan.
create or replace function public.enforce_workspace_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  select max_workspaces into v_limit from public.plan_limits(new.plan);
  if v_limit is null then
    return new;
  end if;

  select count(*) into v_count
  from public.workspaces w
  where w.owner_id = new.owner_id and w.plan = new.plan;

  if v_count >= v_limit then
    raise exception 'workspace_limit_reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger workspaces_enforce_limit before insert on public.workspaces
  for each row execute function public.enforce_workspace_limit();

create or replace function public.enforce_member_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
  v_plan public.plan_tier;
begin
  v_plan := public.workspace_plan(new.workspace_id);
  select max_members into v_limit from public.plan_limits(v_plan);
  if v_limit is null then
    return new;
  end if;

  select count(*) into v_count
  from public.workspace_members m
  where m.workspace_id = new.workspace_id;

  if v_count >= v_limit then
    raise exception 'workspace_member_limit_reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger workspace_members_enforce_limit before insert on public.workspace_members
  for each row execute function public.enforce_member_limit();

-- ------------------------------------------------------------ bootstrap
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, locale)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case when new.raw_user_meta_data ->> 'locale' = 'id' then 'id' else 'en' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.add_workspace_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (workspace_id, user_id) do update set role = 'owner';

  insert into public.subscriptions (workspace_id, plan, status)
  values (new.id, new.plan, 'active')
  on conflict (workspace_id) do nothing;
  return new;
end;
$$;

create trigger workspaces_add_owner after insert on public.workspaces
  for each row execute function public.add_workspace_owner();

-- Keep workspace_id consistent with the parent project / task.
create or replace function public.sync_task_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workspace uuid;
begin
  select p.workspace_id into v_workspace from public.projects p where p.id = new.project_id;
  if v_workspace is null then
    raise exception 'project_not_found';
  end if;
  new.workspace_id := v_workspace;

  if new.assignee_id is not null and not exists (
    select 1 from public.workspace_members m
    where m.workspace_id = v_workspace and m.user_id = new.assignee_id
  ) then
    raise exception 'assignee_not_a_member' using errcode = 'check_violation';
  end if;

  if new.status = 'done' and new.completed_at is null then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_sync_workspace before insert or update on public.tasks
  for each row execute function public.sync_task_workspace();

create or replace function public.sync_comment_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select t.workspace_id into new.workspace_id from public.tasks t where t.id = new.task_id;
  return new;
end;
$$;

create trigger comments_sync_workspace before insert or update on public.comments
  for each row execute function public.sync_comment_workspace();

-- Billing plan changes go through the payment worker, never the browser.
create or replace function public.guard_workspace_plan()
returns trigger
language plpgsql
as $$
begin
  if new.plan is distinct from old.plan and public.current_user_id() is not null then
    raise exception 'plan_change_requires_billing' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger workspaces_guard_plan before update of plan on public.workspaces
  for each row execute function public.guard_workspace_plan();

-- --------------------------------------------------------- notifications
create or replace function public.notify_task_assignee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assignee_id is not null
     and new.assignee_id is distinct from (case when tg_op = 'INSERT' then null else old.assignee_id end)
     and new.assignee_id is distinct from public.current_user_id() then
    insert into public.notifications (user_id, workspace_id, type, title, body, link)
    values (new.assignee_id, new.workspace_id, 'task_assigned', new.title,
            'A task was assigned to you.', '/app/w/' || new.workspace_id || '/tasks');
  end if;
  return new;
end;
$$;

create trigger tasks_notify_assignee after insert or update of assignee_id on public.tasks
  for each row execute function public.notify_task_assignee();

-- ------------------------------------------------------------- RPC calls
create or replace function public.create_workspace(ws_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.current_user_id();
  v_slug text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  v_slug := regexp_replace(lower(ws_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then
    v_slug := 'workspace';
  end if;
  v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  insert into public.workspaces (name, slug, owner_id)
  values (trim(ws_name), v_slug, v_uid)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.accept_invitation(raw_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.current_user_id();
  v_email text;
  v_inv public.invitations;
  v_hash text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select email into v_email from auth.users where id = v_uid;
  v_hash := encode(sha256(convert_to(raw_token, 'UTF8')), 'hex');

  select * into v_inv from public.invitations
  where token_hash = v_hash and status = 'pending'
  for update;

  if v_inv.id is null then
    raise exception 'invitation_not_found';
  end if;
  if v_inv.expires_at < now() then
    update public.invitations set status = 'expired' where id = v_inv.id;
    raise exception 'invitation_expired';
  end if;
  if lower(v_inv.email) <> lower(coalesce(v_email, '')) then
    raise exception 'invitation_email_mismatch';
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_inv.workspace_id, v_uid, v_inv.role)
  on conflict (workspace_id, user_id) do update set role = excluded.role;

  update public.invitations
  set status = 'accepted', accepted_at = now()
  where id = v_inv.id;

  return v_inv.workspace_id;
end;
$$;

-- Dashboard metrics straight from the database.
create or replace function public.workspace_metrics(ws uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_workspace_member(ws) then
    raise exception 'not_a_workspace_member' using errcode = '42501';
  end if;
  return (
  select jsonb_build_object(
    'projects', (select count(*) from public.projects p where p.workspace_id = ws and p.status <> 'archived'),
    'active_projects', (select count(*) from public.projects p where p.workspace_id = ws and p.status = 'active'),
    'tasks', (select count(*) from public.tasks t where t.workspace_id = ws),
    'completed_tasks', (select count(*) from public.tasks t where t.workspace_id = ws and t.status = 'done'),
    'overdue_tasks', (select count(*) from public.tasks t where t.workspace_id = ws and t.status <> 'done' and t.due_date < current_date),
    'members', (select count(*) from public.workspace_members m where m.workspace_id = ws),
    'upcoming_meetings', (select count(*) from public.meetings m where m.workspace_id = ws and m.starts_at >= now() and m.status <> 'cancelled')
  ));
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.workspace_metrics(uuid) from public';
    execute 'grant execute on function public.workspace_metrics(uuid) to authenticated';
    execute 'revoke all on function public.create_workspace(text) from public';
    execute 'grant execute on function public.create_workspace(text) to authenticated';
    execute 'revoke all on function public.accept_invitation(text) from public';
    execute 'grant execute on function public.accept_invitation(text) to authenticated';
  end if;
end;
$$;
