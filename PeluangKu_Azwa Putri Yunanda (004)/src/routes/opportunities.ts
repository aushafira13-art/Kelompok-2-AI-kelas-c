import { Hono } from 'hono';

/** Fase 2: implement search/filter/pagination/skema dari INTI produk (Fase 2). */
export const opportunities = async (c: any) => {
  const db = c.env.DB as D1Database;

  const url = new URL(c.req.url);
  const search = url.searchParams.get('search') ?? '';
  const category = url.searchParams.get('category') ?? '';
  const location = url.searchParams.get('location') ?? '';
  const isRemote = url.searchParams.get('is_remote');
  const field = url.searchParams.get('field') ?? '';
  const paymentType = url.searchParams.get('payment_type') ?? '';
  const orderBy = url.searchParams.get('order_by') ?? 'relevance';
  const pageRaw = url.searchParams.get('page') ?? '1';
  const page = Math.max(1, Number.isFinite(Number(pageRaw)) ? Number(pageRaw) : 1);
  const limitRaw = url.searchParams.get('limit') ?? '20';
  const limit = Math.min(
    50,
    Math.max(1, Number.isFinite(Number(limitRaw)) ? Number(limitRaw) : 20),
  );

  // Build WHERE clause as array (safer than string replace)
  const whereClauses: string[] = [];
  const whereParams: any[] = [];

  const addWhere = (clause: string, param: any) => {
    if (clause) {
      whereClauses.push(clause);
      whereParams.push(param);
    }
  };

  if (search.trim()) {
    const q = search.trim();
    whereClauses.push('(o.title LIKE ? OR o.company_name LIKE ? OR o.field LIKE ?)');
    const like = `%${q}%`;
    whereParams.push(like, like, like);
  }
  if (category) {
    whereClauses.push('o.category = ?');
    whereParams.push(category);
  }
  if (location) {
    whereClauses.push('o.location LIKE ?');
    whereParams.push(`%${location}%`);
  }
  if (isRemote !== null) {
    whereClauses.push('o.is_remote = ?');
    whereParams.push(isRemote === 'true' ? 1 : 0);
  }
  if (field) {
    whereClauses.push('o.field LIKE ?');
    whereParams.push(`%${field}%`);
  }
  if (paymentType) {
    whereClauses.push('o.payment_type = ?');
    whereParams.push(paymentType);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  // COUNT query
  const countSql = `SELECT COUNT(*) AS cnt FROM opportunities o ${whereSql}`;
  const countRes = await db
    .prepare(countSql)
    .bind(...whereParams)
    .all();
  const total = (countRes.results[0]?.cnt ?? 0) as number;

  const offset = (page - 1) * limit;
  let orderBySql = 'o.created_at DESC';
  if (orderBy === 'deadline-asc') orderBySql = 'o.deadline ASC';
  else if (orderBy === 'deadline-desc') orderBySql = 'o.deadline DESC';
  else if (orderBy === 'pay-high') orderBySql = 'o.payment_type DESC';
  else if (orderBy === 'pay-low') orderBySql = 'o.payment_type ASC';
  const selectSql = `
    SELECT o.id, o.company_id, o.title, o.category, o.company_name, o.location,
           o.is_remote, o.field, o.payment_type, o.description, o.requirements,
           o.deadline, o.verified, o.created_at, o.updated_at
    FROM opportunities o ${whereSql}
    ORDER BY ${orderBySql}
    LIMIT ? OFFSET ?
  `;
  const res = await db
    .prepare(selectSql)
    .bind(...whereParams, limit, offset)
    .all();
  const opportunities = res.results as any[];

  return c.json({
    ok: true,
    data: opportunities,
    total,
    page,
    limit,
    pages: Math.ceil(total / Math.max(limit, 1)),
  });
};

/** GET /api/opportunities/:id — detail peluang (termasuk company_name, skor risiko, badge). */
export async function opportunity(c: any) {
  const db = c.env.DB as D1Database;
  const id = c.req.param('id');

  const res = await db
    .prepare(
      `SELECT o.id, o.company_id, o.title, o.category, o.company_name, o.location,
            o.is_remote, o.field, o.payment_type, o.description, o.requirements,
            o.deadline, o.verified, o.created_at, o.updated_at,
            co.name AS company_name_joined
     FROM opportunities o
     LEFT JOIN companies co ON co.id = o.company_id
     WHERE o.id = ?`,
    )
    .bind(id)
    .all();

  const opp = res.results[0] as {
    id?: string;
    company_id?: string;
    title?: string;
    category?: string;
    company_name?: string;
    location?: string;
    is_remote?: number;
    field?: string;
    payment_type?: string;
    description?: string;
    requirements?: string;
    deadline?: string | null | undefined;
    verified?: number;
    created_at?: string;
    updated_at?: string;
    company_name_joined?: string;
  } | null;
  if (!opp) {
    return c.json({ ok: false, error: 'Opportunity not found' }, 404);
  }

  // Type guard: after this check, opp is defined
  if (typeof opp !== 'object' || opp === null) {
    return c.json({ ok: false, error: 'Opportunity not found' }, 404);
  }

  // skor risiko: dari verified, is_remote, deadline, payment_type
  let riskScore = 0;
  if (opp.verified === 0) riskScore += 30;
  if (opp.location === 'Online') riskScore += 10;
  const deadline = opp.deadline;
  if (deadline && typeof deadline === 'string' && deadline.length > 0) {
    const deadlineDate = Date.parse(String(deadline));
    const today = Date.parse(new Date().toISOString().split('T')[0] as string);
    if (deadlineDate < today) riskScore += 20;
  }
  if (opp.payment_type === 'gratis') riskScore -= 10;
  if (opp.payment_type === 'beasiswa') riskScore -= 10;
  riskScore = Math.max(0, Math.min(100, riskScore));

  const paymentTypeLabel =
    opp.payment_type === 'gratis'
      ? 'Gratis'
      : opp.payment_type === 'beasiswa'
        ? 'Beasiswa'
        : opp.payment_type === 'honorarium'
          ? 'Honorarium'
          : opp.payment_type === 'gaji'
            ? 'Gaji'
            : opp.payment_type;

  const isVerified = opp.verified === 1;

  return c.json({
    ok: true,
    data: {
      ...opp,
      payment_type_label: paymentTypeLabel,
      is_verified: isVerified,
      risk_score: riskScore,
    },
  });
}

export async function filters(c: any) {
  const db = c.env.DB as D1Database;

  // Single query using GROUP BY to get distinct values with counts
  const res = await db
    .prepare(
      `SELECT category AS value_col, COUNT(*) AS cnt FROM opportunities GROUP BY category
       UNION ALL
       SELECT field, COUNT(*) AS cnt FROM opportunities WHERE field IS NOT NULL AND field != '' GROUP BY field
       UNION ALL
       SELECT location, COUNT(*) AS cnt FROM opportunities WHERE location IS NOT NULL AND location != '' GROUP BY location`,
    )
    .all();

  const rows = res.results as { value_col: string | null; cnt: number }[];

  const categories = new Map<string, number>();
  const fields = new Map<string, number>();
  const locations = new Map<string, number>();

  // Known values based on seeded data
  const allCategories = ['beasiswa', 'kegiatan', 'lomba', 'magang', 'mbkm', 'part_time'];
  const techFields = [
    'Data', 'Software / Kesehatan', 'IT', 'Customer', 'Penelitian', 'Desain',
    'Tulisan', 'Akademik', 'Admin', 'Riset', 'Ekstrakurikuler', 'Olahraga',
    'Organisasi', 'Masyarakat', 'Publikasi'
  ];
  const otherLocations = ['Kominfo', 'Kota Semarang', 'Online', 'Tembalang, Semarang'];

  for (const row of rows) {
    const val = row.value_col ?? '';
    if (!val) continue;

    if (allCategories.includes(val)) {
      categories.set(val, (categories.get(val) ?? 0) + row.cnt);
    } else if (techFields.includes(val)) {
      fields.set(val, (fields.get(val) ?? 0) + row.cnt);
    } else if (otherLocations.includes(val)) {
      locations.set(val, (locations.get(val) ?? 0) + row.cnt);
    }
  }

  return c.json({
    ok: true,
    categories: Array.from(categories.entries()),
    fields: Array.from(fields.entries()),
    locations: Array.from(locations.entries()),
  });
}
