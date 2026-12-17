-- TeamSync — storage buckets and avatar policies.
-- Guarded so the migration also runs on a bare Postgres used for policy tests.

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do nothing;

    execute $policy$
      create policy avatars_read on storage.objects
        for select to authenticated
        using (bucket_id = 'avatars');
    $policy$;

    execute $policy$
      create policy avatars_write_own on storage.objects
        for insert to authenticated
        with check (
          bucket_id = 'avatars'
          and (storage.foldername(name))[1] = public.current_user_id()::text
        );
    $policy$;

    execute $policy$
      create policy avatars_update_own on storage.objects
        for update to authenticated
        using (
          bucket_id = 'avatars'
          and (storage.foldername(name))[1] = public.current_user_id()::text
        );
    $policy$;

    execute $policy$
      create policy avatars_delete_own on storage.objects
        for delete to authenticated
        using (
          bucket_id = 'avatars'
          and (storage.foldername(name))[1] = public.current_user_id()::text
        );
    $policy$;
  end if;
end;
$$;
