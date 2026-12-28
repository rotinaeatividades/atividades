/* ---------- 📐 Cliques e edições (um só ouvinte para a janela inteira) ---------- */
function mdMem() { return mdGarantir(db.memoriais[mdSel]); }
function mdMover(lista, i, d) { const j = i + d; if (j < 0 || j >= lista.length) return false; [lista[i], lista[j]] = [lista[j], lista[i]]; return true; }
function mdAbrirItem(ambId, itId) {
  const m = mdMem(), a = m.ambientes.find(x => x.id === ambId); if (!a) return;
  const it = itId ? a.itens.find(x => x.id === itId) : null;
  mdItem = { ambId, itId, d: it ? { item: it.item, lib: it.lib || "", texto: mdTexto(it), curto: it.lib ? (mdBib().acab[it.lib] || {}).curto || "" : it.curto || "", docs: { ...(it.docs || {}) } } : { item: "Piso", lib: "", texto: "", curto: "", docs: {} }, perguntar: false };
  document.getElementById("mdItOv").hidden = false;
  renderMdItem();
}
function mdFecharItem() { mdItem = null; document.getElementById("mdItOv").hidden = true; }
function renderMdItem() {
  const p = mdItem, d = p.d, bib = mdBib(), m = mdMem(), a = m.ambientes.find(x => x.id === p.ambId);
  const opcoes = Object.keys(bib.acab).filter(c => norm(bib.acab[c].item) === norm(d.item) || c === d.lib).sort();
  const lib = d.lib && bib.acab[d.lib], uso = d.lib ? mdUso(d.lib) : null;
  document.getElementById("mdItBody").innerHTML = `<h2>✏️ ${esc(mdAmbNome(a))} · ${esc(d.item || "Novo item")}</h2>
    <div class="md-muted" style="margin-bottom:10px">${esc(mdSel)} · ${esc(a.grupo || "")}</div>
    <label class="md-lbl">Item<input id="mdItItem" list="mdItList" value="${esc(d.item)}"><datalist id="mdItList">${MD_ITENS.map(x => `<option value="${x}">`).join("")}</datalist></label>
    <div class="md-lbl">De onde vem o texto
      <label class="md-op"><input type="radio" name="mdOrig" value="lib" ${d.lib ? "checked" : ""}> Da 📚 biblioteca:
        <select id="mdItLib"><option value="">— escolha —</option>${opcoes.map(c => `<option value="${esc(c)}" ${c === d.lib ? "selected" : ""}>${esc(c)} · ${esc(String(bib.acab[c].texto).slice(0, 70))}</option>`).join("")}</select>
        ${lib ? `<span class="md-chip">usado em ${uso.amb} ambiente(s) · ${uso.emp} empreendimento(s)</span>` : ""}</label>
      <label class="md-op"><input type="radio" name="mdOrig" value="prop" ${d.lib ? "" : "checked"}> Texto próprio só deste ambiente</label></div>
    <label class="md-lbl">Texto completo (construtora e Caixa)<textarea id="mdItTexto" rows="3">${esc(d.texto)}</textarea></label>
    <label class="md-lbl">Texto curto para o comercial (opcional · vazio = usa o completo)<textarea id="mdItCurto" rows="1">${esc(d.curto)}</textarea></label>
    ${d.lib ? "" : `<label class="md-op"><input type="checkbox" id="mdItGuardar"> Guardar este texto na 📚 biblioteca (para usar em outros ambientes e empreendimentos)</label>`}
    <div class="md-lbl">Aparece em ${MD_DOCS.map(([k, t]) => `<label class="md-chip"><input type="checkbox" data-itdoc="${k}" ${d.docs[k] !== false ? "checked" : ""}> ${t}</label>`).join("")}</div>
    ${p.perguntar ? `<div class="md-av md-pergunta">Você mudou um texto da 📚 biblioteca (<b>${esc(d.lib)}</b>, usado em ${uso.amb} ambiente(s) de ${uso.emp} empreendimento(s)). Aplicar onde?
        <div class="row"><button class="btn" data-ia="soaqui">Só neste ambiente</button><button class="btn primary" data-ia="todos">Em todos os ${uso.amb} que usam ${esc(d.lib)}</button></div></div>` : ""}
    <div class="row">${p.itId ? `<button class="btn danger" data-ia="apagar">🗑 Apagar item</button>` : ""}<span style="flex:1"></span><button class="btn" data-ia="cancelar">Cancelar</button>${p.perguntar ? "" : `<button class="btn primary" data-ia="salvar">Salvar</button>`}</div>`;
  document.querySelectorAll("#mdItBody textarea").forEach(autoGrow);
}
function mdLerItemForm() {
  const d = mdItem.d, g = id => document.getElementById(id);
  d.item = g("mdItItem").value.trim() || "Item";
  const orig = (document.querySelector('input[name="mdOrig"]:checked') || {}).value;
  d.texto = g("mdItTexto").value; d.curto = g("mdItCurto").value;
  if (orig === "prop") d.lib = "";
  d.guardar = !!(g("mdItGuardar") || {}).checked;
  document.querySelectorAll("[data-itdoc]").forEach(c => { d.docs[c.dataset.itdoc] = c.checked; });
}
function mdSalvarItem(modo) {
  const p = mdItem, d = p.d, m = mdMem(), a = m.ambientes.find(x => x.id === p.ambId), bib = mdBib();
  if (!modo) mdLerItemForm();
  const docs = {}; MD_DOCS.forEach(([k]) => { if (d.docs[k] === false) docs[k] = false; });
  const lib = d.lib && bib.acab[d.lib];
  if (lib && !modo && (d.texto !== lib.texto || d.curto !== (lib.curto || "")) && mdUso(d.lib).amb > (p.itId && (a.itens.find(x => x.id === p.itId) || {}).lib === d.lib ? 1 : 0)) { p.perguntar = true; renderMdItem(); return; }
  const novo = { id: p.itId || uid(), item: d.item, docs };
  if (lib && modo !== "soaqui") { novo.lib = d.lib; if (d.texto !== lib.texto || d.curto !== (lib.curto || "")) { lib.texto = d.texto; lib.curto = d.curto; } }
  else if (d.guardar && String(d.texto).trim()) { const c = mdNovoCodigo(d.item); bib.acab[c] = { item: d.item, texto: d.texto, curto: d.curto }; novo.lib = c; toast(`📚 Guardado na biblioteca como ${c}.`); }
  else { novo.texto = d.texto; novo.curto = d.curto; }
  if (!Object.keys(docs).length) delete novo.docs;
  const i = a.itens.findIndex(x => x.id === novo.id);
  if (i >= 0) a.itens[i] = novo; else a.itens.push(novo);
  mdFecharItem(); mdSalvar(mdSel);
}
function mdEmitirRevisao() {
  const m = mdMem(), n = m.rev == null ? 0 : m.rev + 1;
  if (m.rev != null && !mdMinuta(m)) { toast("Nada mudou desde a última revisão."); return; }
  const antes = m.revBase ? JSON.parse(m.revBase) : null, agora = JSON.parse(mdConteudo(m)), sug = [];
  if (antes) {
    const nomes = l => new Map((l || []).map(a => [a.g + "|" + a.s + "|" + a.n, a]));
    const A = nomes(antes[4]), D = nomes(agora[4]);
    D.forEach((a, k) => { if (!A.has(k)) sug.push(`Incluído o ambiente ${a.n}`); else if (JSON.stringify(A.get(k)) !== JSON.stringify(a)) sug.push(`Alterados os acabamentos de ${a.n}`); });
    A.forEach((a, k) => { if (!D.has(k)) sug.push(`Excluído o ambiente ${a.n}`); });
    const caps = l => new Map((l || []).filter(e => e.tipo === "cap").map(e => [e.id, e]));
    const CA = caps(antes[5]), CD = caps(agora[5]);
    CD.forEach((e, id) => { if (!CA.has(id)) sug.push(`Incluído o capítulo ${e.titulo}`); else if (JSON.stringify(CA.get(id)) !== JSON.stringify(e)) sug.push(`Alterado o capítulo ${e.titulo}`); });
    [[6, "pontos elétricos"], [7, "exclusões"], [8, "informações relevantes"], [9, "memorial Caixa"], [10, "infraestrutura"], [11, "marcas"], [1, "dados gerais"]].forEach(([i, t]) => { if (JSON.stringify(antes[i]) !== JSON.stringify(agora[i])) sug.push(`Alterados: ${t}`); });
  }
  const resumo = prompt(`${n === 0 ? "Primeira emissão – Revisão 00" : "Revisão " + rev2(n)} do memorial de ${mdSel}.\n\nDescreva as alterações (vai para o histórico de revisões no fim do memorial da construtora):`, n === 0 ? "Primeira emissão" : sug.slice(0, 12).join("; ") || "");
  if (resumo == null) return;
  m.rev = n; m.revisoes.push({ n, data: iso(today0()), resumo: resumo.trim() });
  m.revBase = mdConteudo(m);
  mdSalvar(mdSel);
  toast(n === 0 ? "📄 Primeira emissão – Revisão 00 registrada. Os documentos saem sem a marca MINUTA." : `🔁 Revisão ${rev2(n)} registrada.`);
}
function mdLigarEventos() {
  const ov = document.getElementById("mdOv"), fileIn = document.getElementById("mdFile");
  fileIn.addEventListener("change", () => { const f = fileIn.files[0]; fileIn.value = ""; if (f) mdImportarArquivo(f, mdSel); });
  ov.addEventListener("mousedown", e => { if (e.target === ov) fecharMemorial(); });
  ov.addEventListener("click", e => {
    const t = e.target.closest("[data-mtag],[data-k],[data-amb],[data-a],[data-aba],[data-g],[data-bibaba],#mdFechar,.md-it");
    if (!t) { const menu = document.getElementById("mdMenu"); if (menu && !e.target.closest(".md-menu-w")) menu.hidden = true; return; }
    if (t.id === "mdFechar") return fecharMemorial();
    if (t.dataset.mtag) return mdAbrirMarca(t.dataset.mtag);
    if (t.dataset.k) { mdSel = t.dataset.k; mdImport = null; mdAmb = null; mdVoltar = null; return renderMd(); }
    if (t.dataset.aba) { mdAba = t.dataset.aba; return renderMd(); }
    if (t.dataset.bibaba) { mdBibAba = t.dataset.bibaba; return renderMd(); }
    if (t.dataset.g) { document.getElementById("mdMenu").hidden = true; return mdGerar(mdSel, t.dataset.g); }
    if (t.dataset.amb && !t.dataset.a) { mdAmb = t.dataset.amb; mdAba = "amb"; renderMd(); const c = document.querySelector(".md-ambcard"); if (c) c.scrollIntoView({ block: "nearest" }); return; }
    if (t.classList.contains("md-it") && !e.target.closest("button")) return mdAbrirItem(mdAmb, t.dataset.it);
    const a = t.dataset.a, i = +t.dataset.i;
    if (!a) return;
    const m = mdSel !== "__bib" && (db.memoriais || {})[mdSel] ? mdMem() : null, bib = mdBib();
    const amb = m && m.ambientes.find(x => x.id === mdAmb);
    switch (a) {
      case "importar": return fileIn.click();
      case "juntaremp": return abrirJuntarEmp(mdSel !== "__bib" ? mdSel : "");
      case "criar": db.memoriais = db.memoriais || {}; db.memoriais[mdSel] = mdNovo(mdSel); mdAba = "dados"; return mdSalvar(mdSel);
      case "copiar": { const de = document.getElementById("mdCopiarDe").value, x = JSON.parse(JSON.stringify(db.memoriais[de]));
        Object.assign(x, { criado: new Date().toISOString(), rev: null, revisoes: [], revBase: null, cab: mdCabDoBriefing(mdSel), dados: mdDadosDoBriefing(mdSel) });
        delete x.naoAplica;                       // "Não se aplica" é de cada empreendimento
        x.caixa.ident = mdIdentDoBriefing(mdSel); x.ambientes.forEach(am => { am.id = uid(); am.itens.forEach(it => { it.id = uid(); }); });
        db.memoriais[mdSel] = x; mdAba = "amb"; mdAmb = null; toast(`📋 Copiado de ${de}. Confira os dados gerais (vieram do briefing de ${mdSel}).`); return mdSalvar(mdSel); }
      case "desfazer": return mdDesfazer();
      case "emitir": return mdEmitirRevisao();
      case "gerarmenu": { const mm = document.getElementById("mdMenu"); mm.hidden = !mm.hidden; return; }
      case "impcancelar": mdImport = null; return renderMd();
      case "impgravar": return mdAplicarImport();
      // ambientes
      case "novoamb": { if (!m) return; const nome = prompt("Nome do novo ambiente:", ""); if (!nome || !nome.trim()) return;
        const ref = amb || m.ambientes[m.ambientes.length - 1], novo = { id: uid(), grupo: ref ? ref.grupo : MD_GRUPOS[0], sub: ref ? ref.sub || "" : "", nome: nome.trim(), itens: [] };
        const pos = ref ? m.ambientes.indexOf(ref) + 1 : m.ambientes.length; m.ambientes.splice(pos, 0, novo); mdAmb = novo.id; mdAba = "amb"; return mdSalvar(mdSel); }
      case "ambprev": case "ambnext": { const k = m.ambientes.indexOf(amb) + (a === "ambprev" ? -1 : 1); if (m.ambientes[k]) { mdAmb = m.ambientes[k].id; renderMd(); } return; }
      case "pmais": case "pmenos": {        // ▲▼ nos pontos: soma/tira 1, nunca abaixo de 0 ("–" ou vazio = 0)
        const li = +t.dataset.pl, j = +t.dataset.j, v = String(m.pontos.linhas[li][j] || "").trim();
        const x = v.match(/^(\d+)(.*)$/); if (!x && v && !/^[-–—]$/.test(v)) { toast("Este campo tem texto; mude o número digitando."); return; }
        const n = Math.max(0, (x ? +x[1] : 0) + (a === "pmais" ? 1 : -1));
        m.pontos.linhas[li][j] = n + (x ? x[2] : ""); return mdSalvar(mdSel); }
      case "ambup": case "ambdown": { const k = m.ambientes.indexOf(amb); if (mdMover(m.ambientes, k, a === "ambup" ? -1 : 1)) mdSalvar(mdSel); return; }
      case "ambdup": { const c = JSON.parse(JSON.stringify(amb)); c.id = uid(); c.nome += " (cópia)"; c.itens.forEach(it => { it.id = uid(); }); m.ambientes.splice(m.ambientes.indexOf(amb) + 1, 0, c); mdAmb = c.id; return mdSalvar(mdSel); }
      case "ambdel": if (!confirm(`Apagar o ambiente "${mdAmbNome(amb)}" e os ${amb.itens.length} item(ns) dele?`)) return; m.ambientes = m.ambientes.filter(x => x !== amb); mdAmb = null; return mdSalvar(mdSel);
      case "novoit": return mdAbrirItem(mdAmb, null);
      case "itup": case "itdown": if (mdMover(amb.itens, i, a === "itup" ? -1 : 1)) mdSalvar(mdSel); return;
      // dados
      case "adddado": m.dados.push({ r: "", v: "" }); return mdSalvar(mdSel);
      case "deldado": m.dados.splice(i, 1); return mdSalvar(mdSel);
      case "dobriefing": if (!confirm("Refazer o cabeçalho, os dados gerais e a identificação da Caixa com o que está no 📒 briefing? O que você escreveu nesses campos será substituído.")) return;
        m.cab = mdCabDoBriefing(mdSel); m.dados = mdDadosDoBriefing(mdSel); m.caixa.ident = mdIdentDoBriefing(mdSel); return mdSalvar(mdSel);
      // capítulos
      case "estup": case "estdown": if (mdMover(m.estrutura, i, a === "estup" ? -1 : 1)) mdSalvar(mdSel); return;
      case "estdel": { const e2 = m.estrutura[i]; if (String(e2.texto || "").trim() && !confirm(`Apagar "${e2.titulo}" e o texto dele?`)) return; m.estrutura.splice(i, 1); return mdSalvar(mdSel); }
      case "addcap": m.estrutura.splice(Math.max(0, m.estrutura.findIndex(e => e.tipo === "excl") >= 0 ? m.estrutura.findIndex(e => e.tipo === "excl") : m.estrutura.length), 0, { id: uid(), tipo: "cap", titulo: "NOVO CAPÍTULO", texto: "", curto: "" }); return mdSalvar(mdSel);
      case "addfaixa": m.estrutura.push({ id: uid(), tipo: "faixa", titulo: "NOVA FAIXA" }); return mdSalvar(mdSel);
      case "addexcl": m.estrutura.push({ id: uid(), tipo: "excl", titulo: "EXCLUSÕES ÁREAS PRIVATIVAS" }); return mdSalvar(mdSel);
      case "addinfo": m.estrutura.push({ id: uid(), tipo: "info", titulo: "INFORMAÇÕES RELEVANTES" }); return mdSalvar(mdSel);
      // pontos
      case "addpl": m.pontos.linhas.push(m.pontos.colunas.map(() => "")); return mdSalvar(mdSel);
      case "delpl": m.pontos.linhas.splice(i, 1); return mdSalvar(mdSel);
      // exclusões
      case "addexl": m.excl.listas.push({ grupo: "", itens: [] }); return mdSalvar(mdSel);
      case "delexl": m.excl.listas.splice(i, 1); return mdSalvar(mdSel);
      case "padraoexcl": if (!confirm("Trocar a abertura e o fechamento das exclusões e as informações relevantes pelos textos padrão da 📚 biblioteca?")) return;
        m.excl.intro = mdTxtPadrao("exclIntro"); m.excl.fecho = mdTxtPadrao("exclFecho"); m.info = mdTxtPadrao("info"); return mdSalvar(mdSel);
      // Caixa
      case "cxsadd": m.caixa.secoes.push({ titulo: `${m.caixa.secoes.length + 1} NOVA SEÇÃO`, blocos: [] }); return mdSalvar(mdSel);
      case "cxsdel": if (!confirm(`Apagar a seção "${m.caixa.secoes[+t.dataset.s].titulo}" e tudo dentro dela?`)) return; m.caixa.secoes.splice(+t.dataset.s, 1); return mdSalvar(mdSel);
      case "cxbadd": m.caixa.secoes[+t.dataset.s].blocos.push(t.dataset.t === "texto" ? { id: uid(), tipo: "texto", texto: "" } : { id: uid(), tipo: "tabela", titulo: "", colunas: ["", ""], linhas: [["", ""]] }); return mdSalvar(mdSel);
      case "cxbup": case "cxbdown": if (mdMover(m.caixa.secoes[+t.dataset.s].blocos, +t.dataset.b, a === "cxbup" ? -1 : 1)) mdSalvar(mdSel); return;
      case "cxbdel": if (!confirm("Apagar esta parte?")) return; m.caixa.secoes[+t.dataset.s].blocos.splice(+t.dataset.b, 1); return mdSalvar(mdSel);
      case "cxladd": { const b = m.caixa.secoes[+t.dataset.s].blocos[+t.dataset.b]; b.linhas.push(Array.from({ length: Math.max(b.colunas.length, 1) }, () => "")); return mdSalvar(mdSel); }
      case "cxldel": m.caixa.secoes[+t.dataset.s].blocos[+t.dataset.b].linhas.splice(i, 1); return mdSalvar(mdSel);
      case "cxcadd": { const b = m.caixa.secoes[+t.dataset.s].blocos[+t.dataset.b], nc = Math.max(b.colunas.length, ...b.linhas.map(l => l.length)); while (b.colunas.length < nc) b.colunas.push(""); b.colunas.push(""); return mdSalvar(mdSel); }
      case "cxpadrao": if (!confirm("Recomeçar as seções da Caixa com as tabelas vazias do modelo? O que está na aba 6 será apagado (a identificação fica).")) return; m.caixa.secoes = mdCaixaPadrao(); return mdSalvar(mdSel);
      // infraestrutura
      case "infup": case "infdown": if (mdMover(m.infra, i, a === "infup" ? -1 : 1)) mdSalvar(mdSel); return;
      case "infdel": m.infra.splice(i, 1); return mdSalvar(mdSel);
      case "infadd": m.infra.push(t.dataset.t === "item" ? { t: "item", titulo: "Novo item", texto: "" } : { t: t.dataset.t, titulo: t.dataset.t === "cap" ? "NOVO CAPÍTULO" : "NOVO SUBTÍTULO" }); return mdSalvar(mdSel);
      case "infpadrao": if (!confirm("Trocar a infraestrutura deste memorial pelo modelo padrão?")) return; m.infra = mdInfraModelo(); return mdSalvar(mdSel);
      case "infsalvarmod": if (!confirm("Guardar a infraestrutura deste memorial como modelo padrão para os próximos memoriais?")) return; bib.textos.infra = JSON.parse(JSON.stringify(m.infra)); persist({ semDesfazer: true }); return toast("💾 Modelo padrão de infraestrutura atualizado.");
      // biblioteca
      case "bibnovo": { const item = prompt("Item do novo acabamento (ex.: Piso, Parede, Teto):", mdBibFiltro || "Piso"); if (!item) return; const c = mdNovoCodigo(item.trim()); bib.acab[c] = { item: mdTitulo(item.trim()), texto: "", curto: "" }; mdBibBusca = ""; persist({ semDesfazer: true }); renderMd(); toast(`Acabamento ${c} criado. Escreva o texto.`); return; }
      case "bibpar": mdBibPar = true; return renderMd();
      case "bibparx": mdBibPar = false; return renderMd();
      case "bibjuntar": return mdJuntarBib(+t.dataset.i);
      case "bibdesjuntar": return mdDesjuntar();
      case "bibdel": { const c = t.dataset.cod, u = mdUso(c);
        if (u.amb && !confirm(`${c} é usado em ${u.amb} ambiente(s) de ${u.emp} empreendimento(s). Apagar da biblioteca? Esses ambientes ficam com o texto como próprio (nada some dos memoriais).`)) return;
        if (!u.amb && !confirm(`Apagar ${c} da biblioteca?`)) return;
        Object.values(db.memoriais || {}).forEach(mm => (mm.ambientes || []).forEach(am => am.itens.forEach(it => { if (it.lib === c) { it.texto = bib.acab[c].texto; it.curto = bib.acab[c].curto || ""; delete it.lib; } })));
        delete bib.acab[c]; persist({ semDesfazer: true }); return renderMd(); }
      case "mdvoltar": if (mdVoltar) { mdSel = mdVoltar.k; mdAba = mdVoltar.aba; mdAmb = mdVoltar.amb; mdVoltar = null; mdImport = null; } return renderMd();
      case "madd": bib.marcas.push({ cat: "Nova categoria", marcas: [] }); persist({ semDesfazer: true }); return renderMd();
      case "mdel": if (!confirm(`Apagar a categoria "${bib.marcas[i].cat}"?`)) return; bib.marcas.splice(i, 1); persist({ semDesfazer: true }); return renderMd();
      case "mup": case "mdown": if (mdMover(bib.marcas, i, a === "mup" ? -1 : 1)) { persist({ semDesfazer: true }); renderMd(); } return;
    }
  });
  // edições em campos (gravam ao sair do campo)
  ov.addEventListener("change", e => {
    const el = e.target, ds = el.dataset, bib = mdBib();
    if (el.id === "mdBibFiltro") { mdBibFiltro = el.value; return renderMd(); }
    if (el.id === "mdIrAmb") { mdAmb = el.value; return renderMd(); }
    if (el.id === "mdEmpSel") { mdSel = el.value; mdImport = null; mdAmb = null; mdVoltar = null; return renderMd(); }
    if (ds.juntar != null) { mdImport.marcarJuntar[ds.juntar] = el.checked; return; }
    if (ds.bib) {
      const a = bib.acab[ds.bib], u = mdUso(ds.bib);
      if (ds.c !== "item" && u.amb > 0 && !confirm(`${ds.bib} é usado em ${u.amb} ambiente(s) de ${u.emp} empreendimento(s)${u.emp ? ` (${u.lista.join(", ")})` : ""}. Mudar o texto em todos?`)) { el.value = a[ds.c] || ""; return; }
      a[ds.c] = el.value; persist({ semDesfazer: true }); return renderMd();
    }
    if (ds.cod) {
      const velho = ds.cod, novo = el.value.trim().toUpperCase().replace(/\s+/g, "-");
      if (!novo || novo === velho) { el.value = velho; return; }
      if (bib.acab[novo]) { alert(`Já existe o código ${novo}.`); el.value = velho; return; }
      bib.acab[novo] = bib.acab[velho]; delete bib.acab[velho];
      Object.values(db.memoriais || {}).forEach(mm => (mm.ambientes || []).forEach(am => am.itens.forEach(it => { if (it.lib === velho) it.lib = novo; })));
      persist({ semDesfazer: true }); return renderMd();
    }
    if (ds.mcat != null) {
      const c = bib.marcas[+ds.mcat], velho = c.cat, novo = el.value.trim() || velho;
      c.cat = novo;
      const tr = s => String(s || "").split(`[[MARCAS:${velho}]]`).join(`[[MARCAS:${novo}]]`);
      Object.values(db.memoriais || {}).forEach(mm => { (mm.estrutura || []).forEach(x => { x.texto = tr(x.texto); x.curto = tr(x.curto); }); });
      persist({ semDesfazer: true }); return renderMd();
    }
    if (ds.mlist != null) { bib.marcas[+ds.mlist].marcas = el.value.split(/\s*[,;\n]\s*/).map(x => x.replace(/\.$/, "").trim()).filter(Boolean); persist({ semDesfazer: true }); return; }
    if (ds.txp) { bib.textos[ds.txp] = el.value; persist({ semDesfazer: true }); return; }
    const cx = el.dataset.cxauto;
    if (cx != null && el.value) { mdMem().caixa.secoes[+cx].blocos.push({ id: uid(), tipo: "auto", qual: el.value }); return mdSalvar(mdSel); }
    if (mdSel === "__bib" || !(db.memoriais || {})[mdSel]) return;
    const m = mdMem(), amb = m.ambientes.find(x => x.id === mdAmb);
    if (el.id === "mdNA") { m.naoAplica = m.naoAplica || {}; if (el.checked) m.naoAplica[mdAba] = true; else delete m.naoAplica[mdAba]; if (!Object.keys(m.naoAplica).length) delete m.naoAplica; return mdSalvar(mdSel); }
    if (ds.campo && amb) { amb[ds.campo] = el.value.trim(); return mdSalvar(mdSel); }
    if (ds.docs) {
      const alvo = ds.docs === "amb" ? amb : ds.docs.startsWith("est:") ? m.estrutura[+ds.docs.slice(4)] : null; if (!alvo) return;
      alvo.docs = alvo.docs || {}; if (el.checked) delete alvo.docs[ds.d]; else alvo.docs[ds.d] = false;
      if (!Object.keys(alvo.docs).length) delete alvo.docs; return mdSalvar(mdSel);
    }
    if (ds.m) { const [a, b] = ds.m.split("."); if (b) m[a][b] = el.value; else m[a] = el.value; return mdSalvar(mdSel, true); }
    if (ds.dado != null) { m.dados[+ds.dado][ds.c] = el.value; return mdSalvar(mdSel, true); }
    if (ds.est != null) { m.estrutura[+ds.est][ds.c] = el.value; return mdSalvar(mdSel, ds.c !== "titulo"); }
    if (ds.pcol != null) { m.pontos.colunas[+ds.pcol] = el.value; return mdSalvar(mdSel, true); }
    if (ds.pl != null) { m.pontos.linhas[+ds.pl][+ds.j] = el.value; return mdSalvar(mdSel, true); }
    if (ds.exg != null) { m.excl.listas[+ds.exg].grupo = el.value; return mdSalvar(mdSel, true); }
    if (ds.exi != null) { m.excl.listas[+ds.exi].itens = el.value.split("\n").map(x => x.replace(/^[-•]\s*/, "").trim()).filter(Boolean); return mdSalvar(mdSel, true); }
    if (ds.ident) { m.caixa.ident[ds.ident] = el.value; return mdSalvar(mdSel); }
    if (ds.cxs != null) { m.caixa.secoes[+ds.cxs].titulo = el.value; return mdSalvar(mdSel, true); }
    if (ds.cxt) { const [s, b] = ds.cxt.split(":").map(Number); m.caixa.secoes[s].blocos[b].texto = el.value; return mdSalvar(mdSel, true); }
    if (ds.cxtt) { const [s, b] = ds.cxtt.split(":").map(Number); m.caixa.secoes[s].blocos[b].titulo = el.value; return mdSalvar(mdSel, true); }
    if (ds.cxc) { const [s, b, j] = ds.cxc.split(":").map(Number), bl = m.caixa.secoes[s].blocos[b]; while (bl.colunas.length <= j) bl.colunas.push(""); bl.colunas[j] = el.value; return mdSalvar(mdSel, true); }
    if (ds.cxl) { const [s, b, l, j] = ds.cxl.split(":").map(Number), row = m.caixa.secoes[s].blocos[b].linhas[l]; while (row.length <= j) row.push(""); row[j] = el.value; return mdSalvar(mdSel, true); }
    if (ds.inf != null) { m.infra[+ds.inf][ds.c] = el.value; return mdSalvar(mdSel, ds.c === "texto"); }
  });
  ov.addEventListener("input", e => { if (e.target.tagName === "TEXTAREA") autoGrow(e.target); if (e.target.id === "mdBibBusca") { mdBibBusca = e.target.value; clearTimeout(mdBibT); mdBibT = setTimeout(() => { renderMd(); const b = document.getElementById("mdBibBusca"); if (b) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); } }, 350); } });
  // janela do item
  const io = document.getElementById("mdItOv");
  io.addEventListener("click", e => {
    const b = e.target.closest("[data-ia]"); if (!b) return;
    const a = b.dataset.ia;
    if (a === "cancelar") return mdFecharItem();
    if (a === "salvar") return mdSalvarItem();
    if (a === "soaqui" || a === "todos") return mdSalvarItem(a);
    if (a === "apagar") { const m = mdMem(), am = m.ambientes.find(x => x.id === mdItem.ambId); if (!confirm("Apagar este item?")) return; am.itens = am.itens.filter(x => x.id !== mdItem.itId); mdFecharItem(); return mdSalvar(mdSel); }
  });
  io.addEventListener("change", e => {
    if (e.target.id === "mdItLib") { mdLerItemForm(); const c = e.target.value, a = mdBib().acab[c]; mdItem.d.lib = c; if (a) { mdItem.d.texto = a.texto; mdItem.d.curto = a.curto || ""; } renderMdItem(); return; }
    if (e.target.name === "mdOrig") { mdLerItemForm(); if (e.target.value === "lib" && !mdItem.d.lib) { const sel = document.getElementById("mdItLib"); if (sel && sel.options.length > 1) { mdItem.d.lib = sel.options[1].value; const a = mdBib().acab[mdItem.d.lib]; mdItem.d.texto = a.texto; mdItem.d.curto = a.curto || ""; } } renderMdItem(); return; }
    if (e.target.id === "mdItItem") { mdLerItemForm(); renderMdItem(); }
  });
  io.addEventListener("input", e => { if (e.target.tagName === "TEXTAREA") autoGrow(e.target); });
}
let mdBibT = null;

// Moldes Word (V1.00.43): casca dos Word originais (estilos, cabeçalho, rodapé, logo) + protótipos. Gerado por prep_moldes.py.
