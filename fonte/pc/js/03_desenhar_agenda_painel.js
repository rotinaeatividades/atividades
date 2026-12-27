/* =====================================================================
   5. RENDERIZAÇÃO
   ===================================================================== */
const cal = document.getElementById("cal");
const side = document.getElementById("side");

function visible(a) { return !view.filtro || a.projeto === view.filtro; }
function renderFilter() {
  const sel = document.getElementById("filtro");
  const projs = allProjects();
  if (view.filtro && !projs.includes(view.filtro)) projs.unshift(view.filtro);
  sel.innerHTML = `<option value="">Todos</option>` +
    projs.map(p => `<option value="${esc(p)}" ${p === view.filtro ? "selected" : ""}>${esc(p)}</option>`).join("");
  sel.classList.toggle("on", !!view.filtro);
  const b = document.getElementById("filterBanner");
  b.classList.toggle("on", !!view.filtro);
  b.innerHTML = view.filtro ? `Mostrando só <b>${esc(view.filtro)}</b><button id="projPage">📂 Página do empreendimento</button><button id="clearFilter">Mostrar todos</button>` : "";
}
document.getElementById("filtro").addEventListener("change", e => { view.filtro = e.target.value; saveView(); render(); });
document.getElementById("filterBanner").addEventListener("click", e => {
  if (e.target.id === "clearFilter") { view.filtro = ""; saveView(); render(); }
  if (e.target.id === "projPage") openProjectPage(view.filtro);
});

let diaDesenhado = "";
function render() {
  diaDesenhado = iso(today0());
  renderBell();
  document.body.classList.toggle("rel", view.aba === "rel");
  document.body.classList.toggle("gas", view.aba === "gas");
  document.getElementById("tabAgenda").classList.toggle("on", view.aba !== "rel" && view.aba !== "gas");
  document.getElementById("tabRel").classList.toggle("on", view.aba === "rel");
  document.getElementById("tabGas").classList.toggle("on", view.aba === "gas");
  if (aguardAberto && (view.aba === "gas" || view.aba === "rel")) abrirAguardando(false);
  if (view.aba === "gas") { renderGastos(); return; }
  if (view.aba === "rel") { renderReport(); if (colorsChanged && fileHandle) { colorsChanged = false; persist(); } return; }
  renderFilter();
  // dia de hoje bem mais largo (ajustável no cabeçalho do dia), fins de semana estreitos
  const m3 = modo3(), mp = modoPainel();
  document.body.classList.toggle("painel", mp);
  document.body.style.setProperty("--lado", (view.ladoPainel || 330) + "px");
  let cols;
  if (mp) cols = [1];
  else if (m3) cols = [1, view.largura3 || 2.4, 1];
  else { cols = [.6, 1, 1, 1, 1, 1, .6]; cols[today0().getDay()] = view.largura || 3.6; }
  const tpl = cols.map(c => `minmax(0, ${c}fr)`).join(" ");
  document.querySelectorAll(".grid").forEach(g => g.style.gridTemplateColumns = tpl);
  const mb = document.getElementById("modoBtn");
  const px = MODO_TXT[proxModo()];
  mb.innerHTML = `${px[0]}<span class="lbl"> ${px[1]}</span>`;
  mb.title = px[2] + " (clique para trocar)";
  document.querySelectorAll(".nav-d").forEach(b => b.hidden = !m3);
  const dd = document.getElementById("dData");
  if (document.activeElement !== dd) dd.value = centro3;
  dd.classList.toggle("outro", centro3 !== iso(today0()));
  document.getElementById("expTop").hidden = document.getElementById("expBot").hidden = m3;
  const t = iso(today0());
  document.getElementById("wkHead").innerHTML = m3
    ? (mp ? [0] : [-1, 0, 1]).map(i => {
        const d = addDays(new Date(centro3 + "T00:00"), i), k = iso(d), n = daysBetween(t, k);
        const rel = n === 0 ? "Hoje" : n === -1 ? "Ontem" : n === 1 ? "Amanhã" : "";
        const sem = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][d.getDay()];
        return `<div class="${rel ? "rel3" : ""} ${n === 0 ? "hoje" : ""}">${rel ? rel + " · " : ""}${sem}</div>`;
      }).join("")
    : ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map(x => `<div>${x}</div>`).join("");
  renderCalendar();
  renderSide();
  if (mp) renderPainel();
  if (colorsChanged && fileHandle) { colorsChanged = false; persist(); }
}

// agrupa por empreendimento; "Geral" e sem projeto ficam por último
function projRank(a) { return !a.projeto ? 2 : a.projeto === "Geral" ? 1 : 0; }
function projCmp(a, b) { return projRank(a) - projRank(b) || (a.projeto || "").localeCompare(b.projeto || "", "pt-BR"); }
function sortList(l) {
  return l.sort((a, b) =>
    ((b.tipo === "marco") - (a.tipo === "marco")) ||
    ((!!b.foco && !b.feita) - (!!a.foco && !a.feita)) ||
    projCmp(a, b) ||
    (a.dataOriginal || a.data || "").localeCompare(b.dataOriginal || b.data || "") ||
    (a.criadaEm || 0) - (b.criadaEm || 0));
}

function renderCalendar() {
  const t0 = today0();
  const m3 = modo3();
  const mp = modoPainel();
  const start = mp ? new Date(centro3 + "T00:00") : m3 ? addDays(new Date(centro3 + "T00:00"), -1) : addDays(t0, -t0.getDay() - view.antes * 7);
  const total = mp ? 1 : m3 ? 3 : (view.antes + view.depois) * 7;
  const end = addDays(start, total - 1);
  document.getElementById("range").textContent =
    `${start.getDate()} ${MES_CURTO[start.getMonth()]} ${start.getFullYear()} – ${end.getDate()} ${MES_CURTO[end.getMonth()]} ${end.getFullYear()}`;
  document.getElementById("remBefore").disabled = view.antes === 0;
  document.getElementById("remAfter").disabled = view.depois <= 1;

  const byDate = {};
  db.atividades.forEach(a => { if (a.data && visible(a)) (byDate[a.data] ||= []).push(a); });
  Object.values(byDate).forEach(sortList);

  // pendentes: aparecem também em todos os dias seguintes, até serem concluídas
  const todayKey = iso(t0);
  const pend = sortList(db.atividades.filter(a => a.tipo !== "marco" && !a.feita && a.data && a.data >= todayKey && visible(a)));

  let html = "";
  for (let i = 0; i < total; i++) {
    const d = addDays(start, i), key = iso(d);
    const hol = holidays(d.getFullYear())[key];
    const isToday = key === iso(t0), isPast = d < t0;
    const first = d.getDate() === 1;
    let label = first ? `${d.getDate()} ${MESES[d.getMonth()]}, ${d.getFullYear()}` : `${d.getDate()} ${MES_CURTO[d.getMonth()]}`;
    if (hol) label += ` · ${hol}`;

    const list = byDate[key] || [];
    const cls = ["day", (d.getDay()===0||d.getDay()===6) && "weekend", hol && "holiday",
                 isPast && "past", isToday && "today", first && "first"].filter(Boolean).join(" ");
    let body, cnt = 0, done = 0, sep = "", totHoje = null;
    if (!isPast && !isToday) {
      // dias futuros: pendentes que vêm de antes + atividades do próprio dia, juntas e na mesma ordem
      const marcos = marcosDoDia(key);
      const own = list.filter(a => a.tipo !== "marco");
      const reps = pend.filter(a => a.data < key);
      const prev = recurringPreviews(key);
      const open = view.pendAbertas !== false;
      const merged = sortList([...(open ? reps : []), ...own, ...prev]);
      cnt = reps.length + own.length + prev.length;
      done = own.filter(a => a.feita).length;
      if (reps.length) sep = `<div class="ghost-sep" title="Clique para ${open ? "esconder" : "mostrar"} as pendentes que vêm de dias anteriores">${open ? "▾" : "▸"} ${cnt - done} ${cnt - done === 1 ? "pendente" : "pendentes"}${open ? "" : " (só as do dia)"}</div>`;
      body = `${sep}<ul class="items">${marcos.map(a => itemHtml(a, true)).join("")}${merged.map(a => a.preview ? previewHtml(a) : ghostHtmlOf(a, key)).join("")}</ul>`;
    } else if (isPast) {
      // histórico: o que estava em aberto nesse dia (bem apagado) + o que foi concluído nesse dia (em destaque)
      const marcos = marcosDoDia(key);
      const doneHere = db.atividades.filter(a => a.tipo !== "marco" && a.feita && doneDate(a) === key && visible(a));
      const openHere = db.atividades.filter(a => a.tipo !== "marco" && visible(a) && startDate(a) && startDate(a) <= key &&
                                                 (!a.feita || doneDate(a) > key));
      const open = view.pendAbertas !== false;
      const merged = sortList([...doneHere, ...(open ? openHere : [])]);
      cnt = doneHere.length + openHere.length; done = doneHere.length;
      if (openHere.length) sep = `<div class="ghost-sep" title="Atividades que estavam em aberto neste dia. Clique para ${open ? "esconder" : "mostrar"}.">${open ? "▾" : "▸"} ${openHere.length} em aberto neste dia</div>`;
      body = `${sep}<ul class="items">${marcos.map(a => itemHtml(a, true)).join("")}${merged.map(a =>
        doneHere.includes(a) ? ghostHtmlOf(a, key, "hist-done") : histHtml(a, key)).join("")}</ul>`;
    } else {
      const tasks = list.filter(a => a.tipo !== "marco");
      cnt = tasks.length; done = tasks.filter(a => a.feita).length;
      // hoje: pendentes em cima, concluídas embaixo (cada grupo mantém a ordem por empreendimento)
      const abertas = list.filter(a => a.tipo !== "marco" && !a.feita), feitas = list.filter(a => a.tipo !== "marco" && a.feita);
      // marcos chegando (dentro do período de aviso) ficam no topo de hoje, com contagem regressiva
      const chegando = marcosEmAviso(key).map(x => marcoAvisoHtml(x)).join("");
      // ordem: a fazer → ⏳ aguardando resposta (meio caminho) → concluídas
      const fazer = abertas.filter(a => !a.aguardando), esperando = mp ? [] : abertas.filter(a => a.aguardando);
      if (mp) { cnt = fazer.length + feitas.length; done = feitas.length; }
      // V1.00.46: totalizador verde = tarefas do dia + ⏳ aguardando (sem contar duas vezes)
      const contadas = new Set((mp ? [...fazer, ...feitas] : tasks).map(a => a.id));
      const espTodas = db.atividades.filter(a => a.tipo !== "marco" && a.aguardando && !a.feita && visible(a) && !contadas.has(a.id));
      totHoje = { dia: cnt, esp: espTodas.length };
      body = `<ul class="items">${chegando}${listaHoje(fazer)}` +
        (feitas.length || esperando.length ? `<li class="add-row" title="Clique para escrever uma nova atividade">＋ nova atividade</li>` : "") +
        (esperando.length ? `<li class="wait-sep">⏳ Aguardando resposta (${esperando.length})</li>${listaHoje(esperando)}` : "") +
        (feitas.length ? `<li class="done-sep">✓ Concluídas (${feitas.length})</li>${feitas.map(a => itemHtml(a, true)).join("")}` : "") + `</ul>`;
    }
    const badge = cnt ? `<span class="badge ${done === cnt ? "all-done" : ""}">${done}/${cnt}</span>` : "";
    const tot = totHoje && totHoje.dia + totHoje.esp ? `<span class="badge tot-hoje" title="${totHoje.dia} ${totHoje.dia === 1 ? "tarefa" : "tarefas"} do dia + ${totHoje.esp} ⏳ aguardando resposta">${totHoje.dia + totHoje.esp}</span>` : "";
    html += `<div class="${cls}" data-date="${key}">
      ${mp ? painelCab(d, cnt, done) : `<div class="dh" title="${esc(label)}">${(m3 ? i === 1 : isToday) ? `<span class="wbtn" data-w="-1" title="Diminuir a largura deste dia">−</span>` : ""}${esc(label)}${(m3 ? i === 1 : isToday) ? `<span class="wbtn" data-w="1" title="Aumentar a largura deste dia">+</span>` : ""}</div>`}
      ${body}
      <div class="filler"></div>
      <div class="foot">${badge}${tot}</div>
    </div>`;
  }
  cal.innerHTML = html;
}

// dia de hoje: lista normal ou em blocos por empreendimento (Ajustes → Calendário)
function listaHoje(l) {
  if (!view.agruparHoje) return l.map(a => itemHtml(a, true)).join("");
  const grupos = new Map();
  l.forEach(a => { const k = a.projeto || ""; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a); });
  return [...grupos.entries()].map(([p, it]) => {
    const sg = siglaDe(p);
    const cab = p ? `<li class="grp-h" style="--c:${colorOf(p)}" title="${esc(p)}">${sg ? `${esc(sg)} · ` : ""}${esc(p)} <span class="n">(${it.length})</span></li>`
                  : `<li class="grp-h" style="--c:var(--muted)">Sem empreendimento <span class="n">(${it.length})</span></li>`;
    return cab + it.map(a => itemHtml(a, false)).join("");
  }).join("");
}
function histHtml(a, dayKey) {
  const tag = projTag(a.projeto);
  const situ = a.feita ? `concluída em ${br(doneDate(a))}` : "ainda pendente";
  const full = `${a.projeto ? a.projeto + ": " : ""}${a.titulo} — em aberto neste dia (${situ})`;
  return `<li class="item ghost hist" data-id="${a.id}" draggable="false">
    <button class="check" tabindex="-1"></button>
    <span class="t" title="${esc(full)}">${tag}${a.aguardando ? `<span class="wicon">⏳</span>` : ""}${esc(a.titulo)}</span></li>`;
}
function ghostHtmlOf(a, dayKey, extra = "") {
  const tag = projTag(a.projeto);
  let full = (a.projeto ? a.projeto + ": " : "") + a.titulo, gw = "", cls = "";
  const w = a.aguardando;
  if (w) {
    const quem = w.quem || "resposta";
    if (w.ate && dayKey > w.ate) { cls = "wait-late"; gw = `<span class="gw">⚠ ${br(w.ate)}</span>`; full += ` — aguardando ${quem}: era para ter vindo em ${br(w.ate)}`; }
    else if (w.ate === dayKey) { gw = `<span class="gw due">hoje</span>`; full += ` — aguardando ${quem}: resposta prevista para este dia`; }
    else { full += ` — aguardando ${quem}` + (w.ate ? ` até ${br(w.ate)}` : ""); }
  }
  const own = a.data === dayKey;
  if (a.prazo && !a.feita) {
    if (dayKey === a.prazo) { gw += `<span class="gpz" title="Prazo final">⏰ prazo</span>`; full += ` — prazo final neste dia`; }
    else if (dayKey > a.prazo) { gw += `<span class="gpz late" title="Prazo final vencido">⏰ ${br(a.prazo)}</span>`; full += ` — prazo final venceu em ${br(a.prazo)}`; }
  }
  if (a.check && a.check.length) full += ` — checklist ${a.check.filter(c => c.ok).length}/${a.check.length}`;
  if (a.anexos && a.anexos.length) full += ` — 📎 ${a.anexos.length} anexo(s)`;
  return `<li class="item ghost ${cls} ${extra} ${a.feita ? "done" : ""} ${a.foco ? "foco" : ""}" data-id="${a.id}" draggable="${own && !a.feita}">
    <button class="check" title="Marcar como feita"></button>
    <span class="t" title="${esc(full)}">${tag}${isRec(a) ? `<span class="ricon">🔁</span>` : ""}${w ? `<span class="wicon">⏳</span>` : ""}${esc(a.titulo)}</span>${gw}${indHtml(a)}
    <span class="acts">${starBtn(a)}<button class="editbtn" title="Editar atividade (nome, data, empreendimento, marco…)">✏️</button>${detBtn(a, "Prazo, checklist, observações e repetição")}<button class="tagbtn" title="Escolher o empreendimento">🏷️</button>${a.feita ? "" : `<button class="wait" title="${w ? "Alterar quem / prazo da resposta" : "Fiz o pedido: aguardar resposta"}">⏳</button>`}<button class="del" title="Excluir">×</button></span></li>`;
}

function marcoAvisoHtml({ a, d, n }) {
  const tag = projTag(a.projeto);
  return `<li class="item marco aviso ${n === 0 ? "hoje" : ""}" data-id="${a.id}" draggable="false" title="Marco em ${fmtFull(d)}${a.anual ? " · repete todo ano" : ""}">
    <span class="flag">⚑</span>
    <span class="t"><span class="l1">${tag}<span class="tt">${esc(a.titulo)}</span><span class="mc-n">${faltamTxt(n)} · ${br(d)}${a.anual ? " 🔁" : ""}</span></span></span>
    <span class="acts"><button class="editbtn" title="Editar atividade (nome, data, empreendimento, marco…)">✏️</button>${detBtn(a, "Data, aviso e observações do marco")}<button class="tagbtn" title="Escolher o empreendimento">🏷️</button><button class="del" title="Excluir">×</button></span></li>`;
}
function itemHtml(a, showProject, opts = {}) {
  const tag = showProject ? projTag(a.projeto) : "";
  if (a.tipo === "marco") {
    return `<li class="item marco" data-id="${a.id}" draggable="true">
      <span class="flag">⚑</span>
      <span class="t"><span class="l1">${tag}<span class="tt" title="${esc(fullText(a))}">${esc(a.titulo)}</span>${checkHtml(a)}${anexoHtml(a)}${vincHtml(a)}${kpiHtml(a)}${finHtml(a)}${indHtml(a)}</span></span>
      <span class="acts"><button class="editbtn" title="Editar atividade (nome, data, empreendimento, marco…)">✏️</button>${detBtn(a, "Checklist e observações")}<button class="tagbtn" title="Escolher o empreendimento">🏷️</button><button class="del" title="Excluir">×</button></span></li>`;
  }
  const w = a.aguardando;
  const carried = a.dataOriginal && a.dataOriginal !== a.data && !a.feita && !w ? carryHtml(a) : "";
  return `<li class="item ${a.feita ? "done" : ""} ${w ? "waiting" : ""} ${a.foco ? "foco" : ""}" data-id="${a.id}" draggable="${!a.feita}">
    <button class="check" title="${a.feita ? "Desmarcar" : (w ? "Resposta recebida — marcar como feita" : "Marcar como feita")}"></button>
    <span class="t"><span class="l1">${tag}${isRec(a) ? `<span class="ricon" title="Atividade que se repete">🔁</span>` : ""}${w ? `<span class="wicon">⏳</span>` : ""}<span class="tt" title="${esc(fullText(a))}">${esc(a.titulo)}</span>${carried}${prazoHtml(a)}${checkHtml(a)}${anexoHtml(a)}${vincHtml(a)}${kpiHtml(a)}${finHtml(a)}${indHtml(a)}</span>${w ? waitLine(a, opts) : ""}${a.pedido ? pedidoLine(a) : ""}</span>
    <span class="acts">${starBtn(a)}<button class="editbtn" title="Editar atividade (nome, data, empreendimento, marco…)">✏️</button>${detBtn(a, "Prazo, checklist, observações e repetição")}<button class="tagbtn" title="Escolher o empreendimento">🏷️</button>${a.feita ? "" : `<button class="wait" title="${w ? "Alterar quem / prazo da resposta" : "Fiz o pedido: aguardar resposta"}">⏳</button>`}<button class="del" title="Excluir">×</button></span>
  </li>`;
}

function carryHtml(a) {
  const d = daysBetween(a.dataOriginal, iso(today0()));
  const c = cfg(), lvl = d >= c.idadeVermelha ? "age3" : d >= c.idadeLaranja ? "age2" : "age1";
  return `<span class="carry ${lvl}" title="Pendente desde ${fmtFull(a.dataOriginal)} (${d} dia${d === 1 ? "" : "s"})">↻ ${d}d</span>`;
}
function prazoInfo(a) {
  if (!a.prazo || a.feita) return null;
  const n = daysBetween(iso(today0()), a.prazo);
  const txt = n < 0 ? `vencido há ${-n}d` : n === 0 ? "vence hoje" : n === 1 ? "vence amanhã" : `faltam ${n}d`;
  const av = cfg().avisoPrazo;
  return { n, txt, lvl: n <= av ? "p3" : n <= Math.max(7, av + 5) ? "p2" : "" };
}
function prazoHtml(a) {
  if (!a.prazo) return "";
  if (a.feita) return `<span class="pz" title="Prazo final">⏰ ${br(a.prazo)}</span>`;
  const p = prazoInfo(a);
  return `<span class="pz ${p.lvl}" title="Prazo final: ${fmtFull(a.prazo)}">⏰ ${br(a.prazo)} · ${p.txt}</span>`;
}
function anexoHtml(a) {
  const n = (a.anexos || []).length;
  return n ? `<span class="ax" title="${n} anexo(s) — clique para ver">📎 ${n}</span>` : "";
}
function checkHtml(a) {
  if (!a.check || !a.check.length) return "";
  const ok = a.check.filter(c => c.ok).length;
  return `<span class="ck ${ok === a.check.length ? "ok" : ""}" title="Checklist — clique para abrir">☑ ${ok}/${a.check.length}</span>`;
}
// indicadores fixos na linha (só quando existem): ⭐ foco e 📝 observação (verde)
function indHtml(a) {
  return (a.foco && !a.feita ? `<span class="ind star-ind" title="No foco do dia — clique para tirar">⭐</span>` : "") +
         (a.obs ? `<span class="ind obs-ind" title="📝 ${esc(a.obs)}\n\n(clique para abrir)">📝</span>` : "");
}
function starBtn(a) {
  if (a.tipo === "marco" || a.feita) return "";
  return `<button class="star ${a.foco ? "on" : ""}" title="${a.foco ? "Tirar do foco do dia" : "Colocar no foco do dia (fica no topo)"}">⭐</button>`;
}
function detBtn(a, label) {
  return a.obs
    ? `<button class="detbtn has" title="📝 ${esc(a.obs)}\n\n(clique para abrir)">📝</button>`
    : `<button class="detbtn" title="${label}">📝</button>`;
}
function isRec(a) { return !!(a.recorrencia && (db.recorrencias || []).some(r => r.id === a.recorrencia)); }
function previewHtml(p) {
  const r = p.rec;
  const tag = projTag(r.projeto);
  return `<li class="item ghost preview" data-rec="${r.id}">
    <button class="check" title="Aparece para marcar no dia"></button>
    <span class="t" title="${esc((r.projeto ? r.projeto + ": " : "") + r.titulo + " — " + ruleText(r.regra) + (r.obs ? "\n📝 " + r.obs : ""))}">${tag}<span class="ricon">🔁</span>${esc(r.titulo)}</span></li>`;
}

function daysBetween(a, b) { return Math.round((new Date(b + "T00:00") - new Date(a + "T00:00")) / 86400000); }
// a atividade de espera (não concluída) criada a partir de um pedido
function waitChildOf(a) {
  if (a.aguardando) return null;
  return db.atividades.find(x => x.origem === a.id && x.aguardando && !x.feita) || null;
}
function pedidoLine(a) {
  const p = a.pedido;
  return `<span class="pedido-line" title="${waitChildOf(a) ? "Clique para alterar o prazo da resposta" : ""}" style="${waitChildOf(a) ? "cursor:pointer" : ""}">pedido feito${p.quem ? " a <b>" + esc(p.quem) + "</b>" : ""} · resposta até ${br(p.ate)}</span>`;
}
function waitLine(a, opts = {}) {
  const w = a.aguardando, t = iso(today0());
  const dias = daysBetween(w.desde, t);
  const ha = dias <= 0 ? "hoje" : dias === 1 ? "há 1 dia" : `há ${dias} dias`;
  let cobrar = "";
  if (!a.feita && w.ate) {
    const n = daysBetween(t, w.ate);
    if (n < 0) cobrar = ` · <span class="over">⚠ era para ter vindo em ${br(w.ate)}</span>`;
    else if (n === 0) cobrar = ` · resposta prevista para hoje`;
    else cobrar = ` · resposta até ${n === 1 ? "amanhã" : br(w.ate)}`;
  }
  const hojeDia = !a.feita && w.ate && daysBetween(t, w.ate) === 0;
  const wTxt = `aguardando ${w.quem || "resposta"} · pedido ${ha}` + (!a.feita && w.ate ? (daysBetween(t, w.ate) < 0 ? ` · era para ter vindo em ${br(w.ate)}` : daysBetween(t, w.ate) === 0 ? " · resposta prevista para hoje" : ` · resposta até ${br(w.ate)}`) : "");
  return `<span class="wait-line${hojeDia ? " hoje" : ""}" title="${esc(wTxt)}\n(clique para alterar)">aguardando <b>${esc(w.quem || "resposta")}</b> · pedido ${ha}${cobrar}</span>`;
}

function renderSide() {
  const waiting = db.atividades.filter(a => a.aguardando && !a.feita && visible(a))
    .sort((a, b) => (a.aguardando.ate || "").localeCompare(b.aguardando.ate || "") || a.aguardando.desde.localeCompare(b.aguardando.desde));
  document.getElementById("toggleSide").innerHTML = `⏳<span class="lbl"> Aguardando</span> (${waiting.length})`;
  document.getElementById("waitBox").innerHTML = `
    <div class="wait-sec">
      <h2>⏳ Aguardando <small>${waiting.length ? waiting.length + " resposta(s)" : ""}${view.filtro ? ` · só ${esc(view.filtro)}` : ""}</small></h2>
      <div class="sub">Pedidos feitos, esperando alguém responder, agrupados por empreendimento (o mais urgente primeiro). O que você mudar aqui muda também na agenda.</div>
      ${waiting.length ? `<ul class="items">${aguardGrupos(waiting)}</ul>`
        : `<div class="sub">Nenhum pedido aguardando resposta. Para marcar um, passe o mouse na atividade e clique em ⏳.</div>`}
    </div>`;
}

// ---------- Painel principal: ⏳ à esquerda; 💰 pagamentos, 📅 entregas a cobrar e ⚑ marcos à direita ----------
// cabeçalho do dia no painel, em uma linha: − HOJE · SEXTA, 11 DEZ  20 a fazer · 3 feitas +
function painelCab(d, cnt, done) {
  const k = iso(d), n = daysBetween(iso(today0()), k);
  const rel = n === 0 ? "Hoje · " : n === -1 ? "Ontem · " : n === 1 ? "Amanhã · " : "";
  const sem = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][d.getDay()];
  const txt = `${rel}${sem}, ${d.getDate()} ${MES_CURTO[d.getMonth()]}${d.getFullYear() !== today0().getFullYear() ? " " + d.getFullYear() : ""}`.toUpperCase();
  const cont = n >= 0 && cnt ? `<span class="pcnt">${cnt - done} a fazer · ${done} feita${done === 1 ? "" : "s"}</span>` : "";
  return `<div class="dh pdh" title="${esc(fmtFull(k))}"><span class="wbtn" data-w="-1" title="Diminuir o dia (colunas laterais mais largas)">−</span><span>${esc(txt)}</span>${cont}<span class="wbtn" data-w="1" title="Aumentar o dia (colunas laterais mais estreitas)">+</span></div>`;
}
const ddmm = k => k ? `${k.slice(8, 10)}/${k.slice(5, 7)}` : "";
function renderPainel() {
  const t = iso(today0());
  // ⏳ esquerda: mesma lista da janela ⏳ (atrasados primeiro, depois pelo prazo da resposta)
  const waiting = db.atividades.filter(a => a.aguardando && !a.feita && visible(a))
    .sort((a, b) => (a.aguardando.ate || "9").localeCompare(b.aguardando.ate || "9") || a.aguardando.desde.localeCompare(b.aguardando.desde));
  const atras = waiting.filter(a => a.aguardando.ate && a.aguardando.ate < t).length;
  document.getElementById("agCol").innerHTML = `<h2><span>⏳ Aguardando resposta</span><span>${atras ? `<span class="cnt r" title="Respostas que já deviam ter chegado">${atras} atrasado${atras > 1 ? "s" : ""}</span> ` : ""}<span class="cnt">${waiting.length}</span></span></h2>
    <div class="pbox">${waiting.length ? `<ul class="items">${waiting.map(a => itemHtml(a, true, { showDue: true })).join("")}</ul>`
      : `<div class="vazio">Nenhum pedido aguardando resposta. Para marcar um, passe o mouse na atividade e clique em ⏳.</div>`}</div>`;
  document.querySelectorAll("#agCol .item").forEach(li => { const a = findTask(li.dataset.id), w = a && a.aguardando; li.classList.toggle("quente", !!(w && w.ate && w.ate <= t)); });
  // 💰 pagamentos dos próximos N dias (inclui os vencidos e ainda não pagos, em vermelho)
  const dias = pagDias(), pv = finPrevisao(dias, view.filtro || ""), pags = [...pv.vencidos, ...pv.periodo];
  const MAXP = 12;
  const rdPag = x => { const v = x.base + x.reaj, txt = `${x.quem ? x.quem + " — " : ""}${x.desc || ""}`;
    const dc = x.data < t ? "late" : x.data === t ? "hoje" : "";
    const dica = `${fmtFull(x.data)}${x.data < t ? " (vencido)" : ""} · ${x.projeto || "Sem empreendimento"}\n${txt}\n${rs(v)} · ${TIPO_TXT[x.tipo] || ""}`;
    return `<div class="rd${x.data <= t ? " quente" : ""}" data-ir="gas" title="${esc(dica)}"><span class="dt ${dc}">${ddmm(x.data)}</span>${projTag(x.projeto)}<span class="tx">${esc(txt)}</span><span class="vl">${rs(v).replace(/,\d\d$/, "")}</span></div>`; };
  // 📅 entregas a cobrar (atividades "Cobrar entrega" do Financeiro, em aberto)
  const cob = db.atividades.filter(a => a.fin && !a.aguardando && !a.feita && a.tipo !== "marco" && visible(a)).sort((a, b) => (a.data || "").localeCompare(b.data || ""));
  const rdCob = a => { const dc = a.data < t ? "late" : a.data === t ? "hoje" : "", txt = a.titulo.replace(/^Cobrar entrega:\s*/i, "");
    return `<div class="rd${a.data <= t ? " quente" : ""}" data-dia="${a.data}" title="${esc(fullText(a) + "\n" + fmtFull(a.data) + (a.data < t ? " (atrasada)" : "") + "\n(clique para ir ao dia)")}"><span class="dt ${dc}">${a.data === t ? "hoje" : ddmm(a.data)}</span>${projTag(a.projeto)}<span class="tx">${esc(txt)}</span></div>`; };
  // ⚑ próximos marcos (até 90 dias)
  const fim = iso(addDays(today0(), 90)), mcs = marcosFuturos(t).filter(x => x.d <= fim);
  const rdMc = x => { const emAviso = x.n <= marcoAviso(x.a);
    return `<div class="rd${x.n === 0 ? " quente" : ""}" data-dia="${x.d}" title="${esc((x.a.projeto ? x.a.projeto + ": " : "") + x.a.titulo + "\n" + fmtFull(x.d) + " · " + faltamTxt(x.n) + "\n(clique para ir ao dia)")}"><span class="dt ${emAviso ? "late" : ""}">${ddmm(x.d)}</span>${projTag(x.a.projeto)}<span class="tx">⚑ ${esc(x.a.titulo)}</span>${emAviso ? `<span class="vl" style="color:var(--late);font-weight:400;font-size:11px">${faltamTxt(x.n)}</span>` : ""}</div>`; };
  const mcAviso = mcs.filter(x => x.n <= marcoAviso(x.a)).length;
  document.getElementById("rdCol").innerHTML = `
    <h2><span>💰 Pagamentos (${dias} dias)</span><span class="cnt" title="Total previsto, incluindo vencidos ainda não pagos">${rs(tot(pags)).replace(/,\d\d$/, "")}</span></h2>
    <div class="pbox">${pags.length ? pags.slice(0, MAXP).map(rdPag).join("") + (pags.length > MAXP ? `<div class="rd mais" data-ir="gas">+ ${pags.length - MAXP} · abrir o Financeiro</div>` : "")
      : `<div class="vazio">Nada previsto para os próximos ${dias} dias.</div>`}</div>
    <h2><span>📅 Entregas a cobrar</span><span class="cnt">${cob.length}</span></h2>
    <div class="pbox">${cob.length ? cob.map(rdCob).join("") : `<div class="vazio">Nenhuma entrega para cobrar. No Financeiro, marque 📅 numa etapa para ela aparecer aqui.</div>`}</div>
    <h2><span>⚑ Próximos marcos</span>${mcAviso ? `<span class="cnt r">${mcAviso} no aviso</span>` : `<span class="cnt">${mcs.length}</span>`}</h2>
    <div class="pbox">${mcs.length ? mcs.map(rdMc).join("") : `<div class="vazio">Nenhum marco nos próximos 90 dias.</div>`}</div>`;
}
document.getElementById("agCol").addEventListener("click", e => { handleItemClick(e); });
document.getElementById("rdCol").addEventListener("click", e => {
  const r = e.target.closest(".rd"); if (!r) return;
  if (r.dataset.ir === "gas") { view.aba = "gas"; saveView(); render(); window.scrollTo(0, 0); return; }
  if (r.dataset.dia) { centro3 = r.dataset.dia < iso(today0()) ? iso(today0()) : r.dataset.dia; render(); }
});
// dica rápida (≈0,1 s) com o texto inteiro, no lugar da dica lenta do navegador, na agenda e nas colunas do painel
(function () {
  const dica = document.getElementById("dica"); let alvo = null, tmr = null;
  const esconder = () => { clearTimeout(tmr); dica.style.display = "none"; alvo = null; };
  document.addEventListener("mouseover", e => {
    const el = e.target.closest && e.target.closest("[title], [data-dica]");
    if (!el || !el.closest("#layout")) { if (alvo) esconder(); return; }
    if (el.hasAttribute("title")) { el.dataset.dica = el.getAttribute("title"); el.removeAttribute("title"); }
    if (el === alvo) return;
    esconder(); alvo = el;
    const x = e.clientX, y = e.clientY;
    tmr = setTimeout(() => {
      if (alvo !== el || !el.dataset.dica) return;
      dica.textContent = el.dataset.dica; dica.style.display = "block";
      const w = dica.offsetWidth, h = dica.offsetHeight;
      dica.style.left = Math.max(4, Math.min(innerWidth - w - 6, x + 12)) + "px";
      dica.style.top = (y + 18 + h > innerHeight ? y - h - 10 : y + 18) + "px";
    }, 100);
  });
  document.addEventListener("mouseout", e => { if (alvo && (!e.relatedTarget || !alvo.contains(e.relatedTarget))) esconder(); });
  document.addEventListener("mousedown", esconder, true);
  document.addEventListener("scroll", esconder, true);
})();

// janela ⏳: pedidos agrupados por empreendimento; o grupo com o pedido mais urgente vem primeiro
function aguardGrupos(waiting) {
  const t = iso(today0()), grupos = new Map();
  waiting.forEach(a => { const k = a.projeto || ""; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a); });
  return [...grupos.entries()].map(([p, it]) => {
    const atr = it.filter(a => a.aguardando.ate && a.aguardando.ate < t).length;
    const sg = siglaDe(p);
    const cab = `<li class="grp-h" style="--c:${p ? colorOf(p) : "var(--muted)"}"${p ? ` title="${esc(p)}"` : ""}>${p ? `${sg ? esc(sg) + " · " : ""}${esc(p)}` : "Sem empreendimento"} <span class="n">(${it.length})</span>${atr ? ` <span class="grp-atr">⚠ ${atr} atrasado${atr > 1 ? "s" : ""}</span>` : ""}</li>`;
    return cab + it.map(a => itemHtml(a, false, { showDue: true })).join("");
  }).join("");
}

