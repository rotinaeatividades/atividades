/* ---------- 🔔 Avisos (prazos e respostas) ---------- */
const NOTIF_KEY = "agenda-atividades-avisos";
/* ---------- ⚑ Marcos: próxima data, aviso antecipado ---------- */
// próxima ocorrência do marco (marco "todo ano" volta no mesmo dia/mês)
function marcoData(a, t) {
  t = t || iso(today0());
  if (!a.anual || !a.data) return a.data;
  const md = a.data.slice(5);
  let y = +t.slice(0, 4);
  const mk = yy => (md === "02-29" && new Date(yy, 1, 29).getMonth() !== 1) ? `${yy}-02-28` : `${yy}-${md}`;
  if (mk(y) < t) y++;
  return mk(y);
}
function marcoAviso(a) { return a.aviso === undefined || a.aviso === null ? cfg().avisoMarco : +a.aviso; }
// marcos que já entraram no período de aviso (aparecem no topo de "hoje" e no sino)
function marcosEmAviso(t) {
  t = t || iso(today0());
  return db.atividades.filter(a => a.tipo === "marco" && visible(a)).map(a => {
    const d = marcoData(a, t);
    return { a, d, n: d ? daysBetween(t, d) : -1 };
  }).filter(x => x.n >= 0 && x.n <= marcoAviso(x.a)).sort((x, y) => x.n - y.n);
}
// marcos que caem num dia do calendário (os "todo ano" aparecem em todos os anos a partir do cadastro)
function marcosDoDia(key) {
  return db.atividades.filter(a => a.tipo === "marco" && visible(a) && a.data &&
    (a.anual ? key >= a.data && key.slice(5) === a.data.slice(5) : a.data === key));
}
function marcosFuturos(t) {
  t = t || iso(today0());
  return db.atividades.filter(a => a.tipo === "marco" && visible(a)).map(a => ({ a, d: marcoData(a, t) }))
    .filter(x => x.d && x.d >= t).map(x => ({ ...x, n: daysBetween(t, x.d) })).sort((x, y) => x.d.localeCompare(y.d));
}
function faltamTxt(n) { return n === 0 ? "é hoje!" : n === 1 ? "amanhã" : `faltam ${n} dias`; }

function alertsList() {
  const t = iso(today0()), out = [];
  marcosEmAviso(t).forEach(({ a, d, n }) => {
    const nome = (a.projeto ? a.projeto + " — " : "") + a.titulo;
    out.push({ id: a.id + ":mc:" + d, nivel: 2, txt: `⚑ <b>${esc(nome)}</b>: <span class="s">${faltamTxt(n)}</span> (${br(d)})`, plain: `⚑ ${nome}: ${faltamTxt(n)} (${br(d)})` });
  });
  db.atividades.forEach(a => {
    if (a.feita || a.tipo === "marco") return;
    const nome = (a.projeto ? a.projeto + " — " : "") + a.titulo;
    if (a.prazo) {
      const n = daysBetween(t, a.prazo);
      if (n <= cfg().avisoPrazo) out.push({ id: a.id + ":pz", nivel: n < 0 ? 0 : 1, txt: `⏰ <b>${esc(nome)}</b>: ` + (n < 0 ? `<span class="w">prazo vencido há ${-n} dia(s)</span>` : n === 0 ? `<span class="w">prazo vence hoje</span>` : `<span class="s">prazo vence ${n === 1 ? "amanhã" : "em " + n + " dias"}</span>`),
        plain: `⏰ ${nome}: ` + (n < 0 ? `prazo vencido há ${-n} dia(s)` : n === 0 ? "prazo vence hoje" : `prazo vence em ${n} dia(s)`) });
    }
    if (a.aguardando && a.aguardando.ate && a.aguardando.ate <= t) {
      const n = daysBetween(a.aguardando.ate, t), quem = a.aguardando.quem || "resposta";
      out.push({ id: a.id + ":ag", nivel: n > 0 ? 0 : 1, txt: `⏳ <b>${esc(nome)}</b>: ` + (n > 0 ? `<span class="w">${esc(quem)} — resposta atrasada ${n} dia(s)</span>` : `<span class="s">${esc(quem)} — resposta prevista para hoje</span>`),
        plain: `⏳ ${nome}: ${quem} — ` + (n > 0 ? `resposta atrasada ${n} dia(s)` : "resposta prevista para hoje") });
    }
  });
  return out.sort((x, y) => x.nivel - y.nivel);
}
function renderMarcosBtn() {
  const n = marcosEmAviso().length, b = document.getElementById("marcosBtn");
  b.innerHTML = `⚑<span class="lbl"> Marcos</span>${n ? ` (${n})` : ""}`;
  b.classList.toggle("has", !!n);
}
function renderBell() {
  renderMarcosBtn();
  const l = alertsList(), b = document.getElementById("bellBtn");
  b.textContent = l.length ? `🔔 ${l.length}` : "🔔";
  b.className = "btn bell" + (l.some(x => x.nivel === 0) ? " late" : l.length ? " has" : "");
}
function openBell() {
  closeWait();
  const l = alertsList();
  const perm = "Notification" in window ? Notification.permission : "indisponivel";
  pop = document.createElement("div");
  pop.className = "pop bell-pop";
  pop.innerHTML = `<div class="ttl">🔔 Avisos</div>
    ${l.length ? `<ul class="alist">${l.map(x => `<li>${x.txt}</li>`).join("")}</ul>` : `<div class="note">Nada vencendo. Aqui aparecem prazos finais (até 2 dias antes) e respostas "Aguardando" no dia previsto ou atrasadas.</div>`}
    <div class="note">${perm === "granted" ? "✓ Avisos do Windows ligados: com a página aberta, você recebe um aviso no canto da tela (uma vez por dia para cada item)."
      : perm === "denied" ? "Os avisos do Windows estão bloqueados para esta página no navegador. A lista acima continua funcionando."
      : perm === "indisponivel" ? "Este navegador não permite avisos do Windows para esta página. A lista acima continua funcionando." : ""}</div>
    <div class="row">${perm === "default" ? `<button class="btn primary" id="nfOn">Ligar avisos do Windows</button>` : ""}<button class="btn" id="nfClose">Fechar</button></div>`;
  document.body.appendChild(pop);
  placePop(document.getElementById("bellBtn"));
  pop.querySelector("#nfClose").onclick = closeWait;
  if (pop.querySelector("#nfOn")) pop.querySelector("#nfOn").onclick = async () => {
    try { await Notification.requestPermission(); } catch (e) {}
    closeWait(); notifyAlerts(); openBell();
  };
}
document.getElementById("bellBtn").onclick = () => { if (pop && pop.classList.contains("bell-pop")) closeWait(); else openBell(); };
function notifyAlerts() {
  if (!("Notification" in window) || Notification.permission !== "granted" || !fileHandle) return;
  const t = iso(today0());
  let sent = {};
  try { sent = JSON.parse(localStorage.getItem(NOTIF_KEY)) || {}; } catch (e) {}
  if (sent.dia !== t) sent = { dia: t, ids: [] };
  alertsList().forEach(x => {
    if (sent.ids.includes(x.id)) return;
    try { new Notification("Agenda de Atividades", { body: x.plain, tag: x.id }); sent.ids.push(x.id); } catch (e) {}
  });
  try { localStorage.setItem(NOTIF_KEY, JSON.stringify(sent)); } catch (e) {}
}
setInterval(notifyAlerts, 30 * 60 * 1000);

/* ---------- 📋 Resumo da semana ---------- */
let sumWeek = 0;
function weekRange(back) {
  const t = today0(), wd = t.getDay();
  const ini = addDays(t, -wd - 7 * back), fim = addDays(ini, 6);
  return [iso(ini), iso(fim)];
}
function buildSummary(back) {
  const [ini, fim] = weekRange(back), t = iso(today0());
  const pf = relState().proj;
  const lista = db.atividades.filter(a => !pf || (pf === "__sem" ? !a.projeto : a.projeto === pf));
  const nome = a => (a.projeto ? `[${a.projeto}] ` : "") + a.titulo;
  const groupBy = (arr, line) => {
    const g = {}; arr.forEach(a => (g[a.projeto || "Sem empreendimento"] ||= []).push(a));
    return Object.keys(g).sort((x, y) => x.localeCompare(y, "pt-BR")).map(k => `  ${k}\n` + g[k].map(a => "    • " + line(a)).join("\n")).join("\n");
  };
  const done = lista.filter(a => a.feita && a.tipo !== "marco" && doneDate(a) >= ini && doneDate(a) <= fim && !a.pedido)
    .sort((a, b) => doneDate(a).localeCompare(doneDate(b)));
  const pedidos = lista.filter(a => a.feita && a.pedido && doneDate(a) >= ini && doneDate(a) <= fim);
  const wait = lista.filter(a => a.aguardando && !a.feita);
  const pend = lista.filter(a => !a.feita && !a.aguardando && a.tipo !== "marco" && startDate(a) <= fim);
  const fimPrazo = iso(addDays(new Date(fim + "T00:00"), 7));
  const prazos = lista.filter(a => !a.feita && a.prazo && a.prazo <= fimPrazo).sort((a, b) => a.prazo.localeCompare(b.prazo));
  const marcos = lista.filter(a => a.tipo === "marco" && a.data >= ini && a.data <= iso(addDays(new Date(fim + "T00:00"), 30)));
  const L = [];
  L.push(`RESUMO DA SEMANA — ${fmtFull(ini)} a ${fmtFull(fim)}` + (pf ? ` — ${pf === "__sem" ? "sem empreendimento" : pf}` : ""), "");
  L.push(`✅ CONCLUÍDAS (${done.length})`);
  L.push(done.length ? groupBy(done, a => `${a.titulo} (${br(doneDate(a))})`) : "  Nenhuma.");
  if (pedidos.length) { L.push("", `📨 PEDIDOS FEITOS (${pedidos.length})`); L.push(groupBy(pedidos, a => `${a.titulo}` + (a.pedido.quem ? ` — a ${a.pedido.quem}` : "") + ` (resposta até ${br(a.pedido.ate)})`)); }
  L.push("", `⏳ AGUARDANDO RESPOSTA (${wait.length})`);
  L.push(wait.length ? wait.sort((a, b) => (a.aguardando.ate || "").localeCompare(b.aguardando.ate || ""))
    .map(a => `  • ${nome(a)} — ${a.aguardando.quem || "resposta"}` + (a.aguardando.ate ? (a.aguardando.ate < t ? `, era para ${br(a.aguardando.ate)} (atrasada)` : `, até ${br(a.aguardando.ate)}`) : "")).join("\n") : "  Nenhuma.");
  L.push("", `🔜 PENDENTES (${pend.length})`);
  if (pend.length) {
    const g = {}; pend.forEach(a => g[a.projeto || "Sem empreendimento"] = (g[a.projeto || "Sem empreendimento"] || 0) + 1);
    L.push("  Por empreendimento: " + Object.keys(g).sort((x, y) => x.localeCompare(y, "pt-BR")).map(k => `${k} ${g[k]}`).join(" · "));
    const lim = cfg().idadeLaranja;
    const velhas = pend.filter(a => daysBetween(startDate(a), t) >= lim).sort((a, b) => startDate(a).localeCompare(startDate(b)));
    if (velhas.length) { L.push(`  Pendentes há ${lim} dias ou mais (${velhas.length}):`); velhas.forEach(a => L.push(`    • ${nome(a)} — desde ${br(startDate(a))} (${daysBetween(startDate(a), t)} dias)`)); }
  } else L.push("  Nenhuma.");
  if (prazos.length) { L.push("", "⏰ PRAZOS FINAIS (vencidos e próximos 7 dias)"); prazos.forEach(a => L.push(`  • ${nome(a)} — ${fmtFull(a.prazo)}` + (a.prazo < t ? " (VENCIDO)" : ""))); }
  if (marcos.length) { L.push("", "⚑ MARCOS"); marcos.forEach(a => L.push(`  • ${nome(a)} — ${fmtFull(a.data)}`)); }
  return L.join("\n");
}
function openSummary() {
  const ov = document.getElementById("sumOv");
  ov.querySelectorAll(".seg .btn").forEach(b => b.classList.toggle("on", +b.dataset.w === sumWeek));
  document.getElementById("sumText").value = buildSummary(sumWeek);
  ov.hidden = false;
}
document.getElementById("rSum").onclick = () => { sumWeek = 0; openSummary(); };
document.getElementById("rStatus").onclick = () => abrirStatus(relState().proj && relState().proj !== "__sem" ? relState().proj : "");
document.querySelectorAll("#sumOv .seg .btn").forEach(b => b.onclick = () => { sumWeek = +b.dataset.w; openSummary(); });
document.getElementById("sumClose").onclick = () => { document.getElementById("sumOv").hidden = true; };
document.getElementById("sumCopy").onclick = () => copyText(document.getElementById("sumText").value).then(() => toast("Resumo copiado. Cole onde quiser (Ctrl+V)."));

/* ---------- 📂 Página do empreendimento ---------- */
function openProjectPage(nome) {
  closeWait();
  const t = iso(today0());
  const all = db.atividades.filter(a => a.projeto === nome);
  const tasks = all.filter(a => a.tipo !== "marco");
  const pend = tasks.filter(a => !a.feita && !a.aguardando).sort((a, b) => (!!b.foco - !!a.foco) || startDate(a).localeCompare(startDate(b)));
  const wait = tasks.filter(a => a.aguardando && !a.feita).sort((a, b) => (a.aguardando.ate || "").localeCompare(b.aguardando.ate || ""));
  const done = tasks.filter(a => a.feita).sort((a, b) => doneDate(b).localeCompare(doneDate(a)));
  const marcos = all.filter(a => a.tipo === "marco").sort((a, b) => a.data.localeCompare(b.data));
  const prazos = tasks.filter(a => !a.feita && a.prazo).sort((a, b) => a.prazo.localeCompare(b.prazo));
  const pct = tasks.length ? Math.round(done.length / tasks.length * 100) : 0;
  const li = (txt, when, cls = "") => `<li class="${cls}"><span>${txt}</span><span class="when">${when}</span></li>`;
  const sec = (title, arr, fn, vazio) => `<div class="pp-sec"><h3>${title} (${arr.length})</h3>${arr.length ? `<ul>${arr.map(fn).join("")}</ul>` : `<div class="none">${vazio}</div>`}</div>`;
  const extras = a => (a.check && a.check.length ? ` <span class="ck">☑ ${a.check.filter(c => c.ok).length}/${a.check.length}</span>` : "") + (a.obs ? ` <span title="${esc(a.obs)}">📝</span>` : "");
  document.getElementById("ppBody").innerHTML = `
    <div class="pp-head" style="--c:${colorOf(nome)}"><h2>📂 ${esc(nome)}</h2><span class="spacer"></span>
      <button class="btn" id="ppBr">📒 Briefing</button><button class="btn" id="ppSt">📋 Status (PDF)</button><button class="btn" id="ppAgenda">Ver só ele na agenda</button><button class="btn" id="ppRel">Ver no relatório</button><button class="btn" id="ppClose">Fechar</button></div>
    <div class="pp-cards">
      <div><b style="color:var(--badge-text)">${pend.length}</b><span>Pendentes</span></div>
      <div><b style="color:#b39ddb">${wait.length}</b><span>Aguardando</span></div>
      <div><b style="color:var(--done)">${done.length}</b><span>Concluídas</span></div>
      <div><b>${pct}%</b><span>Do total concluído</span></div>
      <div><b style="color:var(--marco)">${marcos.filter(m => m.data >= t).length}</b><span>Marcos futuros</span></div>
    </div>
    ${marcos.length ? sec("⚑ Marcos", marcos, a => li(esc(a.titulo), fmtFull(a.data) + (a.data < t ? " (passou)" : ` · em ${daysBetween(t, a.data)} dias`)), "") : ""}
    ${prazos.length ? sec("⏰ Prazos finais", prazos, a => { const p = prazoInfo(a); return li(esc(a.titulo), `<span class="pz ${p.lvl}">${fmtFull(a.prazo)} · ${p.txt}</span>`); }, "") : ""}
    ${sec("○ Pendentes", pend, a => li(`${a.foco ? "⭐ " : ""}${isRec(a) ? "🔁 " : ""}${esc(a.titulo)}${extras(a)}`,
        startDate(a) < t ? `desde ${br(startDate(a))} · ${daysBetween(startDate(a), t)}d` : startDate(a) > t ? `programada ${br(startDate(a))}` : "hoje"), "Nenhuma pendente. 👌")}
    ${sec("⏳ Aguardando resposta", wait, a => li(`${esc(a.titulo)} — <b>${esc(a.aguardando.quem || "resposta")}</b>${extras(a)}`,
        a.aguardando.ate ? (a.aguardando.ate < t ? `<span style="color:var(--late)">⚠ era para ${br(a.aguardando.ate)}</span>` : `até ${br(a.aguardando.ate)}`) : ""), "Nenhum pedido aguardando.")}
    ${sec("✓ Concluídas", done.slice(0, 40), a => li(`✓ ${esc(a.titulo)}${a.pedido ? ` <span class="muted" style="color:var(--muted)">(pedido a ${esc(a.pedido.quem || "—")})</span>` : ""}`, fmtFull(doneDate(a)), "done"), "Nada concluído ainda.")}
    ${done.length > 40 ? `<div class="none">Mostrando as 40 mais recentes de ${done.length}. Veja todas no relatório.</div>` : ""}`;
  const ov = document.getElementById("ppOv");
  ov.hidden = false; ov.scrollTop = 0;
  document.getElementById("ppClose").onclick = () => { ov.hidden = true; };
  document.getElementById("ppBr").onclick = () => { ov.hidden = true; abrirBriefing(nome); };
  document.getElementById("ppSt").onclick = () => { ov.hidden = true; abrirStatus(nome); };
  document.getElementById("ppAgenda").onclick = () => { ov.hidden = true; view.filtro = nome; view.aba = ""; saveView(); render(); scrollToToday(true); };
  document.getElementById("ppRel").onclick = () => { ov.hidden = true; relState().proj = nome; view.aba = "rel"; saveView(); render(); };
}
document.getElementById("ppOv").addEventListener("mousedown", e => { if (e.target.id === "ppOv") e.target.hidden = true; });
document.getElementById("sumOv").addEventListener("mousedown", e => { if (e.target.id === "sumOv") e.target.hidden = true; });
document.getElementById("helpOv").addEventListener("mousedown", e => { if (e.target.id === "helpOv") e.target.hidden = true; });
document.getElementById("helpClose").onclick = () => { document.getElementById("helpOv").hidden = true; };

/* ---------- ⚙ Ajustes (tudo é rascunho até clicar OK) ---------- */
const CFG_PADRAO = { avisoPrazo: 2, idadeLaranja: 7, idadeVermelha: 15, avisoMarco: 10 };
function cfg() { return { ...CFG_PADRAO, ...(db.config || {}) }; }
// cada etiqueta pode ter (ou não) briefing e previsão financeira. Padrão: tem os dois (só as exceções ficam gravadas)
// sigla curta da etiqueta (2 a 4 letras/números), definida em Ajustes → Empreendimentos
function siglaDe(p) { const e = p && (((typeof db !== "undefined" && db && db.config) || {}).etiquetas || {})[p]; return (e && e.sigla) || ""; }
function projTag(p) {
  if (!p) return "";
  const sg = siglaDe(p);
  return `<span class="proj${sg ? " sg" : ""}" style="--c:${colorOf(p)}"${sg ? ` title="${esc(p)}"` : ""}>${esc(sg || p)}</span>`;
}
function tagOpc(p) { const e = (((typeof db !== "undefined" && db && db.config) || {}).etiquetas || {})[p] || {}; return { br: e.br !== false, fin: e.fin !== false }; }
let ajDraft = null;

function openAjustes(secao) {
  closeWait();
  const c = cfg();
  ajDraft = {
    proj: allProjects().map(p => ({ old: p, name: p, color: colorOf(p), del: false, n: db.atividades.filter(a => a.projeto === p).length, ...tagOpc(p), sigla: siglaDe(p) })),
    novos: []
  };
  drawMg();
  document.getElementById("cfAntes").value = view.antes;
  document.getElementById("cfDepois").value = view.depois;
  document.getElementById("cfLarg").value = view.largura || 3.6;
  document.getElementById("cfLargV").textContent = Math.round((view.largura || 3.6) / 1 * 10) / 10 + "×";
  document.getElementById("cfRep").checked = view.pendAbertas !== false;
  document.getElementById("cfGrp").checked = !!view.agruparHoje;
  document.getElementById("cfPagDias").value = String(pagDias());
  document.getElementById("cfAviso").value = c.avisoPrazo;
  document.getElementById("cfLaranja").value = c.idadeLaranja;
  document.getElementById("cfVermelho").value = c.idadeVermelha;
  document.getElementById("cfAvisoMarco").value = c.avisoMarco;
  document.getElementById("cfFeriados").value = (c.feriados || []).map(f => {
    const [a, b, d] = f.d.split("-"); return (d ? `${d}/${b}/${a}` : `${b}/${a}`) + (f.nome ? " " + f.nome : "");
  }).join("\n");
  const perm = "Notification" in window ? Notification.permission : "indisponivel";
  document.getElementById("cfNotif").textContent = perm === "granted" ? "✓ ligados" : perm === "denied" ? "bloqueados no navegador" : perm === "indisponivel" ? "não disponíveis neste navegador" : "desligados";
  document.getElementById("cfNotifBtn").hidden = perm !== "default";
  document.getElementById("cfArq").textContent = fileHandle ? fileHandle.name : "nenhum";
  document.getElementById("cfTam").innerHTML = tamanhoHtml();
  appInfo();
  document.getElementById("cfAx").textContent = anexosDir ? `pasta "${anexosDir.name}"` : "não escolhida";
  document.getElementById("cfBk").textContent = backupDir ? `pasta "${backupDir.name}"` + (backupState === "ok" ? " · ✓ backup de hoje feito" : backupState === "auth" ? " · falta autorizar" : "") : "desligado";
  document.getElementById("ajMsg").textContent = "";
  const ov = document.getElementById("ajOv");
  ov.hidden = false;
  const body = document.getElementById("ajBody");
  body.scrollTop = secao ? document.getElementById(secao).offsetTop - 10 : 0;
}
function drawMg() {
  const rows = [...ajDraft.proj, ...ajDraft.novos];
  document.getElementById("mgTable").innerHTML = rows.length ? rows.map((r, i) => `
    <tr data-i="${i}" class="${r.del ? "del" : ""} ${!r.del && r.name.trim() !== r.old ? "chg" : ""}">
      <td style="width:30px"><input type="color" value="${r.color}" title="Cor da etiqueta" ${r.del ? "disabled" : ""}></td>
      <td><input type="text" class="mgNome" value="${esc(r.name)}" ${r.del ? "disabled" : ""}></td>
      <td style="width:74px"><input type="text" class="mgSig" value="${esc(r.sigla || "")}" maxlength="4" placeholder="SIGLA" title="Sigla de 2 a 4 letras ou números (ex.: ARBO). Aparece na agenda no lugar do nome; o nome completo aparece ao passar o mouse. Vazio = mostra o nome inteiro." ${r.del ? "disabled" : ""} style="text-transform:uppercase;font-weight:600;letter-spacing:.03em"></td>
      <td class="n">${r.old ? `${r.n} atividade${r.n === 1 ? "" : "s"}` : "novo"}</td>
      <td class="op"><label title="Aparece na lista de briefings (PC e celular)"><input type="checkbox" class="mgBr" ${r.br ? "checked" : ""} ${r.del ? "disabled" : ""}>📒 Briefing</label><label title="Aparece na planilha e no PDF do Financeiro e na escolha de empreendimento dos contratos"><input type="checkbox" class="mgFin" ${r.fin ? "checked" : ""} ${r.del ? "disabled" : ""}>💰 Financeiro</label></td>
      <td style="width:1%;white-space:nowrap"><button class="btn mgDel">${r.del ? "Manter" : "Excluir"}</button></td></tr>`).join("")
    : `<tr><td class="n">Nenhum empreendimento cadastrado.</td></tr>`;
}
function rowAt(i) { const all = [...ajDraft.proj, ...ajDraft.novos]; return all[+i]; }
document.getElementById("mgTable").addEventListener("input", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr) return;
  const r = rowAt(tr.dataset.i);
  if (e.target.type === "color") r.color = e.target.value;
  else if (e.target.classList.contains("mgBr")) r.br = e.target.checked;
  else if (e.target.classList.contains("mgFin")) r.fin = e.target.checked;
  else if (e.target.classList.contains("mgSig")) {
    const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    if (e.target.value !== v) e.target.value = v;
    r.sigla = v;
  }
  else { r.name = e.target.value; tr.classList.toggle("chg", r.name.trim() !== r.old); }
});
document.getElementById("mgTable").addEventListener("click", e => {
  const tr = e.target.closest("tr[data-i]"); if (!tr || !e.target.closest(".mgDel")) return;
  const r = rowAt(tr.dataset.i);
  if (!r.old) ajDraft.novos = ajDraft.novos.filter(x => x !== r); else r.del = !r.del;
  drawMg();
});
document.getElementById("mgNovo").addEventListener("keydown", e => {
  if (e.key !== "Enter" || !e.target.value.trim()) return;
  e.preventDefault();
  const used = [...ajDraft.proj, ...ajDraft.novos].map(r => r.color);
  ajDraft.novos.push({ old: "", name: e.target.value.trim(), color: PALETTE.find(c => !used.includes(c)) || PALETTE[0], del: false, n: 0, br: true, fin: true, sigla: "" });
  e.target.value = ""; drawMg();
});
document.getElementById("mgJuntar").onclick = () => { closeAjustes(); abrirJuntarEmp(); };
document.getElementById("cfLarg").addEventListener("input", e => { document.getElementById("cfLargV").textContent = (+e.target.value).toFixed(1) + "×"; });
document.querySelectorAll(".aj-nav a").forEach(a => a.onclick = () => {
  const body = document.getElementById("ajBody");
  body.scrollTo({ top: document.getElementById(a.dataset.s).offsetTop - 10, behavior: "smooth" });
});
// ações imediatas (não dependem do OK)
document.getElementById("cfTrocar").onclick = () => askForFile();        // abre por cima; Cancelar volta aos Ajustes
document.getElementById("cfBkBtn").onclick = () => openBackup(document.getElementById("cfBkBtn"));
document.getElementById("cfKeys").onclick = () => { document.getElementById("helpOv").hidden = false; };
// atualiza só as informações (arquivo, backup, avisos) sem mexer no que você já alterou
function refreshAjInfo() {
  if (document.getElementById("ajOv").hidden) return;
  const perm = "Notification" in window ? Notification.permission : "indisponivel";
  document.getElementById("cfNotif").textContent = perm === "granted" ? "✓ ligados" : perm === "denied" ? "bloqueados no navegador" : perm === "indisponivel" ? "não disponíveis neste navegador" : "desligados";
  document.getElementById("cfNotifBtn").hidden = perm !== "default";
  document.getElementById("cfArq").textContent = fileHandle ? fileHandle.name : "nenhum";
  document.getElementById("cfTam").innerHTML = tamanhoHtml();
  appInfo();
  document.getElementById("cfAx").textContent = anexosDir ? `pasta "${anexosDir.name}"` : "não escolhida";
  document.getElementById("cfBk").textContent = backupDir ? `pasta "${backupDir.name}"` + (backupState === "ok" ? " · ✓ backup de hoje feito" : backupState === "auth" ? " · falta autorizar" : "") : "desligado";
}
document.getElementById("cfNotifBtn").onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} notifyAlerts(); refreshAjInfo(); };

function closeAjustes() { document.getElementById("ajOv").hidden = true; ajDraft = null; }
document.getElementById("ajCancel").onclick = closeAjustes;
document.getElementById("ajOv").addEventListener("mousedown", e => { if (e.target.id === "ajOv") closeAjustes(); });

document.getElementById("ajOk").onclick = () => {
  const msg = t => { document.getElementById("ajMsg").textContent = t; };
  const rows = [...ajDraft.proj, ...ajDraft.novos];
  // validação
  if (rows.some(r => !r.del && !r.name.trim())) return msg("⚠ Há empreendimento com nome vazio.");
  const sigDono = {};
  for (const r of rows.filter(r => !r.del)) {
    const sg = (r.sigla || "").trim(); if (!sg) continue;
    if (!/^[A-Z0-9]{2,4}$/.test(sg)) return msg(`⚠ A sigla "${sg}" precisa ter de 2 a 4 letras ou números.`);
    const dono = norm(r.name.trim());
    if (sigDono[sg] && sigDono[sg].k !== dono) return msg(`⚠ A sigla ${sg} está em "${sigDono[sg].nome}" e em "${r.name.trim()}". Use siglas diferentes.`);
    sigDono[sg] = { k: dono, nome: r.name.trim() };
  }
  const laranja = +document.getElementById("cfLaranja").value, vermelho = +document.getElementById("cfVermelho").value;
  if (!(laranja >= 1) || !(vermelho > laranja)) return msg("⚠ O vermelho precisa ser maior que o laranja.");
  const feriados = [], ruins = [];
  document.getElementById("cfFeriados").value.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(l => {
    const m = l.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*[-–:]?\s*(.*)$/);
    const dd = m && +m[1], mm = m && +m[2];
    if (!m || dd < 1 || dd > 31 || mm < 1 || mm > 12) { ruins.push(l); return; }
    const md = `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    feriados.push({ d: m[3] ? `${m[3]}-${md}` : md, nome: m[4].trim() });
  });
  if (ruins.length) return msg(`⚠ Feriado com data inválida: "${ruins[0]}". Use dd/mm ou dd/mm/aaaa.`);
  // nomes finais: nomes iguais (sem diferenciar maiúsculas/acentos) viram um só = juntar
  const finalDe = {}, vistos = [];
  rows.filter(r => !r.del).forEach(r => {
    const igual = vistos.find(v => norm(v.name) === norm(r.name.trim()));
    r.final = igual ? igual.name : r.name.trim();
    if (!igual) vistos.push({ name: r.final, color: r.color, br: r.br !== false, fin: r.fin !== false, sigla: (r.sigla || "").trim() });
    else if (!igual.sigla && r.sigla) igual.sigla = r.sigla.trim();
    if (r.old) finalDe[r.old] = r.final;
  });
  const dels = rows.filter(r => r.del && r.old), afetadas = dels.reduce((s, r) => s + r.n, 0);
  const juntados = rows.filter(r => !r.del && r.final !== r.name.trim());
  if ((afetadas || juntados.length) && !confirm(
      (dels.length ? `Excluir ${dels.length} empreendimento(s): ${dels.map(r => r.old).join(", ")}` + (afetadas ? ` (${afetadas} atividade(s) ficam sem etiqueta)` : "") + ".\n" : "") +
      (juntados.length ? `Juntar: ${juntados.map(r => `"${r.name.trim()}" → "${r.final}"`).join(", ")}.\n` : "") + "\nConfirmar?")) return;

  // empreendimentos
  const apaga = new Set(dels.map(r => r.old));
  const trocar = x => { if (!x.projeto) return; if (apaga.has(x.projeto)) delete x.projeto; else if (finalDe[x.projeto]) x.projeto = finalDe[x.projeto]; };
  db.atividades.forEach(trocar);
  (db.recorrencias || []).forEach(trocar);
  kpiRenomear(finalDe, apaga);
  db.cores = {};
  vistos.forEach(v => { db.cores[v.name] = v.color; });
  const mapa = x => apaga.has(x) ? "" : (finalDe[x] || x);
  if (view.filtro) view.filtro = mapa(view.filtro);
  if (view.rel && view.rel.proj && view.rel.proj !== "__sem") view.rel.proj = mapa(view.rel.proj);

  // regras (vão no arquivo)
  const apelidosAntes = (db.config || {}).apelidos;       // 🔗 apelidos dos empreendimentos juntados (V1.00.45)
  db.config = { avisoPrazo: Math.max(0, +document.getElementById("cfAviso").value || 0), idadeLaranja: laranja, idadeVermelha: vermelho,
                avisoMarco: Math.max(0, Math.min(365, +document.getElementById("cfAvisoMarco").value || 0)) };
  if (feriados.length) db.config.feriados = feriados;
  const etiq = {};
  vistos.forEach(v => { if (!v.br || !v.fin || v.sigla) etiq[v.name] = { br: v.br, fin: v.fin, ...(v.sigla ? { sigla: v.sigla } : {}) }; });
  if (Object.keys(etiq).length) db.config.etiquetas = etiq;
  if (apelidosAntes) db.config.apelidos = apelidosAntes;
  // calendário (preferência deste computador)
  view.antes = Math.max(0, Math.min(26, +document.getElementById("cfAntes").value || 0));
  view.depois = Math.max(1, Math.min(52, +document.getElementById("cfDepois").value || 1));
  view.largura = +document.getElementById("cfLarg").value;
  view.pendAbertas = document.getElementById("cfRep").checked;
  view.agruparHoje = document.getElementById("cfGrp").checked;
  view.pagDias = +document.getElementById("cfPagDias").value || 90;
  saveView();
  closeAjustes();
  persist(); render();
  toast("Ajustes aplicados.");
};
document.getElementById("ajBtn").onclick = () => openAjustes();
/* ---------- Barra do topo: esconde o que é menos importante até tudo caber (V1.00.48) ---------- */
let topoRaf = 0;
function ajustarTopo() {
  const t = document.querySelector(".topbar");
  for (let i = 1; i <= 5; i++) t.classList.remove("c" + i);
  for (let i = 1; i <= 5 && t.scrollWidth > t.clientWidth; i++) t.classList.add("c" + i);
}
function pedirTopo() { cancelAnimationFrame(topoRaf); topoRaf = requestAnimationFrame(ajustarTopo); }
window.addEventListener("resize", pedirTopo);
new MutationObserver(pedirTopo).observe(document.querySelector(".topbar"), { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
new MutationObserver(pedirTopo).observe(document.body, { attributes: true, attributeFilter: ["class"] });
/* ---------- ☰ menu da barra do topo ---------- */
const menuDd = document.getElementById("menuDd");
function fecharMenu() { menuDd.hidden = true; }
document.getElementById("menuBtn").onclick = e => { e.stopPropagation(); menuDd.hidden = !menuDd.hidden; };
menuDd.addEventListener("click", e => { if (e.target.closest("button")) fecharMenu(); });
document.addEventListener("mousedown", e => { if (!menuDd.hidden && !e.target.closest(".menu-w")) fecharMenu(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !menuDd.hidden) { e.stopImmediatePropagation(); fecharMenu(); } }, true);
document.getElementById("menuHelp").onclick = () => { document.getElementById("helpOv").hidden = false; };
document.getElementById("menuBk").onclick = async () => { await appCarregar(); openBackup(document.getElementById("menuBtn")); };

