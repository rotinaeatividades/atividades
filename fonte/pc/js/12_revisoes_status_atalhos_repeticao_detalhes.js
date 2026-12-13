/* ---------- 🔁 Revisões do briefing: Primeira Emissão (Rev. 00), Rev. 01, 02… só quando você marcar ---------- */
const REV_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px"><path d="M19.5 13.5A7.5 7.5 0 1 1 17.3 6.7"/><path d="M19.6 2.8v4.4h-4.4"/><path d="M14.6 8.4l1.9 1.9-6.3 6.3-2.6.7.7-2.6z"/></svg>`;
const BR_NOTAS_PADRAO = `Documento técnico elaborado pelo Setor de Incorporação da Blue Empreendimentos, de uso interno e de parceiros autorizados.
As informações refletem a fase atual de desenvolvimento do empreendimento e podem ser revisadas a qualquer tempo, sem aviso prévio, em razão de decisões da incorporadora, compatibilização de projetos, exigências de órgãos públicos, concessionárias e agentes financeiros, ou da emissão e renovação de licenças.
Em caso de divergência, prevalecem os documentos oficiais: memorial de incorporação registrado, projetos aprovados, alvarás, matrículas e contratos.
Áreas, quantidades e especificações são informativas e podem sofrer ajustes decorrentes do desenvolvimento dos projetos executivos.
Este documento não constitui oferta, material publicitário nem parte integrante de contratos de compra e venda.
Vale somente a revisão indicada no cabeçalho. Antes de usar, confirme se esta é a revisão vigente; cópias impressas não são controladas.
Contém dados pessoais protegidos pela LGPD (Lei 13.709/2018). Uso restrito; é proibida a divulgação a terceiros sem autorização.`;
const rev2 = n => String(n).padStart(2, "0");
function revTitulo(b) {
  if (b.rev === undefined || b.rev === null) return "MINUTA — DOCUMENTO OFICIAL NÃO EMITIDO";
  const r = (b.revisoes || []).find(x => x.n === b.rev) || {};
  return b.rev === 0 ? `Primeira Emissão – Revisão 00${r.data ? " · " + fmtFull(r.data) : ""}` : `Revisão ${rev2(b.rev)}${r.data ? " · " + fmtFull(r.data) : ""}`;
}
// "fotografa" os valores de um briefing em itens comparáveis: chave → { sec, rotulo, valor }
function revItens(secoes) {
  const out = new Map();
  (secoes || []).forEach(s => {
    if (s.tipo === "campos") s.campos.forEach(c => out.set(`${s.id}|${c.id}`, { secId: s.id, sec: s.titulo, rotulo: c.r, v: String(c.v || "").trim() }));
    else if (s.tipo === "tabela") {
      const vistos = {};
      s.linhas.filter(l => l.some(x => String(x).trim())).forEach(l => {
        const nome = String(l[0] || "").trim() || "(sem nome)", base = norm(nome); vistos[base] = (vistos[base] || 0) + 1;
        const key = `${s.id}|r|${base}${vistos[base] > 1 ? "#" + vistos[base] : ""}`;
        out.set(key, { secId: s.id, sec: s.titulo, rotulo: nome, linha: true, cols: s.colunas.map((c, j) => ({ c, cid: (s.cids || [])[j] || c, v: String(l[j] || "").trim() })) });
      });
    } else out.set(`${s.id}|t`, { secId: s.id, sec: s.titulo, rotulo: s.titulo, texto: true, v: String(s.texto || "").trim() });
  });
  return out;
}
// lista do que mudou entre a última revisão emitida e agora
function revDiff(baseSecoes, novasSecoes) {
  const A = revItens(baseSecoes), B = revItens(novasSecoes), itens = [];
  const linhas = t => t.split("\n").map(x => x.trim()).filter(Boolean);
  B.forEach((b, key) => {
    const a = A.get(key);
    if (b.linha) {
      if (!a) { itens.push({ key, secId: b.secId, sec: b.sec, rotulo: b.rotulo, tipo: "incluido", antes: "", depois: b.cols.filter(x => x.v).slice(1).map(x => `${x.c}: ${x.v}`).join("; ") }); return; }
      b.cols.forEach((x, j) => {
        const ant = (a.cols.find(y => y.cid === x.cid) || { v: "" }).v;
        if (j > 0 && ant !== x.v) itens.push({ key, secId: b.sec && b.secId, sec: b.sec, rotulo: `${b.rotulo} › ${x.c}`, tipo: !ant ? "incluido" : !x.v ? "excluido" : "alterado", antes: ant, depois: x.v });
      });
    } else if (b.texto) {
      const av = a ? a.v : "";
      if (av === b.v) return;
      const la = linhas(av), lb = linhas(b.v), sai = la.filter(x => !lb.includes(x)), entra = lb.filter(x => !la.includes(x));
      itens.push({ key, secId: b.secId, sec: b.sec, rotulo: b.rotulo, tipo: !av ? "incluido" : !b.v ? "excluido" : "alterado", antes: sai.join("\n") || (sai.length ? "" : av), depois: entra.join("\n") || (entra.length ? "" : b.v), texto: true });
    } else {
      const av = a ? a.v : "";
      if (av !== b.v) itens.push({ key, secId: b.secId, sec: b.sec, rotulo: b.rotulo, tipo: !av ? "incluido" : !b.v ? "excluido" : "alterado", antes: av, depois: b.v });
    }
  });
  A.forEach((a, key) => {
    if (B.has(key)) return;
    if (a.linha) itens.push({ key, secId: a.secId, sec: a.sec, rotulo: a.rotulo, tipo: "excluido", antes: a.cols.filter(x => x.v).slice(1).map(x => `${x.c}: ${x.v}`).join("; "), depois: "" });
    else if (a.v) itens.push({ key, secId: a.secId, sec: a.sec, rotulo: a.rotulo, tipo: "excluido", antes: a.v, depois: "" });
  });
  const ordem = new Map((novasSecoes || []).map((s, i) => [s.id, i]));
  return itens.sort((x, y) => (ordem.get(x.secId) ?? 99) - (ordem.get(y.secId) ?? 99));
}
// resumo automático por regras: "Resumo técnico: alterado Ar-condicionado. Sócios: incluído João da Silva."
function revResumo(itens) {
  const porSec = new Map();
  itens.forEach(i => { if (!porSec.has(i.sec)) porSec.set(i.sec, []); porSec.get(i.sec).push(i); });
  const verbo = { incluido: "incluído", excluido: "excluído", alterado: "alterado" };
  return [...porSec].map(([sec, l]) => {
    const g = {}; l.forEach(i => { const r = i.rotulo.split(" › ")[0]; (g[i.tipo] = g[i.tipo] || new Set()).add(i.texto ? "o texto" : r); });
    return `${sec}: ${["alterado", "incluido", "excluido"].filter(t => g[t]).map(t => `${verbo[t]} ${[...g[t]].join(", ")}`).join("; ")}.`;
  }).join(" ");
}
function revMarca(b, key) {
  const n = (b.revCampo || {})[key];
  return n ? `<span class="rv" title="Alterado na Revisão ${rev2(n)}">${REV_SVG}${rev2(n)}</span>` : "";
}
function revPendentes(b) { return b.rev === undefined || b.rev === null ? null : revDiff(b.revBase, b.secoes); }

/* ---------- 📋 Relatório de status por empreendimento (PDF para reuniões) ---------- */
function abrirStatus(proj) {
  const projs = [...new Set(allProjects())].sort((a, b) => norm(a).localeCompare(norm(b)));
  document.getElementById("stBody").innerHTML = `<h2>📋 Relatório de status</h2>
    <div class="vc-sub">Um PDF para reuniões: o que foi concluído, o que está em andamento, o que aguarda resposta e os próximos marcos e vencimentos.</div>
    <div class="nf vc">
      <label>Empreendimento</label><select id="stProj"><option value="">Todos (um bloco por empreendimento)</option>${projs.map(p => `<option ${p === proj ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>
      <label>Concluídas no período</label><select id="stDias"><option value="7">Últimos 7 dias</option><option value="15">Últimos 15 dias</option><option value="30">Últimos 30 dias</option><option value="mes">Este mês</option></select>
      <label>Próximos marcos e vencimentos</label><select id="stFrente"><option value="60">Próximos 60 dias</option><option value="30">Próximos 30 dias</option><option value="90">Próximos 90 dias</option></select>
      <label class="ck"><input type="checkbox" id="stPag"> Cada empreendimento começa numa página nova</label>
    </div>
    <div class="row"><button class="btn" id="stCancel">Cancelar</button><button class="btn primary" id="stOk">🖨 Gerar PDF</button></div>`;
  document.getElementById("stOv").hidden = false;
  document.getElementById("stCancel").onclick = () => { document.getElementById("stOv").hidden = true; };
  document.getElementById("stOk").onclick = () => {
    const p = document.getElementById("stProj").value, dsel = document.getElementById("stDias").value, frente = +document.getElementById("stFrente").value;
    const t = today0(), ini = dsel === "mes" ? iso(new Date(t.getFullYear(), t.getMonth(), 1)) : iso(addDays(t, -(+dsel) + 1));
    document.getElementById("stOv").hidden = true;
    gerarStatusPdf(p, ini, frente, document.getElementById("stPag").checked);
  };
}
function gerarStatusPdf(proj, ini, frente, quebra) {
  const t = iso(today0()), fim = iso(addDays(today0(), frente)), agora = new Date();
  const projs = proj ? [proj] : [...new Set(db.atividades.filter(a => a.projeto).map(a => a.projeto))].sort((a, b) => norm(a).localeCompare(norm(b)));
  const nomeEmp = p => { const b = (db.briefings || {})[p]; return (b && brCampo(b, "Nome comercial")) || p; };
  const blocos = projs.map(p => {
    const doP = db.atividades.filter(a => a.projeto === p);
    const feitas = doP.filter(a => a.feita && a.tipo !== "marco" && doneDate(a) >= ini && doneDate(a) <= t).sort((a, b) => doneDate(b).localeCompare(doneDate(a)));
    const andamento = doP.filter(a => !a.feita && a.tipo !== "marco" && !a.aguardando && a.data <= t).sort((a, b) => startDate(a).localeCompare(startDate(b)));
    const aguard = doP.filter(a => !a.feita && a.aguardando).sort((a, b) => (a.aguardando.ate || "9").localeCompare(b.aguardando.ate || "9"));
    const marcos = doP.filter(a => a.tipo === "marco" && marcoData(a) >= t && marcoData(a) <= fim).sort((a, b) => marcoData(a).localeCompare(marcoData(b)));
    const prazos = doP.filter(a => !a.feita && a.prazo && a.prazo <= fim).sort((a, b) => a.prazo.localeCompare(b.prazo));
    if (!feitas.length && !andamento.length && !aguard.length && !marcos.length && !prazos.length) return "";
    const b = (db.briefings || {})[p];
    const li = (txt, extra = "", cls = "") => `<li class="${cls}"><span>${txt}</span>${extra ? `<em>${extra}</em>` : ""}</li>`;
    const sec = (tit, n, html) => n ? `<div class="sb"><h3>${tit} <small>(${n})</small></h3><ul>${html}</ul></div>` : "";
    return `<section class="emp ${quebra ? "qb" : ""}">
      <div class="eh">${b && b.logo ? `<img src="${b.logo}" alt="">` : ""}<div><h2>${esc(nomeEmp(p))}</h2><small>${esc(p)}${b && b.rev != null ? " · briefing " + esc(revTitulo(b)) : ""}</small></div>
        <div class="kpi"><span><b>${feitas.length}</b> concluídas</span><span><b>${andamento.length}</b> em andamento</span><span><b>${aguard.length}</b> aguardando</span></div></div>
      ${sec("✓ Concluído no período", feitas.length, feitas.map(a => li(esc(a.titulo) + (a.pedido ? ` <i>(pedido feito${a.pedido.quem ? " a " + esc(a.pedido.quem) : ""})</i>` : ""), fmtFull(doneDate(a)))).join(""))}
      ${sec("▶ Em andamento", andamento.length, andamento.map(a => { const d = daysBetween(startDate(a), t); return li(esc(a.titulo) + (a.foco ? " ⭐" : ""), d > 0 ? `aberta há ${d} dia(s)` : "desde hoje", d >= 15 ? "warn" : ""); }).join(""))}
      ${sec("⏳ Aguardando resposta", aguard.length, aguard.map(a => { const w = a.aguardando, late = w.ate && w.ate < t;
        return li(`${esc(a.titulo)} — <b>${esc(w.quem || "resposta")}</b>`, `pedido em ${fmtFull(w.desde)} · ${w.ate ? (late ? `atrasada desde ${fmtFull(w.ate)}` : w.ate === t ? "prevista para hoje" : `prevista até ${fmtFull(w.ate)}`) : "sem prazo"}`, late ? "late" : ""); }).join(""))}
      ${sec("⏰ Prazos finais", prazos.length, prazos.map(a => li(esc(a.titulo), (a.prazo < t ? "venceu em " : "até ") + fmtFull(a.prazo), a.prazo < t ? "late" : "")).join(""))}
      ${sec("⚑ Próximos marcos e vencimentos", marcos.length, marcos.map(a => { const d = daysBetween(t, marcoData(a)); return li(esc(a.titulo), `${fmtFull(marcoData(a))} · ${d === 0 ? "hoje" : `faltam ${d} dia(s)`}`, d <= 15 ? "warn" : ""); }).join(""))}
    </section>`;
  }).filter(Boolean).join("");
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Status ${proj ? "- " + proj + " " : ""}- ${iso(agora)}</title><style>
    @page { size: A4; margin: 0; }
    html, body { margin: 0; } body { font-family: "Segoe UI", Arial, sans-serif; color: #1b1f24; font-size: 9.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    table.pagina { width: 100%; border-collapse: collapse; } table.pagina > thead > tr > td { padding: 8mm 14mm 0; } table.pagina > tfoot > tr > td { height: 11mm; } table.pagina > tbody > tr > td { padding: 0 14mm; }
    .cab { display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #b9cbe6; padding-bottom: 2.5mm; margin-bottom: 4mm; }
    .cab .blue { max-height: 7mm; } .cab span { font-size: 9pt; color: #0c2140; font-weight: 600; letter-spacing: .5px; }
    h1 { font-size: 17pt; margin: 0 0 2px; color: #0c2140; } .m { color: #5a6b85; font-size: 9pt; margin-bottom: 10px; }
    .emp { border: 1px solid #d7e1f0; border-radius: 8px; padding: 8px 12px 6px; margin-bottom: 10px; break-inside: avoid; }
    .emp.qb { break-before: page; } .emp.qb:first-of-type { break-before: auto; }
    .eh { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid #e7eef8; padding-bottom: 5px; margin-bottom: 4px; }
    .eh img { max-height: 9mm; max-width: 35mm; object-fit: contain; }
    .eh h2 { margin: 0; font-size: 12.5pt; color: #0c2140; } .eh small { color: #5a6b85; }
    .kpi { margin-left: auto; display: flex; gap: 10px; font-size: 8.5pt; color: #3d4f6b; } .kpi b { font-size: 11pt; color: #0c2140; }
    .sb h3 { font-size: 9.5pt; margin: 6px 0 2px; color: #0c2140; } .sb h3 small { color: #5a6b85; font-weight: 400; }
    .sb ul { margin: 0; padding: 0; list-style: none; }
    .sb li { display: flex; justify-content: space-between; gap: 12px; padding: 2px 4px; border-bottom: 1px dotted #e3e8f0; }
    .sb li em { font-style: normal; color: #5a6b85; white-space: nowrap; font-size: 8.5pt; }
    .sb li.late em, .sb li.late span { color: #b3261e; } .sb li.warn em { color: #9a6700; }
    footer { margin-top: 12px; color: #5a6b85; font-size: 8.5pt; border-top: 1px solid #ddd; padding-top: 5px; }
  </style></head><body><table class="pagina"><thead><tr><td><div class="cab"><span>RELATÓRIO DE STATUS · SETOR DE INCORPORAÇÃO</span><img class="blue" src="${BLUE_LOGO}" alt="Blue"></div></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
    <h1>Relatório de status${proj ? " — " + esc(nomeEmp(proj)) : " dos empreendimentos"}</h1>
    <div class="m">Concluídas de ${fmtFull(ini)} a ${fmtFull(t)} · marcos e vencimentos até ${fmtFull(fim)} · situação em ${fmtFull(t)} às ${hm(agora)}</div>
    ${blocos || "<p>Nada a relatar no período.</p>"}
    <footer>Documento gerado pelo <b>Setor de Incorporação</b> — Blue Empreendimentos, em ${fmtFull(t)} às ${hm(agora)}.</footer>
  </td></tr></tbody></table><script>window.onload = () => { window.focus(); window.print(); };<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) { toast("O navegador bloqueou a janela do PDF. Permita pop-ups para este arquivo e tente de novo."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* ---------- ⚑ Painel de marcos ---------- */
function openMarcos() {
  closeWait();
  const t = iso(today0()), l = marcosFuturos(t);
  document.getElementById("mkBody").innerHTML = `
    <h2>⚑ Próximos marcos</h2>
    <p style="margin:0 0 10px">Datas importantes. Cada uma aparece no topo de hoje e no 🔔 a partir do aviso escolhido. Clique para editar.</p>
    ${l.length ? `<ul class="mk-list">${l.map(({ a, d, n }) => `<li data-id="${a.id}" class="${n <= marcoAviso(a) ? "perto" : ""}">
        <span>${projTag(a.projeto)}${esc(a.titulo)}${a.anual ? " 🔁" : ""}</span>
        <span class="when">${fmtFull(d)} · <span class="n">${faltamTxt(n)}</span><br><small>aviso ${marcoAviso(a)} dia(s) antes</small></span></li>`).join("")}</ul>`
      : `<p>Nenhum marco futuro. Crie um em <b>+ Atividade</b> marcando "⚑ É um marco".</p>`}
    <div class="row"><button class="btn" id="mkClose">Fechar</button></div>`;
  document.getElementById("mkOv").hidden = false;
  document.getElementById("mkClose").onclick = () => { document.getElementById("mkOv").hidden = true; };
}
document.getElementById("marcosBtn").onclick = openMarcos;
document.getElementById("mkBody").addEventListener("click", e => {
  const li = e.target.closest("li[data-id]"); if (!li) return;
  const a = findTask(li.dataset.id); if (a) openDetails(li, a);
});
document.getElementById("mkOv").addEventListener("mousedown", e => { if (e.target.id === "mkOv") e.target.hidden = true; });

/* ---------- ⌨️ Atalhos de teclado ---------- */
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const el = document.activeElement;
  if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.tagName === "SELECT")) return;
  if (pop || !overlay.hidden || [...document.querySelectorAll(".overlay")].some(o => !o.hidden)) return;
  const k = e.key;
  if (k === "N" && e.shiftKey) { e.preventDefault(); openNova(); }
  else if (k === "n" || k === "N") {
    e.preventDefault();
    if (view.aba === "rel") { view.aba = ""; saveView(); render(); }
    const day = document.querySelector(".day.today");
    if (day) { scrollToToday(false); if (!day.querySelector(".new")) newItem(day); }
  } else if (k === "/") {
    e.preventDefault(); view.aba = "rel"; saveView(); render(); document.getElementById("rQ").focus(); document.getElementById("rQ").select();
  } else if (k === "h" || k === "H") {
    if (view.aba === "rel") { view.aba = ""; saveView(); render(); }
    scrollToToday(true);
  } else if (k === "a" || k === "A") { view.aba = ""; saveView(); render(); }
  else if (k === "r" || k === "R") { view.aba = "rel"; saveView(); render(); }
  else if (k === "?") { document.getElementById("helpOv").hidden = false; }
  else if ((k === "ArrowLeft" || k === "ArrowRight") && modo3() && view.aba !== "rel") { e.preventDefault(); andar3(k === "ArrowLeft" ? -1 : 1); }
});

/* ---------- Atividades que se repetem ---------- */
const DIAS_CURTOS = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
function lastDayOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
function ruleMatches(r, key) {
  if (key < r.inicio) return false;
  const d = new Date(key + "T00:00"), g = r.regra;
  if (g.tipo === "util") return d.getDay() > 0 && d.getDay() < 6 && !holidays(d.getFullYear())[key];
  if (g.tipo === "semanal") return (g.dias || []).includes(d.getDay());
  if (g.tipo === "mensal") return d.getDate() === Math.min(g.dia, lastDayOfMonth(d));
  return false;
}
function ruleText(g) {
  if (g.tipo === "util") return "todo dia útil";
  if (g.tipo === "semanal") return "toda semana: " + (g.dias || []).map(i => DIAS_CURTOS[i]).join(", ");
  if (g.tipo === "mensal") return `todo mês, dia ${g.dia}`;
  return "";
}
// Cria a atividade do dia quando chega a data. Se a anterior ainda está pendente, não cria outra (não acumula).
function generateRecurring() {
  const t = iso(today0());
  let changed = false;
  (db.recorrencias || []).forEach(r => {
    let from = r.ultima ? iso(addDays(new Date(r.ultima + "T00:00"), 1)) : r.inicio;
    if (from > t) return;
    let last = null, d = new Date(from + "T00:00"), guard = 0;
    while (iso(d) <= t && guard++ < 800) { if (ruleMatches(r, iso(d))) last = iso(d); d = addDays(d, 1); }
    r.ultima = t; changed = true;
    if (!last) return;
    if (db.atividades.some(a => a.recorrencia === r.id && (!a.feita || a.data === last || (a.dataOriginal || a.data) === last))) return;
    const n = { id: uid(), titulo: r.titulo, data: last, feita: false, criadaEm: Date.now(), recorrencia: r.id };
    if (r.projeto) n.projeto = r.projeto;
    if (r.obs) n.obs = r.obs;
    db.atividades.push(n);
  });
  return changed;
}
// Prévia (apagada) nos dias futuros em que a atividade vai aparecer
function recurringPreviews(key) {
  return (db.recorrencias || []).filter(r =>
    ruleMatches(r, key) && key > (r.ultima || "") && visible(r) &&
    !db.atividades.some(a => a.recorrencia === r.id && (!a.feita || a.data === key))
  ).map(r => ({ preview: true, rec: r, titulo: r.titulo, projeto: r.projeto, data: key, id: "rec-" + r.id }));
}

/* ---------- Detalhes: observações + repetição ---------- */
function openDetails(itemEl, a) {
  closeWait();
  const r = (db.recorrencias || []).find(x => x.id === a.recorrencia);
  const g = r ? r.regra : null;
  const baseDate = new Date((a.data || iso(today0())) + "T00:00");
  const canRepeat = a.tipo !== "marco" && !a.aguardando;
  const dias = g && g.tipo === "semanal" ? g.dias : [baseDate.getDay()];
  let draft = (a.check || []).map(c => ({ ...c }));
  pop = document.createElement("div");
  pop.className = "pop det-pop det-modal";
  pop.setAttribute("role", "dialog"); pop.setAttribute("aria-modal", "true");
  const corP = a.projeto ? colorOf(a.projeto) : "";
  pop.innerHTML = `
    <div class="dm-h">
      <div class="ttl">📝 ${esc(a.titulo)}</div>
      ${a.projeto ? `<span class="dm-proj" style="color:${corP};border-color:${corP}">${esc(a.projeto)}</span>` : ""}
      <button class="dm-x" id="dX" title="Fechar sem salvar">✕</button>
    </div>
    <div class="dm-b">
    <div class="dm-col">
    ${a.tipo === "marco" ? `
    <label>⚑ Data do marco</label>
    <input id="mData" type="date" value="${a.data || ""}">
    <label>Avisar com antecedência de</label>
    <div class="mini-row"><input id="mAviso" type="number" min="0" max="365" value="${marcoAviso(a)}" style="width:80px"> dias <span class="note" style="margin:0">(aparece no topo de hoje e no 🔔)</span></div>
    <label style="display:flex;gap:6px;align-items:center;color:var(--text);margin-top:8px"><input type="checkbox" id="mAnual" ${a.anual ? "checked" : ""} style="width:auto"> 🔁 Repete todo ano (aniversários, datas fixas)</label>` : `
    <label>⏰ Prazo final (data que não pode passar)</label>
    <div class="mini-row"><input id="dPrazo" type="date" value="${a.prazo || ""}" style="flex:1"><button class="btn" id="dPrazoX" title="Tirar o prazo">×</button></div>`}
    <div class="sec">
      <label>☑ Checklist <span id="ckCount"></span></label>
      <ul class="cklist" id="ckList"></ul>
      <textarea id="ckAdd" class="ckadd" placeholder="Adicionar itens: digite e Enter, ou cole uma lista (um item por linha)"></textarea>
      <div class="mini-row"><button class="btn" id="ckCopy" title="Copia a lista como texto, para colar em outra atividade">Copiar checklist</button>
        <button class="btn" id="ckClear" title="Apagar todos os itens">Limpar</button></div>
    </div>
    <div class="sec"></div>
    <label>Observações</label>
    <textarea id="dObs" placeholder="Detalhes, contatos, números de processo…">${esc(a.obs || "")}</textarea>
    ${canRepeat ? `
    <label>Repetir</label>
    <select id="dRep">
      <option value="">Não repete</option>
      <option value="util" ${g && g.tipo === "util" ? "selected" : ""}>Todo dia útil (seg. a sex.)</option>
      <option value="semanal" ${g && g.tipo === "semanal" ? "selected" : ""}>Toda semana</option>
      <option value="mensal" ${g && g.tipo === "mensal" ? "selected" : ""}>Todo mês</option>
    </select>
    <div id="dSem" class="wdays">${DIAS_CURTOS.map((n, i) =>
      `<label class="${dias.includes(i) ? "on" : ""}"><input type="checkbox" value="${i}" ${dias.includes(i) ? "checked" : ""}>${n}</label>`).join("")}</div>
    <div id="dMes"><label>No dia</label><input id="dDia" type="number" min="1" max="31" value="${g && g.tipo === "mensal" ? g.dia : baseDate.getDate()}"></div>
    <div class="note" id="dNote"></div>` : ""}
    </div>
    <div class="dm-col">
    <div class="sec" id="axSec">
      <label>📎 Anexos <span id="axN"></span> <small style="color:var(--muted)">(salvos na hora, na pasta de anexos)</small></label>
      <div class="anx-grid" id="axGrid"></div>
      <div class="anx-drop" id="axDrop">Cole um print aqui com <b>Ctrl+V</b> ou arraste um arquivo</div>
      <div class="mini-row"><button class="btn" id="axPick">📁 Escolher arquivo…</button><input type="file" id="axFile" multiple accept="image/*,application/pdf" hidden></div>
      <div class="anx-msg" id="axMsg"></div>
    </div>
    <div class="sec">
      <label>🕓 Histórico</label>
      <div class="hist-l">${historicoHtml(a)}</div>
    </div>
    </div>
    </div>
    <div class="dm-f">
      <span class="dm-dica">Ctrl+Enter salva · os anexos são salvos na hora</span>
      <button class="btn" id="dCancel">Cancelar</button>
      <button class="btn primary" id="dSave">Salvar</button>
    </div>`;
  const bg = document.createElement("div"); bg.className = "det-bg";
  document.body.appendChild(bg); pop._bg = bg;
  document.body.appendChild(pop);
  const obs = pop.querySelector("#dObs");
  const sel = pop.querySelector("#dRep");
  // ---- checklist (rascunho; grava ao Salvar) ----
  const ckList = pop.querySelector("#ckList"), ckAdd = pop.querySelector("#ckAdd");
  const drawCk = () => {
    ckList.innerHTML = draft.map((c, i) => `<li class="${c.ok ? "ok" : ""}"><input type="checkbox" data-i="${i}" ${c.ok ? "checked" : ""}><span>${esc(c.t)}</span><button data-x="${i}" title="Remover">×</button></li>`).join("");
    pop.querySelector("#ckCount").textContent = draft.length ? `(${draft.filter(c => c.ok).length}/${draft.length})` : "";
  };
  ckList.addEventListener("change", e => { const i = e.target.dataset.i; if (i !== undefined) { draft[i].ok = e.target.checked; drawCk(); } });
  ckList.addEventListener("click", e => { const i = e.target.dataset.x; if (i !== undefined) { draft.splice(+i, 1); drawCk(); } });
  const addLines = txt => { parseChecklist(txt).forEach(c => draft.push(c)); drawCk(); };
  ckAdd.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey) { e.preventDefault(); if (ckAdd.value.trim()) { addLines(ckAdd.value); ckAdd.value = ""; } }
  });
  ckAdd.addEventListener("paste", e => {
    const txt = (e.clipboardData || window.clipboardData).getData("text");
    if (txt && /\r?\n/.test(txt.trim())) { e.preventDefault(); addLines(ckAdd.value + "\n" + txt); ckAdd.value = ""; }
  });
  pop.querySelector("#ckCopy").onclick = () => {
    const txt = draft.map(c => (c.ok ? "☑ " : "☐ ") + c.t).join("\n");
    if (!txt) return toast("O checklist está vazio.");
    copyText(txt).then(() => toast("Checklist copiado. Cole (Ctrl+V) no checklist de outra atividade."));
  };
  pop.querySelector("#ckClear").onclick = () => { if (draft.length && confirm("Apagar todos os itens do checklist?")) { draft = []; drawCk(); } };
  drawCk();
  ligarAnexos(pop, a); pop._anexar = pop._anexar;
  if (pop.querySelector("#dPrazoX")) pop.querySelector("#dPrazoX").onclick = () => { pop.querySelector("#dPrazo").value = ""; };
  const sync = () => {
    if (!sel) return;
    pop.querySelector("#dSem").style.display = sel.value === "semanal" ? "flex" : "none";
    pop.querySelector("#dMes").style.display = sel.value === "mensal" ? "block" : "none";
    pop.querySelector("#dNote").textContent = sel.value
      ? "A atividade aparece sozinha em cada data. Se a anterior ainda estiver pendente, não cria outra — a pendente continua passando de dia."
      : (r ? "A repetição será desligada. As atividades já criadas continuam." : "");
  };
  if (sel) {
    sel.addEventListener("change", sync);
    pop.querySelectorAll(".wdays input").forEach(cb => cb.addEventListener("change", () => cb.parentElement.classList.toggle("on", cb.checked)));
  }
  sync();
  // observações crescem conforme o texto
  const cresce = () => { obs.style.height = "auto"; obs.style.height = Math.min(obs.scrollHeight + 2, window.innerHeight * .48) + "px"; };
  obs.addEventListener("input", cresce); cresce();
  // fecha só em Salvar, ✕ ou Cancelar. Esc fecha se nada mudou; se mudou, pergunta.
  const estado = () => JSON.stringify([obs.value, ckAdd.value, draft, ...[...pop.querySelectorAll(".dm-col input:not([type=file]), .dm-col select")].map(x => x.type === "checkbox" ? x.checked : x.value)]);
  const inicial = estado();
  pop._tentarFechar = () => { if (estado() === inicial || confirm("Descartar as alterações desta janela?")) closeWait(); };
  pop.addEventListener("keydown", e => { if (e.key === "Enter" && e.ctrlKey) { e.preventDefault(); pop.querySelector("#dSave").click(); } });
  pop.querySelector("#dCancel").onclick = closeWait;
  pop.querySelector("#dX").onclick = closeWait;
  pop.querySelector("#dSave").onclick = () => {
    const v = obs.value.trim();
    if (v) a.obs = v; else delete a.obs;
    if (ckAdd.value.trim()) addLines(ckAdd.value);
    if (draft.length) a.check = draft; else delete a.check;
    const pz = pop.querySelector("#dPrazo");
    if (pz) { if (pz.value) a.prazo = pz.value; else delete a.prazo; }
    const md = pop.querySelector("#mData");
    if (md) {
      if (md.value) a.data = md.value;
      a.aviso = Math.max(0, Math.min(365, +pop.querySelector("#mAviso").value || 0));
      if (pop.querySelector("#mAnual").checked) a.anual = true; else delete a.anual;
    }
    if (sel) {
      db.recorrencias = db.recorrencias || [];
      if (!sel.value) {
        if (r) db.recorrencias = db.recorrencias.filter(x => x !== r);
      } else {
        const regra = sel.value === "semanal"
          ? { tipo: "semanal", dias: [...pop.querySelectorAll(".wdays input:checked")].map(c => +c.value) }
          : sel.value === "mensal" ? { tipo: "mensal", dia: Math.max(1, Math.min(31, +pop.querySelector("#dDia").value || 1)) }
          : { tipo: "util" };
        if (regra.tipo === "semanal" && !regra.dias.length) regra.dias = [baseDate.getDay()];
        const rr = r || { id: uid(), inicio: a.data || iso(today0()), ultima: a.data || iso(today0()) };
        Object.assign(rr, { titulo: a.titulo, regra });
        if (a.projeto) rr.projeto = a.projeto; else delete rr.projeto;
        if (a.obs) rr.obs = a.obs; else delete rr.obs;
        if (!r) db.recorrencias.push(rr);
        a.recorrencia = rr.id;
      }
    }
    closeWait(); persist(); render();
  };
}

