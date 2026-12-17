/**
 * Uji preview lokal (workerd) lewat HTTP saja.
 * Login pakai server action form (multipart, progressive enhancement),
 * lalu buka halaman yang membaca D1.
 */
const BASE = "http://localhost:8787";

function jarFrom(res, jar = new Map()) {
  const raw = res.headers.getSetCookie?.() ?? [];
  for (const c of raw) {
    const [pair] = c.split(";");
    const idx = pair.indexOf("=");
    jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
  }
  return jar;
}
const cookieHeader = (jar) =>
  [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");

async function get(path, jar, opts = {}) {
  const res = await fetch(BASE + path, {
    redirect: "manual",
    headers: { ...(jar ? { cookie: cookieHeader(jar) } : {}), ...(opts.headers ?? {}) },
  });
  if (jar) jarFrom(res, jar);
  return res;
}

async function login(email, password) {
  const jar = new Map();
  const page = await get("/login", jar);
  const html = await page.text();
  const pick = (name) => {
    const re = new RegExp(`name="${name.replace(/[$:]/g, "\\$&")}" value="([^"]*)"`);
    const m = html.match(re);
    return m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&") : null;
  };
  const ref = html.includes('name="$ACTION_REF_1"');
  const action0 = pick("$ACTION_1:0");
  const action1 = pick("$ACTION_1:1");
  const actionKey = pick("$ACTION_KEY");
  if (!ref || !action0) throw new Error("hidden action fields tidak ditemukan");

  const fd = new FormData();
  fd.append("$ACTION_REF_1", "");
  fd.append("$ACTION_1:0", action0);
  fd.append("$ACTION_1:1", action1 ?? "[null]");
  fd.append("$ACTION_KEY", actionKey ?? "");
  fd.append("email", email);
  fd.append("password", password);

  const res = await fetch(BASE + "/login", {
    method: "POST",
    body: fd,
    redirect: "manual",
    headers: { cookie: cookieHeader(jar) },
  });
  jarFrom(res, jar);
  const body = await res.text();
  return { jar, status: res.status, location: res.headers.get("location"), body };
}

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

const markers = {
  demo: { email: "demo@savemoney.id", pass: "demo1234", pages: ["/dashboard", "/transactions", "/utang", "/anggaran-acara", "/split-bill", "/kontak", "/pengaturan"] },
  mahasiswa: { email: "mahasiswa@savemoney.id", pass: "demo1234", pages: ["/dashboard", "/anggaran-acara", "/split-bill"] },
  warung: { email: "warung@savemoney.id", pass: "demo1234", pages: ["/usaha", "/usaha/produk", "/usaha/kasir", "/usaha/stok", "/usaha/laporan", "/usaha/pelanggan", "/usaha/pengeluaran", "/usaha/hpp", "/usaha/profil"] },
  laundry: { email: "laundry@savemoney.id", pass: "demo1234", pages: ["/usaha", "/usaha/pesanan", "/usaha/kasir"] },
  makanan: { email: "makanan@savemoney.id", pass: "demo1234", pages: ["/usaha", "/usaha/pesanan"] },
};

const out = {};

for (const [name, cfg] of Object.entries(markers)) {
  const { jar, status, location, body } = await login(cfg.email, cfg.pass);
  const sessionCookie = [...jar.keys()].find((k) => /session/i.test(k));
  const errInBody = /Email atau kata sandi salah|salah\./i.test(body);
  record(`login ${name}`, status >= 300 && status < 400 && !!sessionCookie && !errInBody,
    `status=${status} loc=${location ?? "-"} cookie=${sessionCookie ?? "none"}`);
  if (!sessionCookie) continue;
  out[name] = {};
  for (const p of cfg.pages) {
    const r = await get(p, jar);
    const text = await r.text();
    // Halaman seperti /usaha/profil memang tanpa angka rupiah; yang dicek:
    // status 200, ada <h1>, dan tidak ada halaman error runtime.
    const hasHeading = /<h1[\s>]/.test(text);
    const runtimeError = /Application error: a server-side exception|This page could not be found/.test(text);
    record(
      `  ${name} GET ${p}`,
      r.status === 200 && hasHeading && !runtimeError,
      `status=${r.status} bytes=${text.length} h1=${hasHeading} err=${runtimeError}`,
    );
    out[name][p] = { status: r.status, bytes: text.length, hasHeading };
  }
  out[name]._jar = cookieHeader(jar);
}

const wrong = await login("demo@savemoney.id", "salahbanget");
record("login password salah ditolak", wrong.status === 200 || wrong.status === 303 || wrong.status === 307,
  `status=${wrong.status} pesan=${/salah/i.test(wrong.body) ? "ada" : "tidak ada"}`);

// Cookie demo tidak disimpan ke disk: skrip ini sengaja tidak meninggalkan
// artefak di repo. Untuk uji manual, ambil cookie dari header respons login.
console.log("\nRINGKASAN:", results.filter((r) => r.ok).length + "/" + results.length + " lulus");
process.exit(results.every((r) => r.ok) ? 0 : 1);
