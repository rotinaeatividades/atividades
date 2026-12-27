/* ---------- 🔗 Juntar empreendimentos duplicados (V1.00.45) ----------
   Ex.: "Novo Prado Arbo" (criado pela importação do memorial) é o mesmo que "NP3" (briefing).
   Tudo do duplicado (atividades, repetições, briefing, memorial, contratos, gastos avulsos, cor, sigla) passa para o principal.
   Se os dois têm briefing (ou memorial), o Oiti escolhe qual fica. Antes de juntar, guarda só a ÚLTIMA cópia
   (IndexedDB "juDesfazer", substituída a cada junção) para o "↩ Desfazer". Os nomes antigos viram APELIDOS
   (db.config.apelidos = { "ARBO": "NP3", … }), para importações futuras reconhecerem o empreendimento. */
let juEstado = null;
function apelidos() { return ((db && db.config) || {}).apelidos || {}; }
function apelidoDe(nome) {                      // "ARBO" → "NP3" (ou "" se não for apelido)
  const n = norm(String(nome || "").trim()); if (!n) return "";
  const a = apelidos(), k = Object.keys(a).find(x => norm(x) === n);
  return k ? a[k] : "";
}
function juTodos() {                            // todos os nomes de empreendimento que existem em algum lugar
  const s = new Set(allProjects());
  Object.keys(db.briefings || {}).forEach(k => s.add(k));
  Object.keys(db.memoriais || {}).forEach(k => s.add(k));
  Object.values(db.contratos || {}).forEach(c => c.projeto && s.add(c.projeto));
  Object.values(db.avulsos || {}).forEach(a => a.projeto && s.add(a.projeto));
  return [...s].filter(Boolean).sort((a, b) => norm(a).localeCompare(norm(b)));
}
function juConteudo(x) {
  const at = db.atividades.filter(a => a.projeto === x || (a.brVinc && a.brVinc.k === x)).length;
  return { at, rec: (db.recorrencias || []).filter(r => r.projeto === x).length, br: !!(db.briefings || {})[x], md: !!(db.memoriais || {})[x],
    ct: Object.values(db.contratos || {}).filter(c => c.projeto === x).length, av: Object.values(db.avulsos || {}).filter(a => a.projeto === x).length, sigla: siglaDe(x) };
}
function juResumoTxt(c) {
  const p = [];
  if (c.br) p.push("📒 briefing"); if (c.md) p.push("📐 memorial");
  if (c.at) p.push(`${c.at} atividade(s)`); if (c.rec) p.push(`${c.rec} repetição(ões)`);
  if (c.ct) p.push(`💰 ${c.ct} contrato(s)`); if (c.av) p.push(`${c.av} gasto(s) avulso(s)`);
  return p.length ? p.join(" · ") : "nada guardado";
}
async function juDesfazerInfo() { try { const s = await idbGet("juDesfazer"); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
async function abrirJuntarEmp(principal, duplicado) {
  closeWait();
  const u = await juDesfazerInfo();
  juEstado = { p: principal || "", d: duplicado || "", br: "p", md: "p", apel: null, u };
  document.getElementById("juOv").hidden = false;
  renderJuntar();
}
function fecharJuntar() { document.getElementById("juOv").hidden = true; juEstado = null; }
function juApelidosSugeridos(p, d) {
  const l = [d, siglaDe(d), ...Object.keys(apelidos()).filter(k => apelidos()[k] === d)];
  if (siglaDe(p) && siglaDe(d) && siglaDe(p) !== siglaDe(d)) l.push(siglaDe(d));
  return [...new Set(l.map(x => String(x || "").trim()).filter(x => x && norm(x) !== norm(p)))];
}
function renderJuntar() {
  const E = juEstado, el = document.getElementById("juBody"); if (!E) return;
  const todos = juTodos(), op = (sel, sem) => `<option value="">— escolha —</option>` + todos.filter(x => x !== sem).map(x => `<option value="${esc(x)}" ${x === sel ? "selected" : ""}>${esc(siglaDe(x) && siglaDe(x) !== x ? siglaDe(x) + " · " + x : x)}</option>`).join("");
  let corpo = "";
  if (E.p && E.d) {
    const cp = juConteudo(E.p), cd = juConteudo(E.d);
    if (E.apel == null) E.apel = juApelidosSugeridos(E.p, E.d).join(", ");
    const escolha = (campo, rot) => `<div class="ju-esc"><b>Os dois têm ${rot}.</b> Qual fica?
      <label><input type="radio" name="ju_${campo}" value="p" ${E[campo] === "p" ? "checked" : ""}> o de ${esc(E.p)}</label>
      <label><input type="radio" name="ju_${campo}" value="d" ${E[campo] === "d" ? "checked" : ""}> o de ${esc(E.d)}</label>
      <small>O outro não é apagado de vez: fica na cópia de segurança até a próxima junção (↩ Desfazer).</small></div>`;
    const vai = [];
    if (cd.br && !cp.br) vai.push(`o 📒 briefing de ${esc(E.d)} passa para ${esc(E.p)}`);
    if (cp.br && !cd.br) vai.push(`o 📒 briefing de ${esc(E.p)} continua igual`);
    if (cd.md && !cp.md) vai.push(`o 📐 memorial de ${esc(E.d)} passa para ${esc(E.p)}`);
    if (cp.md && !cd.md) vai.push(`o 📐 memorial de ${esc(E.p)} continua igual`);
    if (cd.at) vai.push(`${cd.at} atividade(s) passam para ${esc(E.p)}`);
    if (cd.rec) vai.push(`${cd.rec} repetição(ões) passam para ${esc(E.p)}`);
    if (cd.ct || cd.av) vai.push(`💰 ${[cd.ct ? cd.ct + " contrato(s)" : "", cd.av ? cd.av + " gasto(s) avulso(s)" : ""].filter(Boolean).join(" e ")} passam para ${esc(E.p)}`);
    if (cd.sigla && !cp.sigla) vai.push(`a sigla ${esc(cd.sigla)} passa para ${esc(E.p)}`);
    vai.push(`"${esc(E.d)}" sai da lista de empreendimentos`);
    corpo = `<table class="ju-tab"><tr><th></th><th>Fica: ${esc(E.p)}</th><th>Some: ${esc(E.d)}</th></tr>
        <tr><td>Tem hoje</td><td>${juResumoTxt(cp)}</td><td>${juResumoTxt(cd)}</td></tr></table>
      ${cp.br && cd.br ? escolha("br", "📒 briefing") : ""}${cp.md && cd.md ? escolha("md", "📐 memorial") : ""}
      <div class="ju-vai"><b>O que vai acontecer:</b><ul>${vai.map(v => `<li>${v}</li>`).join("")}</ul></div>
      <label class="ju-apel">Apelidos de <b>${esc(E.p)}</b> (separados por vírgula). Importações com esses nomes vão direto para ${esc(E.p)}:
        <input id="juApel" value="${esc(E.apel)}" placeholder="ex.: ARBO, Novo Prado Arbo"></label>`;
  } else corpo = `<div class="ju-vai md-muted">Escolha os dois empreendimentos para ver o resumo antes de juntar.</div>`;
  const ap = Object.entries(apelidos());
  el.innerHTML = `<h2>🔗 Juntar empreendimentos</h2>
    <div class="vc-sub">Use quando o mesmo empreendimento aparece com dois nomes (ex.: um criado pela importação do memorial). Nada é gravado antes de você confirmar.</div>
    <div class="ju-sel"><label>Fica (principal)<select id="juP">${op(E.p, E.d)}</select></label>
      <span class="ju-seta">⟵</span><label>Juntar a ele (vai sumir da lista)<select id="juD">${op(E.d, E.p)}</select></label></div>
    ${corpo}
    ${ap.length ? `<details class="ju-ap"><summary>Apelidos já guardados (${ap.length})</summary>${ap.map(([a, p]) => `<div><b>${esc(a)}</b> → ${esc(p)} <button class="btn mini" data-juapdel="${esc(a)}" title="Esquecer este apelido">✕</button></div>`).join("")}</details>` : ""}
    ${E.u ? `<div class="fx-undo">Última junção: <b>${new Date(E.u.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</b> — ${esc(E.u.resumo || "")} <button class="btn mini" id="juDesf">↩ Desfazer a última junção</button></div>` : ""}
    <div class="row"><button class="btn" id="juCancel">Cancelar</button><button class="btn primary" id="juOk" ${E.p && E.d ? "" : "disabled"}>🔗 Juntar</button></div>`;
  document.getElementById("juP").onchange = e => { E.p = e.target.value; E.apel = null; renderJuntar(); };
  document.getElementById("juD").onchange = e => { E.d = e.target.value; E.apel = null; renderJuntar(); };
  el.querySelectorAll("input[type=radio]").forEach(r => r.onchange = () => { E[r.name.slice(3)] = r.value; });
  const ai = document.getElementById("juApel"); if (ai) ai.oninput = () => { E.apel = ai.value; };
  el.querySelectorAll("[data-juapdel]").forEach(b => b.onclick = () => {
    const a = { ...apelidos() }; delete a[b.dataset.juapdel];
    db.config = db.config || {}; if (Object.keys(a).length) db.config.apelidos = a; else delete db.config.apelidos;
    persist({ semDesfazer: true }); renderJuntar(); toast(`Apelido "${b.dataset.juapdel}" esquecido.`);
  });
  document.getElementById("juCancel").onclick = fecharJuntar;
  document.getElementById("juOk").onclick = () => juntarEmp(E.p, E.d, { br: E.br, md: E.md, apelidos: String(E.apel || "").split(",").map(x => x.trim()).filter(Boolean) });
  if (E.u) document.getElementById("juDesf").onclick = () => juDesfazer(E.u);
}
async function juntarEmp(p, d, o = {}) {
  if (!p || !d || p === d) return false;
  const cp = juConteudo(p), cd = juConteudo(d);
  if (!o.semPergunta && !confirm(`Juntar "${d}" em "${p}"?\n\n"${d}" sai da lista e tudo dele passa para "${p}".\nVocê pode desfazer depois (↩ Desfazer a última junção).`)) return false;
  const J = x => x === undefined ? null : JSON.parse(JSON.stringify(x));
  db.config = db.config || {};
  const et = db.config.etiquetas || {};
  // cópia de segurança (só a última): o que vai mudar
  const snap = { em: new Date().toISOString(), p, d,
    br: { p: J((db.briefings || {})[p]), d: J((db.briefings || {})[d]) }, md: { p: J((db.memoriais || {})[p]), d: J((db.memoriais || {})[d]) },
    at: db.atividades.filter(a => a.projeto === d || (a.brVinc && a.brVinc.k === d) || String(a.brMarco || "").startsWith(d + "|")).map(J),
    rec: (db.recorrencias || []).filter(r => r.projeto === d).map(r => r.id),
    ct: Object.keys(db.contratos || {}).filter(k => db.contratos[k].projeto === d), av: Object.keys(db.avulsos || {}).filter(k => db.avulsos[k].projeto === d),
    kpi: J(Object.fromEntries(Object.entries((db.kpi || {}).emp || {}).filter(([, e]) => e.proj === p || e.proj === d))), kpv: db.atividades.filter(a => a.kpiVinc).map(a => [a.id, a.kpiVinc.e]),
    cores: { p: (db.cores || {})[p], d: (db.cores || {})[d] }, et: { p: J(et[p]), d: J(et[d]) }, apelidos: J(db.config.apelidos) };
  // 📒 briefing e 📐 memorial
  ["briefings", "memoriais"].forEach(onde => {
    const L = db[onde]; if (!L || !L[d]) return;
    const qual = onde === "briefings" ? o.br : o.md;
    if (!L[p] || qual === "d") L[p] = L[d];
    delete L[d];
  });
  // atividades, repetições, contratos, gastos avulsos
  const marcosP = new Set(db.atividades.filter(a => String(a.brMarco || "").startsWith(p + "|")).map(a => a.brMarco));
  db.atividades = db.atividades.filter(a => {
    if (a.projeto === d) a.projeto = p;
    if (a.brVinc && a.brVinc.k === d) a.brVinc.k = p;
    if (String(a.brMarco || "").startsWith(d + "|")) {
      const novo = p + a.brMarco.slice(d.length);
      if (marcosP.has(novo)) return false;           // o principal já tem este marco
      a.brMarco = novo;
    }
    return true;
  });
  (db.recorrencias || []).forEach(r => { if (r.projeto === d) r.projeto = p; });
  Object.values(db.contratos || {}).forEach(c => { if (c.projeto === d) { c.projeto = p; c.upd = new Date().toISOString(); } });
  Object.values(db.avulsos || {}).forEach(a => { if (a.projeto === d) a.projeto = p; });
  kpiJuntar(p, d);
  // cor, sigla e opções da etiqueta
  if (db.cores) { if (!db.cores[p] && db.cores[d]) db.cores[p] = db.cores[d]; delete db.cores[d]; }
  if (et[d]) {
    if (!et[p]) et[p] = et[d]; else if (!et[p].sigla && et[d].sigla) et[p].sigla = et[d].sigla;
    delete et[d];
    if (Object.keys(et).length) db.config.etiquetas = et; else delete db.config.etiquetas;
  }
  // apelidos (ficam para sempre; são só texto)
  const ap = { ...(db.config.apelidos || {}) };
  Object.keys(ap).forEach(k => { if (ap[k] === d) ap[k] = p; });
  (o.apelidos || juApelidosSugeridos(p, d)).forEach(a => { if (norm(a) !== norm(p)) { Object.keys(ap).filter(k => norm(k) === norm(a)).forEach(k => delete ap[k]); ap[a] = p; } });
  delete ap[p];
  if (Object.keys(ap).length) db.config.apelidos = ap; else delete db.config.apelidos;
  // telas abertas
  if (mdSel === d) mdSel = p;
  if (brSel === d) brSel = p;
  if (view.filtro === d) { view.filtro = p; saveView(); }
  if (gFiltro === d) gFiltro = p;
  snap.resumo = `"${d}" juntado em "${p}" (${juResumoTxt(cd)})`;
  try { await idbSet("juDesfazer", JSON.stringify(snap)); } catch (e) {}   // substitui a cópia da junção anterior
  persist({ semDesfazer: true }); render();
  if (!document.getElementById("mdOv").hidden) renderMd();
  if (!document.getElementById("juOv").hidden) { juEstado = { p, d: "", br: "p", md: "p", apel: null, u: snap }; renderJuntar(); }
  toast(`🔗 "${d}" juntado em "${p}".`, "Desfazer", () => juDesfazer(snap, true));
  return true;
}
async function juDesfazer(u, semPergunta) {
  if (!u) return;
  if (!semPergunta && !confirm(`Desfazer a junção de ${new Date(u.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}?\n\n"${u.d}" volta a existir separado de "${u.p}", com o que tinha antes.`)) return;
  const { p, d } = u;
  db.config = db.config || {};
  ["briefings", "memoriais"].forEach(onde => {
    const s = onde === "briefings" ? u.br : u.md;
    if (s.p || s.d) db[onde] = db[onde] || {};
    if (s.p) db[onde][p] = s.p; else if (s.d && db[onde]) delete db[onde][p];
    if (s.d) db[onde][d] = s.d;
  });
  const antes = new Map(u.at.map(a => [a.id, a])), achadas = new Set();
  db.atividades = db.atividades.map(a => { if (!antes.has(a.id)) return a; achadas.add(a.id); const b = antes.get(a.id); return { ...a, projeto: b.projeto, brVinc: b.brVinc, brMarco: b.brMarco }; })
    .map(a => { ["projeto", "brVinc", "brMarco"].forEach(c => { if (a[c] === undefined) delete a[c]; }); return a; });
  u.at.forEach(a => { if (!achadas.has(a.id) && a.brMarco) db.atividades.push(a); });   // marco que tinha sido descartado
  const rec = new Set(u.rec); (db.recorrencias || []).forEach(r => { if (rec.has(r.id)) r.projeto = d; });
  u.ct.forEach(k => { if ((db.contratos || {})[k]) db.contratos[k].projeto = d; });
  u.av.forEach(k => { if ((db.avulsos || {})[k]) db.avulsos[k].projeto = d; });
  if (u.kpi && Object.keys(u.kpi).length) { Object.assign(kpDb().emp, u.kpi); (u.kpv || []).forEach(([i, e]) => { const a = findTask(i); if (a && a.kpiVinc) a.kpiVinc.e = e; }); }
  db.cores = db.cores || {};
  if (u.cores.d) db.cores[d] = u.cores.d;
  if (u.cores.p) db.cores[p] = u.cores.p; else delete db.cores[p];
  const et = db.config.etiquetas || {};
  if (u.et.p) et[p] = u.et.p; else delete et[p];
  if (u.et.d) et[d] = u.et.d;
  if (Object.keys(et).length) db.config.etiquetas = et; else delete db.config.etiquetas;
  if (u.apelidos) db.config.apelidos = u.apelidos; else delete db.config.apelidos;
  try { const x = await idb(); await new Promise(r => { const t = x.transaction("kv", "readwrite"); t.objectStore("kv").delete("juDesfazer"); t.oncomplete = r; t.onerror = r; }); } catch (e) {}
  persist({ semDesfazer: true }); render();
  if (!document.getElementById("mdOv").hidden) renderMd();
  if (juEstado) { juEstado.u = null; renderJuntar(); }
  toast(`↩ Junção desfeita: "${d}" voltou a ficar separado de "${p}".`);
}
document.getElementById("juOv").addEventListener("mousedown", e => { if (e.target.id === "juOv") fecharJuntar(); });
document.getElementById("juOv").addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); fecharJuntar(); } });
