-- Development seed. Fake people, fake data, real relationships.
-- Password for every demo account: password123 (local development only).
-- Never run this against a production project.

insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at)
values
  ('11111111-1111-1111-1111-111111111111', 'ayu@campus.ac.id',
   '{"full_name": "Ayu Pratama", "locale": "id"}'::jsonb, now()),
  ('22222222-2222-2222-2222-222222222222', 'bagas@campus.ac.id',
   '{"full_name": "Bagas Nugroho", "locale": "id"}'::jsonb, now()),
  ('33333333-3333-3333-3333-333333333333', 'citra@campus.ac.id',
   '{"full_name": "Citra Lestari", "locale": "en"}'::jsonb, now())
on conflict (id) do nothing;

insert into public.workspaces (id, name, slug, description, owner_id)
values (
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'Tim Riset UX',
  'tim-riset-ux',
  'Riset pengguna dan prototipe untuk aplikasi kampus.',
  '11111111-1111-1111-1111-111111111111'
)
on conflict (id) do nothing;

insert into public.workspace_members (workspace_id, user_id, role)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'admin'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'member')
on conflict do nothing;

insert into public.projects (id, workspace_id, name, description, status, deadline, created_by)
values (
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'Riset Pengguna Awal',
  'Wawancara, sintesis temuan, dan prototipe alur onboarding.',
  'active',
  current_date + 21,
  '11111111-1111-1111-1111-111111111111'
)
on conflict (id) do nothing;

insert into public.tasks (id, project_id, title, description, status, priority, assignee_id, created_by, due_date, estimated_hours, position)
values
  ('cccccccc-cccc-cccc-cccc-cccccccccc01', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Susun panduan wawancara', 'Sepuluh pertanyaan terbuka untuk mahasiswa baru.',
   'done', 'medium', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', current_date - 3, 3, 1000),
  ('cccccccc-cccc-cccc-cccc-cccccccccc02', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Rekrut 8 partisipan', 'Campur mahasiswa tahun pertama dan ketiga.',
   'in_progress', 'high', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', current_date + 2, 5, 2000),
  ('cccccccc-cccc-cccc-cccc-cccccccccc03', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Sintesis temuan wawancara', 'Afinitas diagram dan tiga insight utama.',
   'todo', 'high', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', current_date + 6, 6, 1000),
  ('cccccccc-cccc-cccc-cccc-cccccccccc04', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Prototipe alur onboarding', 'Figma, tiga layar, bisa diklik.',
   'review', 'urgent', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', current_date - 1, 8, 1000),
  ('cccccccc-cccc-cccc-cccc-cccccccccc05', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Uji usability prototipe', 'Lima sesi, catat waktu penyelesaian tugas.',
   'todo', 'medium', null, '11111111-1111-1111-1111-111111111111', current_date + 12, 4, 2000),
  ('cccccccc-cccc-cccc-cccc-cccccccccc06', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   'Tulis laporan akhir', 'Maksimal 12 halaman, format template kampus.',
   'todo', 'low', '33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', current_date + 18, 10, 3000)
on conflict (id) do nothing;

insert into public.comments (task_id, author_id, body)
values
  ('cccccccc-cccc-cccc-cccc-cccccccccc02', '11111111-1111-1111-1111-111111111111',
   'Sudah dapat empat orang, butuh empat lagi dari fakultas lain.'),
  ('cccccccc-cccc-cccc-cccc-cccccccccc04', '22222222-2222-2222-2222-222222222222',
   'Versi kedua sudah saya unggah, tolong cek alur verifikasi email.')
on conflict do nothing;

insert into public.meetings (id, workspace_id, project_id, title, description, starts_at, ends_at, location, status, created_by)
values (
  'dddddddd-dddd-dddd-dddd-dddddddddddd',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'Review prototipe',
  'Bahas temuan usability dan revisi alur.',
  date_trunc('day', now()) + interval '2 days 14 hours',
  date_trunc('day', now()) + interval '2 days 15 hours',
  'Google Meet',
  'scheduled',
  '11111111-1111-1111-1111-111111111111'
)
on conflict (id) do nothing;

insert into public.notifications (user_id, workspace_id, type, title, body, link)
select '22222222-2222-2222-2222-222222222222',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'task_assigned',
       'Prototipe alur onboarding',
       'A task was assigned to you.',
       '/app/w/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/tasks'
where not exists (
  select 1 from public.notifications n
  where n.user_id = '22222222-2222-2222-2222-222222222222'
    and n.type = 'task_assigned'
);
