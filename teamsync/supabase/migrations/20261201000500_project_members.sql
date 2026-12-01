-- ------------------------------------------------------- project members
-- Lets a project pull a subset of workspace members onto its roster.
create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index project_members_user_idx on public.project_members (user_id);

alter table public.project_members enable row level security;

create policy project_members_select on public.project_members
  for select using (public.is_workspace_member(workspace_id));

create policy project_members_insert on public.project_members
  for insert with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[])
    and exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = project_members.workspace_id
        and wm.user_id = project_members.user_id
    )
  );

create policy project_members_delete on public.project_members
  for delete using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

grant select, insert, delete on public.project_members to authenticated;
