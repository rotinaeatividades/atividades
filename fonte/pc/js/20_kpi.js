/* ---------- 📊 KPI: tempo de cada etapa por empreendimento (V1.00.48) ----------
   db.kpi = { emp: { id: { proj | nome+tag, cidade, mostrar, oculta: {etapa ou "cef": true}, d: {data: "aaaa-mm-dd"}, o: {data: id da atividade}, notas: {etapa: texto}, cef: [0|1|2 ×6], cefD: {análise: {p: pedido, a: atendido}} } },
              metas: { cidade: [6 metas em dias] }, cefDias: [6 prazos em dias úteis] }
   São 7 datas por empreendimento; os 6 tempos saem delas. A atividade ligada a uma data tem a.kpiVinc = { e: id, d: data }. */
const KP_DATAS = [["ini", "Início do projeto", "Iniciar o projeto com o arquiteto"], ["prot", "1º protocolo na prefeitura", "Protocolar o projeto na prefeitura"],
  ["alv", "Alvará de construção", "Obter o alvará de construção"], ["ri", "Protocolo da incorporação", "Protocolar o registro de incorporação"],
  ["reg", "Registro da incorporação", "Obter o registro de incorporação"], ["bk", "Pedido de financiamento", "Pedir o financiamento ao banco"], ["apr", "Aprovação Bancária", "Obter a aprovação bancária"]];
const KP_RESPOSTA = { alv: 1, reg: 1, apr: 1 };       // datas que são a resposta de alguém: com ⏳ pedido feito, valem quando a resposta chega
const KP_ETAPAS = [
  { id: "arq", de: "ini", ate: "prot", nome: "Projeto arquitetônico", desc: "Dias corridos da contratação do arquiteto até o 1º protocolo na prefeitura." },
  { id: "pref", de: "prot", ate: "alv", nome: "Prefeitura", desc: "Dias corridos do 1º protocolo até o alvará de construção, contando o tempo das exigências. O alvará permite iniciar a obra." },
  { id: "prot", de: "alv", ate: "ri", nome: "Protocolo da incorporação", desc: "Dias corridos do alvará até o protocolo da incorporação no cartório." },
  { id: "cart", de: "ri", ate: "reg", nome: "Registro no cartório", desc: "Dias corridos do protocolo até o registro da incorporação. O registro permite vender as unidades." },
  { id: "fin", de: "alv", ate: "bk", nome: "Pedido de financiamento", desc: "Dias corridos do alvará até o pedido de financiamento da obra no banco." },
  { id: "banco", de: "bk", ate: "apr", nome: "Aprovação Bancária", desc: "Dias corridos do pedido até a aprovação bancária. O financiamento permite construir sem depender de capital próprio." }];
const KP_METAS = [120, 120, 5, 40, 10, 120];
const KP_CEF = ["Engenharia", "Jurídico", "Impacto de risco", "Pré-conformidade", "Comitê", "Assinatura"], KP_CEF_DIAS = [90, 20, 10, 5, 15, 5];
let kpSel = "", kpPos = "", kpPlano = null, kpUndoInfo = null, kpSeq = 0, kpAprI = 0;

/* ---- dados ---- */
function kpDb() { db.kpi = db.kpi || {}; db.kpi.emp = db.kpi.emp || {}; db.kpi.metas = db.kpi.metas || {}; return db.kpi; }
function kpEmp(id) { return ((db.kpi || {}).emp || {})[id]; }
function kpNome(e) { return e.proj || e.nome || ""; }
function kpTag(e) { return (e.proj && siglaDe(e.proj)) || e.tag || norm(kpNome(e)).replace(/[^a-z0-9]/g, "").slice(0, 4).toUpperCase(); }
function kpCidade(e) { return e.cidade || "Sem cidade"; }
function kpMetas(cid) { return ((db.kpi || {}).metas || {})[cid] || KP_METAS; }
function kpHoje() { return kpPos || iso(today0()); }
function kpDias(a, b) { const u = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); return Math.round((u(b) - u(a)) / 86400000); }
function kpLista() { return Object.entries((db.kpi || {}).emp || {}).map(([id, e]) => ({ id, e })).sort((x, y) => kpCidade(x.e).localeCompare(kpCidade(y.e), "pt-BR") || kpTag(x.e).localeCompare(kpTag(y.e))); }
function kpMostra(e, et) { return e.mostrar !== false && !(e.oculta || {})[et]; }
// tempo de uma etapa: null (não começou) | { st: ok (concluída) · and (em andamento) · antes (feito antes do alvará) · espera (falta o alvará) · err (datas trocadas), dias }
function kpTempo(e, et, pos) {
  pos = pos || kpHoje();
  const d = e.d || {}; let a = d[et.de]; const b = d[et.ate] && d[et.ate] <= pos ? d[et.ate] : "";
  if (!a || a > pos) return null;
  if (et.de === "ri" || et.de === "bk") {             // protocolou antes do alvará: conta a partir do alvará
    if ((!d.alv || d.alv > pos) && !b) return { st: "espera" };
    if (d.alv && d.alv > a) a = d.alv;
  }
  if (b && b < a) return et.de === "alv" ? { st: "antes", dias: 0 } : { st: "err" };
  return b ? { st: "ok", dias: kpDias(a, b) } : { st: "and", dias: kpDias(a, pos) };
}
function kpMedia(l) { const x = l.filter(r => r.st !== "and"); return x.length ? Math.round(x.reduce((s, r) => s + r.dias, 0) / x.length) : null; }
// análise da CEF: a data manda na situação (atendido = aprovado, só pedido = em análise); sem data vale o clique
function kpCef(e, i) { const d = (e.cefD || {})[i] || {}; return { p: d.p || "", a: d.a || "", s: d.a ? 2 : d.p ? 1 : (e.cef || [])[i] || 0 }; }
// slide da CEF: entra com alvará e pedido; depois de aprovado continua (se tiver alguma análise preenchida) até desmarcar a caixinha (oculta.cef)
function kpCefMotivo(e, pos) {                       // "" = está no slide; senão, por que não está
  const d = e.d || {}, f = [["alv", "Alvará de construção"], ["bk", "Pedido de financiamento"]].filter(([k]) => !d[k]).map(x => `<b>${x[1]}</b>`), t = kpTempo(e, KP_ETAPAS[5], pos);
  if (f.length) return `falta a data do ${f.join(" e do ")}`;
  if (!t || t.st === "espera") return "as datas do alvará e do pedido são depois da data em “Posição em”";
  if (t.st === "err") return "a data da Aprovação Bancária está antes do pedido ou do alvará";
  if (e.mostrar === false) return "a caixinha “Mostrar na apresentação” está desmarcada";
  if (!kpMostra(e, "cef")) return "a caixinha “Mostrar no slide da CEF” está desmarcada";
  if (t.st === "ok" && !KP_CEF.some((_, i) => kpCef(e, i).s)) return "o banco já aprovou e nenhuma análise foi preenchida";
  return "";
}
function kpCefSit(e) { const m = kpCefMotivo(e); return m ? `<div class="kp-sit n">⚠️ Este empreendimento <b>não está</b> no slide da CEF: ${m}.</div>` : `<div class="kp-sit s">✅ Este empreendimento <b>está</b> no slide da CEF.</div>`; }
// atividades ligadas às datas: concluiu → preenche; reabriu → limpa (roda a cada gravação e ao abrir, então vale também para o que foi concluído no celular)
function kpiSincronizar() {
  if (!db.kpi || !db.kpi.emp) return 0;
  let n = 0, msg = "";
  const porId = new Map(db.atividades.map(a => [a.id, a]));
  Object.values(db.kpi.emp).forEach(e => Object.keys(e.o || {}).forEach(k => { const a = porId.get(e.o[k]); if (a && !a.feita) { delete e.o[k]; if (e.d) delete e.d[k]; n++; } }));
  db.atividades.forEach(a => {
    const v = a.kpiVinc; if (!v) return;
    const e = db.kpi.emp[v.e], def = KP_DATAS.find(x => x[0] === v.d);
    if (!e || !def) { delete a.kpiVinc; n++; return; }
    if (!a.feita) { if (v.ok) { delete v.ok; n++; } return; }
    if (KP_RESPOSTA[v.d] && a.pedido) {               // pedido feito ⏳: quem preenche a data é a resposta
      const f = db.atividades.find(x => x.origem === a.id && x.aguardando); if (f && !f.kpiVinc) { f.kpiVinc = { e: v.e, d: v.d }; if (f.feita) n += kpPreencher(e, f); n++; }
      return;
    }
    if (v.ok) return;
    const tinha = (e.d || {})[v.d];
    n += kpPreencher(e, a);
    msg = tinha ? `📊 KPI: ${def[1]} de ${kpTag(e)} já tinha a data ${fmtFull(tinha)}. Mantida.` : `📊 KPI: ${def[1]} de ${kpTag(e)} em ${fmtFull(e.d[v.d])}.`;
  });
  if (msg) setTimeout(() => toast(msg), 50);
  return n;
}
function kpPreencher(e, a) {
  const k = a.kpiVinc.d; a.kpiVinc.ok = 1;
  e.d = e.d || {}; e.o = e.o || {};
  if (!e.d[k]) { e.d[k] = doneDate(a); e.o[k] = a.id; }
  return 1;
}
function kpiHtml(a) {
  if (!a.kpiVinc) return "";
  const e = kpEmp(a.kpiVinc.e), d = KP_DATAS.find(x => x[0] === a.kpiVinc.d);
  return e && d ? `<span class="bv" title="Ligada ao KPI: ao concluir, preenche a data &quot;${esc(d[1])}&quot; de ${esc(kpTag(e))}.">📊</span>` : "";
}
function kpiRenomear(mapa, apaga) {                   // ⚙ Ajustes: nome novo segue no KPI; excluído continua só no KPI, com o nome e a TAG de antes
  Object.values((db.kpi || {}).emp || {}).forEach(e => {
    if (!e.proj) return;
    if (apaga.has(e.proj)) { e.tag = kpTag(e); e.nome = e.proj; delete e.proj; }
    else if (mapa[e.proj]) e.proj = mapa[e.proj];
  });
}
function kpiJuntar(p, d) {                            // 🔗 juntar empreendimentos: o principal fica; o duplicado só completa o que falta
  const L = (db.kpi || {}).emp; if (!L) return;
  const ip = Object.keys(L).find(i => L[i].proj === p), id = Object.keys(L).find(i => L[i].proj === d);
  if (!id) return;
  if (!ip) { L[id].proj = p; return; }
  L[ip].d = { ...(L[id].d || {}), ...(L[ip].d || {}) };
  L[ip].o = { ...(L[id].o || {}), ...(L[ip].o || {}) };
  L[ip].notas = { ...(L[id].notas || {}), ...(L[ip].notas || {}) };
  L[ip].cefD = { ...(L[id].cefD || {}), ...(L[ip].cefD || {}) }; if (!L[ip].cef && L[id].cef) L[ip].cef = L[id].cef;
  if (!L[ip].cidade && L[id].cidade) L[ip].cidade = L[id].cidade;
  db.atividades.forEach(a => { if (a.kpiVinc && a.kpiVinc.e === id) a.kpiVinc.e = ip; });
  delete L[id];
}
function kpGravar() { persist({ semDesfazer: true }); }

/* ---- tela ---- */
async function abrirKpi() {
  closeWait(); kpPlano = null;
  if (kpiSincronizar()) kpGravar();
  document.getElementById("kpOv").hidden = false; renderKpi();
  try { const s = await idbGet("kpDesfazer"); kpUndoInfo = s ? JSON.parse(s) : null; } catch (e) { kpUndoInfo = null; }
  renderKpi();
}
function fecharKpi() { document.getElementById("kpOv").hidden = true; kpPlano = null; render(); }
function kpTempoHtml(e, et) {
  const t = kpTempo(e, et), m = kpMetas(kpCidade(e))[KP_ETAPAS.indexOf(et)];
  if (!t) return `<span style="color:var(--muted)" title="A etapa ainda não começou">–</span>`;
  if (t.st === "err") return `<span class="kp-err" title="A data do fim está antes da data do início. A etapa fica fora do slide até corrigir.">⚠ conferir datas</span>`;
  if (t.st === "espera") return `<span class="kp-err" title="Protocolado antes do alvará: começa a contar quando o alvará sair">⏳ falta o alvará</span>`;
  if (t.st === "antes") return `<span title="Feito antes do alvará: conta como 0 dias">0 <small>antes do alvará</small></span>`;
  return `<span class="${t.dias > m ? "kp-mais" : ""} ${t.st === "and" ? "kp-and" : ""}" title="Meta: ${m} dias${t.st === "and" ? ". Em andamento: ainda contando" : ""}">${t.dias}${t.st === "and" ? " ⏳" : ""}</span>`;
}
function renderKpi() {
  if (document.getElementById("kpOv").hidden) return;
  const L = kpLista(); if (kpSel && !kpSel.startsWith("__") && !kpEmp(kpSel)) kpSel = "";
  let cid = null;
  document.getElementById("kpSide").innerHTML = `<div class="br-h">📊 KPI</div>
    <div class="br-item ${!kpSel ? "on" : ""}" data-k=""><span class="nm">Visão geral</span></div>
    <div class="br-item ${kpSel === "__metas" ? "on" : ""}" data-k="__metas"><span class="nm">🎯 Metas</span></div>
    ${L.map(({ id, e }) => { const c = kpCidade(e), h = c !== cid ? `<div class="br-h">${esc(c)}</div>` : ""; cid = c;
      return h + `<div class="br-item ${kpSel === id ? "on" : ""} ${e.mostrar === false ? "fora" : ""}" data-k="${esc(id)}" title="${esc(kpNome(e))}"><span class="dot" style="background:${e.proj ? colorOf(e.proj) : "#5a6b85"}"></span><b>${esc(kpTag(e))}</b><span class="nm">${esc(kpNome(e))}</span></div>`; }).join("")}
    <div class="kp-bts"><button class="btn" data-a="novo">＋ Empreendimento</button><button class="btn" data-a="importar">⬆ Importar do Excel</button></div>`;
  const m = document.getElementById("kpMain"), topo = t => `<div class="br-head">${t}<span class="spacer"></span>
      <label class="kp-pos" title="As etapas em andamento são contadas até esta data">Posição em <input type="date" id="kpPos" value="${kpHoje()}"></label>
      <button class="btn" data-a="pdf" ${L.length ? "" : "disabled"}>🖨 PDF</button><button class="btn primary" data-a="apresentar" ${L.length ? "" : "disabled"}>📺 Apresentar</button><button class="btn" data-a="fechar">Fechar</button></div>`;
  if (kpPlano) { kpRenderPlano(m, topo); return; }
  if (kpSel === "__novo") { kpRenderNovo(m, topo); return; }
  if (kpSel === "__metas") { kpRenderMetas(m, topo); return; }
  if (kpSel) { kpRenderFicha(m, topo, kpSel, kpEmp(kpSel)); return; }
  cid = null;
  m.innerHTML = topo("<h2>Visão geral</h2>") + (kpUndoInfo ? `<div class="fx-undo kp-undo">Última importação: <b>${new Date(kpUndoInfo.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</b> — ${esc(kpUndoInfo.resumo)} <button class="btn" data-a="desfazer">↩ Desfazer esta importação</button></div>` : "") +
    (L.length ? `<div class="kp-dica">A caixinha marcada quer dizer que aparece no slide. O que você desmarca sai do slide <b>e da média</b>, sem apagar nada. A etapa só entra quando começa. Clique no nome para abrir as datas.</div>
    <table class="kp-geral"><tr><th>Empreendimento</th>${KP_ETAPAS.map(x => `<th class="c">${x.nome}</th>`).join("")}</tr>
    ${L.map(({ id, e }) => { const c = kpCidade(e), h = c !== cid ? `<tr class="cid"><td>${esc(c)}</td>${kpMetas(c).map(x => `<td class="c"><span class="al">meta ${x}</span></td>`).join("")}</tr>` : ""; cid = c;
      return h + `<tr class="${e.mostrar === false ? "fora" : ""}" data-e="${esc(id)}"><td><input type="checkbox" data-m="*" ${e.mostrar === false ? "" : "checked"} title="Mostrar na apresentação"> &nbsp;<span class="nm" data-k="${esc(id)}"><b>${esc(kpTag(e))}</b> ${esc(kpNome(e))}</span></td>` +
        KP_ETAPAS.map(et => { const t = kpTempo(e, et); return `<td class="c">${t && t.dias !== undefined ? `<label class="al"><input type="checkbox" data-m="${et.id}" ${(e.oculta || {})[et.id] ? "" : "checked"} ${e.mostrar === false ? "disabled" : ""} title="Mostrar no slide ${esc(et.nome)}">${kpTempoHtml(e, et)}</label>` : `<span class="al">${t ? "" : "<i></i>"}${kpTempoHtml(e, et)}</span>`}</td>`; }).join("") + "</tr>"; }).join("")}</table>
    <div class="kp-dica">Em <span class="kp-mais">vermelho</span>: passou da meta. Com ⏳: em andamento, ainda contando.</div>`
    : `<div class="br-vazio">O KPI ainda está vazio.<br><br><button class="btn primary" data-a="importar">⬆ Importar do Excel</button> <button class="btn" data-a="novo">＋ Acrescentar empreendimento</button></div>`);
}
function kpCidades() { return [...new Set([...Object.keys((db.kpi || {}).metas || {}), ...kpLista().map(x => x.e.cidade)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")); }
function kpRenderNovo(m, topo) {
  const usados = new Set(kpLista().map(x => x.e.proj)), livres = allProjects().filter(p => p !== "Geral" && !usados.has(p));
  m.innerHTML = topo("<h2>Acrescentar empreendimento</h2>") + `<div class="kp-dica">A lista vem dos ⚙ Ajustes, com a mesma TAG. Se o empreendimento ainda não existe, crie primeiro em ☰ → Ajustes → Empreendimentos.</div>
    <div class="kp-cab"><label>Empreendimento <select id="kpNvP">${livres.map(p => `<option value="${esc(p)}">${esc((siglaDe(p) ? siglaDe(p) + " · " : "") + p)}</option>`).join("")}</select></label>
    <label>Cidade <input id="kpNvC" list="kpCids" value="${esc(kpCidades()[0] || "Curitiba")}"></label><datalist id="kpCids">${kpCidades().map(c => `<option value="${esc(c)}">`).join("")}</datalist>
    <button class="btn primary" data-a="criar" ${livres.length ? "" : "disabled"}>Acrescentar</button></div>`;
}
function kpRenderMetas(m, topo) {
  const cs = kpCidades(), cd = (db.kpi || {}).cefDias || KP_CEF_DIAS;
  m.innerHTML = topo("<h2>🎯 Metas</h2>") + `<div class="kp-dica">Metas em dias corridos. Cada cidade tem as suas. Uma cidade nova aparece aqui quando você cadastra um empreendimento nela.</div>
    <table class="kp-metas"><tr><th>Cidade</th>${KP_ETAPAS.map(x => `<th>${x.nome}</th>`).join("")}</tr>${cs.map(c => `<tr data-c="${esc(c)}"><td><b>${esc(c)}</b></td>${kpMetas(c).map((x, i) => `<td><input type="number" min="1" max="9999" data-mt="${i}" value="${x}"></td>`).join("")}</tr>`).join("")}</table>
    <h3>Prazo médio de cada análise da CEF (dias úteis)</h3>
    <table class="kp-metas"><tr>${KP_CEF.map(x => `<th>${x}</th>`).join("")}</tr><tr>${cd.map((x, i) => `<td><input type="number" min="0" max="999" data-cd="${i}" value="${x}"></td>`).join("")}</tr></table>`;
}
function kpLigada(id, k) { return db.atividades.filter(a => a.kpiVinc && a.kpiVinc.e === id && a.kpiVinc.d === k && !a.feita).pop() || null; }
function kpBriefingData(e, k) {                       // alvará e registro que já estão no 📒 briefing
  const doc = { alv: "Alvará de construção", reg: "Registro de incorporação" }[k]; if (!doc || !e.proj) return "";
  const s = brSecao((db.briefings || {})[e.proj], "aprovacoes", "tabela"), l = brLinhas(s, doc)[0], j = s ? brCol(s, "Data") : -1;
  return l && j >= 0 ? fxData(String(l.l[j] || "").slice(0, 10)) || "" : "";
}
function kpOrigemHtml(id, e, k) {
  const v = (e.d || {})[k], o = e.o && e.o[k] ? findTask(e.o[k]) : null, lig = kpLigada(id, k);
  if (v) return o ? `✅ atividade “${esc(o.titulo)}”` : "✏️ digitada";
  if (lig) return `📊 ligada a “${esc(lig.titulo)}” <button class="btn mini" data-des="${k}" title="Desligar a atividade desta data">✕</button>`;
  const b = kpBriefingData(e, k), ab = e.proj ? db.atividades.filter(a => a.projeto === e.proj && !a.feita && a.tipo !== "marco" && !a.kpiVinc) : [];
  return (b ? `<button class="btn mini" data-br="${k}" data-v="${b}">usar ${fmtFull(b)} do 📒</button> ` : "") +
    (e.proj ? `<select data-lig="${k}" title="Quando a atividade for concluída, a data é preenchida sozinha"><option value="">🔗 ligar a uma atividade…</option><option value="__nova">＋ criar: ${esc(KP_DATAS.find(x => x[0] === k)[2])}</option>${ab.map(a => `<option value="${esc(a.id)}">${esc(a.titulo.slice(0, 70))}</option>`).join("")}</select>` : "");
}
function kpRenderFicha(m, topo, id, e) {
  m.innerHTML = topo(`<span class="proj" style="--c:${e.proj ? colorOf(e.proj) : "#8a96a8"}">${esc(kpTag(e))}</span><h2>${esc(kpNome(e))}</h2>`) + `
    <div class="kp-cab" data-e="${esc(id)}"><label><input type="checkbox" data-m="*" ${e.mostrar === false ? "" : "checked"}> Mostrar na apresentação</label>
      <label>Cidade <input id="kpCid" list="kpCids" value="${esc(e.cidade || "")}"></label><datalist id="kpCids">${kpCidades().map(c => `<option value="${esc(c)}">`).join("")}</datalist><span style="flex:1"></span>
      <button class="btn" data-a="tirar" title="Apaga as datas deste empreendimento do KPI. A agenda e o briefing não mudam.">🗑 Tirar do KPI</button></div>
    <table class="kp-ficha" data-e="${esc(id)}"><tr><th>Data</th><th></th><th>De onde vem</th><th>Etapa que termina aqui</th><th>Dias</th><th>Slide</th><th>Nota para o slide</th></tr>
    ${KP_DATAS.map(([k, n]) => { const et = KP_ETAPAS.find(x => x.ate === k);
      return `<tr data-d="${k}"><td><b>${n}</b></td><td><input type="date" data-dt="${k}" value="${esc((e.d || {})[k] || "")}"></td><td class="kp-o">${kpOrigemHtml(id, e, k)}</td>` +
        (et ? `<td>${et.nome} <small style="color:var(--muted)">meta ${kpMetas(kpCidade(e))[KP_ETAPAS.indexOf(et)]}</small></td><td class="kp-t">${kpTempoHtml(e, et)}</td><td><input type="checkbox" data-m="${et.id}" ${(e.oculta || {})[et.id] ? "" : "checked"} title="Mostrar no slide ${esc(et.nome)}"></td><td class="kp-nt"><input data-nt="${et.id}" maxlength="160" value="${esc((e.notas || {})[et.id] || "")}" placeholder="opcional"></td>` : `<td colspan="4"></td>`) + "</tr>"; }).join("")}</table>
    <h3 class="kp-h3c" data-e="${esc(id)}">Análise na CEF <label><input type="checkbox" data-m="cef" ${kpMostra({ oculta: e.oculta }, "cef") ? "checked" : ""}> Mostrar no slide da CEF</label></h3><div class="kp-dica" style="margin:0">Clique para mudar: não iniciado → em análise → aprovado. As datas são opcionais e mudam a situação sozinhas: com o pedido fica em análise, com o atendimento fica aprovado.</div>
    <div class="kp-cef" data-e="${esc(id)}">${KP_CEF.map((x, i) => { const c = kpCef(e, i); return `<div data-i="${i}">${kpCefBotao(c, i)}
      <label>Pedido em <input type="date" data-cp="${i}" value="${esc(c.p)}"></label><label>Atendido em <input type="date" data-ca="${i}" value="${esc(c.a)}"></label></div>`; }).join("")}</div>
    <div class="kp-dica">As outras atividades (exigências, correções, reuniões) continuam na agenda normalmente e não mudam a conta. Se o pedido foi feito antes do alvará, o tempo do cartório e do banco conta a partir do alvará.</div>
    <div class="fx-regras kp-regra"><b>Para aparecer no slide da CEF:</b> preencha o <b>Alvará de construção</b> e o <b>Pedido de financiamento</b>, e deixe marcada a caixinha <b>Mostrar no slide da CEF</b>. Quando o banco aprovar, ele continua no slide, com as datas. Para tirar, desmarque a caixinha.<div id="kpSit">${kpCefSit(e)}</div></div>`;
}
function kpCefBotao(c, i) { return `<button class="e${c.s}" data-cef="${i}">${["", "⏳ ", "✓ "][c.s]}${KP_CEF[i]}</button>${c.p && c.a && c.a < c.p ? `<small class="kp-err">⚠ atendido antes do pedido</small>` : ""}`; }
function kpNovoEmp(o) { const id = "k" + uid(); kpDb().emp[id] = { d: {}, ...o }; return id; }
{
  const ov = document.getElementById("kpOv"), $ = id => document.getElementById(id), arq = $("kpFile");
  document.getElementById("kpBtn").onclick = () => abrirKpi();
  ov.addEventListener("mousedown", e => { if (e.target === ov) fecharKpi(); });
  arq.onchange = async () => { const f = arq.files[0]; arq.value = ""; if (f) await kpConferir(f); };
  const emp = t => { const x = t.closest("[data-e]"); return x ? kpEmp(x.dataset.e) : null; };
  ov.addEventListener("click", async ev => {
    const t = ev.target, b = t.closest("[data-a]"), k = t.closest("[data-k]");
    if (k) { kpSel = k.dataset.k; kpPlano = null; renderKpi(); return; }
    if (t.dataset.cef !== undefined) { const e = emp(t), i = +t.dataset.cef, c = kpCef(e, i); if (c.p || c.a) { toast(`${KP_CEF[i]}: a situação vem das datas. Para mudar no clique, apague as datas.`); return; } e.cef = KP_CEF.map((_, j) => (e.cef || [])[j] || 0); e.cef[i] = (e.cef[i] + 1) % 3; kpGravar(); renderKpi(); return; }
    if (t.dataset.br) { const e = emp(t); e.d = e.d || {}; e.d[t.dataset.br] = t.dataset.v; kpGravar(); renderKpi(); return; }
    if (t.dataset.des) { const a = kpLigada(kpSel, t.dataset.des); if (a) { delete a.kpiVinc; persist(); } renderKpi(); return; }
    if (!b) return;
    const a = b.dataset.a;
    if (a === "fechar") fecharKpi();
    else if (a === "novo") { kpSel = "__novo"; kpPlano = null; renderKpi(); }
    else if (a === "criar") { const p = $("kpNvP").value; if (!p) return; kpSel = kpNovoEmp({ proj: p, cidade: $("kpNvC").value.trim() }); kpGravar(); renderKpi(); }
    else if (a === "importar") arq.click();
    else if (a === "cancelar") { kpPlano = null; renderKpi(); }
    else if (a === "aplicar") kpAplicar();
    else if (a === "desfazer") kpDesfazer();
    else if (a === "apresentar") kpApresentar();
    else if (a === "pdf") kpPdf();
    else if (a === "tirar") {
      const id = kpSel, e = kpEmp(id); if (!confirm(`Tirar ${kpNome(e)} do KPI?\n\nAs datas dele no KPI serão apagadas. Para só esconder da apresentação, use a caixinha "Mostrar na apresentação".`)) return;
      const copia = JSON.stringify(e); delete db.kpi.emp[id]; kpSel = ""; kpGravar(); renderKpi();
      toast(`${kpNome(e)} saiu do KPI.`, "Desfazer", () => { kpDb().emp[id] = JSON.parse(copia); kpGravar(); renderKpi(); });
    }
  });
  ov.addEventListener("change", ev => {
    const t = ev.target, e = emp(t);
    if (t.id === "kpPos") { if (!t.validity.badInput && (!t.value || t.value > "1990")) kpPos = t.value === iso(today0()) ? "" : t.value; return; }
    if (t.dataset.m && e) {
      if (t.dataset.m === "*") { if (t.checked) delete e.mostrar; else e.mostrar = false; }
      else { e.oculta = e.oculta || {}; if (t.checked) delete e.oculta[t.dataset.m]; else e.oculta[t.dataset.m] = true; }
      kpGravar(); renderKpi();
    } else if (t.dataset.dt && e) {
      if (t.validity.badInput || (t.value && t.value < "1990")) return;       // ainda digitando a data
      const k = t.dataset.dt, id = t.closest("[data-e]").dataset.e; e.d = e.d || {};
      if (t.value) e.d[k] = t.value; else delete e.d[k];
      if (e.o) delete e.o[k];
      kpGravar();
      t.closest("table").querySelectorAll("tr[data-d]").forEach(tr => {       // atualiza a linha sem tirar o cursor do campo
        const et = KP_ETAPAS.find(x => x.ate === tr.dataset.d); tr.querySelector(".kp-o").innerHTML = kpOrigemHtml(id, e, tr.dataset.d); if (et) tr.querySelector(".kp-t").innerHTML = kpTempoHtml(e, et); });
      $("kpSit").innerHTML = kpCefSit(e);
    } else if ((t.dataset.cp || t.dataset.ca) && e) {
      if (t.validity.badInput || (t.value && t.value < "1990")) return;
      const i = t.dataset.cp || t.dataset.ca, k = t.dataset.cp ? "p" : "a"; e.cefD = e.cefD || {}; const d = e.cefD[i] = { ...(e.cefD[i] || {}) };
      if (t.value) d[k] = t.value; else delete d[k];
      if (!d.p && !d.a) delete e.cefD[i];
      kpGravar();
      const q = t.closest("[data-i]"); q.querySelectorAll("button, small").forEach(x => x.remove()); q.insertAdjacentHTML("afterbegin", kpCefBotao(kpCef(e, i), i)); $("kpSit").innerHTML = kpCefSit(e);
    } else if (t.dataset.nt && e) { e.notas = e.notas || {}; const v = t.value.trim(); if (v) e.notas[t.dataset.nt] = v; else delete e.notas[t.dataset.nt]; kpGravar(); }
    else if (t.id === "kpCid" && e) { e.cidade = t.value.trim(); kpGravar(); renderKpi(); }
    else if (t.dataset.lig && e && t.value) {
      let a;
      if (t.value === "__nova") { a = { id: uid(), titulo: KP_DATAS.find(x => x[0] === t.dataset.lig)[2], projeto: e.proj, data: iso(today0()), feita: false, criadaEm: Date.now() }; db.atividades.push(a); }
      else a = findTask(t.value);
      if (a) { a.kpiVinc = { e: t.closest("[data-e]").dataset.e, d: t.dataset.lig }; persist(); toast(`📊 "${a.titulo}" ligada ao KPI. Ao concluir, a data é preenchida sozinha.`); }
      renderKpi();
    } else if (t.dataset.mt) { const c = t.closest("tr").dataset.c, v = Math.round(+t.value); if (!(v > 0)) { renderKpi(); return; } const M = [...kpMetas(c)]; M[+t.dataset.mt] = v; kpDb().metas[c] = M; kpGravar(); }
    else if (t.dataset.cd) { const M = [...(kpDb().cefDias || KP_CEF_DIAS)]; M[+t.dataset.cd] = Math.max(0, Math.round(+t.value) || 0); db.kpi.cefDias = M; kpGravar(); }
  });
  ov.addEventListener("focusout", ev => { if (ev.target.id === "kpPos") setTimeout(renderKpi, 0); });
}

/* ---- importar do Excel: confere, mostra e só grava com a confirmação. Célula vazia não apaga nada. ---- */
const KP_AB = { d: ["TAG", "Empreendimento", "Cidade", "Mostrar", ...KP_DATAS.map(x => x[1]), "Não mostrar nos slides"], n: ["TAG", "Slide", "Nota"], c: ["TAG", ...KP_CEF], m: ["Cidade", ...KP_ETAPAS.map(x => x.nome)] };
async function kpConferir(file) {
  let abas; try { abas = await lerXlsxAbas(file); } catch (e) { toast("Não consegui ler a planilha: " + e.message); return; }
  kpPlano = kpPlanejar(abas); kpPlano.arq = file.name; renderKpi();
}
function kpPlanejar(abas) {
  const velho = x => typeof x === "string" ? x.replace(/aprova[cç][aã]o do banco/gi, "Aprovação Bancária") : x;       // planilhas até a V1.00.48
  abas = Object.fromEntries(Object.entries(abas).map(([k, l]) => [k, l.map((r, i) => k === "Notas" ? (r || []).map((x, j) => j === 1 ? velho(x) : x) : (r || []).map(velho))]));
  const K = JSON.parse(JSON.stringify(db.kpi || {})); K.emp = K.emp || {}; K.metas = K.metas || {};
  const novos = [], alts = [], erros = [], avisos = [], porTag = {}, etapa = s => KP_ETAPAS.find(x => norm(x.nome) === norm(String(s || "").trim()));
  const T = fxTabela(abas, "KPI", KP_AB.d);
  if (!T) erros.push(`Não encontrei a aba "KPI" com as colunas esperadas.`);
  const achar = (tag, nome) => Object.keys(K.emp).find(i => (nome && norm(kpNome(K.emp[i])) === norm(nome)) || (tag && kpTag(K.emp[i]) === tag));
  (T || []).forEach(({ n, v }) => {
    const tag = v.TAG.toUpperCase(), nome = v.Empreendimento, proj = (nome && fxProj(nome)) || (tag && fxProj(tag)) || "";
    if (!tag && !nome) { erros.push(`Linha ${n}: sem TAG e sem nome.`); return; }
    let id = proj ? Object.keys(K.emp).find(i => K.emp[i].proj === proj) : achar(tag, nome); const novo = !id, mud = [];
    if (novo) { id = "k" + uid() + n; K.emp[id] = proj ? { proj, d: {} } : { nome: nome || tag, tag: tag || undefined, d: {} }; if (!proj) avisos.push(`${tag || nome}: não está nos ⚙ Ajustes. Entra só no KPI, com a TAG da planilha.`); }
    const e = K.emp[id]; porTag[tag] = id; e.d = e.d || {};
    if (v.Cidade && v.Cidade !== e.cidade) { if (!novo) mud.push(`cidade ${e.cidade || "vazia"} → ${v.Cidade}`); e.cidade = v.Cidade; }
    const mo = v.Mostrar ? fxSN(v.Mostrar) : null;
    if (mo === undefined) erros.push(`Linha ${n} (${tag}): em "Mostrar" use S ou N.`);
    else if (mo !== null && mo !== (e.mostrar !== false)) { if (!novo) mud.push(mo ? "volta a aparecer" : "sai da apresentação"); if (mo) delete e.mostrar; else e.mostrar = false; }
    KP_DATAS.forEach(([k, r]) => {
      const x = fxData(v[r]);
      if (x === undefined) { erros.push(`Linha ${n} (${tag}): data inválida em "${r}": ${v[r]}. Ignorada.`); return; }
      if (!x || x === e.d[k]) return;
      if (!novo) mud.push(`${r}: ${e.d[k] ? fmtFull(e.d[k]) : "vazia"} → ${fmtFull(x)}`);
      e.d[k] = x; if (e.o) delete e.o[k];
    });
    v["Não mostrar nos slides"].split(/[;,]/).map(s => s.trim()).filter(Boolean).forEach(s => {
      const et = etapa(s); if (!et) { erros.push(`Linha ${n} (${tag}): não conheço o slide "${s}".`); return; }
      e.oculta = e.oculta || {}; if (!e.oculta[et.id]) { e.oculta[et.id] = true; if (!novo) mud.push(`sai do slide ${et.nome}`); }
    });
    KP_ETAPAS.forEach(et => { const t = kpTempo(e, et, "9999-12-31"); if (t && t.st === "err") avisos.push(`${tag}, ${et.nome}: o fim está antes do início. Fica fora do slide até corrigir.`); });
    if (novo) novos.push(`${tag || kpTag(e)} · ${kpNome(e)} (${e.cidade || "sem cidade"}), ${Object.keys(e.d).length} data(s)${e.mostrar === false ? ", guardado sem aparecer" : ""}`);
    else if (mud.length) alts.push(`${kpTag(e)}: ${mud.join("; ")}`);
  });
  const dono = (tag, onde, n) => { const id = porTag[tag.toUpperCase()] || achar(tag.toUpperCase()); if (!id) erros.push(`${onde}, linha ${n}: a TAG "${tag}" não está no KPI.`); return id && K.emp[id]; };
  (fxTabela(abas, "Notas", KP_AB.n) || []).forEach(({ n, v }) => {
    const e = dono(v.TAG, "Notas", n), et = etapa(v.Slide); if (!e) return;
    if (!et) { erros.push(`Notas, linha ${n}: não conheço o slide "${v.Slide}".`); return; }
    e.notas = e.notas || {}; if (v.Nota && e.notas[et.id] !== v.Nota) { e.notas[et.id] = v.Nota; alts.push(`Nota de ${v.TAG} em ${et.nome}: ${v.Nota}`); }
  });
  (fxTabela(abas, "CEF", KP_AB.c) || []).forEach(({ n, v }) => {
    const e = dono(v.TAG, "CEF", n); if (!e) return;
    const c = KP_CEF.map((x, i) => { const s = norm(v[x]); return !s ? (e.cef || [])[i] || 0 : /^aprov/.test(s) ? 2 : /analise/.test(s) ? 1 : 0; });
    if (JSON.stringify(c) !== JSON.stringify(e.cef || [0, 0, 0, 0, 0, 0])) { e.cef = c; alts.push(`CEF de ${v.TAG}: ${KP_CEF.filter((_, i) => c[i]).map(x => x + (c[KP_CEF.indexOf(x)] === 2 ? " ✓" : " em análise")).join(", ")}`); }
  });
  (fxTabela(abas, "Metas", KP_AB.m) || []).forEach(({ v }) => {
    if (!v.Cidade) return; const a = K.metas[v.Cidade] || KP_METAS, M = KP_ETAPAS.map((et, i) => { const x = fxNum(v[et.nome]); return x > 0 ? Math.round(x) : a[i]; });
    if (JSON.stringify(M) !== JSON.stringify(K.metas[v.Cidade])) { K.metas[v.Cidade] = M; alts.push(`Metas de ${v.Cidade}: ${M.join(" · ")} dias`); }
  });
  return { K, novos, alts, erros, avisos };
}
function kpRenderPlano(m, topo) {
  const p = kpPlano, nada = !p.novos.length && !p.alts.length, li = (l, c = "") => `<ul class="fx-l ${c}">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  m.innerHTML = topo("<h2>⬆ Conferência da importação</h2>") + `<div class="fx-arq">${esc(p.arq || "")}</div>
    ${p.erros.length ? `<h3 class="fx-h e">⛔ Não vai entrar</h3>${li(p.erros, "e")}` : ""}
    ${p.novos.length ? `<h3 class="fx-h">➕ Empreendimentos novos (${p.novos.length})</h3>${li(p.novos)}` : ""}
    ${p.alts.length ? `<h3 class="fx-h">✏️ Notas, metas e alterações (${p.alts.length})</h3>${li(p.alts)}` : ""}
    ${p.avisos.length ? `<h3 class="fx-h a">💡 Avisos</h3>${li(p.avisos, "a")}` : ""}
    ${nada ? `<p class="fx-p">Nada a importar: a planilha está igual ao que já existe no KPI.</p>` : ""}
    <div class="fx-regras">Nada foi gravado ainda. A importação nunca apaga: célula vazia deixa o KPI como está. Antes de gravar, o app guarda uma cópia, e dá para desfazer.</div>
    <div class="row" style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-a="cancelar">Cancelar</button>${nada ? "" : `<button class="btn primary" data-a="aplicar">Importar</button>`}</div>`;
}
async function kpAplicar() {
  const p = kpPlano; if (!p) return; kpPlano = null;
  const copia = await fxCopiaAntes();
  kpUndoInfo = { em: new Date().toISOString(), resumo: `${p.novos.length} empreendimento(s) novo(s), ${p.alts.length} alteração(ões)`, kpi: db.kpi || null };
  try { await idbSet("kpDesfazer", JSON.stringify(kpUndoInfo)); } catch (e) {}
  db.kpi = p.K; kpSel = ""; kpGravar(); renderKpi(); document.getElementById("kpMain").scrollTop = 0;
  toast(`📊 KPI importado: ${kpUndoInfo.resumo}.${copia ? " Cópia de antes guardada na pasta do backup." : ""}`);
}
async function kpDesfazer() {
  const u = kpUndoInfo; if (!u || !confirm("Desfazer a importação do KPI?\n\nO KPI volta a ficar exatamente como antes dela. O que você mudou no KPI depois da importação também será desfeito.")) return;
  if (u.kpi) db.kpi = u.kpi; else db.kpi = { emp: {}, metas: {} };
  kpUndoInfo = null; try { await idbSet("kpDesfazer", ""); } catch (e) {}
  kpSel = ""; kpGravar(); renderKpi(); toast("Importação do KPI desfeita.");
}

/* ---- slides (os mesmos na tela cheia e no PDF): 1366 × 768 ---- */
const KP_CSS = `
.kp-sl{position:relative;width:1366px;height:768px;padding:34px 40px 24px;display:flex;flex-direction:column;background:#f6f8fc;color:#0c2140;font-family:"Segoe UI",Arial,"Liberation Sans",sans-serif;font-size:16px;line-height:1.3;overflow:hidden;box-sizing:border-box;text-align:left}
.kp-sl *{box-sizing:border-box}.kp-sl h1{font-size:31px;font-weight:700;margin:0;white-space:nowrap;overflow:hidden;color:#0c2140}.kp-sl .s{color:#4b5b75;font-size:16.5px;margin-top:6px}
.kp-sl .topo{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;height:78px;flex:none}.kp-sl .topo>div{flex:1;min-width:0}.kp-sl .topo img{width:145px;margin-top:2px}
.kp-sl .corpo{height:588px;display:flex;gap:22px;flex:none}.kp-sl .dir{flex:1;min-width:0;display:flex;flex-direction:column;gap:22px}
.kp-sl .cd{background:#fff;border:1px solid #dde4ef;border-radius:12px;padding:16px 26px}.kp-sl .cd.g{width:790px;flex:none}.kp-sl .cd.t{flex:1}.kp-sl .pl{flex:1;display:flex;flex-direction:column;gap:22px}.kp-sl .pl .cd{flex:1 0 auto}.kp-sl .pl+.dir{flex:none;width:474px}
.kp-sl .gl{display:flex;flex-direction:column;gap:22px}.kp-sl .gl .cd{padding:18px 30px 24px}.kp-sl .gl h2{margin:0 0 18px}.kp-sl .gl .g{display:grid;grid-template-columns:repeat(4,1fr);gap:22px 24px}.kp-sl .gl .i{border-left:4px solid #2f6fc4;padding-left:14px;height:52px;min-width:0}
.kp-sl .gl b{display:block;font-size:23px;line-height:28px}.kp-sl .gl .i span{display:block;line-height:24px;color:#4b5b75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.kp-sl h2{font-size:21px;font-weight:700;margin:0 0 8px;line-height:28px;color:#0c2140}.kp-sl h2 small{font-size:14px;font-weight:400;color:#5a6a84}
.kp-sl .nt{flex:1;min-height:0;overflow:hidden;font-size:16.5px;line-height:1.38}.kp-sl .nt ul{margin:0;padding-left:20px}.kp-sl .nt li{margin-top:.6em}.kp-sl .nt li:first-child{margin-top:0}
.kp-sl .leg{display:flex;gap:34px;margin-top:20px;font-size:15px;color:#33425c;flex:none}.kp-sl .leg i{display:inline-block;width:22px;height:14px;border-radius:3px;margin-right:8px;vertical-align:-2px}.kp-sl .leg span:last-child{margin-left:auto;color:#5a6a84}
.kp-sl svg{display:block}.kp-sl table{border-collapse:separate;border-spacing:6px;width:100%;margin-top:22px;table-layout:fixed}.kp-sl th:first-child{width:220px}.kp-sl th{font-size:16px;padding:0 0 8px;text-align:center;vertical-align:bottom;color:#0c2140}.kp-sl th small{display:block;font-weight:400;color:#5a6a84;font-size:13px}
.kp-sl td{height:70px;text-align:center;font-size:17px;font-weight:700;border-radius:6px}.kp-sl td.n{text-align:left;width:220px;font-size:18px}.kp-sl td.n small{display:block;font-weight:400;font-size:13px;color:#5a6a84}.kp-sl td[class^=c] small{display:block;font-weight:400;font-size:13px;line-height:1.25;margin-top:2px;color:#26364f}.kp-sl .c0{background:#eceff5;color:#66748c;font-weight:400}.kp-sl .c1{background:#fdeecb;color:#6b4700}.kp-sl .c2{background:#d3ecdd;color:#14532d}
.kp-sl.capa{padding:0;background:#e6eafd}.kp-sl.capa .q{position:absolute;left:49px;top:37px;width:1268px;height:684px;border-radius:70px;overflow:hidden;background:linear-gradient(135deg,#ccd4fe,#dde5ff);border:1px solid #f3f5ff}
.kp-sl.capa .o{position:absolute;right:-90px;top:-130px;width:560px;height:520px;border-radius:50%;background:radial-gradient(circle at 30% 34%,#2e6bff 0,#0a3cff 38%,#3a08f5 68%,#4a0fa8 100%);filter:blur(9px)}
.kp-sl.capa .lg{position:absolute;right:66px;top:66px;width:180px;filter:brightness(0) invert(1)}.kp-sl.capa .t{position:absolute;left:98px;top:160px;width:680px}.kp-sl.capa .t b{display:block;font-size:92px;line-height:1.1;color:#02163a}
.kp-sl.capa .t div{color:#4b5563;font-size:52px;margin-top:10px}.kp-sl.capa .t p{font-size:22px;color:#0c2140;margin:40px 0 0}.kp-sl.capa .t p+p{font-size:18px;color:#4b5b75;margin-top:10px}`;
const KP_MAX = 11;                                    // empreendimentos por cidade em um slide; acima disso, continua no slide seguinte
function kpLinhas(et, pos) { return kpLista().filter(x => kpMostra(x.e, et.id)).map(x => ({ ...x, ...(kpTempo(x.e, et, pos) || { st: "" }) })).filter(x => x.dias !== undefined); }
function kpGrupos(l) { return [["CONCLUÍDOS", l.filter(r => r.st !== "and")], ["EM ANDAMENTO", l.filter(r => r.st === "and")]].filter(g => g[1].length); }
function kpAltura(b, h) { return 36 + 34 + 26 + kpGrupos(b.l).length * 38 + b.l.length * h; }
function kpGrafico(b, w, h) {
  const m = b.meta, L = 72, hh = Math.min(26, h - 9), id = "kp" + (++kpSeq), INK = "#0c2140", MU = "#5a6a84";
  const T = r => { const mais = r.dias > m ? `+${r.dias - m}` : ""; return r.st === "antes" ? "antes do alvará" : r.st === "and" ? (mais + " até agora").trim() : mais || "na meta"; };
  const f = Math.min(...b.l.map(r => (w - L - 14 - String(r.dias).length * 10 - (T(r).length + 3) * 7.6) / Math.max(r.dias, m))), xm = L + m * f;
  let y = 26, o = "", cab = "", bars = "", fim = y;
  kpGrupos(b.l).forEach(([g, rs]) => {
    cab += `<text x="0" y="${y + 13}" font-size="12" font-weight="700" fill="${MU}" stroke="#fff" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${g}</text>`; y += 24; // contorno branco: a linha da meta não corta a palavra
    rs.forEach(r => {
      const c = y + hh / 2 + 5.5, an = r.st === "and";
      if (r.dias) bars += `<rect x="${L}" y="${y}" width="${Math.min(r.dias, m) * f}" height="${hh}" fill="${an ? `url(#a${id})` : "#2f6fc4"}"/>`;
      if (r.dias > m) bars += `<rect x="${xm + 2}" y="${y}" width="${Math.max(1, (r.dias - m) * f - 2)}" height="${hh}" rx="3" fill="${an ? `url(#b${id})` : "#d9482b"}"/>`;
      o += `<text x="0" y="${c}" font-size="16" font-weight="700" fill="${INK}">${esc(kpTag(r.e))}</text><text x="${L + Math.max(r.dias, m) * f + 10}" y="${c}" font-size="17" font-weight="700" fill="${INK}">${r.dias}<tspan font-size="14.5" font-weight="400" fill="${MU}"> · ${T(r)}</tspan></text>`;
      y += h;
    });
    fim = y - h + hh; y = fim + 23;
  });
  const pt = (n, a, c) => `<pattern id="${n}${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${a}"/><rect width="3.5" height="8" fill="${c}"/></pattern>`;
  return `<svg width="${w}" height="${fim + 6}"><defs>${pt("a", "#dbe7f8", "#2f6fc4")}${pt("b", "#fbe0d9", "#d9482b")}</defs>${bars}<line x1="${xm + 1}" x2="${xm + 1}" y1="18" y2="${fim + 4}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 4"/>${cab}<text x="${xm}" y="12" font-size="13" font-weight="700" fill="${INK}" text-anchor="middle">meta ${m}</text>${o}</svg>`;
}
function kpTitulo(et, cid, l) {
  const c = l.filter(r => r.st !== "and"), n = c.length, m = c.filter(r => r.dias <= l.meta).length, em = `em ${cid}`;
  if (!n) return `${et.nome}: ${l.length} em andamento ${em}`;
  if (n === 1) return `${et.nome}: o único concluído ${em} ${m ? "ficou na" : "passou da"} meta`;
  return `${et.nome}: ` + (!m ? `nenhum dos ${n} concluídos ${em} ficou na meta` : m === n ? `todos os ${n} concluídos ${em} ficaram na meta` : m === 1 ? `só 1 de ${n} concluídos ${em} ficou na meta` : `${m} de ${n} concluídos ${em} ficaram na meta`);
}
function kpNotas(et, blocos, porCid) {
  const cs = [...new Set(blocos.map(b => b.cid))], out = [], med = cs.map(c => [c, kpMedia(porCid[c])]).filter(x => x[1] !== null);
  const and = cs.some(c => porCid[c].some(r => r.st === "and"));
  if (med.length) out.push(`<b>Média dos concluídos:</b> ${med.map(([c, v]) => `${esc(c)} ${v} dias`).join(", ")}.${and ? " Quem está em andamento só entra na média quando terminar." : ""}`);
  cs.forEach(c => {                                   // um projeto fora do normal que puxa a média da cidade
    const l = porCid[c].filter(r => r.st !== "and"); if (l.length < 3) return;
    const x = l.reduce((a, r) => r.dias > a.dias ? r : a), t = kpMedia(l), s = kpMedia(l.filter(r => r !== x));
    if (s <= t * .75) out.push(`<b>${esc(kpTag(x.e))}</b> puxa a média de ${esc(c)}. Sem ele, seria ${s} dias.`);
  });
  const g = new Map(); blocos.forEach(b => b.l.forEach(r => { const t = ((r.e.notas || {})[et.id] || "").trim(); if (t) g.set(t, [...(g.get(t) || []), kpTag(r.e)]); }));
  g.forEach((tags, t) => out.push(`<b>${esc(tags.join(" e "))}:</b> ${esc(t)}`));
  return out;
}
// cidades pequenas uma embaixo da outra: devolve a altura de cada linha se couberem com folga; senão, 0
function kpPilha(bs) {
  if (bs.length < 2) return 0;
  const h = (588 - 22 * (bs.length - 1) - bs.reduce((s, b) => s + kpAltura(b, 0), 0)) / bs.reduce((s, b) => s + b.l.length, 0);
  return h >= 34 ? Math.min(45, h) : 0;
}
// distribui as cidades (da maior para a menor): uma à esquerda e até duas à direita. Usa o menor número de slides;
// quando precisa de mais de um, a maior fica o mais sozinha possível e as pequenas ficam juntas
function kpPaginas(blocos) {
  const H = 588, N = 150, memo = {};
  const cabe = (i, n) => n === 0 || kpPilha(blocos.slice(i, i + 1 + n)) || (n === 1 ? kpAltura(blocos[i + 1], 28) <= H - 22 - N
    : kpAltura(blocos[i], 28) <= H - 122 && kpAltura(blocos[i + 1], 28) + kpAltura(blocos[i + 2], 28) + 22 <= H - 122);
  const f = i => {
    if (i >= blocos.length) return [];
    if (memo[i]) return memo[i];
    let m = null;
    for (let n = 0; n < 3 && i + n < blocos.length; n++) if (cabe(i, n)) { const r = f(i + n + 1); if (!m || r.length + 1 < m.length) m = [{ esq: blocos[i], dir: blocos.slice(i + 1, i + 1 + n), pilha: kpPilha(blocos.slice(i, i + 1 + n)), faixa: n === 2 && !kpPilha(blocos.slice(i, i + 1 + n)) }, ...r]; }
    return memo[i] = m;
  };
  return f(0);
}
function kpLegenda(bs, pos) {                        // só o que existe no slide
  const tem = f => bs.some(b => b.l.some(r => f(r, b.meta))), it = (c, t) => `<span><i style="background:${c}"></i>${t}</span>`;
  return (tem(r => r.dias > 0) ? it("#2f6fc4", "dias até a meta") : "") + (tem((r, m) => r.dias > m) ? it("#d9482b", "dias além da meta") : "") +
    (tem(r => r.st === "and") ? it("repeating-linear-gradient(135deg,#2f6fc4 0 3px,#dbe7f8 3px 7px)", `listrado: ainda em andamento, contado até ${fmtFull(pos)}`) : "");
}
function kpGlossario(L) {                             // TAG e nome de quem aparece nos slides, por cidade; o que não cabe continua em outro slide
  const cid = {}, pg = [[]], H = 632, L1 = 52, G = 22, C = 90; let y = 0;
  L.forEach(e => (cid[kpCidade(e)] ||= []).push(e));
  Object.keys(cid).sort((a, b) => cid[b].length - cid[a].length || a.localeCompare(b, "pt-BR")).forEach(c => {
    let l = cid[c].sort((a, b) => kpTag(a).localeCompare(kpTag(b))), cont = false;
    while (l.length) {
      let n = Math.floor((H - y - (y ? 22 : 0) - C + G) / (L1 + G));   // linhas que cabem no que sobrou do slide
      if (n < 1) { pg.push([]); y = 0; continue; }
      n = Math.min(n, Math.ceil(l.length / 4)); pg[pg.length - 1].push([c + (cont ? " (continuação)" : ""), l.slice(0, n * 4)]);
      y += (y ? 22 : 0) + C + n * (L1 + G) - G; l = l.slice(n * 4); cont = true;
    }
  });
  const z = n => n.length > 34 ? 13 : n.length > 29 ? 15 : 17;
  return pg.filter(x => x.length).map(x => `<div class="gl">${x.map(([c, l]) => `<div class="cd"><h2>${esc(c)}</h2><div class="g">${l.map(e => `<div class="i"><b>${esc(kpTag(e))}</b><span style="font-size:${z(kpNome(e))}px">${esc(kpNome(e))}</span></div>`).join("")}</div></div>`).join("")}</div>`);
}
function kpSlides() {
  const pos = kpHoje(), S = [], topo = (t, s) => `<div class="topo"><div><h1>${esc(t)}</h1><div class="s">${esc(s)}</div></div><img src="${BLUE_LOGO}" alt=""></div>`;
  S.push(`<section class="kp-sl capa"><div class="q"><div class="o"></div><img class="lg" src="${BLUE_LOGO}" alt=""><div class="t"><b>KPI</b><div>Incorporação</div><p>Tempo de cada etapa, do projeto à aprovação bancária</p><p>Posição em ${fmtFull(pos)}</p></div></div></section>`);
  const cef = kpLista().filter(x => !kpCefMotivo(x.e, pos)), noSlide = new Set([...KP_ETAPAS.flatMap(et => kpLinhas(et, pos)), ...cef].map(x => x.id));
  kpGlossario(kpLista().filter(x => noSlide.has(x.id)).map(x => x.e)).forEach(g => S.push(`<section class="kp-sl">${topo("Empreendimentos", "As siglas usadas nos próximos slides.")}${g}</section>`));
  KP_ETAPAS.forEach((et, i) => {
    const porCid = {}; kpLinhas(et, pos).forEach(r => (porCid[kpCidade(r.e)] ||= []).push(r));
    const cids = Object.keys(porCid).sort((a, b) => porCid[b].length - porCid[a].length || a.localeCompare(b, "pt-BR")); if (!cids.length) return;
    cids.forEach(c => { porCid[c].meta = kpMetas(c)[i]; porCid[c].sort((a, b) => (a.st === "and") - (b.st === "and") || b.dias - a.dias); });
    const blocos = cids.flatMap(c => { const n = Math.ceil(porCid[c].length / KP_MAX); return Array.from({ length: n }, (_, k) => ({ cid: c, meta: porCid[c].meta, l: porCid[c].slice(k * KP_MAX, (k + 1) * KP_MAX), parte: n > 1 ? `(${k + 1} de ${n})` : "" })); });
    kpPaginas(blocos).forEach(p => {
      const L = kpNotas(et, [p.esq, ...p.dir], porCid), Hc = p.faixa && L.length ? 588 - 122 : 588, passo = (b, H) => Math.max(28, Math.min(45, (H - kpAltura(b, 0)) / b.l.length)), hd = p.faixa ? (Hc - 22) / 2 : 588 - 22 - 150;
      const card = (b, w, H, cl) => `<div class="cd ${cl}"><h2>${esc(b.cid)} <small>${b.parte}</small></h2>${kpGrafico(b, w, p.pilha || passo(b, H))}</div>`, bs = [p.esq, ...p.dir];
      const nt = !L.length ? "" : `<div class="cd nt"${p.faixa ? ` style="flex:none;height:100px;margin-top:22px;padding:12px 26px"` : ""}>${p.faixa ? "" : "<h2>Notas</h2>"}<ul>${L.map(x => `<li>${x}</li>`).join("")}</ul></div>`;
      S.push(`<section class="kp-sl">${topo(kpTitulo(et, p.esq.cid, porCid[p.esq.cid]), et.desc)}<div class="corpo" ${p.faixa ? `style="height:${Hc}px"` : ""}>${p.pilha ? `<div class="pl">${bs.map(b => card(b, nt ? 736 : 1232, 0, "")).join("")}</div>${nt ? `<div class="dir">${nt}</div>` : ""}` : !nt && !p.dir.length ? card(p.esq, 1232, Hc, "t") : `${card(p.esq, 736, Hc, "g")}<div class="dir">${p.dir.map(b => card(b, 420, hd, "")).join("")}${p.faixa ? "" : nt}</div>`}</div>${p.faixa ? nt : ""}
        <div class="leg">${kpLegenda(bs, pos)}<span>${p.dir.length ? "Cada cidade tem a sua escala" : ""}</span></div></section>`);
    });
  });
  const cd = (db.kpi || {}).cefDias || KP_CEF_DIAS;
  for (let i = 0; i < cef.length; i += 7) S.push(`<section class="kp-sl">${topo("Aprovações na CEF: em que etapa está cada empreendimento", `Prazo médio de cada análise em dias úteis. Posição em ${fmtFull(pos)}.`)}<table><tr><th></th>${KP_CEF.map((x, j) => `<th>${x}<small>${cd[j]} dias úteis</small></th>`).join("")}</tr>${cef.slice(i, i + 7).map(r => `<tr><td class="n">${esc(kpTag(r.e))}<small>${esc(kpNome(r.e))}</small></td>${KP_CEF.map((_, j) => { const c = kpCef(r.e, j), t = [c.p && (c.a ? `Pedido em: ${fmtFull(c.p)}` : `Pedido em ${fmtFull(c.p)}<br>e está em andamento`), c.a && `Atendido em: ${fmtFull(c.a)}`].filter(Boolean).join("<br>");
    return `<td class="c${c.s}">${["não iniciado", "em análise", "✓ aprovado"][c.s]}${t ? `<small>${t}</small>` : ""}</td>`; }).join("")}</tr>`).join("")}</table></section>`);
  return S;
}
function kpAjustar(host) {                            // título e notas compridos: diminui a letra até caber
  host.querySelectorAll(".kp-sl h1").forEach(h => { let z = 31; while (h.scrollWidth > h.clientWidth && z > 18) h.style.fontSize = --z + "px"; });
  host.querySelectorAll(".kp-sl .nt").forEach(n => { let z = 16.5; while (n.scrollHeight > n.clientHeight && z > 10) { z -= .5; n.style.fontSize = z + "px"; } });
}
function kpMontar() {                                 // monta os slides fora da tela, já ajustados
  const h = document.createElement("div"); h.style.cssText = "position:fixed;left:-20000px;top:0;width:1366px";
  h.innerHTML = `<style>${KP_CSS}</style>` + kpSlides().join(""); document.body.appendChild(h); kpAjustar(h);
  const s = [...h.querySelectorAll(".kp-sl")].map(x => x.outerHTML); h.remove(); return s;
}
function kpApresentar() {
  const S = kpMontar(), el = document.createElement("div"); el.className = "kp-apr"; el.id = "kpApr"; el.tabIndex = -1;
  el.innerHTML = `<style>${KP_CSS}</style><div class="kp-palco">${S.join("")}</div><div class="kp-ctl"><button data-p="-1" title="Anterior (←)">‹</button><span></span><button data-p="1" title="Próximo (→)">›</button><button data-p="x" title="Sair (Esc)">✕</button></div>`;
  document.body.appendChild(el);
  const palco = el.querySelector(".kp-palco"), sl = [...palco.children]; let tm, foi = false;
  const ir = i => { kpAprI = Math.max(0, Math.min(sl.length - 1, i)); sl.forEach((x, j) => x.classList.toggle("on", j === kpAprI)); el.querySelector(".kp-ctl span").textContent = `${kpAprI + 1} / ${sl.length}`; };
  const cabe = () => { const z = Math.min(innerWidth / 1366, innerHeight / 768); palco.style.transform = `scale(${z}) translate(-50%, -50%)`; };
  const mexeu = () => { el.classList.add("mexeu"); clearTimeout(tm); tm = setTimeout(() => el.classList.remove("mexeu"), 1800); };
  const sair = () => { document.removeEventListener("keydown", tecla, true); document.removeEventListener("fullscreenchange", fs); removeEventListener("resize", cabe); clearTimeout(tm); el.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const fs = () => { if (document.fullscreenElement) foi = true; else if (foi) sair(); cabe(); };
  const tecla = e => {
    e.stopImmediatePropagation(); const k = e.key;
    if (k === "Escape") sair(); else if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) ir(kpAprI + 1); else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) ir(kpAprI - 1);
    else if (k === "Home") ir(0); else if (k === "End") ir(sl.length - 1); else return;
    e.preventDefault();
  };
  document.addEventListener("keydown", tecla, true); document.addEventListener("fullscreenchange", fs); addEventListener("resize", cabe);
  el.onmousemove = mexeu;
  el.onclick = e => { const b = e.target.closest("[data-p]"); if (b) { if (b.dataset.p === "x") sair(); else ir(kpAprI + +b.dataset.p); } else ir(kpAprI + 1); };
  ir(0); cabe(); mexeu(); if (document.activeElement) document.activeElement.blur();
  if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
}
function kpPdf() {
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>KPI Incorporação - ${kpHoje()}</title><style>@page{size:1366px 768px;margin:0}html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}${KP_CSS}.kp-sl{break-after:page;break-inside:avoid}.kp-sl:last-of-type{break-after:auto}</style></head><body>${kpMontar().join("")}<script>window.onload = () => { window.focus(); window.print(); };<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) { toast("O navegador bloqueou a janela do PDF. Permita pop-ups para este arquivo e tente de novo."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
