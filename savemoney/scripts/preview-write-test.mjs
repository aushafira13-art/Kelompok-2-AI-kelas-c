/** Uji tulis D1 lewat preview: daftar akun sekali pakai, lalu cek redirect. */
const BASE = "http://localhost:8787";
const email = `uji.preview.${Date.now()}@example.com`;

function jarFrom(res, jar = new Map()) {
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(";");
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
  return jar;
}
const ch = (jar) => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");

const jar = new Map();
const page = await fetch(BASE + "/register", { redirect: "manual" });
jarFrom(page, jar);
const html = await page.text();
const pick = (n) => {
  const m = html.match(new RegExp(`name="${n.replace(/[$:]/g, "\\$&")}" value="([^"]*)"`));
  return m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&") : null;
};

const fd = new FormData();
fd.append("$ACTION_REF_1", "");
fd.append("$ACTION_1:0", pick("$ACTION_1:0"));
fd.append("$ACTION_1:1", pick("$ACTION_1:1") ?? "[null]");
fd.append("$ACTION_KEY", pick("$ACTION_KEY") ?? "");
fd.append("name", "Uji Preview");
fd.append("email", email);
fd.append("password", "demo1234");
fd.append("confirmPassword", "demo1234");

const res = await fetch(BASE + "/register", {
  method: "POST",
  body: fd,
  redirect: "manual",
  headers: { cookie: ch(jar) },
});
jarFrom(res, jar);
const body = await res.text();
const session = [...jar.keys()].find((k) => /session/i.test(k));
console.log(JSON.stringify({
  email,
  status: res.status,
  location: res.headers.get("location"),
  session: session ?? null,
  pesan: /sudah terdaftar|salah|gagal/i.test(body) ? "ada pesan error" : "tidak ada error",
}, null, 2));
