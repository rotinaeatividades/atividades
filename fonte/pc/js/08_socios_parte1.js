/* ---------- 👥 Sócios: qualificação pronta para copiar (contratos, procurações, requerimentos) ---------- */
function socioCampos(s, l) {
  const g = id => { const j = (s.cids || []).indexOf(id); return j >= 0 ? String(l[j] || "").trim() : ""; };
  return { nome: g("k-nome-completo"), doc: g("k-cpf"), nasc: g("k-nascimento"), nac: g("k-nacionalidade"), civil: g("k-estado-civil"),
    prof: g("k-profissao"), rg: g("k-rg"), end: g("k-endereco"), part: g("k-participacao-cargo"), rep: g("k-representante") };
}
function socioPF(q) {
  const d = q.doc.replace(/\D/g, "");
  if (d.length === 14) return false;
  if (d.length === 11) return true;
  return !/\b(ltda|s\/?a|eireli|me|epp|spe|holding|participa[cç][oõ]es)\b/i.test(q.nome);
}
function mascaraCPF(v) {          // esconde os últimos 7 dígitos: 123.4••.•••-••
  let n = 0; const tot = String(v).replace(/\D/g, "").length;
  return String(v).replace(/\d/g, d => (++n > tot - 7 ? "•" : d));
}
// no PDF: CPF parcial e data de nascimento sem o ano também dentro dos textos do histórico
function protegerPF(t) { return String(t).replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, m => m.replace(/\D/g, "").length === 11 ? mascaraCPF(m) : m).replace(/\b(\d{2}\/\d{2})\/\d{4}\b/g, "$1"); }
function semAno(v) { return String(v).replace(/^(\d{1,2}[\/.-]\d{1,2})[\/.-]\d{2,4}$/, "$1"); }
function qualificacao(s, l) {
  const q = socioCampos(s, l); if (!q.nome) return "";
  if (!socioPF(q)) return [q.nome.toUpperCase(), "pessoa jurídica de direito privado", q.doc && `inscrita no CNPJ sob o nº ${q.doc}`,
    q.end && `com sede em ${q.end}`, q.rep && `neste ato representada por ${q.rep}`].filter(Boolean).join(", ");
  const t = norm(q.civil + " " + q.nac), fem = /\b(casada|solteira|divorciada|viuva|separada|brasileira|convivente)\b/.test(t) ? 1 : /\b(casado|solteiro|divorciado|viuvo|separado|brasileiro)\b/.test(t) ? 0 : 2;
  const o = ["o", "a", "(a)"][fem], or = ["", "a", "(a)"][fem];
  return [q.nome.toUpperCase(), q.nac, q.civil, q.prof, q.nasc && `nascid${o} em ${q.nasc}`, q.rg && `portador${or} da cédula de identidade RG nº ${q.rg}`,
    q.doc && `inscrit${o} no CPF sob o nº ${q.doc}`, q.end && `residente e domiciliad${o} em ${q.end}`].filter(Boolean).join(", ");
}
/* ---------- 👥 Cadastro de sócios (V1.00.40): os mesmos sócios reaproveitados entre os briefings ----------
   O cadastro fica em db.socios ({ id: { nome, doc, nasc, nac, civil, prof, rg, end, rep, upd, variantes? } }).
   Cada briefing continua com a sua cópia dos dados na tabela "Sócios e administradores": PDF, Excel, revisões e celular não mudam.
   A janela 👥 só escolhe os sócios e preenche essa cópia. "Participação / cargo" é de cada empreendimento. */
const SOC_CAMPOS = [["nome", "k-nome-completo", "Nome completo / Razão social"], ["doc", "k-cpf", "CPF / CNPJ"], ["nasc", "k-nascimento", "Nascimento"],
  ["nac", "k-nacionalidade", "Nacionalidade"], ["civil", "k-estado-civil", "Estado civil / regime de bens"], ["prof", "k-profissao", "Profissão"],
  ["rg", "k-rg", "RG / órgão emissor"], ["end", "k-endereco", "Endereço"], ["rep", "k-representante", "Representante (se pessoa jurídica)"]];
function socChave(q) {             // o mesmo sócio em briefings diferentes: pelo CPF/CNPJ (ou, sem ele, pelo nome)
  const d = String(q.doc || "").replace(/\D/g, "");
  if (d.length >= 8) return d;
  const n = norm(q.nome).replace(/[^a-z0-9]+/g, " ").trim();
  return n ? "n:" + n : "";
}
function socDados(q) { const o = {}; SOC_CAMPOS.forEach(([c]) => { o[c] = String(q[c] || "").trim(); }); return o; }
function socPreenchidos(o) { return SOC_CAMPOS.filter(([c]) => String(o[c] || "").trim()).length; }
function socIgual(a, b) { return SOC_CAMPOS.every(([c]) => String(a[c] || "").trim() === String(b[c] || "").trim()); }
function socSecao(b) { return ((b && b.secoes) || []).find(s => s.id === "socios" && s.tipo === "tabela"); }
function socLinhasDe(b) { const s = socSecao(b); return s ? s.linhas.map(l => socioCampos(s, l)).filter(q => q.nome || q.doc) : []; }
function socAcharId(cad, ch, menos) { return ch ? Object.keys(cad).find(id => id !== menos && socChave(cad[id]) === ch) : undefined; }
function socPreencherLinha(s, l, d) { SOC_CAMPOS.forEach(([c, cid]) => { const j = s.cids.indexOf(cid); if (j >= 0) l[j] = d[c] || ""; }); }
let socAvisoInicial = null;
// junta no cadastro os sócios dos briefings que ainda não estão nele (ao abrir, ao salvar e ao importar).
// Na 1ª vez (sem cadastro), se o mesmo sócio estiver com dados diferentes, fica a versão mais completa e as outras vão para conferência.
function socSincronizar() {
  const primeira = !db.socios, cad = db.socios || {}, agora = new Date().toISOString(), de = {};
  let novos = 0;
  const ks = Object.keys(db.briefings || {}).sort((a, b) => String(db.briefings[b].upd || "").localeCompare(String(db.briefings[a].upd || "")));
  ks.forEach(k => socLinhasDe(db.briefings[k]).forEach(q => {
    const ch = socChave(q); if (!ch) return;
    const d = socDados(q), id = socAcharId(cad, ch);
    if (!id) { const nid = "so" + uid(); cad[nid] = { ...d, upd: agora }; de[nid] = [k]; novos++; return; }
    if (!primeira) return;
    const s = cad[id];
    if (socIgual(s, d)) { if (!de[id].includes(k)) de[id].push(k); return; }
    const v = s.variantes || (s.variantes = []), igual = v.find(x => socIgual(x.dados, d));
    if (igual) { if (!igual.de.includes(k)) igual.de.push(k); return; }
    if (socPreenchidos(d) > socPreenchidos(s)) { v.push({ de: de[id], dados: socDados(s) }); Object.assign(s, d); de[id] = [k]; }
    else v.push({ de: [k], dados: d });
  }));
  if (!primeira && !novos) return false;
  db.socios = cad;
  if (primeira && novos) socAvisoInicial = { n: novos, c: Object.values(cad).filter(s => s.variantes && s.variantes.length).length };
  return true;
}
function socAvisar() {
  if (!socAvisoInicial) return;
  const a = socAvisoInicial; socAvisoInicial = null;
  toast(`👥 Cadastro de sócios criado com ${a.n} sócio(s) dos briefings.` + (a.c ? ` ${a.c} estava(m) com dados diferentes entre os briefings: confira no ✏️ Editar → 👥 Escolher sócios.` : ""));
}
// no ✏️ Editar do briefing: lista curta no lugar da tabela larga
let brSocTabela = false;
function socEditarHtml(s) {
  const qs = s.linhas.map(l => socioCampos(s, l)).filter(q => q.nome || q.doc), cad = db.socios || {};
  const conf = qs.some(q => { const id = socAcharId(cad, socChave(q)); return id && ((cad[id].variantes || []).length || !socIgual(cad[id], q)); });
  return `<div class="soc-ed">${qs.length ? qs.map(q => `<div class="soc-lin"><b>${esc(q.nome || "—")}</b><small>${socioPF(q) ? "pessoa física" : "pessoa jurídica"}${q.part ? " · " + esc(q.part) : ""}</small></div>`).join("")
      : `<div class="br-falta">Nenhum sócio escolhido ainda.</div>`}
    <div class="soc-bts"><button class="btn primary" data-a="socpop">👥 Escolher sócios (${qs.length})</button>${conf ? `<span class="soc-conf">⚠ há dados para conferir</span>` : ""}<span class="spacer"></span>
      <button class="btn mini" data-a="soctab" title="Mostra a tabela com todas as colunas, como antes">ver como tabela</button></div></div>`;
}
/* ---- a janela 👥 Escolher sócios ---- */
let socPop = null;      // { cad, sel:[id], part:{id}, extra:{id:{cid:valor}}, doBr:{id:dados do briefing}, cur, busca }
const SOC_PADRAO = new Set(SOC_CAMPOS.map(x => x[1]).concat("k-participacao-cargo"));
function socAbrir() {
  const s = socSecao(brDraft); if (!s) return;
  const cad = JSON.parse(JSON.stringify(db.socios || {})), sel = [], part = {}, extra = {}, doBr = {};
  s.linhas.forEach(l => {
    const q = socioCampos(s, l), ch = socChave(q); if (!ch) return;
    let id = socAcharId(cad, ch);
    if (!id) { id = "so" + uid(); cad[id] = { ...socDados(q), upd: new Date().toISOString() }; }
    if (sel.includes(id)) return;
    sel.push(id); part[id] = q.part;
    if (!socIgual(cad[id], q)) doBr[id] = socDados(q);
    const ex = {}; s.cids.forEach((c, j) => { if (!SOC_PADRAO.has(c) && String(l[j] || "").trim()) ex[c] = l[j]; }); extra[id] = ex;
  });
  socPop = { cad, sel, part, extra, doBr, cur: sel[0] || socOrdem(cad)[0] || null, busca: "", ini: "" };
  socPop.ini = socEstado();
  document.getElementById("socOv").hidden = false;
  socRender();
}
function socEstado() { const P = socPop; return JSON.stringify([P.cad, P.sel, P.part]); }
function socOrdem(cad) { return Object.keys(cad).sort((a, b) => norm(cad[a].nome).localeCompare(norm(cad[b].nome))); }
function socUso(id) {        // em quantos empreendimentos (fora este) o sócio aparece
  const ch = socChave(socPop.cad[id]); if (!ch) return [];
  return Object.keys(db.briefings || {}).filter(k => k !== brSel && socLinhasDe(db.briefings[k]).some(q => socChave(q) === ch));
}
function socDocTxt(d) {
  if (!d.doc) return "sem CPF/CNPJ";
  const n = d.doc.replace(/\D/g, "");
  return n.length === 14 ? "CNPJ " + d.doc : n.length === 11 ? "CPF " + mascaraCPF(d.doc) : d.doc;
}
function socCard(id) {
  const P = socPop, d = P.cad[id], marc = P.sel.includes(id), u = socUso(id).length + (marc ? 1 : 0), i = P.sel.indexOf(id);
  const conf = (d.variantes || []).length || P.doBr[id];
  return `<div class="soc-card ${P.cur === id ? "sel" : ""}" data-id="${id}"><input type="checkbox" data-ck="${id}" ${marc ? "checked" : ""} title="${marc ? "Tirar deste empreendimento" : "Incluir neste empreendimento"}">
    <div class="soc-ci"><b>${esc(d.nome || "(sócio novo, sem nome)")}</b><small>${esc(socDocTxt(d))} · em ${u} projeto${u === 1 ? "" : "s"}</small>
      ${marc && P.part[id] ? `<div class="soc-pt">${esc(P.part[id])}</div>` : ""}${conf ? `<div class="soc-cf">⚠ dados para conferir</div>` : ""}</div>
    ${marc ? `<div class="soc-ord"><button class="btn mini" data-up="${id}" ${i === 0 ? "disabled" : ""} title="Subir (ordem no briefing e no PDF)">↑</button><button class="btn mini" data-down="${id}" ${i === P.sel.length - 1 ? "disabled" : ""} title="Descer">↓</button></div>` : ""}</div>`;
}
function socListaHtml() {
  const P = socPop, b = norm(P.busca).trim(), bd = P.busca.replace(/\D/g, "");
  const ok = id => !b || norm(P.cad[id].nome).includes(b) || (bd.length >= 3 && P.cad[id].doc.replace(/\D/g, "").includes(bd));
  const no = P.sel.filter(ok), outros = socOrdem(P.cad).filter(id => !P.sel.includes(id) && ok(id));
  return `<div class="soc-gt">Neste empreendimento (${P.sel.length})</div>${no.map(socCard).join("") || `<div class="br-falta soc-vz">${b ? "Nenhum com esse nome." : "Marque os sócios abaixo ou cadastre um novo."}</div>`}
    <div class="soc-gt">Outros sócios cadastrados (${outros.length})</div>${outros.map(socCard).join("") || `<div class="br-falta soc-vz">—</div>`}`;
}
function socDifTxt(a, b) {
  return SOC_CAMPOS.filter(([c]) => String(a[c] || "").trim() !== String(b[c] || "").trim())
    .map(([c, , r]) => `<div><i>${esc(r)}:</i> ${b[c] ? esc(b[c]) : `<span class="br-falta">vazio</span>`}</div>`).join("");
}
function socFichaHtml() {
  const P = socPop, id = P.cur, d = id && P.cad[id];
  if (!d) return `<div class="br-falta soc-vz">Escolha um sócio na lista ou clique em ➕ Cadastrar sócio novo.</div>`;
  const marc = P.sel.includes(id), uso = socUso(id), q = { ...d, part: "" }, dup = socAcharId(P.cad, socChave(d), id);
  const f = (c, alto) => { const r = SOC_CAMPOS.find(x => x[0] === c)[2]; return `<label class="soc-r">${esc(r.replace(" (se pessoa jurídica)", " (se PJ)"))}</label>${alto
    ? `<textarea class="soc-in" data-f="${c}" rows="1">${esc(d[c] || "")}</textarea>` : `<input class="soc-in" data-f="${c}" value="${esc(d[c] || "")}">`}`; };
  const alts = [...(d.variantes || []).map((v, i) => ({ t: `versão de ${v.de.join(", ")}`, dados: v.dados, a: `data-var="${i}"` })),
    ...(P.doBr[id] ? [{ t: `como está hoje neste briefing (${brSel})`, dados: P.doBr[id], a: `data-varbr="1"` }] : [])];
  return `<h3 class="soc-nm">${esc(d.nome || "Sócio novo")}</h3>
    <div class="soc-sub">${socioPF(q) ? "pessoa física" : "pessoa jurídica"} · ${uso.length ? `também em ${uso.length} outro(s): ${esc(uso.join(", "))}` : "não aparece em outros briefings"}${d.upd ? ` · atualizado em ${fmtFull(iso(new Date(d.upd)))}` : ""}</div>
    ${dup ? `<div class="soc-aviso">⚠ Já existe no cadastro um sócio com este ${d.doc.replace(/\D/g, "").length >= 8 ? "CPF/CNPJ" : "nome"}: <b>${esc(P.cad[dup].nome)}</b>. <button class="btn mini" data-usar="${dup}">Usar o que já existe</button></div>` : ""}
    ${alts.length ? `<div class="soc-aviso"><b>⚠ Dados diferentes para conferir.</b> O cadastro mostra a versão abaixo no formulário. Diferenças:${alts.map(x => `<div class="soc-alt"><div class="soc-alt-t">${esc(x.t)} <button class="btn mini" ${x.a}>Usar esta</button></div>${socDifTxt(d, x.dados)}</div>`).join("")}
      <button class="btn mini" data-manter="1">Manter a do formulário</button></div>` : ""}
    <div class="soc-g">${f("nome")}${f("doc")}${f("nasc")}${f("nac")}${f("civil", 1)}${f("prof")}${f("rg")}${f("end", 1)}${f("rep", 1)}</div>
    <div class="soc-nota">✎ Alterar aqui muda o cadastro. Ao aplicar, o app pergunta se quer levar a correção para os outros briefings em que ele aparece.</div>
    ${marc ? `<div class="soc-bl"><div class="soc-blt">Só neste empreendimento (${esc(brSel)})</div><div class="soc-g"><label class="soc-r">Participação / cargo</label><textarea class="soc-in" data-part="1" rows="1">${esc(P.part[id] || "")}</textarea></div></div>`
      : `<div class="soc-bl"><button class="btn" data-ck2="${id}">☑ Incluir neste empreendimento</button></div>`}
    <div class="soc-acoes"><button class="btn mini cp" data-copy="${esc(qualificacao({ cids: SOC_CAMPOS.map(x => x[1]) }, SOC_CAMPOS.map(x => d[x[0]])))}">📋 Copiar qualificação</button>
      ${!uso.length && !marc ? `<button class="btn mini danger" data-del="${id}">🗑 Tirar do cadastro</button>` : ""}</div>`;
}
function socRender(soLista) {
  const P = socPop, m = document.getElementById("socModal");
  if (soLista) { const l = m.querySelector(".soc-lista"), y = l.scrollTop; l.innerHTML = socListaHtml(); l.scrollTop = y; return; }
  const y1 = m.querySelector(".soc-lista") ? m.querySelector(".soc-lista").scrollTop : 0;
  m.innerHTML = `<div class="soc-h"><span class="proj" style="--c:${colorOf(brSel)}">${esc(brSel)}</span><h2>👥 Sócios de ${esc(brCampo(brDraft, "Nome comercial") || brSel)}</h2><span class="spacer"></span><button class="dm-x" data-x="1" title="Fechar (Esc)">✕</button></div>
    <div class="soc-b"><div class="soc-esq"><input class="soc-busca" placeholder="🔎 Buscar pelo nome ou CPF/CNPJ…" value="${esc(P.busca)}"><div class="soc-lista">${socListaHtml()}</div>
      <button class="btn" data-novo="1">➕ Cadastrar sócio novo</button></div>
      <div class="soc-dir">${socFichaHtml()}</div></div>
    <div class="soc-f"><span class="soc-info">${P.sel.length} marcado(s) · a ordem da lista (↑↓) é a ordem no briefing e no PDF · o briefing só é gravado quando você clicar em Salvar</span><span class="spacer"></span>
      <button class="btn" data-x="1">Cancelar</button><button class="btn primary" data-aplicar="1">Aplicar ao briefing</button></div>`;
  m.querySelector(".soc-lista").scrollTop = y1;
  m.querySelectorAll("textarea").forEach(autoGrow);
}
function socFechar(forcar) {
  if (!socPop) return;
  if (!forcar && socEstado() !== socPop.ini && !confirm("Descartar as alterações feitas nesta janela de sócios?")) return;
  socPop = null; document.getElementById("socOv").hidden = true;
}
function socAplicar() {
  const P = socPop, s = socSecao(brDraft); if (!s) return;
  const vazio = id => !String(P.cad[id].nome || "").trim() && !String(P.cad[id].doc || "").trim();
  if (P.sel.some(id => !vazio(id) && !String(P.cad[id].nome || "").trim())) { toast("Falta o nome de um sócio marcado."); return; }
  const chs = P.sel.filter(id => !vazio(id)).map(id => socChave(P.cad[id]));
  if (new Set(chs).size !== chs.length) { toast("Há dois sócios marcados com o mesmo CPF/CNPJ (ou nome). Use “Usar o que já existe”."); return; }
  Object.keys(P.cad).forEach(id => { if (vazio(id)) { delete P.cad[id]; P.sel = P.sel.filter(x => x !== id); } });
  const antes = db.socios || {}, agora = new Date().toISOString();
  const mudados = Object.keys(P.cad).filter(id => antes[id] && !socIgual(antes[id], P.cad[id]));
  Object.keys(P.cad).forEach(id => { if (!antes[id] || !socIgual(antes[id], P.cad[id])) P.cad[id].upd = agora; });
  // levar a correção para os outros briefings (só se você quiser)
  const outros = [];
  mudados.forEach(id => {
    const chs2 = [socChave(antes[id]), socChave(P.cad[id])];
    Object.keys(db.briefings || {}).filter(k => k !== brSel).forEach(k => {
      const sx = socSecao(db.briefings[k]); if (!sx) return;
      sx.linhas.forEach((l, li) => { const q = socioCampos(sx, l); if (chs2.includes(socChave(q)) && !socIgual(q, P.cad[id])) outros.push({ k, li, id }); });
    });
  });
  let nOut = 0;
  if (outros.length) {
    const ks = [...new Set(outros.map(o => o.k))], nomes = [...new Set(outros.map(o => P.cad[o.id].nome))];
    if (confirm(`Você corrigiu os dados de ${nomes.join(", ")}.\n\nLevar a correção também para ${ks.length === 1 ? "o briefing" : "os briefings"}: ${ks.join(", ")}?\n\nOK = levar para ${ks.length === 1 ? "ele" : "eles"} também\nCancelar = mudar só o cadastro e este briefing`)) {
      outros.forEach(o => { const b = db.briefings[o.k], sx = socSecao(b); socPreencherLinha(sx, sx.linhas[o.li], P.cad[o.id]); b.upd = agora; });
      nOut = ks.length;
    }
  }
  // este briefing (rascunho): uma linha por sócio marcado, na ordem escolhida
  const jp = s.cids.indexOf("k-participacao-cargo");
  s.linhas = P.sel.map(id => {
    const l = s.cids.map(() => ""); socPreencherLinha(s, l, P.cad[id]);
    if (jp >= 0) l[jp] = String(P.part[id] || "").trim();
    Object.entries(P.extra[id] || {}).forEach(([c, v]) => { const j = s.cids.indexOf(c); if (j >= 0) l[j] = v; });
    return l;
  });
  if (!s.linhas.length) s.linhas = [s.cids.map(() => "")];
  db.socios = P.cad;
  socPop = null; document.getElementById("socOv").hidden = true;
  persist({ semDesfazer: true });
  const y = document.getElementById("brMain").scrollTop; renderBr(); document.getElementById("brMain").scrollTop = y;
  toast(`👥 ${P.sel.length} sócio(s) no briefing. Clique em Salvar para gravar o briefing.` + (nOut ? ` A correção foi levada para ${nOut} outro(s) briefing(s).` : ""));
}
document.getElementById("socModal").addEventListener("click", e => {
  const P = socPop; if (!P) return;
  const t = e.target, at = n => { const el = t.closest(`[${n}]`); return el ? el.getAttribute(n) : null; };
  let v;
  if (t.closest(".cp")) { const c = t.closest(".cp"); copyText(c.dataset.copy); toast("Qualificação copiada."); return; }
  if (at("data-x")) return socFechar();
  if (at("data-aplicar")) return socAplicar();
  if ((v = at("data-ck"))) { const i = P.sel.indexOf(v); if (i >= 0) P.sel.splice(i, 1); else P.sel.push(v); P.cur = v; return socRender(); }
  if ((v = at("data-ck2"))) { if (!P.sel.includes(v)) P.sel.push(v); return socRender(); }
  if ((v = at("data-up")) || (v = at("data-down"))) { const i = P.sel.indexOf(v), j = at("data-up") ? i - 1 : i + 1; if (j >= 0 && j < P.sel.length) [P.sel[i], P.sel[j]] = [P.sel[j], P.sel[i]]; return socRender(true); }
  if (at("data-novo")) { const id = "so" + uid(); P.cad[id] = { ...socDados({}), upd: "" }; P.sel.push(id); P.cur = id; P.busca = ""; socRender(); document.querySelector('#socModal .soc-in[data-f="nome"]').focus(); return; }
  if ((v = at("data-usar"))) { const velho = P.cur, i = P.sel.indexOf(velho);
    if (i >= 0) { if (P.sel.includes(v)) P.sel.splice(i, 1); else P.sel[i] = v; P.part[v] = P.part[v] || P.part[velho]; }
    if (!(db.socios || {})[velho]) delete P.cad[velho];          // era um sócio novo digitado agora: some
    P.cur = v; return socRender(); }
  if ((v = at("data-var")) !== null) { const d = P.cad[P.cur], x = d.variantes.splice(+v, 1)[0]; Object.assign(d, x.dados);
    if (!d.variantes.length) delete d.variantes; if (P.doBr[P.cur] && socIgual(d, P.doBr[P.cur])) delete P.doBr[P.cur]; return socRender(); }
  if (at("data-varbr")) { Object.assign(P.cad[P.cur], P.doBr[P.cur]); delete P.doBr[P.cur]; delete P.cad[P.cur].variantes; return socRender(); }
  if (at("data-manter")) { delete P.cad[P.cur].variantes; delete P.doBr[P.cur]; return socRender(); }
  if ((v = at("data-del"))) { if (!confirm(`Tirar ${P.cad[v].nome || "este sócio"} do cadastro? (Ele não está em nenhum briefing.)`)) return; delete P.cad[v]; P.cur = P.sel[0] || socOrdem(P.cad)[0] || null; return socRender(); }
  const card = t.closest(".soc-card"); if (card && !t.closest("input,button")) { P.cur = card.dataset.id; return socRender(); }
});
document.getElementById("socModal").addEventListener("input", e => {
  const P = socPop, el = e.target; if (!P) return;
  if (el.classList.contains("soc-busca")) { P.busca = el.value; return socRender(true); }
  if (!P.cur) return;
  if (el.dataset.f) { P.cad[P.cur][el.dataset.f] = el.value; if (el.dataset.f === "nome") document.querySelector("#socModal .soc-nm").textContent = el.value || "Sócio novo"; }
  else if (el.dataset.part) P.part[P.cur] = el.value;
  if (el.tagName === "TEXTAREA") autoGrow(el);
  socRender(true);
});
document.getElementById("socModal").addEventListener("change", e => {    // ao sair do campo CPF/CNPJ ou nome: confere se já existe
  if (socPop && socPop.cur && (e.target.dataset.f === "doc" || e.target.dataset.f === "nome") && socAcharId(socPop.cad, socChave(socPop.cad[socPop.cur]), socPop.cur)) { const y = document.querySelector("#socModal .soc-dir").scrollTop; socRender(); document.querySelector("#socModal .soc-dir").scrollTop = y; }
});
document.getElementById("socOv").addEventListener("mousedown", e => { if (e.target.id === "socOv") socFechar(); });
