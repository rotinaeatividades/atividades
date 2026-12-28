/* =====================================================================
   6. INTERAÇÕES
   ===================================================================== */
function findTask(id) { return db.atividades.find(x => x.id === id); }

function handleItemClick(e) {
  const item = e.target.closest(".item");
  if (item && item.querySelector("textarea")) return true;   // em edição: o clique é do texto
  if (!item) return false;
  if (item.classList.contains("preview")) {
    const r = (db.recorrencias || []).find(x => x.id === item.dataset.rec);
    const base = r && (db.atividades.filter(x => x.recorrencia === r.id).sort((x, y) => (y.data || "").localeCompare(x.data || ""))[0]);
    if (base && !e.target.closest(".check")) openDetails(item, base);
    return true;
  }
  if (item.classList.contains("hist")) return true;
  const a = findTask(item.dataset.id);
  if (!a) return true;
  if (e.target.closest(".star, .star-ind")) {
    if (a.foco) delete a.foco; else a.foco = true;
    persist(); render();
  } else if (e.target.closest(".fv")) {
    if (db.contratos && db.contratos[a.fin.c]) { view.aba = "gas"; saveView(); render(); abrirContrato(a.fin.c); } else toast("O contrato desta atividade foi apagado.");
  } else if (e.target.closest(".editbtn")) {
    openNova(null, a);
  } else if (e.target.closest(".detbtn, .ck, .pz, .obs-ind, .ax")) {
    openDetails(item, a);
  } else if (e.target.closest(".proj, .tagbtn")) {
    openProj(item, a);
  } else if (e.target.closest(".check")) {
    if (!a.feita && a.check && a.check.some(c => !c.ok) &&
        !confirm(`Ainda há ${a.check.filter(c => !c.ok).length} item(ns) do checklist sem marcar.\n\nConcluir a atividade mesmo assim?`)) return true;
    const antes = { data: a.data, foco: a.foco };   // para o "Cancelar" da janela 📒 do briefing
    a.feita = !a.feita;
    if (a.feita) {
      delete a.foco;
      a.concluidaEm = new Date().toISOString();
      const t = iso(today0());
      if (a.data > t) a.data = t;          // concluída antes do dia previsto: registra no dia em que foi feita
    } else {
      delete a.concluidaEm;
      finAoReabrir(a);
      // desmarcou o pedido: a espera ligada a ele deixa de existir
      db.atividades = db.atividades.filter(x => !(x.origem === a.id && x.aguardando && !x.feita));
      delete a.pedido;
    }
    rollover(); persist(); render();
    if (a.feita) vincAoConcluir(a, antes);                // 📒 atividade vinculada: pergunta os dados para o briefing
    if (a.feita) finAoConcluir(a);                 // 💰 etapa de contrato: registra a entrega e oferece a próxima
  } else if (e.target.closest(".wait, .wait-line, .wicon, .gw, .pedido-line")) {
    const espera = waitChildOf(a);
    if (espera) openWait(item, espera);          // já existe espera: só altera ela
    else if (!a.feita || a.aguardando) openWait(item, a);
  } else if (e.target.closest(".del")) {
    const kids = db.atividades.filter(x => x.origem === a.id && x.aguardando && !x.feita);
    const nAx = (a.anexos || []).length;
    if (!confirm(`Excluir "${a.titulo}"?` + (kids.length ? "\n\nA espera ⏳ ligada a este pedido também será excluída." : "") +
        (nAx ? `\n\n${nAx === 1 ? "O anexo também será apagado" : `Os ${nAx} anexos também serão apagados`} (ficam 30 dias na lixeira do Google Drive).` : ""))) return;
    db.atividades = db.atividades.filter(x => x !== a && !kids.includes(x));
    if (a.fin && !a.aguardando) { const c = (db.contratos || {})[a.fin.c], et = c && (c.etapas || []).find(x => x.id === a.fin.e); if (et && !finTarefasEtapa(a.fin.c, a.fin.e).length) { et.agenda = false; c.upd = new Date().toISOString(); } }
    (a.anexos || []).forEach(x => apagarArquivoAnexo(x));
    if (isRec(a) && confirm("Esta atividade se repete 🔁.\n\nParar também a repetição? (Se não parar, ela volta a aparecer na próxima data.)"))
      db.recorrencias = db.recorrencias.filter(r => r.id !== a.recorrencia);
    persist(); render();
  } else if (e.target.closest(".t")) {
    inlineEdit(item, a);
  }
  return true;
}

cal.addEventListener("click", e => {
  if (e.target.closest("textarea, input, .done-sep, .grp-h")) return;      // clicar no texto em edição só posiciona o cursor
  const wb = e.target.closest(".wbtn");
  if (wb) {
    if (modoPainel()) {
      const nova = PAINEL_LADOS.map(l => view[l.chave] ? limiteLado(l, larguraLado(l) - 20 * wb.dataset.w) : 0);      // mede os dois lados antes de mudar
      PAINEL_LADOS.forEach((l, i) => { if (nova[i]) view[l.chave] = nova[i]; });
      view.ladoPainel = Math.max(250, Math.min(420, (view.ladoPainel || 330) - 20 * wb.dataset.w));
    }
    else if (modo3()) view.largura3 = Math.max(1, Math.min(6, Math.round(((view.largura3 || 2.4) + 0.4 * wb.dataset.w) * 10) / 10));
    else view.largura = Math.max(1.6, Math.min(7, Math.round(((view.largura || 3.6) + 0.4 * wb.dataset.w) * 10) / 10));
    saveView(); render(); return;
  }
  if (e.target.closest(".ghost-sep")) { view.pendAbertas = view.pendAbertas === false; saveView(); render(); return; }
  if (handleItemClick(e)) return;
  if (e.target.closest(".items, .foot, .filler")) {
    const day = e.target.closest(".day");
    if (day.classList.contains("past")) return;     // dia passado é histórico
    if (!day.querySelector(".new")) newItem(day);
  }
});
side.addEventListener("click", e => { handleItemClick(e); });

/* ---------- Divisórias do painel (V1.00.51 direita, V1.00.52 esquerda): arrastar com o mouse muda a largura da coluna daquele lado ----------
   Fica só neste computador (view.ladoEsq, view.ladoDir). O lado que nunca foi arrastado usa a largura dos botões − / + (view.ladoPainel). */
const PAINEL_LADO_MIN = 250, PAINEL_DIA_MIN = 400;      // os mesmos números do CSS (--esq, --dir)
const PAINEL_LADOS = [{ chave: "ladoEsq", col: "agCol", div: "divEsq", sinal: 1 }, { chave: "ladoDir", col: "rdCol", div: "divDir", sinal: -1 }];
function larguraPainel() {
  const lado = view.ladoPainel || 330;
  document.body.style.setProperty("--ladoE", (view.ladoEsq || lado) + "px");
  document.body.style.setProperty("--ladoD", (view.ladoDir || lado) + "px");
}
function larguraLado(l) { return document.getElementById(l.col).getBoundingClientRect().width; }
function limiteLado(l, w) {
  const outro = larguraLado(PAINEL_LADOS.find(x => x !== l));
  return Math.round(Math.max(PAINEL_LADO_MIN, Math.min(innerWidth - outro - PAINEL_DIA_MIN, w)));
}
PAINEL_LADOS.forEach(l => {
  const div = document.getElementById(l.div), outro = PAINEL_LADOS.find(x => x !== l);
  let ini = null;                                        // { x, w, moveu } enquanto o botão está apertado
  div.addEventListener("mousedown", e => e.preventDefault());        // não seleciona texto nem fecha uma edição aberta
  div.addEventListener("pointerdown", e => { if (e.button) return; ini = { x: e.clientX, w: larguraLado(l), moveu: false }; div.setPointerCapture(e.pointerId); });
  div.addEventListener("pointermove", e => {
    if (!ini) return;
    const d = (e.clientX - ini.x) * l.sinal;
    if (!ini.moveu) {
      if (Math.abs(d) < 3) return;                       // um clique parado não muda nada
      ini.moveu = true; document.body.classList.add("arrastando-div"); div.classList.add("on");
      const w = Math.round(larguraLado(outro));          // o outro lado estava espremido (janela menor)? fica como está na tela
      if (w < (view[outro.chave] || view.ladoPainel || 330)) view[outro.chave] = w;
    }
    view[l.chave] = limiteLado(l, ini.w + d); larguraPainel();
  });
  const soltar = () => { if (ini && ini.moveu) saveView(); ini = null; document.body.classList.remove("arrastando-div"); div.classList.remove("on"); };
  div.addEventListener("pointerup", soltar);
  div.addEventListener("pointercancel", soltar);
  div.addEventListener("dblclick", () => { delete view[l.chave]; saveView(); larguraPainel(); });
});

function autoGrow(ta) { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; }
function makeEditor(value, placeholder) {
  const ta = document.createElement("textarea");
  ta.rows = 1; ta.value = value; ta.placeholder = placeholder;
  ta.addEventListener("input", () => autoGrow(ta));
  return ta;
}
function addTask(text, data) {
  const p = parseInput(text);
  if (!p.titulo) return;
  const a = { id: uid(), titulo: p.titulo, projeto: p.projeto, data: data || iso(today0()), feita: false, criadaEm: Date.now() };
  if (p.tipo) { a.tipo = p.tipo; a.aviso = cfg().avisoMarco; }
  if (!a.projeto) delete a.projeto;
  db.atividades.push(a);
  return a;
}

function newItem(day) {
  const li = document.createElement("li");
  li.className = "new";
  const ta = makeEditor("", "Nova atividade…  (ex.: NP2: Renovar alvará)");
  li.appendChild(ta);
  // a nova atividade entra logo abaixo das pendentes (acima das concluídas)
  const items = day.querySelector(".items"), antes = items.querySelector(".add-row") || items.querySelector(".done-sep");
  items.insertBefore(li, antes);
  if (antes && antes.classList.contains("add-row")) antes.hidden = true;
  ta.focus();
  let closed = false;
  const finish = (keep, again) => {
    if (closed) return; closed = true;
    const v = ta.value.trim();
    let nova = null;
    if (keep && v) { nova = addTask(v, day.dataset.date); persist(); }
    render();
    if (nova) oferecerVinculo(nova);
    if (keep && v && again) newItem(cal.querySelector(`.day[data-date="${day.dataset.date}"]`));
  };
  ta.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true, true); }
    if (e.key === "Escape") finish(false);
  });
  ta.addEventListener("blur", () => finish(true, false));
}

function inlineEdit(li, a) {
  li.draggable = false;
  li.classList.add("editing");
  const span = li.querySelector(".t");
  const ta = makeEditor(fullText(a), "");
  span.replaceWith(ta);
  autoGrow(ta); ta.focus(); ta.select();
  let closed = false;
  const finish = (keep) => {
    if (closed) return; closed = true;
    const v = ta.value.trim();
    if (keep && v && v !== fullText(a)) {
      const p = parseInput(v);
      a.titulo = p.titulo;
      if (p.projeto) a.projeto = p.projeto; else delete a.projeto;
      if (p.tipo) a.tipo = p.tipo; else delete a.tipo;
      persist();
    }
    render();
  };
  ta.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true); }
    if (e.key === "Escape") finish(false);
  });
  ta.addEventListener("blur", () => finish(true));
}

/* ---------- Relatórios ---------- */
document.getElementById("tabAgenda").onclick = () => { view.aba = ""; saveView(); render(); };
document.getElementById("tabRel").onclick = () => { view.aba = "rel"; saveView(); render(); window.scrollTo(0, 0); };
document.getElementById("tabGas").onclick = () => { view.aba = "gas"; saveView(); render(); window.scrollTo(0, 0); };
function relState() { return view.rel = view.rel || { q: "", proj: "", st: "", per: "", de: "", ate: "", agrupar: true }; }

function statusOf(a) {
  const t = iso(today0());
  if (a.tipo === "marco") return { k: "marco", txt: "⚑ Marco", ord: 4 };
  if (a.feita) return { k: "done", txt: "✓ Concluída", ord: 3 };
  if (a.aguardando) {
    const w = a.aguardando, late = w.ate && w.ate < t;
    return { k: "wait", late, txt: `⏳ Aguardando ${w.quem || "resposta"}` + (w.ate ? (late ? ` · ⚠ prazo ${br(w.ate)}` : ` · até ${br(w.ate)}`) : ""), ord: 1 };
  }
  const desde = a.dataOriginal || a.data;
  const dias = desde ? daysBetween(desde, t) : 0;
  if (desde && desde > t) return { k: "pend", txt: "○ Programada", ord: 2 };
  if (dias >= cfg().idadeLaranja) return { k: "late", txt: `○ Pendente há ${dias} dias`, ord: 0 };
  return { k: "pend", txt: dias > 0 ? `○ Pendente há ${dias} dia${dias > 1 ? "s" : ""}` : "○ Pendente", ord: 0 };
}
function doneDate(a) { return a.feita ? (a.concluidaEm ? iso(new Date(a.concluidaEm)) : a.data) : ""; }
function startDate(a) { return a.dataOriginal || a.data || ""; }
function fmtFull(isoStr) { if (!isoStr) return ""; const [y, m, d] = isoStr.split("-"); return `${d}/${m}/${y}`; }
function norm(x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }

function periodRange(st) {
  const t = today0(), wd = t.getDay();
  switch (st.per) {
    case "hoje": return [iso(t), iso(t)];
    case "semana": return [iso(addDays(t, -wd)), iso(addDays(t, 6 - wd))];
    case "sem-passada": return [iso(addDays(t, -wd - 7)), iso(addDays(t, -wd - 1))];
    case "mes": return [iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(new Date(t.getFullYear(), t.getMonth() + 1, 0))];
    case "mes-passado": return [iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)), iso(new Date(t.getFullYear(), t.getMonth(), 0))];
    case "custom": return [st.de || "0000-00-00", st.ate || "9999-99-99"];
  }
  return null;
}

function reportRows(st, ignoreStatus) {
  const words = norm(st.q).split(/\s+/).filter(Boolean);
  const range = periodRange(st);
  return db.atividades.filter(a => {
    if (st.proj && (st.proj === "__sem" ? a.projeto : a.projeto !== st.proj)) return false;
    if (words.length) {
      const hay = norm([a.titulo, a.projeto, a.obs, a.aguardando && a.aguardando.quem, a.pedido && a.pedido.quem, (a.check || []).map(c => c.t).join(" "), (a.anexos || []).map(x => x.nome).join(" ")].join(" "));
      if (!words.every(w => hay.includes(w))) return false;
    }
    if (range) {
      // concluídas: pela data de conclusão; as outras: pela data da atividade
      const d = a.feita ? doneDate(a) : (a.tipo === "marco" ? a.data : startDate(a));
      if (!d || d < range[0] || d > range[1]) return false;
    }
    if (!ignoreStatus && st.st) {
      const s2 = statusOf(a);
      if (st.st === "pend" && !(s2.k === "pend" || s2.k === "late")) return false;
      if (st.st === "late" && s2.k !== "late") return false;
      if (st.st === "wait" && s2.k !== "wait") return false;
      if (st.st === "done" && s2.k !== "done") return false;
      if (st.st === "marco" && s2.k !== "marco") return false;
    }
    return true;
  });
}

function hl(text, st) {
  const src = String(text || "").normalize("NFC"), n = norm(src);
  const words = norm(st.q).split(/\s+/).filter(Boolean);
  if (!words.length || n.length !== src.length) return esc(src);
  const marks = new Array(src.length).fill(false);
  words.forEach(w => { let i = 0, j; while ((j = n.indexOf(w, i)) !== -1) { for (let k = j; k < j + w.length; k++) marks[k] = true; i = j + w.length; } });
  let out = "", open = false;
  for (let k = 0; k < src.length; k++) {
    if (marks[k] && !open) { out += "<mark>"; open = true; }
    if (!marks[k] && open) { out += "</mark>"; open = false; }
    out += esc(src[k]);
  }
  return out + (open ? "</mark>" : "");
}

function renderReport() {
  const st = relState();
  // controles
  const projSel = document.getElementById("rProj");
  const projs = allProjects();
  projSel.innerHTML = `<option value="">Todos</option>` + projs.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join("") +
    `<option value="__sem">(sem empreendimento)</option>`;
  projSel.value = st.proj; document.getElementById("rSt").value = st.st; document.getElementById("rPer").value = st.per;
  if (document.activeElement !== document.getElementById("rQ")) document.getElementById("rQ").value = st.q;
  document.getElementById("rDe").value = st.de; document.getElementById("rAte").value = st.ate;
  document.getElementById("rGroup").checked = st.agrupar !== false;
  document.getElementById("rDeWrap").style.display = document.getElementById("rAteWrap").style.display = st.per === "custom" ? "" : "none";

  // resumo (sem o filtro de situação, para os números servirem de atalho)
  const base = reportRows(st, true);
  const c = { total: base.filter(a => a.tipo !== "marco").length, done: 0, pend: 0, wait: 0, late: 0 };
  base.forEach(a => { const k = statusOf(a).k; if (k === "done") c.done++; else if (k === "wait") c.wait++; else if (k === "pend") c.pend++; else if (k === "late") { c.pend++; c.late++; } });
  const card = (cls, val, n, label) => `<div class="card ${cls} ${st.st === val ? "sel" : ""}" data-st="${val}"><b>${n}</b><span>${label}</span></div>`;
  document.getElementById("rCards").innerHTML =
    card("", "", c.total, "Atividades") + card("c-done", "done", c.done, "Concluídas") + card("c-pend", "pend", c.pend, "Pendentes") +
    card("c-wait", "wait", c.wait, "Aguardando resposta") + card("c-late", "late", c.late, `Pendentes há ${cfg().idadeLaranja} dias ou mais`);
  document.querySelector('#rSt option[value="late"]').textContent = `Pendentes há ${cfg().idadeLaranja} dias ou mais`;

  const rows = reportRows(st);
  rows.sort((a, b) => statusOf(a).ord - statusOf(b).ord ||
    (a.feita ? doneDate(b).localeCompare(doneDate(a)) : startDate(a).localeCompare(startDate(b))));
  document.getElementById("rCount").textContent = `${rows.length} resultado(s)`;

  const desc = [st.proj && (st.proj === "__sem" ? "sem empreendimento" : st.proj), st.q && `“${st.q}”`,
    st.st && document.querySelector(`#rSt option[value="${st.st}"]`).textContent,
    st.per && document.querySelector(`#rPer option[value="${st.per}"]`).textContent].filter(Boolean).join(" · ");
  document.getElementById("printTitle").textContent = `Relatório de atividades — ${fmtFull(iso(today0()))}${desc ? " — " + desc : ""}`;

  if (!rows.length) { document.getElementById("rBody").innerHTML = `<div class="rempty">Nenhuma atividade encontrada com esses filtros.</div>`; return; }

  const table = (list, showProj) => `<table class="rt"><colgroup>${showProj ? `<col style="width:15%">` : ""}<col><col style="width:${showProj ? 22 : 25}%"><col style="width:13%"><col style="width:13%"></colgroup><thead><tr>
      ${showProj ? "<th>Empreendimento</th>" : ""}<th>Atividade</th><th>Situação</th><th>Data</th><th>Concluída em</th></tr></thead><tbody>
    ${list.map(a => {
      const s2 = statusOf(a), cls = s2.k === "wait" && s2.late ? "late" : s2.k;
      const dataTxt = a.tipo === "marco" ? fmtFull(a.data)
        : startDate(a) ? fmtFull(startDate(a)) + (a.dataOriginal && a.dataOriginal !== a.data && !a.feita ? ` <span class="muted">(desde)</span>` : "") : "";
      const extra = [a.prazo ? `⏰ Prazo final ${fmtFull(a.prazo)}` + (!a.feita && a.prazo < iso(today0()) ? " (vencido)" : "") : "",
                     a.check && a.check.length ? `☑ Checklist ${a.check.filter(c => c.ok).length}/${a.check.length}` : "",
                     a.anexos && a.anexos.length ? `📎 ${a.anexos.length} anexo(s): ${a.anexos.map(x => esc(x.nome)).join(", ")}` : "",
                     a.pedido ? `Pedido feito${a.pedido.quem ? " a " + esc(a.pedido.quem) : ""} · resposta até ${br(a.pedido.ate)}` : "",
                     a.obs ? "📝 " + hl(a.obs, st) : ""].filter(Boolean).map(x => `<span class="ob">${x}</span>`).join("");
      return `<tr>
        ${showProj ? `<td>${a.projeto ? `<span class="pj" style="--c:${colorOf(a.projeto)}">${hl(a.projeto, st)}</span>` : `<span class="muted">—</span>`}</td>` : ""}
        <td><span class="ttl">${a.recorrencia ? "🔁 " : ""}${hl(a.titulo, st)}</span>${extra}</td>
        <td><span class="st ${cls}">${esc(s2.txt)}</span></td>
        <td class="nowrap">${dataTxt}</td>
        <td class="nowrap">${a.feita ? fmtFull(doneDate(a)) + (a.concluidaEm ? ` <span class="muted">${hm(new Date(a.concluidaEm))}</span>` : "") : `<span class="muted">—</span>`}</td></tr>`;
    }).join("")}</tbody></table>`;

  if (st.agrupar !== false) {
    const groups = {};
    rows.forEach(a => (groups[a.projeto || ""] ||= []).push(a));
    const names = Object.keys(groups).sort((a, b) => (!a) - (!b) || (a === "Geral") - (b === "Geral") || a.localeCompare(b, "pt-BR"));
    document.getElementById("rBody").innerHTML = names.map(n => {
      const all = db.atividades.filter(a => (a.projeto || "") === n && a.tipo !== "marco");
      const dn = all.filter(a => a.feita).length, pct = all.length ? Math.round(dn / all.length * 100) : 0;
      return `<div class="rgroup" style="--c:${n ? colorOf(n) : "#9aa4b1"}">
        <div class="rgh"><span class="name" ${n ? `data-page="${esc(n)}" style="cursor:pointer" title="Abrir a página do empreendimento"` : ""}>${esc(n || "Sem empreendimento")}${n ? " 📂" : ""}</span>
          <span class="cnt">${groups[n].length} no relatório${all.length ? ` · ${dn} de ${all.length} concluídas no total` : ""}</span>
          ${all.length ? `<span class="bar" title="Concluídas no total"><i style="width:${pct}%"></i></span><span class="pct">${pct}%</span>` : ""}</div>
        ${table(groups[n], false)}</div>`;
    }).join("");
  } else {
    document.getElementById("rBody").innerHTML = `<div class="rgroup">${table(rows, true)}</div>`;
  }
}

(function wireReport() {
  const st = () => relState();
  const upd = (k, v) => { st()[k] = v; saveView(); renderReport(); };
  let tq;
  document.getElementById("rQ").addEventListener("input", e => { clearTimeout(tq); tq = setTimeout(() => upd("q", e.target.value), 150); });
  document.getElementById("rProj").addEventListener("change", e => upd("proj", e.target.value));
  document.getElementById("rSt").addEventListener("change", e => upd("st", e.target.value));
  document.getElementById("rPer").addEventListener("change", e => upd("per", e.target.value));
  document.getElementById("rDe").addEventListener("change", e => upd("de", e.target.value));
  document.getElementById("rAte").addEventListener("change", e => upd("ate", e.target.value));
  document.getElementById("rGroup").addEventListener("change", e => upd("agrupar", e.target.checked));
  document.getElementById("rBody").addEventListener("click", e => { const n = e.target.closest("[data-page]"); if (n) openProjectPage(n.dataset.page); });
  document.getElementById("rCards").addEventListener("click", e => {
    const c = e.target.closest(".card"); if (!c) return;
    upd("st", st().st === c.dataset.st ? "" : c.dataset.st);
  });
  document.getElementById("rClear").onclick = () => { view.rel = { q: "", proj: "", st: "", per: "", de: "", ate: "", agrupar: st().agrupar }; saveView(); renderReport(); };
  document.getElementById("rPrint").onclick = () => window.print();
  document.getElementById("rCsv").onclick = () => {
    const rows = reportRows(st());
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["Empreendimento", "Atividade", "Situação", "Data", "Concluída em", "Aguardando", "Prazo da resposta", "Prazo final", "Checklist", "Observações"].map(q).join(";")];
    rows.forEach(a => {
      const s2 = statusOf(a);
      lines.push([a.projeto || "", a.titulo, s2.txt.replace(/^[^\wÀ-ú]+/, ""), fmtFull(a.tipo === "marco" ? a.data : startDate(a)),
        a.feita ? fmtFull(doneDate(a)) : "", a.aguardando ? a.aguardando.quem : (a.pedido ? a.pedido.quem : ""),
        a.aguardando ? fmtFull(a.aguardando.ate) : (a.pedido ? fmtFull(a.pedido.ate) : ""), fmtFull(a.prazo || ""),
        a.check && a.check.length ? a.check.map(c => (c.ok ? "☑ " : "☐ ") + c.t).join(" | ") : "", a.obs || ""].map(q).join(";"));
    });
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `relatorio-atividades-${iso(today0())}.csv`;
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
})();

/* ---------- Utilidades ---------- */
function toast(msg, acao, fn) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  if (acao) { const b = document.createElement("button"); b.textContent = acao; b.onclick = () => { t.remove(); fn(); }; t.appendChild(b); }
  document.body.appendChild(t); setTimeout(() => t.remove(), acao ? 7000 : 3200);
}
async function copyText(txt) {
  try { await navigator.clipboard.writeText(txt); }
  catch (e) { const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
}
// aceita listas coladas de vários formatos: "- item", "* item", "1. item", "[ ] item", "[x] item", "☐ item", "☑ item"
function parseChecklist(txt) {
  return String(txt).split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    l = l.replace(/^([-*•·]|\d+[.)])\s+/, "");                       // marcador de lista
    const ok = /^(\[[xX✓]\]|☑|✅|✔|✓)/.test(l);                      // já marcado?
    const t = l.replace(/^(\[[ xX✓]?\]|☐|☑|✅|✔|✓)\s*/, "").trim();   // caixinha
    return t ? { t, ok } : null;
  }).filter(Boolean);
}

