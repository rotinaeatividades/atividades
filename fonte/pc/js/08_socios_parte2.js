
// ---- eventos
document.getElementById("brBtn").onclick = () => abrirBriefing(view.filtro || null);
document.getElementById("mdBtn").onclick = () => abrirMemorial(view.filtro || null);
document.getElementById("brOv").addEventListener("mousedown", e => { if (e.target.id === "brOv") fecharBriefing(); });
document.getElementById("brSide").addEventListener("click", e => {
  if (e.target.id === "brImpLado") { const f = document.getElementById("brFile"); f.value = ""; f.click(); return; }
  const it = e.target.closest(".br-item"); if (!it) return;
  if (brDraft && JSON.stringify(brDraft) !== JSON.stringify((db.briefings || {})[brSel]) && !confirm("Descartar as alterações deste briefing?")) return;
  salvarNotasJa(); brDraft = null; brImport = null; brRevisao = null;
  if (it.dataset.k === "__novo") {
    const id = "n" + uid(), ord = Math.max(0, ...blocosLista().map(x => x.ordem || 0)) + 1;
    db.blocos = db.blocos || {}; db.blocos[id] = { titulo: "Novo bloco", texto: "", upd: new Date().toISOString(), ordem: ord };
    persist({ semDesfazer: true }); brSel = "__nota:" + id; renderBr();
    const ti = document.getElementById("brNotaTit"); if (ti) { ti.focus(); ti.select(); }
    return;
  }
  brSel = it.dataset.k; renderBr(); document.getElementById("brMain").scrollTop = 0;
});
document.getElementById("brMain").addEventListener("click", e => {
  const id = e.target.id;
  if (id === "brFechar") return fecharBriefing();
  if (id === "brCriar") { db.briefings = db.briefings || {}; brDraft = novoBriefing(); renderBr(); return; }
  if (id === "brPadrao") { brPadraoOn = e.target.checked; return; }
  if (id === "brEditar") { brPadraoOn = true; brSocTabela = false; brDraft = brGarantirIds(JSON.parse(JSON.stringify(db.briefings[brSel]))); renderBr(); return; }
  if (id === "brCancelar") { brDraft = null; brRevisao = null; renderBr(); return; }
  if (id === "brSalvar") {
    const marcou = document.getElementById("brRev") && document.getElementById("brRev").checked;
    if (marcou) {
      if (brDraft.rev == null) {
        if (!confirm("Emitir este briefing como PRIMEIRA EMISSÃO – REVISÃO 00?\n\nA partir daí, ele deixa de ser minuta e as próximas revisões serão numeradas 01, 02…")) return;
        return brGravar({ n: 0, itens: [], resumo: "Primeira Emissão" });
      }
      const itens = revDiff(brDraft.revBase, brDraft.secoes);
      if (!itens.length) { if (confirm(`Não há nenhuma alteração desde a Revisão ${rev2(brDraft.rev)}.\n\nSalvar sem gerar revisão?`)) brGravar(null); return; }
      brRevisao = { itens, sel: itens.map(() => true), resumoEditado: false, resumo: revResumo(itens) };
      renderBr(); document.getElementById("brMain").scrollTop = 0; return;
    }
    return brGravar(null);
  }
  if (id === "rvVoltar") { brRevisao = null; renderBr(); return; }
  if (id === "rvSemRev") { brRevisao = null; return brGravar(null); }
  if (id === "rvEmitir") {
    const ap = brRevisao.itens.filter((_, i) => brRevisao.sel[i]);
    if (!ap.length) { toast("Marque pelo menos uma alteração, ou use “Salvar sem revisão”."); return; }
    const resumo = revResumo(ap);
    brRevisao = null;
    return brGravar({ n: brDraft.rev + 1, itens: ap, resumo });
  }
  if (id === "brExcluir") {
    if (!confirm(`Excluir o briefing de ${brSel}? As atividades não são afetadas.`)) return;
    delete db.briefings[brSel]; brDraft = null; persist({ semDesfazer: true }); renderBr(); toast("Briefing excluído."); return;
  }
  if (id === "brPdf") return gerarPdfBriefing(brSel);
  if (id === "brXlsx") return exportarBriefingXlsx(brSel);
  if (id === "npSalvar") { const v = document.getElementById("npTxt").value.trim(); db.brNotasPdf = v === BR_NOTAS_PADRAO ? undefined : v; if (db.brNotasPdf === undefined) delete db.brNotasPdf; persist({ semDesfazer: true }); toast("Notas do PDF salvas."); return; }
  if (id === "npPadrao") { document.getElementById("npTxt").value = BR_NOTAS_PADRAO; return; }
  if (id === "brLogo") {
    const b = db.briefings[brSel];
    if (b.logo && confirm("Este empreendimento já tem logotipo.\n\nOK = escolher outro arquivo · Cancelar = ver opção de remover")) { const f = document.getElementById("brLogoFile"); f.value = ""; f.click(); return; }
    if (b.logo) { if (confirm("Remover o logotipo deste empreendimento?")) { delete b.logo; b.upd = new Date().toISOString(); persist({ semDesfazer: true }); renderBr(); } return; }
    const f = document.getElementById("brLogoFile"); f.value = ""; f.click(); return;
  }
  if (id === "brImp") { const f = document.getElementById("brFile"); f.value = ""; f.click(); return; }
  if (id === "imCancelar") { brImport = null; renderBr(); return; }
  if (id === "imAplicar") return aplicarImport();
  if (id === "imTodos") { document.querySelectorAll(".imCk").forEach(c => c.checked = e.target.checked); return; }
  if (id === "brAtiv") { document.getElementById("brOv").hidden = true; openProjectPage(brSel); return; }
  if (brImport) return;
  const vb = e.target.closest(".br-vb");
  if (vb && !brDraft) { criarAtividadeVinculada(brSel, vb.dataset.vinc, vb.dataset.base); renderBr(); return; }
  if (!brDraft) {
    const c = e.target.closest(".cp[data-copy]"); if (!c) return;
    const v = c.dataset.copy; copyText(v);
    c.classList.add("copiado"); setTimeout(() => c.classList.remove("copiado"), 700);
    const num = v.replace(/\D/g, "");
    if (v.length <= 25 && /\d[\d.\-\/]+\d/.test(v) && num !== v && num.length >= 5) toast(`Copiado: ${v}`, "Copiar só os números", () => { copyText(num); toast(`Copiado: ${num}`); });
    else toast(`Copiado: ${v.length > 70 ? v.slice(0, 70) + "…" : v}`);
    return;
  }
  // ---- ações da edição
  const btn = e.target.closest("[data-a]"); if (!btn) return;
  const a = btn.dataset.a, secEl = btn.closest(".br-sec"), s = secEl ? brDraft.secoes[+secEl.dataset.s] : null, i = secEl ? +secEl.dataset.s : -1;
  if (a === "up" && i > 0) brDraft.secoes.splice(i - 1, 0, brDraft.secoes.splice(i, 1)[0]);
  else if (a === "down" && i < brDraft.secoes.length - 1) brDraft.secoes.splice(i + 1, 0, brDraft.secoes.splice(i, 1)[0]);
  else if (a === "delsec") { if (!confirm(`Apagar a seção "${s.titulo}"?`)) return; brDraft.secoes.splice(i, 1); }
  else if (a === "addc") s.campos.push({ id: "c" + uid(), r: "Novo campo", v: "" });
  else if (a === "delc") s.campos.splice(+btn.closest(".br-er").dataset.c, 1);
  else if (a === "addl") s.linhas.push(s.colunas.map(() => ""));
  else if (a === "dell") s.linhas.splice(+btn.closest("tr").dataset.l, 1);
  else if (a === "addcol") { s.colunas.push("Nova coluna"); s.cids.push("k" + uid()); s.linhas.forEach(l => l.push("")); }
  else if (a === "soctab") brSocTabela = !brSocTabela;
  else if (a === "socpop") { socAbrir(); return; }
  else if (a === "delcol") { const j = +btn.dataset.j; if (s.colunas.length < 2) return; s.colunas.splice(j, 1); s.cids.splice(j, 1); s.linhas.forEach(l => l.splice(j, 1)); }
  else if (a === "addsec") {
    const t = btn.dataset.t, id = "s" + uid();
    brDraft.secoes.push(t === "campos" ? { id, titulo: "Nova seção", tipo: t, campos: [{ id: "c" + uid(), r: "Novo campo", v: "" }] }
      : t === "tabela" ? { id, titulo: "Nova tabela", tipo: t, colunas: ["Coluna 1", "Coluna 2"], cids: ["k" + uid(), "k" + uid()], linhas: [["", ""]] } : { id, titulo: "Novo texto", tipo: t, texto: "" });
  } else return;
  const y = document.getElementById("brMain").scrollTop;
  renderBr(); document.getElementById("brMain").scrollTop = y;
  if (a === "addsec") { const m = document.getElementById("brMain"); m.scrollTop = m.scrollHeight; }
});
document.getElementById("brFile").addEventListener("change", e => { const f = e.target.files[0]; if (f) importarBriefingXlsx(f); });
document.getElementById("brLogoFile").addEventListener("change", e => {
  const f = e.target.files[0], k = brSel; if (!f || !(db.briefings || {})[k]) return;
  const img = new Image(), url = URL.createObjectURL(f);
  img.onload = () => {
    const esc_ = Math.min(1, 600 / img.width, 240 / img.height), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * esc_)); c.height = Math.max(1, Math.round(img.height * esc_));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    db.briefings[k].logo = c.toDataURL("image/png"); db.briefings[k].upd = new Date().toISOString();
    URL.revokeObjectURL(url); persist({ semDesfazer: true }); renderBr(); toast("Logotipo salvo — ele aparece no cabeçalho do PDF.");
  };
  img.onerror = () => toast("Não consegui abrir essa imagem.");
  img.src = url;
});
document.getElementById("brMain").addEventListener("change", e => {
  if (!brRevisao) return;
  if (e.target.id === "rvTodos") brRevisao.sel = brRevisao.sel.map(() => e.target.checked);
  else if (e.target.classList.contains("rvCk")) brRevisao.sel[+e.target.dataset.i] = e.target.checked;
  else return;
  document.querySelectorAll(".rvCk").forEach(c => c.checked = brRevisao.sel[+c.dataset.i]);

});
document.getElementById("brMain").addEventListener("input", e => {
  if (brRevisao && e.target.id === "rvResumo") { brRevisao.resumoEditado = true; return; }
  if (!brDraft) return;
  const el = e.target, secEl = el.closest(".br-sec"); if (!secEl) return;
  const s = brDraft.secoes[+secEl.dataset.s];
  if (el.classList.contains("br-tit")) s.titulo = el.value;
  else if (el.classList.contains("br-er-r")) s.campos[+el.closest(".br-er").dataset.c].r = el.value;
  else if (el.classList.contains("br-er-v")) s.campos[+el.closest(".br-er").dataset.c].v = el.value;
  else if (el.classList.contains("br-col")) s.colunas[+el.dataset.j] = el.value;
  else if (el.classList.contains("br-cel")) s.linhas[+el.closest("tr").dataset.l][+el.dataset.j] = el.value;
  else if (el.classList.contains("br-ta")) s.texto = el.value;
  if (el.tagName === "TEXTAREA") autoGrow(el);
});

