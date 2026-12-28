/* ---------- 📐 Porcentagem de preenchimento (V1.00.51) ----------
   mdProgresso só lê o memorial (nunca grava). Cada aba: { tot, ok, pct, falta: [nomes] }; a geral é a média das abas que se aplicam.
   Não conta: o que é opcional, o que é montado sozinho (⚙, [[PONTOS]]), o que não aparece em nenhum documento e a aba marcada "Não se aplica" (m.naoAplica[aba]). */
const MD_ABAS_NA = ["pontos", "excl", "caixa", "infra"];      // abas que podem ser marcadas "Não se aplica"
function mdNaoAplica(m, aba) { return MD_ABAS_NA.includes(aba) && !!(m.naoAplica || {})[aba]; }
function mdPct(ok, tot) { return !tot ? 0 : ok === tot ? 100 : Math.min(99, Math.round(ok / tot * 100)); }      // 100% só quando não falta nada
function mdProgresso(k) {
  const m = db.memoriais[k], tem = v => !!String(v == null ? "" : v).trim(), abas = {};
  const sai = (x, docs) => docs.some(d => mdDocsOk(x, d)), linha = l => (l || []).some(tem);
  const conta = {
    dados: c => {
      c("Incorporação (cabeçalho)", tem((m.cab || {}).incorp)); c("Arquitetura · paisagismo · interiores", tem((m.cab || {}).proj));
      (m.dados || []).filter(d => tem(d.r) || tem(d.v)).forEach(d => c(d.r || "Linha sem rótulo", tem(d.v)));
    },
    amb: c => {
      const todos = MD_DOCS.map(x => x[0]);
      if (!(m.ambientes || []).length) c("Nenhum ambiente cadastrado", false);
      (m.ambientes || []).filter(a => sai(a, todos)).forEach(a => {
        if (!(a.itens || []).length) c(`${mdAmbNome(a)} (sem itens)`, false);
        (a.itens || []).filter(it => sai(it, todos)).forEach(it => c(`${mdAmbNome(a)} – ${it.item}`, tem(mdTexto(it))));
      });
    },
    sis: c => {
      const so = t => String(t || "").split("\n").filter(l => tem(l) && !/^\s*#/.test(l) && l.trim() !== "[[PONTOS]]").join("");
      const caps = (m.estrutura || []).filter(e => e.tipo === "cap" && sai(e, ["obra", "com"]));
      if (!caps.length) c("Nenhum capítulo", false);
      caps.forEach(e => { if (/\[\[PONTOS\]\]/.test(e.texto || "") && !so(e.texto)) return; c(e.titulo || "Capítulo sem título", !!so(e.texto) || (!mdDocsOk(e, "obra") && !!so(e.curto))); });
    },
    pontos: c => {                            // célula vazia vale 0; a linha só falta quando está toda vazia
      const ls = ((m.pontos || {}).linhas || []).filter(linha);
      if (!ls.length) c("Nenhum ponto informado", false);
      ls.forEach(l => c(l[0] || "Linha sem ambiente", linha(l.slice(1))));
    },
    excl: c => {
      const x = m.excl || {}, est = m.estrutura || [], ls = (x.listas || []).filter(l => tem(l.grupo) || linha(l.itens));
      if (est.some(e => e.tipo === "excl")) {
        c("Texto de abertura", tem(x.intro)); c("Texto de fechamento", tem(x.fecho));
        if (!ls.length) c("Itens que não serão fornecidos", false);
        ls.forEach(l => c(`Exclusões: ${l.grupo || "grupo sem nome"}`, linha(l.itens)));
      }
      c("Informações relevantes", tem(m.info));
    },
    caixa: c => {
      const id = mdIdentFinal(m, k);
      [["proponente", "Proponente"], ["construtora", "Construtora"], ["empreendimento", "Empreendimento"], ["endereco", "Endereço"], ["cidade", "Cidade"]].forEach(([q, t]) => c(t, tem(id[q])));
      ((m.caixa || {}).secoes || []).forEach(s => (s.blocos || []).forEach(b => {
        if (b.tipo === "tabela") c(b.titulo || `${s.titulo} (tabela)`, (b.linhas || []).some(linha));
        else if (b.tipo === "texto") c(`${s.titulo} (texto)`, tem(b.texto));
      }));
    },
    infra: c => {
      const its = (m.infra || []).filter(x => x.t === "item");
      if (!its.length) c("Nenhum item", false);
      its.forEach(x => c(x.titulo || "Item sem título", tem(x.texto)));
    }
  };
  MD_ABAS.forEach(([id]) => {
    const r = { tot: 0, ok: 0, falta: [], na: mdNaoAplica(m, id) };
    if (!r.na) conta[id]((nome, ok) => { r.tot++; if (ok) r.ok++; else r.falta.push(nome); });
    r.pct = mdPct(r.ok, r.tot); abas[id] = r;
  });
  const valem = Object.values(abas).filter(r => !r.na), media = Math.round(valem.reduce((s, r) => s + r.pct, 0) / valem.length);
  return { abas, pct: valem.every(r => r.ok === r.tot) ? 100 : Math.min(99, media) };
}
function mdPctClasse(p) { return p === 100 ? "cheio" : ""; }
function mdFaltaTxt(r) { return r.falta.length ? `Falta: ${r.falta.slice(0, 15).join(" · ")}${r.falta.length > 15 ? ` · e mais ${r.falta.length - 15}` : ""}` : "Tudo preenchido"; }
function mdAbaPctHtml(r) { return r.na ? `<small class="na" title="Não se aplica: não conta na porcentagem">n/a</small>` : `<small class="${mdPctClasse(r.pct)}" title="${esc(`${r.ok} de ${r.tot} preenchidos. ${mdFaltaTxt(r)}`)}">${r.pct}%</small>`; }
function mdGeralHtml(pr) {
  const l = MD_ABAS.map(([id, t]) => `${t}: ${pr.abas[id].na ? "não se aplica" : pr.abas[id].pct + "%"}`).join("\n");
  return `<span class="md-pct" title="${esc("Média das abas que se aplicam:\n" + l)}"><b class="${mdPctClasse(pr.pct)}">${pr.pct}%</b><span class="br-bar"><i style="width:${pr.pct}%"></i></span></span>`;
}
function mdLinhaPctHtml(r) {
  return r.na ? `<span class="md-falta">Esta aba não se aplica a este empreendimento e não conta na porcentagem. O que está escrito nela continua guardado.</span>`
    : `<span class="br-bar"><i style="width:${r.pct}%"></i></span><b class="${mdPctClasse(r.pct)}">${r.pct}%</b><span>${r.ok} de ${r.tot} preenchidos</span><span class="md-falta" title="${esc(mdFaltaTxt(r))}">${r.falta.length ? esc(mdFaltaTxt(r)) : "✓ Tudo preenchido"}</span>`;
}
function mdOpcaoTxt(p) {
  const x = (db.memoriais || {})[p], s = siglaDe(p);
  return (s && s !== p ? s + " · " + p : p) + (x ? ` · ${mdProgresso(p).pct}% · ${x.rev == null ? "minuta" : "R" + rev2(x.rev)}` : " · sem memorial");
}
// campos que gravam sem redesenhar a tela: troca só os números (o cursor não sai do lugar)
function mdAtualizarPct() {
  if (document.getElementById("mdOv").hidden || !document.getElementById("mdLinhaPct") || !(db.memoriais || {})[mdSel]) return;
  const pr = mdProgresso(mdSel);
  document.getElementById("mdGeral").innerHTML = mdGeralHtml(pr);
  document.getElementById("mdLinhaPct").innerHTML = mdLinhaPctHtml(pr.abas[mdAba]);
  document.querySelectorAll("#mdMain .md-tab").forEach(b => { b.querySelector(".md-tpct").innerHTML = mdAbaPctHtml(pr.abas[b.dataset.aba]); });
  const op = document.getElementById("mdEmpSel").selectedOptions[0]; if (op) op.textContent = mdOpcaoTxt(mdSel);
}
/* ---------- 📐 Tela do memorial ---------- */
function mdLista() { return [...new Set([...allProjects(), ...Object.keys(db.memoriais || {})])].filter(p => tagOpc(p).br || (db.memoriais || {})[p] || p === mdSel).sort((a, b) => norm(a).localeCompare(norm(b))); }
function abrirMemorial(k) {
  closeWait();
  if (k) mdSel = k;
  if (!mdSel) mdSel = mdLista()[0] || "__bib";
  mdImport = null;
  document.getElementById("mdOv").hidden = false;
  mdDesfazerInfo().then(() => renderMd());
  renderMd();
}
function fecharMemorial() {
  if (!document.getElementById("mdItOv").hidden) { mdFecharItem(); return; }
  document.getElementById("mdOv").hidden = true; mdImport = null;
}
function mdAmbNome(a) { return (a.sub ? a.sub + " · " : "") + a.nome; }
function renderMd() {
  if (document.getElementById("mdOv").hidden) return;
  const ms = db.memoriais || {}, side = document.getElementById("mdSide"), m = ms[mdSel] ? mdGarantir(ms[mdSel]) : null;
  const av = m ? mdAvisos(m) : [];
  let ambHtml = "";
  if (m && !mdImport) {                       // V1.00.45: a lista de ambientes fica sempre na coluna da esquerda
    if (!mdAmb || !m.ambientes.some(a => a.id === mdAmb)) mdAmb = (m.ambientes[0] || {}).id || null;
    const avAmb = new Set(av.map(x => x.amb).filter(Boolean));
    ambHtml = `<div class="br-h">Ambientes · ${esc(siglaDe(mdSel) || mdSel)}</div>` + mdAgrupar(m.ambientes).map(g => `<div class="md-g">${esc(g.grupo || "Sem grupo")}</div>` +
      g.itens.map(s => (s.sub ? `<div class="md-sg">${esc(s.sub)}</div>` : "") + s.ambs.map(a => `<div class="br-item md-amb ${a.id === mdAmb && mdAba === "amb" ? "on" : ""}" data-amb="${esc(a.id)}"><span class="nm">${esc(a.nome)}</span>${avAmb.has(a.id) ? `<small class="md-alerta" title="Tem aviso de conferência">⚠</small>` : ""}<small>${a.itens.length}</small></div>`).join("")).join("")).join("")
      + `<div class="br-item novo" data-a="novoamb">＋ Novo ambiente</div>`;
  }
  const bibOn = mdSel === "__bib";
  side.innerHTML = `<div class="br-h">📐 Memorial descritivo</div>
    <label class="md-emp"><span>Empreendimento</span>
      <span class="md-emp-l">${bibOn ? "" : `<span class="dot" style="background:${colorOf(mdSel)}"></span>`}<select id="mdEmpSel" title="Escolha o empreendimento">
        ${bibOn ? `<option value="__bib" selected>— escolha —</option>` : ""}
        ${mdLista().map(p => `<option value="${esc(p)}" ${mdSel === p ? "selected" : ""}>${esc(mdOpcaoTxt(p))}</option>`).join("")}
      </select></span></label>
    <div class="md-side-bts"><button class="btn md-bibbtn ${bibOn ? "on" : ""}" data-k="__bib" title="Acabamentos, 🏷 marcas e textos padrão (vale para todos os empreendimentos)">📚 Biblioteca</button>
      <button class="btn" data-a="juntaremp" title="Juntar dois empreendimentos que são o mesmo (ex.: um criado pela importação do memorial)">🔗 Juntar</button></div>
    ${ambHtml}`;
  const main = document.getElementById("mdMain");
  if (mdSel === "__bib") { renderMdBib(main); return; }
  if (mdImport && mdImport.k === mdSel) { renderMdImport(main); return; }
  if (!m) {
    const outros = Object.keys(ms).filter(k => k !== mdSel);
    main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(mdSel)}">${esc(mdSel)}</span><h2>Sem memorial descritivo</h2><span class="spacer"></span><button class="btn" id="mdFechar">Fechar</button></div>
      <div class="br-vazio md-vazio">Este empreendimento ainda não tem memorial. Como quer começar?<br><br>
        <button class="btn primary" data-a="importar">⬆ Importar do Word (.docx)</button>
        ${outros.length ? `<span class="md-copiar"><button class="btn" data-a="copiar">📋 Copiar de outro empreendimento</button> <select id="mdCopiarDe">${outros.map(o => `<option>${esc(o)}</option>`).join("")}</select></span>` : ""}
        <button class="btn" data-a="criar">📐 Começar do modelo padrão</button>
        <p><b>Importar do Word:</b> lê o memorial geral (o da construtora) e já monta os ambientes, os acabamentos e a 📚 biblioteca. Também lê o memorial da Caixa e o de Infraestrutura (um de cada vez). Nada é gravado antes da sua conferência.<br><b>Copiar:</b> traz tudo de outro empreendimento para você ajustar.<br><b>Modelo padrão:</b> capítulos e textos padrão, sem ambientes.</p></div>`;
    return;
  }
  const pr = mdProgresso(mdSel), minuta = mdMinuta(m), u = mdUltimoDesfazer && mdUltimoDesfazer.k === mdSel ? mdUltimoDesfazer : null;
  main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(mdSel)}">${esc(mdSel)}</span><h2>Memorial</h2><span id="mdGeral">${mdGeralHtml(pr)}</span>
      <span class="br-revchip ${minuta ? "minuta" : ""}" title="${esc(mdRevTxt(m))}${minuta ? ". Os documentos saem com a marca MINUTA até você emitir uma revisão." : ""}">${minuta ? "📝 Minuta" : REV_SVG + " Rev. " + rev2(m.rev)}</span><span class="spacer"></span>
      <button class="btn" data-a="importar" title="Ler um memorial do Word (.docx): geral, Caixa ou Infraestrutura">⬆ Importar</button>
      <button class="btn" data-a="emitir" title="Registrar uma nova revisão (tira a marca MINUTA dos documentos)">🔁 Revisão</button>
      <span class="md-menu-w"><button class="btn primary" data-a="gerarmenu">📄 Gerar ▾</button>
        <span class="md-menu" id="mdMenu" hidden>
          <button data-g="obra">🏗 Construtora (Word)</button><button data-g="cx">🏦 Caixa (Word)</button><button data-g="infra">🛣 Infraestrutura – Caixa (Word)</button>
          <button data-g="com">🏷 Comercial (Word)</button><button data-g="compdf">🖨 Comercial (PDF)</button></span></span>
      <button class="btn" id="mdFechar">Fechar</button></div>
    ${u ? `<div class="fx-undo md-undo">Última importação: <b>${new Date(u.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</b> — ${esc(u.resumo || "")} <button class="btn mini" data-a="desfazer">↩ Desfazer esta importação</button></div>` : ""}
    <div class="md-tabs">${MD_ABAS.map(([id, t]) => `<button class="md-tab ${mdAba === id ? "on" : ""}" data-aba="${id}">${t}<span class="md-tpct">${mdAbaPctHtml(pr.abas[id])}</span></button>`).join("")}</div>
    <div class="md-prog"><div id="mdLinhaPct">${mdLinhaPctHtml(pr.abas[mdAba])}</div>${MD_ABAS_NA.includes(mdAba) ? `<label title="Marque se este empreendimento não tem esta parte. Ela deixa de contar na porcentagem; nada é apagado e os documentos não mudam."><input type="checkbox" id="mdNA" ${pr.abas[mdAba].na ? "checked" : ""}> Não se aplica</label>` : ""}</div>
    ${av.length ? `<div class="md-av"><b>⚠ ${av.length} aviso(s) de conferência:</b> ${av.slice(0, 3).map(x => x.amb ? `<a data-amb="${esc(x.amb)}">${esc(x.t)}</a>` : esc(x.t)).join(" · ")}${av.length > 3 ? ` <details><summary>ver todos</summary>${av.slice(3).map(x => `<div>${x.amb ? `<a data-amb="${esc(x.amb)}">${esc(x.t)}</a>` : esc(x.t)}</div>`).join("")}</details>` : ""}</div>` : ""}
    <div id="mdAbaCorpo"></div>`;
  const corpo = document.getElementById("mdAbaCorpo");
  ({ dados: renderMdDados, amb: renderMdAmb, sis: renderMdSis, pontos: renderMdPontos, excl: renderMdExcl, caixa: renderMdCaixa, infra: renderMdInfra }[mdAba] || renderMdAmb)(corpo, m);
  corpo.querySelectorAll("textarea").forEach(autoGrow);
  corpo.querySelectorAll("textarea").forEach(mdTagsLigar);
}
// V1.00.46: [[MARCAS:Categoria]] aparece como etiqueta colorida logo abaixo do texto (verde = tem marcas; vermelho = sem marca cadastrada)
function mdTagsHtml(txt) {
  const nomes = [...new Set([...String(txt || "").matchAll(/\[\[MARCAS:([^\]]+)\]\]/g)].map(x => x[1].trim()))];
  return nomes.map(n => { const c = mdMarcasCat(n), ok = !!(c && c.marcas.length);
    return `<span class="md-mtag ${ok ? "ok" : "sem"}" data-mtag="${esc(n)}" title="Clique para ${c ? "editar" : "cadastrar"} esta categoria em 📚 Biblioteca → 🏷 Marcas">🏷 ${esc(c ? c.cat : n)}: ${ok ? esc(c.marcas.join(", ")) + " ou similar" : "sem marca cadastrada"}</span>`; }).join("");
}
function mdTagsLigar(ta) {
  const box = document.createElement("div"); box.className = "md-mtags";
  const upd = () => { const h = mdTagsHtml(ta.value); box.innerHTML = h; box.hidden = !h; };
  upd(); ta.after(box); ta.addEventListener("input", upd);
}
// clique na etiqueta: abre a categoria na 📚 Biblioteca → 🏷 Marcas (cria a categoria se ainda não existe)
function mdAbrirMarca(nome) {
  const bib = mdBib();
  let i = bib.marcas.findIndex(c => mdNorm(c.cat) === mdNorm(nome));
  if (i < 0) { bib.marcas.push({ cat: nome, marcas: [] }); i = bib.marcas.length - 1; persist({ semDesfazer: true }); }
  if (mdSel !== "__bib") mdVoltar = { k: mdSel, aba: mdAba, amb: mdAmb };
  mdSel = "__bib"; mdBibAba = "marcas"; mdImport = null;
  renderMd();
  const ta = document.querySelector(`#mdMain [data-mlist="${i}"]`);
  if (ta) { const tr = ta.closest("tr"); tr.classList.add("md-mfoco"); tr.scrollIntoView({ block: "center" }); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
const mdDocsChips = (x, chave, quais) => `<span class="md-docs">${(quais || MD_DOCS).map(([d, t]) => `<label class="md-chip" title="Aparece no documento ${t}"><input type="checkbox" data-docs="${chave}" data-d="${d}" ${mdDocsOk(x, d) ? "checked" : ""}> ${t}</label>`).join("")}</span>`;
// --- Aba 2: ambientes e acabamentos
function renderMdAmb(el, m) {
  const a = m.ambientes.find(x => x.id === mdAmb);
  if (!a) { el.innerHTML = `<div class="br-vazio">Nenhum ambiente ainda. <button class="btn primary" data-a="novoamb">＋ Novo ambiente</button></div>`; return; }
  const grupos = [...new Set([...MD_GRUPOS, ...m.ambientes.map(x => x.grupo || "")].filter(Boolean))];
  el.innerHTML = `<div class="br-sec md-ambcard">
    <div class="md-nav"><button class="btn mini" data-a="ambprev" ${m.ambientes.indexOf(a) ? "" : "disabled"} title="Ambiente anterior">◀ Anterior</button>
      <span class="md-muted">${m.ambientes.indexOf(a) + 1} de ${m.ambientes.length}</span>
      <button class="btn mini" data-a="ambnext" ${m.ambientes.indexOf(a) < m.ambientes.length - 1 ? "" : "disabled"} title="Próximo ambiente">Próximo ▶</button>
      <select id="mdIrAmb" title="Ir para outro ambiente">${mdAgrupar(m.ambientes).map(g => `<optgroup label="${esc(g.grupo)}">${g.itens.flatMap(sx => sx.ambs).map(x => `<option value="${esc(x.id)}" ${x.id === a.id ? "selected" : ""}>${esc((x.sub ? x.sub + " · " : "") + x.nome)}</option>`).join("")}</optgroup>`).join("")}</select></div>
    <div class="md-amb-h"><input class="md-amb-nome" data-campo="nome" value="${esc(a.nome)}" title="Nome do ambiente">
      <button class="btn mini" data-a="ambup" title="Subir">↑</button><button class="btn mini" data-a="ambdown" title="Descer">↓</button><button class="btn mini" data-a="ambdup" title="Duplicar o ambiente (com os itens)">⧉ Duplicar</button><button class="btn mini" data-a="ambdel" title="Apagar o ambiente">🗑</button></div>
    <div class="md-amb-meta"><label>Grupo <input list="mdGrupos" data-campo="grupo" value="${esc(a.grupo || "")}"></label><datalist id="mdGrupos">${grupos.map(g => `<option value="${esc(g)}">`).join("")}</datalist>
      <label title="Ex.: TÉRREO – TORRE A (opcional)">Subgrupo <input data-campo="sub" value="${esc(a.sub || "")}" placeholder="(opcional)"></label>
      <span class="md-muted">Aparece em:</span>${mdDocsChips(a, "amb")}</div>
    <table class="br-t md-itens"><thead><tr><th style="width:150px">Item</th><th>Acabamento (texto completo: construtora e Caixa)</th><th style="width:66px;text-align:center">Comerc.</th><th style="width:54px;text-align:center">Caixa</th><th style="width:74px"></th></tr></thead><tbody>
    ${a.itens.map((it, i) => { const lib = it.lib && mdBib().acab[it.lib], uso = it.lib ? mdUso(it.lib) : null;
      return `<tr class="md-it" data-it="${esc(it.id)}"><td class="md-itn">${esc(it.item)}</td><td>${it.lib && !lib ? `<span class="md-alerta">⚠ acabamento ${esc(it.lib)} não existe</span>` : brValHtml(mdTexto(it))}${it.lib && lib ? ` <span class="md-lib" title="Vem da 📚 biblioteca">📚 ${esc(it.lib)}${uso.amb > 1 ? ` · em ${uso.amb} ambientes` : ""}</span>` : ""}${String(mdCurto(it)) !== String(mdTexto(it)) ? `<div class="md-curto">Comercial: ${esc(mdCurto(it))}</div>` : ""}</td>
        <td class="md-ck">${mdDocsOk(it, "com") ? "✓" : "—"}</td><td class="md-ck">${mdDocsOk(it, "cx") ? "✓" : "—"}</td>
        <td class="md-acts"><button class="btn mini" data-a="itup" data-i="${i}" title="Subir">↑</button><button class="btn mini" data-a="itdown" data-i="${i}" title="Descer">↓</button></td></tr>`; }).join("")}
    </tbody></table>
    <div class="md-rodape"><button class="btn mini" data-a="novoit">＋ Item</button><span class="md-muted">Clique numa linha para editar. O texto que vem da 📚 biblioteca muda em todos os ambientes que usam o mesmo código.</span></div></div>`;
}
// --- Aba 1: dados gerais
function renderMdDados(el, m) {
  const q = mdDoBriefing(mdSel);
  el.innerHTML = `<div class="br-sec"><h3>Cabeçalho do memorial (construtora)</h3><div class="md-2col">
      <label>Incorporação<textarea data-m="cab.incorp" rows="3">${esc(m.cab.incorp || "")}</textarea></label>
      <label>Arquitetura · paisagismo · interiores<textarea data-m="cab.proj" rows="3">${esc(m.cab.proj || "")}</textarea></label></div></div>
    <div class="br-sec"><h3>Dados gerais do empreendimento</h3>
      <table class="br-t ed md-dados"><thead><tr><th style="width:200px">Rótulo</th><th>Valor</th><th style="width:200px">Complemento (opcional)</th><th style="width:30px"></th></tr></thead><tbody>
      ${m.dados.map((d, i) => `<tr><td><textarea data-dado="${i}" data-c="r" rows="1">${esc(d.r)}</textarea></td><td><textarea data-dado="${i}" data-c="v" rows="1">${esc(d.v)}</textarea></td><td><textarea data-dado="${i}" data-c="extra" rows="1">${esc(d.extra || "")}</textarea></td><td><button class="btn mini" data-a="deldado" data-i="${i}" title="Apagar">×</button></td></tr>`).join("")}
      </tbody></table><button class="btn mini" data-a="adddado">+ linha</button>
      <label class="md-lbl">Nota de rodapé dos dados (ex.: "(1) Área real total…")<textarea data-m="dadosNota" rows="1">${esc(m.dadosNota || "")}</textarea></label></div>
    <div class="br-sec"><h3>Descrição geral do projeto (só no comercial)</h3><textarea data-m="descricao" rows="4" placeholder="Ex.: Constitui-se de 02 torres… (deixe vazio para não sair)">${esc(m.descricao || "")}</textarea></div>
    <div class="br-sec"><h3>Do 📒 briefing</h3><div class="br-campos">${[["Nome comercial", q.nome], ["Incorporadora (SPE)", q.spe], ["CNPJ", q.cnpj], ["Sede", q.sede], ["Construtora", q.construtora], ["Endereço", q.endereco], ["Arquitetura", q.arq], ["Interiores", q.int], ["Paisagismo", q.pais]]
      .map(([r, v]) => `<div class="br-r">${r}</div><div class="br-v">${brValHtml(v || "")}</div>`).join("")}</div>
      <div class="md-rodape"><button class="btn mini" data-a="dobriefing">↻ Refazer cabeçalho, dados e identificação Caixa a partir do briefing</button><span class="md-muted">O comercial usa estes dados do briefing diretamente.</span></div></div>`;
}
// --- Aba 3: capítulos técnicos (e a ordem do documento)
function renderMdSis(el, m) {
  const tipoTxt = { faixa: "Faixa", cap: "Capítulo", acab: "Ambientes", excl: "Exclusões", info: "Informações" };
  let n = 0;
  el.innerHTML = `<div class="md-ajuda">Esta é a ordem do memorial da construtora. <b>Marcações nos textos:</b> <code>## Subtítulo</code> (vira 4.1, 4.2…) · <code>### ÁREAS PRIVATIVAS</code> · <code>- item de lista</code> · <code>[[PONTOS]]</code> (tabela da aba 4) · <code>[[MARCAS:Pisos]]</code> (marcas do cadastro 🏷) · <code>[[AREAS_COMUNS]]</code>.</div>
    ${m.estrutura.map((e, i) => {
      const num = e.tipo === "cap" || e.tipo === "excl" ? ++n + ". " : "";
      const acts = `<button class="btn mini" data-a="estup" data-i="${i}" title="Subir">↑</button><button class="btn mini" data-a="estdown" data-i="${i}" title="Descer">↓</button>${["acab"].includes(e.tipo) ? "" : `<button class="btn mini" data-a="estdel" data-i="${i}" title="Apagar">🗑</button>`}`;
      if (e.tipo === "faixa") return `<div class="md-est faixa"><span class="md-tp">${tipoTxt.faixa}</span><input data-est="${i}" data-c="titulo" value="${esc(e.titulo || "")}">${acts}</div>`;
      if (e.tipo === "acab") return `<div class="md-est esp"><span class="md-tp">${tipoTxt.acab}</span><span class="md-muted">Aqui entram os ambientes e acabamentos (aba 2).</span><span class="spacer"></span>${acts}</div>`;
      if (e.tipo === "excl" || e.tipo === "info") return `<div class="md-est esp"><span class="md-tp">${tipoTxt[e.tipo]}</span>${num ? `<b>${num}</b>` : ""}<input data-est="${i}" data-c="titulo" value="${esc(e.titulo || "")}"><span class="md-muted">Texto na aba 5.</span>${acts}</div>`;
      return `<div class="br-sec md-cap"><div class="md-est"><span class="md-tp">${tipoTxt.cap}</span><b>${num}</b><input data-est="${i}" data-c="titulo" value="${esc(e.titulo || "")}">${mdDocsChips(e, "est:" + i, MD_DOCS.slice(0, 2))}${acts}</div>
        <textarea data-est="${i}" data-c="texto" rows="2" placeholder="Texto do capítulo">${esc(e.texto || "")}</textarea>
        <details ${String(e.curto || "").trim() ? "open" : ""}><summary>Texto mais curto para o comercial (opcional)</summary><textarea data-est="${i}" data-c="curto" rows="1" placeholder="Vazio = usa o texto completo">${esc(e.curto || "")}</textarea></details></div>`;
    }).join("")}
    <div class="br-add">+ Novo: <button class="btn" data-a="addcap">Capítulo</button><button class="btn" data-a="addfaixa">Faixa (título em barra azul)</button>${m.estrutura.some(e => e.tipo === "excl") ? "" : `<button class="btn" data-a="addexcl">Exclusões</button>`}${m.estrutura.some(e => e.tipo === "info") ? "" : `<button class="btn" data-a="addinfo">Informações relevantes</button>`}</div>`;
}
// --- Aba 4: pontos
function renderMdPontos(el, m) {
  const p = m.pontos;
  el.innerHTML = `<div class="br-sec"><h3>Pontos das instalações elétricas, telefônicas e de lógica (áreas privativas)</h3>
    <div class="md-ajuda">Entra no capítulo onde estiver <code>[[PONTOS]]</code> (memorial da construtora) e na tabela de pontos do memorial da Caixa.</div>
    <table class="br-t ed"><thead><tr>${p.colunas.map((c, j) => `<th><input class="br-col" data-pcol="${j}" value="${esc(c)}"></th>`).join("")}<th></th></tr></thead>
    <tbody>${p.linhas.map((l, li) => `<tr>${p.colunas.map((_, j) => `<td>${j ? `<div class="md-num"><textarea data-pl="${li}" data-j="${j}" rows="1">${esc(l[j] || "")}</textarea><span class="md-pm"><button class="btn mini" data-a="pmais" data-pl="${li}" data-j="${j}" title="Mais 1">▲</button><button class="btn mini" data-a="pmenos" data-pl="${li}" data-j="${j}" title="Menos 1 (mínimo 0)">▼</button></span></div>` : `<textarea data-pl="${li}" data-j="${j}" rows="1">${esc(l[j] || "")}</textarea>`}</td>`).join("")}<td><button class="btn mini" data-a="delpl" data-i="${li}" title="Apagar a linha">×</button></td></tr>`).join("")}</tbody></table>
    <button class="btn mini" data-a="addpl">+ linha</button></div>`;
}
// --- Aba 5: exclusões e informações relevantes
function renderMdExcl(el, m) {
  el.innerHTML = `<div class="br-sec"><h3>Exclusões</h3>
      <label class="md-lbl">Texto de abertura<textarea data-m="excl.intro" rows="3">${esc(m.excl.intro || "")}</textarea></label>
      ${m.excl.listas.map((l, i) => `<div class="md-excl"><input data-exg="${i}" value="${esc(l.grupo)}" placeholder="Ex.: Apartamentos"><textarea data-exi="${i}" rows="3" placeholder="Um item por linha">${esc(l.itens.join("\n"))}</textarea><button class="btn mini" data-a="delexl" data-i="${i}" title="Apagar este grupo">🗑</button></div>`).join("")}
      <button class="btn mini" data-a="addexl">+ grupo de exclusões</button>
      <div class="md-ajuda">Dica: os itens "Não entregue" dos ambientes: ${esc([...new Set(m.ambientes.flatMap(x => x.itens.filter(it => /^nao entregue/.test(norm(it.item))).map(it => mdTexto(it))))].join(" · ") || "nenhum")}.</div>
      <label class="md-lbl">Texto de fechamento<textarea data-m="excl.fecho" rows="2">${esc(m.excl.fecho || "")}</textarea></label></div>
    <div class="br-sec"><h3>Informações relevantes (no comercial: "Observações gerais")</h3><textarea data-m="info" rows="8">${esc(m.info || "")}</textarea>
      <div class="md-rodape"><button class="btn mini" data-a="padraoexcl">↺ Usar os textos padrão da biblioteca</button></div></div>`;
}
// --- Aba 6: Caixa
function renderMdCaixa(el, m) {
  const id = m.caixa.ident;
  el.innerHTML = `<div class="md-ajuda">Memorial no modelo da Caixa. As partes marcadas com ⚙ são montadas sozinhas a partir dos ambientes, dos pontos e das marcas. As tabelas abaixo são só da Caixa (fundação, esquadrias, impermeabilização…).</div>
    <div class="br-sec"><h3>Identificação</h3><div class="br-campos">${[["proponente", "Proponente"], ["construtora", "Construtora"], ["empreendimento", "Empreendimento"], ["endereco", "Endereço"], ["cidade", "Cidade"]]
      .map(([c, r]) => `<div class="br-r">${r}</div><div><input class="md-inp" data-ident="${c}" value="${esc(id[c] || "")}"></div>`).join("")}</div></div>
    ${m.caixa.secoes.map((s, si) => `<div class="br-sec md-cxsec"><div class="md-est"><input class="md-cxtit" data-cxs="${si}" value="${esc(s.titulo)}"><span class="spacer"></span><button class="btn mini" data-a="cxsdel" data-s="${si}" title="Apagar a seção">🗑</button></div>
      ${s.blocos.map((b, bi) => {
        const acts = `<button class="btn mini" data-a="cxbup" data-s="${si}" data-b="${bi}" title="Subir">↑</button><button class="btn mini" data-a="cxbdown" data-s="${si}" data-b="${bi}" title="Descer">↓</button><button class="btn mini" data-a="cxbdel" data-s="${si}" data-b="${bi}" title="Apagar">🗑</button>`;
        if (b.tipo === "auto") return `<div class="md-auto">⚙ ${esc(MD_AUTO_TXT[b.qual] || b.qual)} ${acts}</div>`;
        if (b.tipo === "texto") return `<div class="md-cxb"><div class="md-est"><span class="md-tp">Texto</span><span class="spacer"></span>${acts}</div><textarea data-cxt="${si}:${bi}" rows="2">${esc(b.texto || "")}</textarea></div>`;
        const nc = Math.max(b.colunas.length, ...b.linhas.map(l => l.length), 1);
        return `<div class="md-cxb"><div class="md-est"><span class="md-tp">Tabela</span><input data-cxtt="${si}:${bi}" value="${esc(b.titulo || "")}" placeholder="Título da tabela"><span class="spacer"></span>${acts}</div>
          <table class="br-t ed"><thead><tr>${Array.from({ length: nc }, (_, j) => `<th><input class="br-col" data-cxc="${si}:${bi}:${j}" value="${esc(b.colunas[j] || "")}" placeholder="coluna"></th>`).join("")}<th></th></tr></thead>
          <tbody>${b.linhas.map((l, li) => `<tr>${Array.from({ length: nc }, (_, j) => `<td><textarea data-cxl="${si}:${bi}:${li}:${j}" rows="1">${esc(l[j] || "")}</textarea></td>`).join("")}<td><button class="btn mini" data-a="cxldel" data-s="${si}" data-b="${bi}" data-i="${li}" title="Apagar a linha">×</button></td></tr>`).join("")}</tbody></table>
          <button class="btn mini" data-a="cxladd" data-s="${si}" data-b="${bi}">+ linha</button> <button class="btn mini" data-a="cxcadd" data-s="${si}" data-b="${bi}">+ coluna</button></div>`;
      }).join("")}
      <div class="md-rodape"><button class="btn mini" data-a="cxbadd" data-s="${si}" data-t="tabela">+ tabela</button><button class="btn mini" data-a="cxbadd" data-s="${si}" data-t="texto">+ texto</button>
        <select data-cxauto="${si}"><option value="">+ parte automática…</option>${Object.keys(MD_AUTO_TXT).map(q => `<option value="${q}">${q}</option>`).join("")}</select></div></div>`).join("")}
    <div class="br-add"><button class="btn" data-a="cxsadd">+ Nova seção</button><span class="spacer"></span><button class="btn" data-a="cxpadrao" title="Recomeça as seções da Caixa com as tabelas vazias do modelo">↺ Recomeçar do modelo Caixa</button></div>`;
}
// --- Aba 7: infraestrutura
function renderMdInfra(el, m) {
  const nums = mdInfraNumeros(m.infra);
  el.innerHTML = `<div class="md-ajuda">Memorial de infraestrutura (modelo Caixa). A numeração é automática. <code>[[AREAS_COMUNS]]</code> vira a lista das áreas comuns dos ambientes.</div>
    ${m.infra.map((x, i) => {
      const acts = `<span class="md-acts"><button class="btn mini" data-a="infup" data-i="${i}" title="Subir">↑</button><button class="btn mini" data-a="infdown" data-i="${i}" title="Descer">↓</button><button class="btn mini" data-a="infdel" data-i="${i}" title="Apagar">🗑</button></span>`;
      if (x.t === "cap") return `<div class="md-est faixa"><b>${nums[i]}</b><input data-inf="${i}" data-c="titulo" value="${esc(x.titulo)}">${acts}</div>`;
      if (x.t === "sub") return `<div class="md-est md-isub"><b>${nums[i]}</b><input data-inf="${i}" data-c="titulo" value="${esc(x.titulo)}">${acts}</div>`;
      return `<div class="md-iitem"><b>${nums[i]}</b><input data-inf="${i}" data-c="titulo" value="${esc(x.titulo)}"><textarea data-inf="${i}" data-c="texto" rows="1">${esc(x.texto || "")}</textarea>${acts}</div>`;
    }).join("")}
    <div class="br-add">+ Novo: <button class="btn" data-a="infadd" data-t="cap">Capítulo</button><button class="btn" data-a="infadd" data-t="sub">Subtítulo</button><button class="btn" data-a="infadd" data-t="item">Item</button>
      <span class="spacer"></span><button class="btn" data-a="infsalvarmod" title="Este texto passa a ser o ponto de partida dos próximos memoriais">💾 Guardar como modelo padrão</button><button class="btn" data-a="infpadrao">↺ Recomeçar do modelo padrão</button></div>`;
}
// --- 📚 Biblioteca (todos os empreendimentos)
function renderMdBib(main) {
  const bib = mdBib();
  let corpo = "";
  if (mdBibAba === "acab") {
    const itens = [...new Set(Object.values(bib.acab).map(a => a.item))].sort((a, b) => norm(a).localeCompare(norm(b)));
    const cods = Object.keys(bib.acab).filter(c => (!mdBibFiltro || bib.acab[c].item === mdBibFiltro) && (!mdBibBusca || norm(c + " " + bib.acab[c].texto + " " + (bib.acab[c].curto || "")).includes(norm(mdBibBusca))))
      .sort((a, b) => norm(bib.acab[a].item).localeCompare(norm(bib.acab[b].item)) || a.localeCompare(b));
    corpo = `<div class="md-bibf"><select id="mdBibFiltro"><option value="">Todos os itens (${Object.keys(bib.acab).length})</option>${itens.map(i => `<option ${i === mdBibFiltro ? "selected" : ""}>${esc(i)}</option>`).join("")}</select>
        <input id="mdBibBusca" type="search" placeholder="🔎 Buscar texto ou código" value="${esc(mdBibBusca)}"><span class="spacer"></span>${mdUltimaJuncao ? `<button class="btn" data-a="bibdesjuntar" title="${esc(mdUltimaJuncao.txt)}">↩ Desfazer a última junção</button>` : ""}<button class="btn" data-a="bibpar">🔀 Procurar parecidos</button><button class="btn" data-a="bibnovo">＋ Novo acabamento</button></div>${mdBibPar ? mdHtmlParecidos() : ""}
      <table class="br-t md-bibt"><thead><tr><th style="width:120px">Código</th><th style="width:120px">Item</th><th>Texto completo</th><th style="width:22%">Texto curto (comercial)</th><th style="width:110px">Usado em</th><th style="width:30px"></th></tr></thead><tbody>
      ${cods.map(c => { const a = bib.acab[c], u = mdUso(c); return `<tr><td><input class="md-cod" data-cod="${esc(c)}" value="${esc(c)}"></td><td><input data-bib="${esc(c)}" data-c="item" value="${esc(a.item)}"></td><td><textarea data-bib="${esc(c)}" data-c="texto" rows="1">${esc(a.texto)}</textarea></td><td><textarea data-bib="${esc(c)}" data-c="curto" rows="1" placeholder="(usa o completo)">${esc(a.curto || "")}</textarea></td><td class="md-muted" title="${esc(u.lista.join(", "))}">${u.amb} amb. · ${u.emp} emp.</td><td><button class="btn mini" data-a="bibdel" data-cod="${esc(c)}" title="Apagar">🗑</button></td></tr>`; }).join("") || `<tr><td colspan="6" class="md-muted">Nenhum acabamento. Eles são criados ao importar um memorial do Word, ou pelo botão ＋.</td></tr>`}
      </tbody></table>`;
  } else if (mdBibAba === "marcas") {
    corpo = `<div class="md-ajuda">Uma lista só para os 4 memoriais. Nos textos dos capítulos, <code>[[MARCAS:Nome da categoria]]</code> vira "Marca A ou Marca B ou Marca C". Separe as marcas por vírgula.</div>
      <table class="br-t md-bibt"><thead><tr><th style="width:240px">Categoria</th><th>Marcas</th><th style="width:96px"></th></tr></thead><tbody>
      ${bib.marcas.map((c, i) => `<tr><td><input data-mcat="${i}" value="${esc(c.cat)}"></td><td><textarea data-mlist="${i}" rows="1">${esc(c.marcas.join(", "))}</textarea></td><td><button class="btn mini" data-a="mup" data-i="${i}">↑</button><button class="btn mini" data-a="mdown" data-i="${i}">↓</button><button class="btn mini" data-a="mdel" data-i="${i}" title="Apagar">🗑</button></td></tr>`).join("")}
      </tbody></table><button class="btn mini" data-a="madd">+ categoria</button>`;
  } else {
    corpo = `<div class="md-ajuda">Textos que entram nos memoriais novos (e no botão "↺ Usar os textos padrão").</div>
      ${[["exclIntro", "Exclusões – abertura"], ["exclFecho", "Exclusões – fechamento"], ["info", "Informações relevantes"], ["comIntro", "Comercial – abertura dos acabamentos"], ["cidade", "Cidade (na data do documento)"]]
        .map(([k, t]) => `<label class="md-lbl">${t}<textarea data-txp="${k}" rows="2">${esc(mdTxtPadrao(k) || "")}</textarea></label>`).join("")}`;
  }
  const volta = mdVoltar && (db.memoriais || {})[mdVoltar.k] ? mdVoltar : null;
  main.innerHTML = `<div class="br-head"><h2>📚 Biblioteca</h2><span class="md-muted">vale para todos os empreendimentos</span><span class="spacer"></span>${volta ? `<button class="btn primary" data-a="mdvoltar" title="Voltar para onde você estava">↩ Voltar ao memorial ${esc(siglaDe(volta.k) || volta.k)}</button>` : ""}<button class="btn" id="mdFechar">Fechar</button></div>
    <div class="md-tabs">${[["acab", "Acabamentos"], ["marcas", "🏷 Marcas"], ["textos", "Textos padrão"]].map(([id, t]) => `<button class="md-tab ${mdBibAba === id ? "on" : ""}" data-bibaba="${id}">${t}</button>`).join("")}</div>${corpo}`;
  main.querySelectorAll("textarea").forEach(autoGrow);
}
// --- conferência da importação
function renderMdImport(main) {
  const p = mdImport, linhas = [];
  if (p.tipo === "geral") {
    const g = p.g, L = p.lig, nIt = g.ambientes.reduce((s, a) => s + a.itens.length, 0), q = mdDoBriefing(p.k);
    const caps = g.estrutura.filter(e => e.tipo === "cap").length, novasM = g.marcas.length - mdBib().marcas.length;
    linhas.push(["Cabeçalho (incorporação e projetistas)", g.cab.incorp || g.cab.proj ? "1" : "0", g.cab.incorp ? (q.cnpj && !g.cab.incorp.includes(q.cnpj) ? `<span class="md-alerta">⚠ o CNPJ do briefing (${esc(q.cnpj)}) não aparece no Word</span>` : "✓ lido") : "não encontrado"]);
    linhas.push(["Dados gerais do empreendimento", g.dados.length, "✓ vão para a aba 1"]);
    linhas.push(["Ambientes", g.ambientes.length, `✓ ${[...new Set(g.ambientes.map(a => a.grupo))].length} grupo(s), na ordem do documento`]);
    linhas.push(["Itens (piso, parede, teto…)", nIt, `✓ ${L.ligados} ligados à 📚 biblioteca · ${L.proprios} ficam como texto próprio${L.sugeridos ? ` · ${L.sugeridos} parecidos com a biblioteca (veja abaixo)` : ""}`]);
    linhas.push(["Acabamentos novos para a biblioteca", Object.keys(L.novos).length, "serão criados (você pode renomear o código depois)"]);
    linhas.push(["Capítulos técnicos", caps, "✓ vão para a aba 3"]);
    linhas.push(["Tabela de pontos elétricos", g.pontos ? g.pontos.linhas.length + " linhas" : "—", g.pontos ? "✓ vai para a aba 4" : ""]);
    linhas.push(["Marcas encontradas nos textos", Math.max(0, novasM) + " categoria(s) nova(s)", "✓ juntadas ao cadastro 🏷 (os textos passam a usar o cadastro)"]);
    linhas.push(["Exclusões e informações relevantes", g.excl.listas.length + " grupo(s)", "✓ vão para a aba 5"]);
    if (g.ignorados.length) linhas.push([`<span class="md-alerta">Trechos que não reconheci</span>`, g.ignorados.length, `<span class="md-alerta" title="${esc(g.ignorados.join("\n"))}">⚠ ${esc(g.ignorados.slice(0, 3).join(" · "))}${g.ignorados.length > 3 ? "…" : ""}</span>`]);
  } else if (p.tipo === "caixa") {
    const c = p.c;
    linhas.push(["Identificação", Object.values(c.ident).filter(Boolean).length, "✓ vai para a aba 6"]);
    linhas.push(["Seções", c.secoes.length, esc(c.secoes.map(s => s.titulo).join(" · "))]);
    linhas.push(["Tabelas", c.secoes.reduce((s, x) => s + x.blocos.filter(b => b.tipo === "tabela").length, 0), "✓ ficam editáveis na aba 6"]);
    linhas.push(["Partes montadas sozinhas", c.secoes.reduce((s, x) => s + x.blocos.filter(b => b.tipo === "auto").length, 0), "revestimentos, pontos, complementos e marcas saem dos ambientes e do cadastro"]);
    linhas.push(["Marcas", c.marcas.length + " categoria(s)", "✓ juntadas ao cadastro 🏷"]);
  } else {
    linhas.push(["Capítulos", p.inf.filter(x => x.t === "cap").length, esc(p.inf.filter(x => x.t === "cap").map(x => x.titulo).join(" · "))]);
    linhas.push(["Subtítulos", p.inf.filter(x => x.t === "sub").length, ""]);
    linhas.push(["Itens", p.inf.filter(x => x.t === "item").length, "✓ vão para a aba 7 (numeração automática)"]);
  }
  const tipoTxt = { geral: "memorial geral (construtora)", caixa: "memorial Caixa", infra: "memorial de infraestrutura (Caixa)" }[p.tipo];
  const existe = !!(db.memoriais || {})[p.k];
  main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(p.k)}">${esc(p.k)}</span><h2>⬆ Importar ${tipoTxt}</h2><span class="spacer"></span><button class="btn" data-a="impcancelar">Cancelar</button><button class="btn primary" data-a="impgravar">Gravar</button></div>
    <div class="br-prog">Arquivo: <b>${esc(p.arquivo)}</b> · nada foi gravado ainda.${existe ? ` <b>${p.tipo === "geral" ? "Os ambientes, capítulos, pontos e exclusões" : p.tipo === "caixa" ? "As seções da Caixa" : "A infraestrutura"} deste memorial serão substituídos.</b>` : ""}</div>
    <div class="br-sec"><table class="br-t im"><tr><th>O que encontrei</th><th>Qtd.</th><th>O que acontece</th></tr>${linhas.map(l => `<tr><td>${l[0]}</td><td>${l[1]}</td><td>${l[2]}</td></tr>`).join("")}</table></div>
    ${p.tipo === "geral" && p.lig.parecidos.length ? `<div class="br-sec"><h3>⚠ Textos quase iguais</h3>${p.lig.parecidos.map(([a, b]) => `<label class="md-par"><input type="checkbox" data-juntar="${esc(a + "|" + b)}" ${p.marcarJuntar[a + "|" + b] ? "checked" : ""}> Juntar <b>${esc(b)}</b> em <b>${esc(a)}</b>: “${esc(p.lig.novos[a].texto)}” ≈ “${esc(p.lig.novos[b].texto)}”</label>`).join("")}</div>` : ""}
    ${p.tipo === "geral" && Object.keys(p.lig.sugBib || {}).length ? `<div class="br-sec"><h3>⚠ Parecidos com textos que já estão na 📚 biblioteca</h3><div class="md-ajuda">Marcado = usa o texto da biblioteca (não cria outro parecido). Desmarque se for diferente de verdade.</div>${Object.entries(p.lig.sugBib).map(([ch, x]) => { const u = mdUso(x.cod), lb = mdBib().acab[x.cod]; return `<label class="md-par"><input type="checkbox" data-juntar="${esc("bib|" + ch)}" ${p.marcarJuntar["bib|" + ch] !== false ? "checked" : ""}> <b>${esc(x.item)}</b> (${x.n} ambiente${x.n > 1 ? "s" : ""}): usar <b>${esc(x.cod)}</b>${u.emp ? ` <span class="md-muted">(usado em ${esc(u.lista.join(", "))})</span>` : ""}<br>&nbsp;&nbsp;&nbsp;&nbsp;biblioteca: “${esc(lb.texto)}”<br>&nbsp;&nbsp;&nbsp;&nbsp;no Word: “${esc(x.texto)}”</label>`; }).join("")}</div>` : ""}
    ${p.tipo === "geral" ? `<div class="br-sec"><h3>Prévia dos ambientes</h3><div class="md-prev">${mdAgrupar(p.g.ambientes).map(g => `<b>${esc(g.grupo)}</b>: ${g.itens.map(s => s.ambs.map(a => esc((s.sub ? s.sub + " · " : "") + a.nome)).join(", ")).join(", ")}`).join("<br>")}</div></div>` : ""}
    <div class="br-prog">Antes de gravar, o app guarda uma cópia do atividades.json na pasta do backup (se estiver ligada) e oferece "Desfazer esta importação".</div>`;
}

// --- 🔀 parecidos na biblioteca (V1.00.42)
let mdBibPar = false, mdBibPares = [], mdUltimaJuncao = null;
function mdParesBib() {
  const a = mdBib().acab, cs = Object.keys(a), r = [];
  cs.forEach((x, i) => cs.slice(i + 1).forEach(y => { if (mdParecido(a[x].item, a[x].texto, a[y].item, a[y].texto)) r.push(mdUso(x).amb >= mdUso(y).amb ? [x, y] : [y, x]); }));
  return r;
}
function mdHtmlParecidos() {
  mdBibPares = mdParesBib(); const a = mdBib().acab;
  if (!mdBibPares.length) return `<div class="br-sec md-pares"><h3>🔀 Parecidos</h3><div class="md-muted">Nenhum texto parecido na biblioteca. 👍</div><button class="btn mini" data-a="bibparx">Fechar</button></div>`;
  const op = (c, i, on) => { const u = mdUso(c); return `<label class="md-parop"><input type="radio" name="mdpar${i}" value="${esc(c)}" ${on ? "checked" : ""}> <b>${esc(c)}</b> <span class="md-muted">· ${u.amb} ambiente(s)${u.emp ? " · " + esc(u.lista.join(", ")) : ""}</span><br>“${esc(a[c].texto)}”</label>`; };
  return `<div class="br-sec md-pares"><h3>🔀 ${mdBibPares.length} par(es) de textos parecidos</h3><div class="md-ajuda">Escolha o texto que fica e clique em <b>Juntar</b>: todos os ambientes, de todos os empreendimentos, passam a usar esse texto e o outro sai da biblioteca.</div>
    ${mdBibPares.map(([x, y], i) => `<div class="md-par-lin"><div class="md-par-ops">${op(x, i, true)}${op(y, i, false)}</div><button class="btn primary mini" data-a="bibjuntar" data-i="${i}">Juntar</button></div>`).join("")}
    <button class="btn mini" data-a="bibparx">Fechar</button></div>`;
}
async function mdJuntarBib(i) {
  const par = mdBibPares[i]; if (!par) return;
  const bib = mdBib(), sel = document.querySelector(`input[name="mdpar${i}"]:checked`), fica = sel ? sel.value : par[0], sai = par.find(c => c !== fica);
  const u = mdUso(sai), emit = u.lista.filter(k => db.memoriais[k] && db.memoriais[k].rev != null);
  if (!confirm(`Juntar ${sai} em ${fica}?\n\nFica: “${bib.acab[fica].texto}”\nSai: “${bib.acab[sai].texto}”\n\n${u.amb} ambiente(s) de ${u.emp} empreendimento(s)${u.emp ? " (" + u.lista.join(", ") + ")" : ""} passam a usar ${fica}. ${sai} sai da biblioteca.` +
    (emit.length ? `\n\nMemorial já emitido (${emit.join(", ")}): a mudança entra como alteração da próxima revisão (volta a MINUTA).` : "") + `\n\nAntes de juntar, o app guarda uma cópia de segurança.`)) return;
  const copia = await fxCopiaAntes();
  mdUltimaJuncao = { em: new Date().toISOString(), txt: `${sai} → ${fica}`, memoriais: JSON.parse(JSON.stringify(db.memoriais || {})), bib: JSON.parse(JSON.stringify(bib)) };
  try { await idbSet("mdAntesJuntar", JSON.stringify(mdUltimaJuncao)); } catch (e) {}
  Object.values(db.memoriais || {}).forEach(m => (m.ambientes || []).forEach(am => am.itens.forEach(it => { if (it.lib === sai) { it.lib = fica; m.upd = new Date().toISOString(); } })));
  if (!bib.acab[fica].curto && bib.acab[sai].curto) bib.acab[fica].curto = bib.acab[sai].curto;
  delete bib.acab[sai];
  persist({ semDesfazer: true }); renderMd();
  toast(`🔀 ${sai} juntado em ${fica} (${u.amb} ambiente(s)).${copia ? " Cópia: " + copia : ""}`);
}
function mdDesjuntar() {
  const u = mdUltimaJuncao; if (!u) return;
  if (!confirm(`Desfazer a junção ${u.txt}?\n\nOs memoriais e a 📚 biblioteca voltam a ficar como antes dela (alterações feitas depois também voltam).`)) return;
  db.memoriais = u.memoriais; db.memBiblioteca = u.bib; mdUltimaJuncao = null;
  try { idbSet("mdAntesJuntar", ""); } catch (e) {}
  persist({ semDesfazer: true }); renderMd(); toast("Junção desfeita.");
}

