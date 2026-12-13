/* ---------- 💰 Financeiro do setor: contratos por etapas, gastos avulsos, fechamento do mês e previsão de 60 dias ---------- */
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function rs(v) { return BRL.format(+v || 0); }
function lerValor(t) {                       // "20.000,00" · "20000" · "R$ 1.234,5" · "1234.56"
  let s = String(t || "").replace(/[^\d,.-]/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{3}(\.|$)/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s); return isNaN(n) ? 0 : Math.round(n * 100) / 100;
}
function valorTxt(v) { return (+v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pctTxt(v) { return (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 }) + "%"; }
const r2 = v => Math.round((+v || 0) * 100) / 100;
const MESES_G = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesTxt = isoD => { const [y, m] = isoD.split("-"); return `${MESES_G[+m - 1]} de ${y}`; };
const mesCurto = isoD => { const [y, m] = isoD.split("-"); return `${MESES_G[+m - 1].slice(0, 3)}/${y.slice(2)}`; };
function finNomeProj(p) { const b = (db.briefings || {})[p]; return (b && brCampo(b, "Nome comercial")) || p || "Sem empreendimento"; }
function finSPE(p) { const b = p && (db.briefings || {})[p]; return ((b && brCampo(b, "Incorporadora (SPE)")) || "").trim() || "N/A"; }
function finContratos() {
  // compatibilidade: contrato antigo (parcelas com data) vira contrato por etapas
  Object.values(db.contratos || {}).forEach(c => {
    if (c.etapas || !c.parcelas) return;
    c.valor = c.total || c.parcelas.reduce((s, p) => s + (+p.valor || 0), 0);
    c.etapas = c.parcelas.map((p, i) => ({ id: "e" + uid() + i, desc: `Parcela ${i + 1}`, pct: null, valor: +p.valor || 0, previsao: p.venc || "",
      lanc: p.pago ? [{ id: "l" + uid() + i, valor: +p.valor || 0, reaj: 0, data: p.pagoEm || p.venc, pago: true, pagoEm: p.pagoEm || p.venc }] : [] }));
    delete c.parcelas; delete c.total;
  });
  return Object.entries(db.contratos || {}).map(([id, c]) => ({ id, ...c }));
}
const etLancado = e => r2((e.lanc || []).reduce((s, l) => s + (+l.valor || 0), 0));
const etSaldo = e => r2((+e.valor || 0) - etLancado(e));
function etPrevisao(c, e) {
  if (e.previsao) return e.previsao;
  if (e.apos && e.apos.de) {
    const a = (c.etapas || []).find(x => x.id === e.apos.de); if (!a) return "";
    const base = a.entregueEm || a.liberadaEm || ((a.lanc || [])[0] || {}).data; if (!base) return "";
    return iso(addDays(new Date(base + "T00:00"), +e.apos.dias || 0));
  }
  return "";
}
function contratoNums(c) {
  const ets = c.etapas || [], lanc = ets.flatMap(e => e.lanc || []);
  const pago = r2(lanc.filter(l => l.pago).reduce((s, l) => s + (+l.valor || 0), 0)), lancado = r2(lanc.reduce((s, l) => s + (+l.valor || 0), 0));
  const reaj = r2(lanc.reduce((s, l) => s + (+l.reaj || 0), 0));
  return { pago, lancado, aPagar: r2(lancado - pago), saldo: r2((+c.valor || 0) - lancado), reaj, pct: c.valor ? pago / c.valor * 100 : 0 };
}
// itens da previsão: pagamentos lançados ainda não pagos, estimativas (saldo de etapas com previsão) e gastos avulsos
function finItens(filtro = "") {
  const out = [];
  finContratos().forEach(c => {
    if (filtro && c.projeto !== filtro) return;
    (c.etapas || []).forEach(e => {
      (e.lanc || []).forEach(l => { if (!l.pago) out.push({ tipo: "lanc", data: l.data || iso(today0()), projeto: c.projeto, quem: c.fornecedor, desc: e.desc, base: +l.valor || 0, reaj: +l.reaj || 0, c, e, l }); });
      const prev = etPrevisao(c, e), sd = etSaldo(e);
      if (prev && sd > 0.004) out.push({ tipo: "estim", data: prev, projeto: c.projeto, quem: c.fornecedor, desc: e.desc, base: sd, reaj: 0, c, e });
    });
  });
  Object.entries(db.avulsos || {}).forEach(([id, a]) => { if (filtro && a.projeto !== filtro) return; if (!a.pago) out.push({ tipo: "av", data: a.data || iso(today0()), projeto: a.projeto, quem: "", desc: a.descricao, base: +a.valor || 0, reaj: 0, id, a }); });
  return out.sort((x, y) => x.data.localeCompare(y.data) || norm(x.projeto || "").localeCompare(norm(y.projeto || "")));
}
function finPrevisao(dias = 60, filtro = "") {
  const hoje = iso(today0()), fim = iso(addDays(today0(), dias)), it = finItens(filtro).filter(x => x.data <= fim);
  return { hoje, fim, vencidos: it.filter(x => x.data < hoje), periodo: it.filter(x => x.data >= hoje) };
}
const tot = l => r2(l.reduce((s, x) => s + x.base + x.reaj, 0));
const TIPO_TXT = { lanc: "a pagar", estim: "estimado", av: "avulso" };

let gFiltro = "";
function renderGastos() {
  const el = document.getElementById("gastos");
  const pv = finPrevisao(60, gFiltro), p30 = pv.periodo.filter(x => x.data <= iso(addDays(today0(), 30)));
  const cs = finContratos().filter(c => !gFiltro || c.projeto === gFiltro)
    .sort((a, b) => norm(a.projeto || "~").localeCompare(norm(b.projeto || "~")) || norm(a.fornecedor || "").localeCompare(norm(b.fornecedor || "")));
  const avs = Object.entries(db.avulsos || {}).map(([id, a]) => ({ id, ...a })).filter(a => !gFiltro || a.projeto === gFiltro).sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  const saldoTot = r2(cs.reduce((s, c) => s + contratoNums(c).saldo, 0));
  const projs = [...new Set([...allProjects().filter(p => tagOpc(p).fin), ...cs.map(c => c.projeto), ...avs.map(a => a.projeto), gFiltro].filter(Boolean))].sort((a, b) => norm(a).localeCompare(norm(b)));
  const tag = p => p ? `<span class="proj" style="--c:${colorOf(p)}">${esc(p)}</span>` : "—";
  const linha = x => `<tr class="${x.data < pv.hoje ? "atr" : ""} ${x.tipo === "estim" ? "est" : ""}">
      <td class="nw">${fmtFull(x.data)}</td><td>${tag(x.projeto)}</td><td>${esc(x.quem ? x.quem + " — " : "")}${esc(x.desc || "")}</td>
      <td class="c"><span class="g-tp ${x.tipo}">${TIPO_TXT[x.tipo]}</span></td>
      <td class="v nw">${rs(x.base)}</td><td class="v nw">${x.reaj ? rs(x.reaj) : "—"}</td><td class="v nw"><b>${rs(x.base + x.reaj)}</b></td>
      <td class="nw">${x.tipo === "estim" ? `<button class="btn mini gLan" data-c="${esc(x.c.id)}" data-e="${esc(x.e.id)}" title="Lançar o pagamento desta etapa">☑ Lançar</button>`
        : `<button class="btn mini gPg" data-k="${x.tipo === "av" ? "av:" + esc(x.id) : `l:${esc(x.c.id)}:${esc(x.e.id)}:${esc(x.l.id)}`}" title="Marcar como pago">✓ Pago</button>`}</td></tr>`;
  let corpo = "";
  if (pv.vencidos.length) corpo += `<tr class="gsub atr"><td colspan="6">⚠ Atrasados (previstos antes de hoje e não pagos)</td><td class="v nw">${rs(tot(pv.vencidos))}</td><td></td></tr>` + pv.vencidos.map(linha).join("");
  let mes = "";
  pv.periodo.forEach(x => { const m = x.data.slice(0, 7); if (m !== mes) { mes = m; corpo += `<tr class="gsub"><td colspan="6">${mesTxt(x.data)}</td><td class="v nw">${rs(tot(pv.periodo.filter(y => y.data.startsWith(m))))}</td><td></td></tr>`; } corpo += linha(x); });
  el.innerHTML = `
    <div class="g-top">
      <h2>💰 Financeiro do setor</h2>
      <select id="gFiltro"><option value="">Todos os empreendimentos</option>${projs.map(p => `<option ${p === gFiltro ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>
      <span class="spacer"></span>
      <button class="btn" id="gNovo">+ Contrato</button><button class="btn" id="gAv">+ Gasto avulso</button>
      <button class="btn primary" id="gFech" title="Marque o que foi entregue e lance os valores a pagar">☑ Fechamento do mês</button>
      <button class="btn" id="gExcel" title="Baixar contratos, etapas, pagamentos e gastos avulsos numa planilha, editar no Excel e importar de volta">🔁 Excel</button>
      <button class="btn" id="gXlsx" title="Planilha mensal para o Financeiro: previsão dos próximos 60 dias">📤 Planilha para o Financeiro</button>
      <button class="btn" id="gPdf">🖨 PDF</button>
    </div>
    <div class="g-cards">
      <div class="g-card ${pv.vencidos.length ? "atr" : ""}"><small>Atrasados</small><b>${rs(tot(pv.vencidos))}</b><span>${pv.vencidos.length} item(ns)</span></div>
      <div class="g-card"><small>Próximos 30 dias</small><b>${rs(tot(p30))}</b><span>${p30.length} item(ns)</span></div>
      <div class="g-card"><small>Próximos 60 dias</small><b>${rs(tot(pv.periodo))}</b><span>até ${fmtFull(pv.fim)}</span></div>
      <div class="g-card"><small>Saldo a executar dos contratos</small><b>${rs(saldoTot)}</b><span>${cs.length} contrato(s)</span></div>
    </div>
    <div class="g-sec"><h3>Previsão de pagamentos — hoje até ${fmtFull(pv.fim)}</h3>
      <div class="g-leg"><span class="g-tp lanc">a pagar</span> valor já lançado · <span class="g-tp estim">estimado</span> saldo de etapa com previsão (ainda não lançado) · <span class="g-tp av">avulso</span> gasto sem contrato</div>
      ${corpo ? `<table class="g-t"><thead><tr><th>Data</th><th>Empreendimento</th><th>Fornecedor — item</th><th class="c">Tipo</th><th class="v">Valor</th><th class="v">Reajuste</th><th class="v">Total</th><th></th></tr></thead>
        <tbody>${corpo}</tbody><tfoot><tr><td colspan="6">Total previsto${pv.vencidos.length ? " (com os atrasados)" : ""}</td><td class="v nw">${rs(tot(pv.periodo) + tot(pv.vencidos))}</td><td></td></tr></tfoot></table>`
        : `<div class="g-vazio">Nada previsto para os próximos 60 dias.${cs.length || avs.length ? "" : " Comece por <b>+ Contrato</b> ou <b>+ Gasto avulso</b>."}</div>`}
    </div>
    <div class="g-sec"><h3>Contratos (${cs.length})</h3>
      ${cs.length ? `<table class="g-t"><thead><tr><th>Empreendimento</th><th>Fornecedor</th><th>Objeto</th><th class="v">Contrato</th><th class="v">Pago</th><th class="v">Lançado a pagar</th><th class="v">Saldo</th><th>Executado</th><th></th></tr></thead><tbody>
        ${cs.map(c => { const n = contratoNums(c);
          return `<tr class="${n.saldo <= 0.004 && n.aPagar <= 0.004 ? "quit" : ""}"><td>${tag(c.projeto)}</td><td>${esc(c.fornecedor || "")}</td><td>${esc(c.descricao || "")}</td>
            <td class="v nw">${rs(c.valor)}</td><td class="v nw">${rs(n.pago)}</td><td class="v nw">${n.aPagar ? rs(n.aPagar) : "—"}</td><td class="v nw">${rs(n.saldo)}</td>
            <td class="nw"><span class="g-bar"><i style="width:${Math.min(100, n.pct)}%"></i></span> ${n.pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</td>
            <td><button class="btn mini gEd" data-c="${esc(c.id)}">✏️ Abrir</button></td></tr>`; }).join("")}
      </tbody></table>` : `<div class="g-vazio">Nenhum contrato cadastrado.</div>`}
    </div>
    <div class="g-sec"><h3>Gastos avulsos (${avs.length})</h3>
      ${avs.length ? `<table class="g-t"><thead><tr><th>Data prevista</th><th>Empreendimento</th><th>Descrição</th><th class="v">Valor</th><th class="c">Situação</th><th></th></tr></thead><tbody>
        ${avs.map(a => `<tr class="${a.pago ? "quit" : ""}"><td class="nw">${a.data ? fmtFull(a.data) : "—"}</td><td>${tag(a.projeto)}</td><td>${esc(a.descricao || "")}</td><td class="v nw">${rs(a.valor)}</td>
          <td class="c">${a.pago ? `✓ pago${a.pagoEm ? " " + br(a.pagoEm) : ""}` : "a pagar"}</td><td><button class="btn mini gAvEd" data-a="${esc(a.id)}">✏️</button></td></tr>`).join("")}
      </tbody></table>` : `<div class="g-vazio">Nenhum gasto avulso. Use para certidões, matrículas, taxas, averbações…</div>`}
    </div>`;
}
document.getElementById("gastos").addEventListener("click", e => {
  const id = e.target.id;
  if (id === "gNovo") return abrirContrato(null);
  if (id === "gAv") return abrirAvulso(null);
  if (id === "gFech") return abrirFechamento();
  if (id === "gXlsx") return exportarFinanceiroXlsx();
  if (id === "gExcel") return abrirFinExcel();
  if (id === "gPdf") return financeiroPdf();
  const ed = e.target.closest(".gEd"); if (ed) return abrirContrato(ed.dataset.c);
  const av = e.target.closest(".gAvEd"); if (av) return abrirAvulso(av.dataset.a);
  const ln = e.target.closest(".gLan"); if (ln) return abrirLancamento(ln.dataset.c, ln.dataset.e, () => renderGastos());
  const pg = e.target.closest(".gPg");
  if (pg) {
    const k = pg.dataset.k.split(":"), hoje = iso(today0());
    let obj, nome;
    if (k[0] === "av") { obj = db.avulsos[k[1]]; nome = obj.descricao; }
    else { const c = db.contratos[k[1]], et = c.etapas.find(x => x.id === k[2]); obj = et.lanc.find(x => x.id === k[3]); nome = `${c.fornecedor} — ${et.desc}`; c.upd = new Date().toISOString(); }
    obj.pago = true; obj.pagoEm = hoje;
    persist({ semDesfazer: true }); renderGastos();
    toast(`Pago: ${nome}.`, "Desfazer", () => { obj.pago = false; delete obj.pagoEm; persist({ semDesfazer: true }); renderGastos(); });
  }
});
document.getElementById("gastos").addEventListener("change", e => { if (e.target.id === "gFiltro") { gFiltro = e.target.value; renderGastos(); } });

// ---- janelas (todas usam o mesmo painel)
function finPainel(html, largo) {
  const b = document.getElementById("ctBody"); b.innerHTML = html; b.classList.toggle("largo", !!largo);
  document.getElementById("ctOv").hidden = false; document.getElementById("ctOv").scrollTop = 0;
}
function finFechar() { document.getElementById("ctOv").hidden = true; ctEd = null; }
document.getElementById("ctOv").addEventListener("mousedown", e => { if (e.target.id === "ctOv") finFechar(); });
const projOpts = sel => [...new Set([...allProjects().filter(p => tagOpc(p).fin), sel].filter(Boolean))].sort((a, b) => norm(a).localeCompare(norm(b))).map(p => `<option ${p === sel ? "selected" : ""}>${esc(p)}</option>`).join("");

// ---- contrato com etapas (condições de pagamento)
let ctEd = null;
function abrirContrato(id) {
  finContratos();
  const c = id ? JSON.parse(JSON.stringify(db.contratos[id])) : { projeto: gFiltro || "", fornecedor: "", descricao: "", valor: 0, obs: "",
    etapas: [{ id: "e" + uid(), desc: "Entrada", pct: 10, valor: 0, previsao: iso(today0()), lanc: [] }] };
  ctEd = { id, c };
  const forn = [...new Set(finContratos().map(x => x.fornecedor).filter(Boolean))].sort();
  finPainel(`<h2>${id ? "✏️ Contrato" : "+ Novo contrato"}</h2>
    <div class="ct-grid">
      <label>Empreendimento<select id="ctProj"><option value="">— sem empreendimento —</option>${projOpts(c.projeto)}</select></label>
      <label>Fornecedor<input id="ctForn" list="ctFornL" value="${esc(c.fornecedor)}" placeholder="Ex.: Kubic Arquitetura"><datalist id="ctFornL">${forn.map(f => `<option value="${esc(f)}">`).join("")}</datalist></label>
      <label class="w2">Objeto do contrato<input id="ctDesc" value="${esc(c.descricao)}" placeholder="Ex.: Projeto arquitetônico legal e executivo"></label>
      <label>Valor do contrato (R$)<input id="ctTotal" value="${c.valor ? valorTxt(c.valor) : ""}" placeholder="200.000,00" inputmode="decimal"></label>
      <label>Reajuste<input id="ctReaj" value="${esc(c.reajuste || "")}" placeholder="Ex.: INCC-DI anual (opcional, só para registro)"></label>
    </div>
    <h3 class="ct-h3">Condições de pagamento (etapas)</h3>
    <div id="ctEtapas"></div>
    <label class="ct-obs">Observações<textarea id="ctObs" rows="2">${esc(c.obs || "")}</textarea></label>
    <div class="row">${id ? `<button class="btn danger" id="ctDel">🗑 Excluir</button>` : ""}<span style="flex:1"></span><button class="btn" id="ctCancel">Cancelar</button><button class="btn primary" id="ctOk">Salvar</button></div>`, true);
  renderEtapas();
  document.getElementById(id ? "ctDesc" : "ctForn").focus();
}
function ctRecalc() {           // valor de cada etapa a partir do % (quando o % está preenchido)
  const c = ctEd.c; (c.etapas || []).forEach(e => { if (e.pct !== null && e.pct !== "" && !isNaN(+e.pct)) e.valor = r2((+c.valor || 0) * (+e.pct) / 100); });
}
function renderEtapas() {
  const c = ctEd.c; ctRecalc();
  const somaV = r2(c.etapas.reduce((s, e) => s + (+e.valor || 0), 0)), somaP = c.valor ? somaV / c.valor * 100 : 0;
  document.getElementById("ctEtapas").innerHTML = `<table class="g-t ct-t"><thead><tr><th>Etapa / condição</th><th class="v" style="width:80px">%</th><th class="v" style="width:120px">Valor (R$)</th><th style="width:250px">Previsão de pagamento</th><th title="Criar uma atividade na agenda para cobrar esta entrega">📅 Agenda</th><th>Lançado / pago</th><th></th></tr></thead><tbody>
    ${c.etapas.map((e, i) => { const modo = e.previsao ? "d" : e.apos ? "a" : "n";
      return `<tr data-i="${i}"><td><input class="eD" value="${esc(e.desc)}" placeholder="Ex.: Entrega do estudo preliminar"></td>
        <td class="v"><input class="eP" value="${e.pct !== null && e.pct !== "" ? String(e.pct).replace(".", ",") : ""}" placeholder="%"></td>
        <td class="v"><input class="eV" value="${valorTxt(e.valor)}" inputmode="decimal"></td>
        <td><select class="eM"><option value="d" ${modo === "d" ? "selected" : ""}>na data</option><option value="a" ${modo === "a" ? "selected" : ""}>dias após a etapa</option><option value="n" ${modo === "n" ? "selected" : ""}>sem data</option></select>
          ${modo === "d" ? `<input type="date" class="eDt" value="${e.previsao || ""}">` : modo === "a" ? `<input class="eDias" type="number" min="0" value="${(e.apos || {}).dias || 30}" style="width:56px"> após <select class="eDe">${c.etapas.filter(x => x.id !== e.id).map(x => `<option value="${x.id}" ${(e.apos || {}).de === x.id ? "selected" : ""}>${esc(x.desc || "(etapa)")}</option>`).join("")}</select>` : ""}</td>
        <td class="ct-ag"><label><input type="checkbox" class="eAg" ${e.agenda ? "checked" : ""}> cobrar</label>
          ${e.agenda && modo !== "d" && !(modo === "a" && etPrevisao(c, e)) && !e.entregueEm ? `<br><input type="date" class="eLb" value="${e.lembrete || ""}" title="Quando quer ser lembrado?">` : ""}
          ${e.entregueEm ? `<span class="ok">✓ entregue ${br(e.entregueEm)}</span>` : ""}</td>
        <td class="ct-l">${(e.lanc || []).map(l => `<div>${rs(l.valor)}${l.reaj ? ` + ${rs(l.reaj)} reaj.` : ""} · ${fmtFull(l.data)} · ${l.pago ? "✓ pago" : "a pagar"} <button class="btn mini lX" data-l="${esc(l.id)}" title="Apagar este lançamento">×</button></div>`).join("") || `<span class="muted">—</span>`}
          ${(e.lanc || []).length ? `<div class="muted">saldo da etapa: ${rs(etSaldo(e))}</div>` : ""}</td>
        <td><button class="btn mini eX" title="Apagar a etapa">×</button></td></tr>`; }).join("")}
    </tbody></table>
    <div class="ct-soma ${c.valor && Math.abs(somaP - 100) > 0.005 ? "dif" : ""}">Soma das etapas: <b>${pctTxt(r2(somaP))}</b> · <b>${rs(somaV)}</b>${c.valor && Math.abs(somaP - 100) > 0.005 ? ` — falta${somaP > 100 ? " retirar" : "m"} ${pctTxt(r2(Math.abs(100 - somaP)))}` : ""} · <button class="btn mini" id="ctAddE">+ etapa</button></div>`;
}
function ctLerCab() {
  const c = ctEd.c, $ = id => document.getElementById(id);
  c.projeto = $("ctProj").value; c.fornecedor = $("ctForn").value.trim(); c.descricao = $("ctDesc").value.trim();
  c.valor = lerValor($("ctTotal").value); c.reajuste = $("ctReaj").value.trim(); c.obs = $("ctObs").value.trim();
}
document.getElementById("ctOv").addEventListener("input", e => {
  if (!ctEd || !ctEd.c || !ctEd.c.etapas) return;
  const tr = e.target.closest("tr[data-i]"); if (!tr) return;
  const et = ctEd.c.etapas[+tr.dataset.i], cl = e.target.classList;
  if (cl.contains("eD")) et.desc = e.target.value;
  if (cl.contains("eP")) { const v = e.target.value.trim(); et.pct = v === "" ? null : +v.replace(",", "."); }
  if (cl.contains("eV")) { et.valor = lerValor(e.target.value); et.pct = null; }
  if (cl.contains("eDt")) et.previsao = e.target.value;
  if (cl.contains("eDias")) et.apos = { ...(et.apos || {}), dias: +e.target.value || 0 };
  if (cl.contains("eLb")) et.lembrete = e.target.value;
});
document.getElementById("ctOv").addEventListener("change", e => {
  if (!ctEd || !ctEd.c || !ctEd.c.etapas) return;
  if (e.target.id === "ctTotal") { ctEd.c.valor = lerValor(e.target.value); e.target.value = ctEd.c.valor ? valorTxt(ctEd.c.valor) : ""; renderEtapas(); return; }
  const tr = e.target.closest("tr[data-i]"); if (!tr) return;
  const et = ctEd.c.etapas[+tr.dataset.i], cl = e.target.classList;
  if (cl.contains("eM")) {
    const m = e.target.value; et.previsao = m === "d" ? (et.previsao || iso(today0())) : "";
    et.apos = m === "a" ? { de: (ctEd.c.etapas[+tr.dataset.i - 1] || ctEd.c.etapas.find(x => x !== et) || {}).id, dias: 30 } : null;
  }
  if (cl.contains("eDe")) et.apos = { ...(et.apos || {}), de: e.target.value };
  if (cl.contains("eAg")) { et.agenda = e.target.checked; renderEtapas(); if (et.agenda) { const lb = document.querySelector(`tr[data-i="${tr.dataset.i}"] .eLb`); if (lb && !lb.value) lb.focus(); } return; }
  if (cl.contains("eP") || cl.contains("eV") || cl.contains("eM") || cl.contains("eDe")) renderEtapas();
});
document.getElementById("ctOv").addEventListener("click", e => {
  const id = e.target.id;
  if (id === "ctCancel") return finFechar();
  if (!ctEd || !ctEd.c) return;
  if (ctEd.c.etapas) {
    if (id === "ctAddE") { const usado = ctEd.c.etapas.reduce((s, x) => s + (+x.pct || 0), 0); ctEd.c.etapas.push({ id: "e" + uid(), desc: "", pct: Math.max(0, r2(100 - usado)) || null, valor: 0, previsao: "", lanc: [] }); renderEtapas(); return; }
    const tr = e.target.closest("tr[data-i]");
    if (tr && e.target.classList.contains("eX")) { const et = ctEd.c.etapas[+tr.dataset.i]; if ((et.lanc || []).length && !confirm("Esta etapa já tem pagamentos lançados. Apagar mesmo assim?")) return; ctEd.c.etapas.splice(+tr.dataset.i, 1); renderEtapas(); return; }
    if (tr && e.target.classList.contains("lX")) { const et = ctEd.c.etapas[+tr.dataset.i]; et.lanc = et.lanc.filter(l => l.id !== e.target.dataset.l); renderEtapas(); return; }
    if (id === "ctDel") { if (!confirm(`Excluir o contrato com ${ctEd.c.fornecedor || "este fornecedor"}, com todas as etapas e pagamentos?`)) return; delete db.contratos[ctEd.id]; db.atividades = db.atividades.filter(a => !(a.fin && a.fin.c === ctEd.id && !a.feita)); persist(); finFechar(); renderGastos(); toast("Contrato excluído."); return; }
    if (id === "ctOk") {
      ctLerCab(); ctRecalc();
      const c = ctEd.c;
      if (!c.fornecedor) { toast("Informe o fornecedor."); document.getElementById("ctForn").focus(); return; }
      c.etapas = c.etapas.filter(x => x.desc.trim() || x.valor || (x.lanc || []).length);
      const semData = c.etapas.find(x => x.agenda && !x.entregueEm && !finDataEtapa(c, x) && !finTarefa(ctEd.id, x.id));
      if (semData) { toast(`📅 "${semData.desc || "etapa"}" não tem data: informe quando quer ser lembrado.`); const lb = document.querySelector(`tr[data-i="${c.etapas.indexOf(semData)}"] .eLb`); if (lb) lb.focus(); return; }
      c.upd = new Date().toISOString(); if (!c.criadoEm) c.criadoEm = c.upd;
      const cid = ctEd.id || "c" + uid();
      db.contratos = db.contratos || {}; db.contratos[cid] = c;
      const nAg = finSincronizarAgenda(cid);
      persist(); finFechar(); renderGastos(); toast(`Contrato salvo.${nAg ? " Agenda atualizada 📅." : ""}`); return;
    }
  }
});

// ---- gasto avulso
function abrirAvulso(id) {
  const a = id ? { ...db.avulsos[id] } : { projeto: gFiltro || "", descricao: "", valor: 0, data: iso(today0()), pago: false };
  ctEd = { avulso: id || null };
  finPainel(`<h2>${id ? "✏️ Gasto avulso" : "+ Gasto avulso"}</h2>
    <div class="ct-grid">
      <label>Empreendimento<select id="avProj"><option value="">— sem empreendimento —</option>${projOpts(a.projeto)}</select></label>
      <label>Valor (R$)<input id="avVal" value="${a.valor ? valorTxt(a.valor) : ""}" placeholder="3.000,00" inputmode="decimal"></label>
      <label class="w2">Descrição<input id="avDesc" value="${esc(a.descricao)}" placeholder="Ex.: Certidões e matrículas"></label>
      <label>Data prevista do pagamento<input id="avData" type="date" value="${a.data || ""}"></label>
      <label class="ckl"><span><input type="checkbox" id="avPago" ${a.pago ? "checked" : ""}> Já foi pago</span></label>
    </div>
    <div class="row">${id ? `<button class="btn danger" id="avDel">🗑 Excluir</button>` : ""}<span style="flex:1"></span><button class="btn" id="avCancel">Cancelar</button><button class="btn primary" id="avOk">Salvar</button></div>`);
  document.getElementById("avDesc").focus();
  document.getElementById("avCancel").onclick = finFechar;
  if (id) document.getElementById("avDel").onclick = () => { if (!confirm("Excluir este gasto?")) return; delete db.avulsos[id]; persist({ semDesfazer: true }); finFechar(); renderGastos(); };
  document.getElementById("avOk").onclick = () => {
    const n = { projeto: document.getElementById("avProj").value, descricao: document.getElementById("avDesc").value.trim(), valor: lerValor(document.getElementById("avVal").value),
      data: document.getElementById("avData").value || iso(today0()), pago: document.getElementById("avPago").checked };
    if (!n.descricao || !n.valor) { toast("Informe a descrição e o valor."); return; }
    if (n.pago) n.pagoEm = (a.pago && a.pagoEm) || iso(today0());
    db.avulsos = db.avulsos || {}; db.avulsos[id || "a" + uid()] = n;
    persist({ semDesfazer: true }); finFechar(); renderGastos(); toast("Gasto salvo.");
  };
}

// ---- lançar o pagamento de uma etapa (valor cheio, parcial em % do contrato ou em R$)
function abrirLancamento(cid, eid, depois) {
  const c = db.contratos[cid], e = c.etapas.find(x => x.id === eid), sd = etSaldo(e);
  ctEd = { lanc: true };
  finPainel(`<h2>☑ Lançar pagamento</h2>
    <div class="vc-sub"><b>${esc(c.fornecedor)}</b> — ${esc(e.desc)} ${c.projeto ? `<span class="proj" style="--c:${colorOf(c.projeto)}">${esc(c.projeto)}</span>` : ""}<br>
      Etapa: ${e.pct != null ? pctTxt(e.pct) + " · " : ""}${rs(e.valor)} · já lançado ${rs(etLancado(e))} · <b>saldo ${rs(sd)}</b></div>
    <div class="ct-grid">
      <label>Valor a pagar — em R$ ou em % do contrato<input id="lnVal" value="${valorTxt(sd)}" placeholder="Ex.: 32.340,00 ou 16,17%"></label>
      <label>Reajuste (R$, opcional)<input id="lnReaj" placeholder="0,00" inputmode="decimal"></label>
      <label>Data prevista do pagamento<input id="lnData" type="date" value="${iso(today0())}"></label>
      <label class="ckl"><span><input type="checkbox" id="lnPago"> Já foi pago</span></label>
    </div>
    <div class="vc-sub" id="lnInfo"></div>
    <div class="row"><span style="flex:1"></span><button class="btn" id="lnCancel">Cancelar</button><button class="btn primary" id="lnOk">Lançar</button></div>`);
  const inp = document.getElementById("lnVal"), info = document.getElementById("lnInfo");
  const ler = () => { const t = inp.value; return /%/.test(t) ? r2((+c.valor || 0) * (lerValor(t)) / 100) : lerValor(t); };
  const mostra = () => { const v = ler(), resto = r2(sd - v); info.innerHTML = `= <b>${rs(v)}</b>${c.valor ? ` (${pctTxt(r2(v / c.valor * 100))} do contrato)` : ""} · ${resto > 0.004 ? `sobra <b>${rs(resto)}</b> pendente nesta etapa` : resto < -0.004 ? `<span style="color:var(--late)">passa do saldo da etapa em ${rs(-resto)}</span>` : "quita a etapa"}`; };
  inp.addEventListener("input", mostra); mostra(); inp.select(); inp.focus();
  document.getElementById("lnCancel").onclick = () => { finFechar(); if (depois) depois(); };
  document.getElementById("lnOk").onclick = () => {
    const v = ler(); if (!v) { toast("Informe o valor."); return; }
    const data = document.getElementById("lnData").value || iso(today0()), pago = document.getElementById("lnPago").checked;
    e.lanc = e.lanc || []; e.lanc.push({ id: "l" + uid(), valor: v, reaj: lerValor(document.getElementById("lnReaj").value), data, pago, ...(pago ? { pagoEm: iso(today0()) } : {}) });
    if (!e.liberadaEm) e.liberadaEm = iso(today0());
    c.upd = new Date().toISOString();
    persist({ semDesfazer: true }); finFechar(); if (depois) depois(); renderGastos();
    toast(`Lançado: ${rs(v)} — ${c.fornecedor} (${e.desc}).`);
  };
}

// ---- fechamento do mês: todas as etapas com saldo, para marcar o que foi entregue
function abrirFechamento() {
  const cs = finContratos().filter(c => !gFiltro || c.projeto === gFiltro), linhas = [];
  cs.forEach(c => (c.etapas || []).forEach(e => { const sd = etSaldo(e); if (sd > 0.004) linhas.push({ c, e, sd, prev: etPrevisao(c, e) }); }));
  linhas.sort((a, b) => norm(a.c.projeto || "~").localeCompare(norm(b.c.projeto || "~")) || norm(a.c.fornecedor || "").localeCompare(norm(b.c.fornecedor || "")));
  ctEd = { fech: true };
  let proj = null;
  finPainel(`<h2>☑ Fechamento do mês</h2>
    <div class="vc-sub">Etapas com saldo a pagar${gFiltro ? " de " + esc(gFiltro) : ""}. Para o que foi entregue, clique em <b>Lançar</b> e informe quanto vai pagar (cheio ou parcial). O que sobrar fica pendente na mesma etapa.</div>
    ${linhas.length ? `<table class="g-t"><thead><tr><th>Fornecedor</th><th>Etapa</th><th class="v">%</th><th class="v">Valor</th><th class="v">Saldo</th><th>Previsão</th><th></th></tr></thead><tbody>
      ${linhas.map(x => { const cab = x.c.projeto !== proj ? (proj = x.c.projeto, `<tr class="gsub"><td colspan="7">${esc(finNomeProj(x.c.projeto))}</td></tr>`) : "";
        return cab + `<tr class="${x.prev && x.prev < iso(today0()) ? "atr" : ""}"><td>${esc(x.c.fornecedor)}</td><td>${esc(x.e.desc)}</td><td class="v">${x.e.pct != null ? pctTxt(x.e.pct) : "—"}</td><td class="v nw">${rs(x.e.valor)}</td><td class="v nw"><b>${rs(x.sd)}</b></td>
          <td class="nw">${x.prev ? fmtFull(x.prev) : x.e.apos ? "após etapa anterior" : "sem data"}</td><td><button class="btn mini primary fLan" data-c="${esc(x.c.id)}" data-e="${esc(x.e.id)}">☑ Lançar</button></td></tr>`; }).join("")}
    </tbody></table>` : `<div class="g-vazio">Nenhuma etapa com saldo a pagar.</div>`}
    <div class="row"><span style="flex:1"></span><button class="btn" id="fcFechar">Fechar</button></div>`, true);
  document.getElementById("fcFechar").onclick = finFechar;
  document.querySelectorAll(".fLan").forEach(b => b.onclick = () => abrirLancamento(b.dataset.c, b.dataset.e, abrirFechamento));
}

// ---- planilha mensal para o Financeiro: formato "Resumo" (Seq · Projeto · Observação · valores) + "Detalhamento"
function finResumo() {
  const pv = finPrevisao(60, ""), itens = [...pv.vencidos, ...pv.periodo];
  const meses = []; for (let d = new Date(today0().getFullYear(), today0().getMonth(), 1); iso(d) <= pv.fim; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) meses.push(iso(d).slice(0, 7));
  // etiquetas gerais (💰 desmarcado) ficam de fora, a não ser que tenham valor previsto: dinheiro nunca some da planilha
  const comValor = new Set(itens.map(x => x.projeto).filter(Boolean));
  const projs = [...new Set([...allProjects().filter(p => tagOpc(p).fin), ...comValor])].sort((a, b) => norm(finNomeProj(a)).localeCompare(norm(finNomeProj(b))));
  const forcados = projs.filter(p => !tagOpc(p).fin);
  if (itens.some(x => !x.projeto)) projs.push("");
  const linhas = projs.map(p => {
    const ip = itens.filter(x => (x.projeto || "") === p);
    const g = new Map(); ip.forEach(x => { const k = x.quem || ""; if (!g.has(k)) g.set(k, new Set()); g.get(k).add(x.desc || ""); });
    const obs = [...g].map(([q, ds]) => q ? `${q} (${[...ds].filter(Boolean).join("; ")})` : [...ds].join(", ")).join(", ") || "N/A";
    const atr = tot(ip.filter(x => x.data < pv.hoje)), porMes = meses.map(m => tot(ip.filter(x => x.data >= pv.hoje && x.data.startsWith(m))));
    return { p, nome: p ? finNomeProj(p) : "Sem empreendimento", spe: finSPE(p), obs, atr, porMes, total: r2(atr + porMes.reduce((s, v) => s + v, 0)) };
  });
  return { pv, itens, meses, linhas, temAtr: pv.vencidos.length > 0, forcados };
}
function exportarFinanceiroXlsx() {
  const { pv, itens, meses, linhas, temAtr, forcados } = finResumo();
  const mkSheet = (rowsXml, cols, merges, freeze) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/><cols>${cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>
<sheetData>${rowsXml}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const W = () => { let r = 0; const rows = [];
    const t = (c, v, st) => `<c r="${COL(c)}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xEsc(v)}</t></is></c>`;
    const n = (c, v, st) => `<c r="${COL(c)}${r}" s="${st}"><v>${(+v || 0).toFixed(2)}</v></c>`;
    const f = (c, fx, v, st) => `<c r="${COL(c)}${r}" s="${st}"><f>${fx}</f><v>${(+v || 0).toFixed(2)}</v></c>`;
    return { get r() { return r; }, row(fn, ht) { r++; rows.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${fn(t, n, f)}</row>`); }, xml: () => rows.join("") }; };
  const per = `${fmtFull(pv.hoje).slice(0, 5)} a ${fmtFull(pv.fim).slice(0, 5)}`;
  // aba Resumo (o formato que o Financeiro já recebe)
  const A = W(), colsVal = [...(temAtr ? ["Atrasados"] : []), ...meses.map(m => mesCurto(m + "-01")), `Total ${per}`];
  const ult = 4 + colsVal.length;      // índice da última coluna (0 = A)
  A.row(t => t(1, "Previsão de gastos — Setor de Incorporação", 1), 24);
  A.row(t => t(1, `Período: ${fmtFull(pv.hoje)} a ${fmtFull(pv.fim)} (próximos 60 dias) · enviado em ${fmtFull(pv.hoje)}`, 2));
  A.row(() => "");
  A.row(t => [t(1, "Seq.", 6), t(2, "Incorporadora (SPE)", 6), t(3, "Projeto", 6), t(4, "Observação", 6), ...colsVal.map((c, j) => t(5 + j, c, 6))].join(""), 20);
  const ini = A.r + 1;
  linhas.forEach((l, i) => A.row((t, n) => [n(1, i + 1, 0).replace(/<v>(\d+)\.00<\/v>/, "<v>$1</v>"), t(2, l.spe, 0), t(3, l.nome, 0), t(4, l.obs, 0), ...(temAtr ? [n(5, l.atr, 8)] : []), ...l.porMes.map((v, j) => n(5 + (temAtr ? 1 : 0) + j, v, 8)), n(ult, l.total, 9)].join("")));
  const fimL = A.r;
  A.row((t, n, f) => [t(4, "TOTAL", 4), ...colsVal.map((_, j) => f(5 + j, `SUM(${COL(5 + j)}${ini}:${COL(5 + j)}${fimL})`, j === colsVal.length - 1 ? linhas.reduce((s, l) => s + l.total, 0) : temAtr && j === 0 ? linhas.reduce((s, l) => s + l.atr, 0) : linhas.reduce((s, l) => s + l.porMes[j - (temAtr ? 1 : 0)], 0), 9))].join(""), 20);
  const sheet1 = mkSheet(A.xml(), [2, 6, 46, 34, 55, ...colsVal.map(() => 17)], [`B1:${COL(ult)}1`, `B2:${COL(ult)}2`], 4);
  // aba Detalhamento
  const B = W();
  B.row(t => t(0, "Detalhamento da previsão", 1), 24);
  B.row(t => ["Data", "Projeto", "Fornecedor", "Item / etapa", "Tipo", "Valor", "Reajuste", "Total"].map((h, j) => t(j, h, 6)).join(""), 20);
  const i2 = B.r + 1;
  itens.forEach(x => B.row((t, n, f) => [t(0, fmtFull(x.data), x.data < pv.hoje ? 10 : 0), t(1, x.projeto ? finNomeProj(x.projeto) : "—", 0), t(2, x.quem || "—", 0), t(3, x.desc || "", 0),
    t(4, x.data < pv.hoje ? "atrasado" : TIPO_TXT[x.tipo], 0), n(5, x.base, 8), n(6, x.reaj, 8), f(7, `F${B.r}+G${B.r}`, x.base + x.reaj, 8)].join("")));
  const f2 = B.r;
  B.row((t, n, f) => [t(4, "TOTAL", 4), f(5, `SUM(F${i2}:F${f2})`, itens.reduce((s, x) => s + x.base, 0), 9), f(6, `SUM(G${i2}:G${f2})`, itens.reduce((s, x) => s + x.reaj, 0), 9), f(7, `SUM(H${i2}:H${f2})`, tot(itens), 9)].join(""), 20);
  const sheet2 = mkSheet(B.xml(), [11, 30, 26, 40, 11, 15, 13, 15], ["A1:H1"], 2);
  const estilos = XLSX_STYLES.replace('<fonts count="5">', () => '<numFmts count="1"><numFmt numFmtId="164" formatCode="_-&quot;R$&quot;\\ * #,##0.00_-;\\-&quot;R$&quot;\\ * #,##0.00_-;_-&quot;R$&quot;\\ * &quot;-&quot;??_-;_-@_-"/></numFmts><fonts count="6">')
    .replace('</fonts>', '<font><sz val="11"/><color rgb="FFB3261E"/><name val="Calibri"/></font></fonts>')
    .replace('<cellXfs count="8">', '<cellXfs count="11">')
    .replace('</cellXfs>', '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/><xf numFmtId="164" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>');
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
  const blob = zipCriar([
    { nome: "[Content_Types].xml", texto: ct },
    { nome: "_rels/.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nome: "xl/workbook.xml", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Resumo" sheetId="1" r:id="rId1"/><sheet name="Detalhamento" sheetId="2" r:id="rId2"/></sheets></workbook>` },
    { nome: "xl/_rels/workbook.xml.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nome: "xl/worksheets/sheet1.xml", texto: sheet1 }, { nome: "xl/worksheets/sheet2.xml", texto: sheet2 }, { nome: "xl/styles.xml", texto: estilos }
  ]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `Previsão de gastos ${per.replace(/\//g, ".")} - Incorporação.xlsx`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Planilha "${a.download}" salva na pasta de Downloads.` + (forcados.length ? ` Atenção: ${forcados.join(", ")} entrou na planilha por ter valor previsto.` : ""));
}
