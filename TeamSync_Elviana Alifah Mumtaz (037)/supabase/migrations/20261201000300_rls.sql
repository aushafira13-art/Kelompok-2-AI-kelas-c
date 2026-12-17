-- TeamSync — Row Level Security
-- Every user-facing table is protected. Service-role access (worker) bypasses RLS
-- by design; nothing in the browser can.

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.comments enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_availability enable row level security;
alter table public.notifications enable row level security;
alter table public.subscriptions enable row level security;
alter table public.webhook_events enable row level security;

-- ---------------------------------------------------------------- profiles
create policy profiles_select_self_or_teammate on public.profiles
  for select to authenticated
  using (
    id = public.current_user_id()
    or exists (
      select 1
      from public.workspace_members me
      join public.workspace_members them on them.workspace_id = me.workspace_id
      where me.user_id = public.current_user_id() and them.user_id = profiles.id
    )
  );

create policy profiles_insert_self on public.profiles
  for insert to authenticated
  with check (id = public.current_user_id());

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = public.current_user_id())
  with check (id = public.current_user_id());

-- -------------------------------------------------------------- workspaces
create policy workspaces_select_member on public.workspaces
  for select to authenticated
  using (public.is_workspace_member(id));

create policy workspaces_insert_self_owned on public.workspaces
  for insert to authenticated
  with check (owner_id = public.current_user_id());

create policy workspaces_update_admin on public.workspaces
  for update to authenticated
  using (public.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]))
  with check (public.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]));

create policy workspaces_delete_owner on public.workspaces
  for delete to authenticated
  using (public.has_workspace_role(id, array['owner']::public.workspace_role[]));

-- -------------------------------------------------------- workspace_members
create policy members_select_member on public.workspace_members
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy members_insert_admin on public.workspace_members
  for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

create policy members_update_owner on public.workspace_members
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner']::public.workspace_role[]));

create policy members_delete_self_or_admin on public.workspace_members
  for delete to authenticated
  using (
    user_id = public.current_user_id()
    or (
      public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
      and role <> 'owner'
    )
  );

-- ------------------------------------------------------------- invitations
create policy invitations_select_admin on public.invitations
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

create policy invitations_insert_admin on public.invitations
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
    and invited_by = public.current_user_id()
    and role <> 'owner'
  );

create policy invitations_update_admin on public.invitations
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

create policy invitations_delete_admin on public.invitations
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

-- ---------------------------------------------------------------- projects
create policy projects_select_member on public.projects
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy projects_insert_member on public.projects
  for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = public.current_user_id()
  );

create policy projects_update_member on public.projects
  for update to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy projects_delete_admin on public.projects
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

-- ------------------------------------------------------------------- tasks
create policy tasks_select_member on public.tasks
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy tasks_insert_member on public.tasks
  for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = public.current_user_id()
  );

create policy tasks_update_member on public.tasks
  for update to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy tasks_delete_creator_or_admin on public.tasks
  for delete to authenticated
  using (
    created_by = public.current_user_id()
    or public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

-- ---------------------------------------------------------------- comments
create policy comments_select_member on public.comments
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy comments_insert_member on public.comments
  for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and author_id = public.current_user_id()
  );

create policy comments_update_author on public.comments
  for update to authenticated
  using (author_id = public.current_user_id())
  with check (author_id = public.current_user_id());

create policy comments_delete_author_or_admin on public.comments
  for delete to authenticated
  using (
    author_id = public.current_user_id()
    or public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

-- ---------------------------------------------------------------- meetings
create policy meetings_select_member on public.meetings
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy meetings_insert_member on public.meetings
  for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = public.current_user_id()
  );

create policy meetings_update_creator_or_admin on public.meetings
  for update to authenticated
  using (
    created_by = public.current_user_id()
    or public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  )
  with check (
    created_by = public.current_user_id()
    or public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

create policy meetings_delete_creator_or_admin on public.meetings
  for delete to authenticated
  using (
    created_by = public.current_user_id()
    or public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
  );

-- ----------------------------------------------------- meeting_availability
create policy availability_select_member on public.meeting_availability
  for select to authenticated
  using (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_availability.meeting_id
        and public.is_workspace_member(m.workspace_id)
    )
  );

create policy availability_write_self on public.meeting_availability
  for insert to authenticated
  with check (
    user_id = public.current_user_id()
    and exists (
      select 1 from public.meetings m
      where m.id = meeting_availability.meeting_id
        and public.is_workspace_member(m.workspace_id)
    )
  );

create policy availability_update_self on public.meeting_availability
  for update to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

create policy availability_delete_self on public.meeting_availability
  for delete to authenticated
  using (user_id = public.current_user_id());

-- ----------------------------------------------------------- notifications
create policy notifications_select_self on public.notifications
  for select to authenticated
  using (user_id = public.current_user_id());

create policy notifications_update_self on public.notifications
  for update to authenticated
  using (user_id = public.current_user_id())
  with check (user_id = public.current_user_id());

create policy notifications_delete_self on public.notifications
  for delete to authenticated
  using (user_id = public.current_user_id());

-- ----------------------------------------------------------- subscriptions
create policy subscriptions_select_member on public.subscriptions
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

-- webhook_events: no policies — service role only.

-- Table privileges for the authenticated role; RLS still decides row access.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema public to authenticated';
    execute 'grant select, insert, update, delete on all tables in schema public to authenticated';
    execute 'grant execute on all functions in schema public to authenticated';
  end if;
end;
$$;
