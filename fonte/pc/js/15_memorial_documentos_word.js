/* ---------- 📐 Documentos: cada memorial vira uma lista de blocos; depois vira Word (.docx) ou PDF ----------
   Blocos: { k: "titulo"|"faixa"|"h"|"p"|"tab"|"nota"|"quebra"|"ass", ... } */
function mdDataExtenso(d) { d = d || today0(); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; }
// texto com marcações simples → blocos  (## subtítulo numerado · ### título em maiúsculas · - item · [[PONTOS]])
function mdTextoBlocos(txt, m, num, extras) {
  const out = []; let sub = 0;
  String(mdExpandir(txt, m) || "").split("\n").forEach(l => {
    const t = l.trim(); if (!t) return;
    if (t === "[[PONTOS]]") { const p = m.pontos || {}; out.push({ k: "tab", cab: true, colunas: p.colunas || [], linhas: (p.linhas || []).filter(r => r.some(x => String(x).trim())), centro: true }); return; }
    let x;
    if ((x = t.match(/^##\s*(.+)$/)) && !t.startsWith("###")) { sub++; out.push({ k: "h", n: 2, t: num ? `${num}.${sub} ${x[1]}` : x[1] }); return; }
    if ((x = t.match(/^###\s*(.+)$/))) { out.push({ k: "p", t: x[1].toLocaleUpperCase("pt-BR"), b: true, ind: 1 }); return; }
    if ((x = t.match(/^[-•]\s*(.+)$/))) { out.push({ k: "p", t: "- " + x[1], ind: 1 }); return; }
    out.push({ k: "p", t, ind: 1 });
  });
  return out;
}
function mdLetra(i) { let s = ""; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(97 + r) + s; i = Math.floor((i - 1) / 26); } return s; }
// ambientes agrupados na ordem em que aparecem: [{ grupo, itens: [{ sub, ambs: [] }] }]
function mdAgrupar(ambs) {
  const gs = [];
  ambs.forEach(a => {
    let g = gs[gs.length - 1]; if (!g || g.grupo !== (a.grupo || "")) { g = { grupo: a.grupo || "", itens: [] }; gs.push(g); }
    let s = g.itens[g.itens.length - 1]; if (!s || !a.sub || s.sub !== a.sub) { s = { sub: a.sub || "", ambs: [] }; g.itens.push(s); }
    s.ambs.push(a);
  });
  return gs;
}
function mdItensBlocos(a, doc) {
  const out = [];
  a.itens.filter(it => mdDocsOk(it, doc)).forEach(it => {
    const t = doc === "com" ? mdCurto(it) : mdTexto(it);
    if (!String(t).trim()) return;
    if (norm(it.item) === "observacao") out.push({ k: "p", t: "(i) " + t, ind: 2 });
    else out.push({ k: "p", label: String(it.item).toLocaleUpperCase("pt-BR") + ":", t, ind: 2 });
  });
  return out;
}
function mdRevBlocos(m) {
  const rs = (m.revisoes || []).slice().sort((a, b) => b.n - a.n);
  if (!rs.length) return [];
  return [{ k: "faixa", t: "HISTÓRICO DE REVISÕES" }, { k: "tab", cab: true, colunas: ["Rev.", "Data", "Alterações"], larg: [12, 18, 70], linhas: rs.map(r => [rev2(r.n), fmtFull(r.data), r.resumo || (r.n === 0 ? "Primeira emissão" : "—")]) }];
}
// 1) Memorial geral, para a construtora
function mdDocConstrutora(k) {
  const m = mdGarantir(db.memoriais[k]), q = mdDoBriefing(k), B = [];
  B.push({ k: "tab", colunas: ["INCORPORAÇÃO", "ARQUITETURA I PAISAGISMO I INTERIORES"], cab: true, linhas: [[m.cab.incorp || "", m.cab.proj || ""]] });
  B.push({ k: "titulo", t: "MEMORIAL DESCRITIVO", sub: q.nome });
  B.push({ k: "faixa", t: "DADOS GERAIS DO EMPREENDIMENTO" });
  const dd = (m.dados || []).filter(d => String(d.r).trim() || String(d.v).trim());
  if (dd.length) B.push({ k: "tab", rotulos: true, larg: [24, 76], linhas: dd.map(d => [String(d.r).replace(/:?\s*$/, ":"), d.v + (d.extra ? "   ·   " + d.extra : "")]) });
  if (String(m.dadosNota || "").trim()) B.push({ k: "nota", t: m.dadosNota });
  const caps = m.estrutura.filter(e => (e.tipo === "cap" || e.tipo === "excl") && mdDocsOk(e, "obra"));
  B.push({ k: "faixa", t: "SUMÁRIO" });
  caps.forEach((e, i) => B.push({ k: "p", t: `${i + 1}. ${e.titulo}`, ind: 1, apertado: true }));
  if (m.estrutura.some(e => e.tipo === "info")) B.push({ k: "p", t: "INFORMAÇÕES RELEVANTES", ind: 1, apertado: true });
  let n = 0;
  m.estrutura.forEach(e => {
    if (!mdDocsOk(e, "obra")) return;
    if (e.tipo === "faixa") B.push({ k: "faixa", t: e.titulo });
    else if (e.tipo === "cap") { n++; B.push({ k: "h", n: 1, t: `${n}. ${e.titulo}` }); B.push(...mdTextoBlocos(e.texto, m, n)); }
    else if (e.tipo === "acab") {
      mdAgrupar(m.ambientes.filter(a => mdDocsOk(a, "obra"))).forEach(g => {
        if (g.grupo) B.push({ k: "h", n: 3, t: g.grupo.toLocaleUpperCase("pt-BR") });
        g.itens.forEach((s, si) => {
          const L = mdLetra(si);
          if (s.sub) { B.push({ k: "p", t: `${L}) ${s.sub}`, b: true, ind: 1 }); s.ambs.forEach((a, ai) => { B.push({ k: "p", t: `${L}.${ai + 1}) ${a.nome}`, b: true, ind: 1 }); B.push(...mdItensBlocos(a, "obra")); }); }
          else s.ambs.forEach(a => { B.push({ k: "p", t: `${L}) ${a.nome}`, b: true, ind: 1 }); B.push(...mdItensBlocos(a, "obra")); });
        });
      });
    } else if (e.tipo === "excl") {
      n++; B.push({ k: "h", n: 1, t: `${n}. ${e.titulo}` });
      String(m.excl.intro || "").split("\n").filter(x => x.trim()).forEach(t => B.push({ k: "p", t, ind: 1 }));
      const ls = (m.excl.listas || []).filter(l => l.itens.some(x => String(x).trim()));
      if (ls.length) B.push({ k: "tab", cab: true, larg: [22, 78], colunas: ["Exclusões", "Itens que NÃO serão fornecidos"], linhas: ls.map(l => [l.grupo + ":", l.itens.filter(x => String(x).trim()).map(x => "- " + x).join("\n")]) });
      String(m.excl.fecho || "").split("\n").filter(x => x.trim()).forEach(t => B.push({ k: "p", t, ind: 1 }));
    } else if (e.tipo === "info") {
      B.push({ k: "faixa", t: e.titulo || "INFORMAÇÕES RELEVANTES" });
      String(m.info || "").split("\n").filter(x => x.trim()).forEach(t => B.push({ k: "p", t, ind: /^[a-z]\.\d+\)/.test(t.trim()) ? 2 : 1 }));
    }
  });
  B.push({ k: "p", t: `${mdTxtPadrao("cidade")}, ${mdDataExtenso()}`, esp: true });
  B.push(...mdRevBlocos(m));
  return { blocos: B, titulo: `MEMORIAL DESCRITIVO · ${q.nome}`, tipo: "Versão para a construtora", arquivo: `Memorial descritivo - ${q.nome} - construtora` };
}
// 2) Comercial (simplificado; textos curtos)
function mdDocComercial(k, paraPdf) {
  const m = mdGarantir(db.memoriais[k]), q = mdDoBriefing(k), B = [];
  B.push({ k: "titulo", t: "MEMORIAL DESCRITIVO", sub: q.nome });
  B.push({ k: "h", n: 1, t: "1. INCORPORAÇÃO" });
  B.push({ k: "p", label: "INCORPORADORA:", t: [q.spe || "[SPE]", "pessoa jurídica de direito privado", q.cnpj && `inscrita no CNPJ/MF sob nº ${q.cnpj}`, q.sede && `com sede na ${q.sede}`].filter(Boolean).join(", ") + "." });
  B.push({ k: "h", n: 1, t: "2. PROJETO" });
  [["NOME COMERCIAL", q.nome], ["PROJETO DE ARQUITETURA", q.arq], ["PROJETO DE INTERIORES", q.int], ["PROJETO DE PAISAGISMO", q.pais], ["ENDEREÇO", q.endereco]]
    .filter(x => String(x[1] || "").trim()).forEach(([r, v]) => B.push({ k: "p", label: r + ":", t: v }));
  (m.dados || []).filter(d => String(d.v).trim() && !/^endere/i.test(norm(d.r)) && !/^uso$/.test(norm(d.r).trim())).forEach(d => B.push({ k: "p", label: String(d.r).replace(/:\s*$/, "").toLocaleUpperCase("pt-BR") + ":", t: d.v + (d.extra ? " · " + d.extra : "") }));
  let s2 = 0;
  if (String(m.descricao || "").trim()) { s2++; B.push({ k: "h", n: 2, t: `2.${s2}. DESCRIÇÃO GERAL DO PROJETO` }); B.push(...mdTextoBlocos(m.descricao, m)); }
  if (!paraPdf) { s2++; B.push({ k: "h", n: 2, t: `2.${s2}. PLANTAS DO EMPREENDIMENTO` }); B.push({ k: "nota", t: "[Inserir aqui as plantas do empreendimento quando estiverem prontas.]" }); }
  B.push({ k: "h", n: 1, t: "3. ACABAMENTOS" });
  String(mdTxtPadrao("comIntro") || "").split("\n").filter(x => x.trim()).forEach(t => B.push({ k: "p", t }));
  let s3 = 0;
  const secs = [];
  m.ambientes.filter(a => mdDocsOk(a, "com")).forEach(a => { const ult = secs[secs.length - 1]; if (ult && ult.grupo === (a.grupo || "") && ult.sub === (a.sub || "")) ult.ambs.push(a); else secs.push({ grupo: a.grupo || "", sub: a.sub || "", ambs: [a] }); });
  secs.map(s => ({ grupo: s.grupo, itens: [s] })).forEach(g => g.itens.forEach(s => {
    s3++; let s4 = 0;
    B.push({ k: "h", n: 2, t: `3.${s3}. ${[g.grupo, s.sub].filter(Boolean).join(" – ").toLocaleUpperCase("pt-BR")}` });
    s.ambs.forEach(a => {
      const its = a.itens.filter(it => mdDocsOk(it, "com") && String(mdCurto(it)).trim());
      if (!its.length) return;
      s4++; B.push({ k: "p", t: `3.${s3}.${s4}. ${a.nome.toLocaleUpperCase("pt-BR")}`, b: true });
      its.forEach(it => B.push({ k: "p", bullet: true, label: (norm(it.item) === "observacao" ? "Observação" : it.item) + ":", t: mdCurto(it), ind: 1 }));
    });
  }));
  const mc = mdBib().marcas.filter(c => c.marcas.length);
  if (mc.length) { s3++; B.push({ k: "h", n: 2, t: `3.${s3}. FORNECEDORES DESTE EMPREENDIMENTO` }); mc.forEach(c => B.push({ k: "p", bullet: true, label: c.cat.toLocaleUpperCase("pt-BR") + ":", t: c.marcas.join(", ") + ".", ind: 1 })); }
  const caps = m.estrutura.filter(e => e.tipo === "cap" && mdDocsOk(e, "com") && String(e.curto || e.texto || "").trim());
  if (caps.length) {
    B.push({ k: "h", n: 1, t: "4. DEMAIS ELEMENTOS CONSTRUTIVOS" });
    caps.forEach((e, i) => { B.push({ k: "h", n: 2, t: `4.${i + 1}. ${e.titulo}` }); B.push(...mdTextoBlocos(String(e.curto || "").trim() ? e.curto : e.texto, m).filter(b => b.k !== "tab" || b.linhas.length)); });
  }
  B.push({ k: "h", n: 1, t: `${caps.length ? 5 : 4}. OBSERVAÇÕES GERAIS` });
  String(m.info || "").split("\n").filter(x => x.trim()).forEach(t => B.push({ k: "p", bullet: !/^[a-z]\.\d+\)/.test(t.trim()), t: t.replace(/^[a-z]\)\s*/, ""), ind: /^[a-z]\.\d+\)/.test(t.trim()) ? 2 : 1 }));
  return { blocos: B, titulo: `MEMORIAL DESCRITIVO · ${q.nome}`, tipo: "Memorial comercial", arquivo: `Memorial descritivo - ${q.nome} - comercial`,
    rodape: `Esta página é parte integrante do Memorial Descritivo ${m.rev == null ? "(minuta)" : "R-" + rev2(m.rev)} do empreendimento ${q.nome}` };
}
// 3) Caixa (habitação e equipamento comunitário)
function mdTabRevestimentos(m) {
  const pega = (a, re) => a.itens.filter(it => mdDocsOk(it, "cx") && re.test(norm(it.item))).map(it => mdTexto(it)).filter(Boolean);
  const linhas = m.ambientes.filter(a => mdDocsOk(a, "cx")).map(a => {
    const piso = pega(a, /^piso/), rod = pega(a, /^rodape/), par = pega(a, /^parede/), teto = pega(a, /^teto|^forro/), pei = pega(a, /^peitoril|^guarda/);
    return [mdPrivativo(a) ? "ÁREA PRIVATIVA" : "ÁREA COMUM", (a.sub ? a.sub + " — " : "") + a.nome, [...piso, ...rod.map(r => "Rodapé: " + r)].join("\n") || "Não se aplica",
      par.join("\n") || "Não se aplica", teto.join("\n") || "Não se aplica", pei.join("\n") || "Não se aplica"];
  });
  return { k: "tab", cab: true, titulo: "REVESTIMENTOS, ACABAMENTOS E PINTURA", colunas: ["", "AMBIENTE", "PISO, RODAPÉ E SOLEIRA", "PAREDE", "TETO", "PEITORIL"], larg: [9, 17, 20, 22, 20, 12], linhas, peq: true };
}
function mdTabComplementos(m) {
  const fora = /^(piso|rodape|parede|teto|forro|peitoril|guarda|esquadria)/;
  const linhas = [];
  m.ambientes.filter(a => mdDocsOk(a, "cx")).forEach(a => {
    const t = a.itens.filter(it => mdDocsOk(it, "cx") && !fora.test(norm(it.item)) && String(mdTexto(it)).trim()).map(it => (norm(it.item) === "observacao" ? "" : it.item + ": ") + mdTexto(it));
    if (t.length) linhas.push([String(linhas.length + 1), (a.sub ? a.sub + " — " : "") + a.nome, t.join("\n")]);
  });
  return { k: "tab", titulo: "COMPLEMENTOS", larg: [6, 26, 68], linhas, peq: true };
}
function mdTabPontosCx(m) {
  const p = m.pontos || {}, ls = (p.linhas || []).filter(r => r.some(x => String(x).trim()));
  return { k: "tab", cab: true, titulo: "INSTALAÇÕES ELÉTRICAS – NÚMERO DE PONTOS", colunas: ["", ...(p.colunas || [])],
    linhas: [...ls.map(r => ["ÁREA PRIVATIVA", ...r]), ["ÁREA COMUM", "Ambientes de uso comum", ...((p.colunas || []).slice(1).map(() => "Conforme projeto"))]], peq: true, centro: true };
}
function mdTabMarcasCx() {
  const mc = mdBib().marcas.filter(c => c.marcas.length);
  return mc.length ? { k: "tab", titulo: "MARCAS", larg: [34, 66], linhas: mc.map(c => [c.cat, c.marcas.join(", ") + "."]), peq: true } : null;
}
function mdIdentFinal(m, k) {            // identificação da Caixa: o que está na aba 6; o que estiver vazio vem do 📒 briefing
  const id = (m.caixa && m.caixa.ident) || {}, br = k ? mdIdentDoBriefing(k) : {}, r = {};
  ["proponente", "construtora", "empreendimento", "endereco", "cidade"].forEach(c => { r[c] = String(id[c] || "").trim() || String(br[c] || "").trim(); });
  return r;
}
function mdCabCaixa(m, sub, k) {
  const id = mdIdentFinal(m, k);
  return [{ k: "tab", colunas: ["MEMORIAL DESCRITIVO - Especificações"], cab: true, linhas: [[sub]], cxCab: "sub" },
    { k: "p", t: "IDENTIFICAÇÃO:", b: true, esp: true, cxCab: "tit" },
    ...[["Proponente", id.proponente], ["Construtora", id.construtora], ["Empreendimento", id.empreendimento], ["Endereço", id.endereco], ["Cidade", id.cidade]]
      .map(([r, v], i) => ({ k: "p", label: r + ":", t: String(v || "").toLocaleUpperCase("pt-BR"), ind: 1, apertado: true, cxCab: "lin", i }))];
}
function mdAssCaixa(m, k) {
  const id = mdIdentFinal(m, k);
  return [{ k: "p", t: `${mdTxtPadrao("cidade")}, ${mdDataExtenso()}.`, esp: true },
    { k: "ass", linhas: [[`Resp. Técnico Construtora\n${String(id.construtora || "").toLocaleUpperCase("pt-BR")}`, `Proponente\n${String(id.proponente || "").toLocaleUpperCase("pt-BR")}`], ["CAIXA – Visto do Profissional Eng./Arq.", ""]] }];
}
function mdDocCaixa(k) {
  const m = mdGarantir(db.memoriais[k]), q = mdDoBriefing(k), B = [...mdCabCaixa(m, "HABITAÇÃO E EQUIPAMENTO COMUNITÁRIO", k)];
  let jaMarcas = false;
  m.caixa.secoes.forEach(s => {
    B.push({ k: "h", n: 1, t: s.titulo });
    s.blocos.forEach(b => {
      if (b.tipo === "auto") {
        const t = b.qual === "revestimentos" ? mdTabRevestimentos(m) : b.qual === "complementos" ? mdTabComplementos(m) : b.qual === "pontos" ? mdTabPontosCx(m) : b.qual === "marcas" ? (jaMarcas ? null : mdTabMarcasCx()) : null;
        if (b.qual === "marcas") jaMarcas = true;
        if (t) B.push(t);
      } else if (b.tipo === "texto") String(b.texto || "").split("\n").filter(x => x.trim()).forEach(t => B.push({ k: "p", t: mdExpandir(t, m) }));
      else if (b.tipo === "tabela") {
        const ls = (b.linhas || []).filter(r => r.some(x => String(x).trim()));
        if (!ls.length && !(b.colunas || []).some(c => String(c).trim())) { if (b.titulo) B.push({ k: "p", t: b.titulo, b: true }); return; }
        B.push({ k: "tab", titulo: b.titulo, cab: (b.colunas || []).some(c => String(c).trim()), colunas: b.colunas || [], linhas: ls.map(r => r.map(x => mdExpandir(x, m))), peq: true });
      }
    });
  });
  B.push(...mdAssCaixa(m, k));
  return { blocos: B, titulo: `MEMORIAL DESCRITIVO CAIXA · ${q.nome}`, tipo: "Modelo Caixa", arquivo: `Memorial Caixa - ${q.nome}` };
}
// 4) Infraestrutura (Caixa): numeração automática (1, 1.1, 1.1.1)
function mdInfraNumeros(lista) {
  let c = 0, s = 0, i = 0; const temSub = [];
  lista.forEach((x, j) => { if (x.t === "cap") { c++; temSub[c] = false; } else if (x.t === "sub") temSub[c] = true; });
  c = 0;
  return lista.map(x => {
    if (x.t === "cap") { c++; s = 0; i = 0; return String(c); }
    if (x.t === "sub") { s++; i = 0; return `${c}.${s}`; }
    i++; return temSub[c] && s ? `${c}.${s}.${i}` : `${c}.${i}`;
  });
}
function mdDocInfra(k) {
  const m = mdGarantir(db.memoriais[k]), q = mdDoBriefing(k), B = [...mdCabCaixa(m, "INFRAESTRUTURA", k)], nums = mdInfraNumeros(m.infra);
  let tab = null;
  const fecha = () => { if (tab && tab.linhas.length) B.push(tab); tab = null; };
  m.infra.forEach((x, j) => {
    if (x.t === "cap") { fecha(); B.push({ k: "h", n: 1, t: `${nums[j]}  ${x.titulo}` }); tab = { k: "tab", larg: [9, 22, 69], linhas: [], peq: true, faixas: [] }; return; }
    if (!tab) tab = { k: "tab", larg: [9, 22, 69], linhas: [], peq: true, faixas: [] };
    if (x.t === "sub") { tab.faixas.push(tab.linhas.length); tab.linhas.push([`${nums[j]}  ${x.titulo}`]); return; }
    tab.linhas.push([nums[j], x.titulo, mdExpandir(x.texto, m)]);
  });
  fecha();
  B.push(...mdAssCaixa(m, k));
  return { blocos: B, titulo: `MEMORIAL DE INFRAESTRUTURA · ${q.nome}`, tipo: "Modelo Caixa", arquivo: `Memorial de infraestrutura - ${q.nome}` };
}

/* ---------- Word (.docx) sem biblioteca: o mesmo zip do Excel ---------- */
const MD_AZUL = "0C2140", MD_AZUL_CLARO = "E7EEF8";
function mdRun(t, o = {}) {
  const rp = `${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.cor ? `<w:color w:val="${o.cor}"/>` : ""}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ""}`;
  return String(t).split("\n").map((l, i) => `<w:r>${rp ? `<w:rPr>${rp}</w:rPr>` : ""}${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${xEsc(l)}</w:t></w:r>`).join("");
}
function mdPara(runs, o = {}) {
  const pp = `${o.estilo ? `<w:pStyle w:val="${o.estilo}"/>` : ""}${o.keep ? "<w:keepNext/>" : ""}${o.quebra ? "<w:pageBreakBefore/>" : ""}${o.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>` : ""}<w:spacing w:before="${o.antes || 0}" w:after="${o.depois != null ? o.depois : 80}"/>${o.ind ? `<w:ind w:left="${o.ind * 284}"/>` : ""}${o.jc ? `<w:jc w:val="${o.jc}"/>` : ""}`;
  return `<w:p><w:pPr>${pp}</w:pPr>${runs}</w:p>`;
}
function mdDocxTabela(b, larguraTotal) {
  const ncol = Math.max(b.colunas ? b.colunas.length : 0, ...b.linhas.map(r => r.length), 1);
  const larg = b.larg && b.larg.length === ncol ? b.larg : Array.from({ length: ncol }, () => 100 / ncol);
  const w = larg.map(p => Math.round(larguraTotal * p / 100));
  const sz = b.peq ? 16 : 18;
  const cel = (t, j, span, o = {}) => {
    const wd = w.slice(j, j + span).reduce((s, x) => s + x, 0);
    return `<w:tc><w:tcPr><w:tcW w:w="${wd}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ""}${o.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shd}"/>` : ""}<w:vAlign w:val="center"/></w:tcPr>${mdPara(mdRun(t, { b: o.b, cor: o.cor, sz }), { depois: 0, jc: o.centro ? "center" : null })}</w:tc>`;
  };
  const linha = (r, o = {}) => {
    const cs = []; let j = 0;
    r.forEach((t, i) => { const span = i === r.length - 1 ? ncol - j : 1; cs.push(cel(t, j, span, { ...o, b: o.b || (b.rotulos && i === 0), shd: o.shd || (b.rotulos && i === 0 ? "F3F6FA" : null), centro: o.centro || (b.centro && i > 0) })); j += span; });
    return `<w:tr>${o.cab ? "<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>" : "<w:trPr><w:cantSplit/></w:trPr>"}${cs.join("")}</w:tr>`;
  };
  const rows = [];
  if (b.titulo) rows.push(linha([b.titulo], { b: true, shd: MD_AZUL, cor: "FFFFFF", cab: true }));
  if (b.cab && b.colunas && b.colunas.length) rows.push(linha(b.colunas, { b: true, shd: MD_AZUL_CLARO, cor: MD_AZUL, cab: true, centro: true }));
  b.linhas.forEach((r, i) => rows.push((b.faixas || []).includes(i) ? linha(r, { b: true, shd: MD_AZUL_CLARO, cor: MD_AZUL }) : linha(r)));
  const bd = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(x => `<w:${x} w:val="single" w:sz="4" w:space="0" w:color="BFC7D2"/>`).join("")}</w:tblBorders>`;
  return `${b.rotulos || b.livre ? MD_LIVRE : ""}<w:tbl><w:tblPr><w:tblW w:w="${larguraTotal}" w:type="dxa"/>${bd}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(x => `<w:gridCol w:w="${x}"/>`).join("")}</w:tblGrid>${rows.join("")}</w:tbl>${mdPara("", { depois: 60 })}`;
}
function mdMarcaDagua() { return `<w:p><w:pPr><w:spacing w:after="0"/></w:pPr><w:r><w:pict><v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e"><v:formulas><v:f eqn="sum #0 0 10800"/><v:f eqn="prod #0 2 1"/><v:f eqn="sum 21600 0 @1"/><v:f eqn="sum 0 0 @2"/><v:f eqn="sum 21600 0 @3"/><v:f eqn="if @0 @3 0"/><v:f eqn="if @0 21600 @1"/><v:f eqn="if @0 0 @2"/><v:f eqn="if @0 @4 21600"/><v:f eqn="mid @5 @6"/><v:f eqn="mid @8 @5"/><v:f eqn="mid @7 @8"/><v:f eqn="mid @6 @7"/><v:f eqn="sum @6 0 @5"/></v:formulas><v:path textpathok="t" o:connecttype="custom"/><v:textpath on="t" fitshape="t"/><o:lock v:ext="edit" text="t" shapetype="t"/></v:shapetype><v:shape id="MarcaMinuta" o:spid="_x0000_s2049" type="#_x0000_t136" style="position:absolute;margin-left:0;margin-top:0;width:460pt;height:115pt;rotation:315;z-index:-251657216;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" fillcolor="#c0c0c0" stroked="f"><v:fill opacity=".35"/><v:textpath style="font-family:&quot;Calibri&quot;;font-size:1pt" string="MINUTA"/></v:shape></w:pict></w:r></w:p>`; }
function mdDocx(doc, m) {
  const LARG = 9638;            // A4 com margens de 2 cm (em twips)
  const corpo = doc.blocos.map((b, i) => {
    if (b.k === "titulo") return mdPara(mdRun(b.t, { b: true, sz: 32, cor: MD_AZUL }), { jc: "center", antes: 200, depois: 0 }) + mdPara(mdRun(b.sub || "", { b: true, sz: 26, cor: MD_AZUL }), { jc: "center", depois: 60 }) + mdPara(mdRun(mdRevTxt(m), { sz: 18, cor: mdMinuta(m) ? "B3261E" : "555555" }), { jc: "center", depois: 200 });
    if (b.k === "faixa") return mdPara(mdRun(b.t, { b: true, cor: "FFFFFF", sz: 21 }), { shd: MD_AZUL, keep: true, antes: 220, depois: 120, ind: 0 });
    if (b.k === "h") return mdPara(mdRun(b.t, { b: true, cor: MD_AZUL, sz: b.n === 1 ? 21 : 20 }), { keep: true, antes: b.n === 1 ? 200 : 120, depois: 80, shd: b.n === 3 ? MD_AZUL_CLARO : null });
    if (b.k === "p") return mdPara((b.bullet ? mdRun("• ") : "") + (b.label ? mdRun(b.label + " ", { b: true, cor: MD_AZUL }) : "") + mdRun(b.t, { b: b.b }), { ind: b.ind || 0, keep: b.b || (doc.blocos[i + 1] || {}).k === "ass" || (b.apertado && (doc.blocos[i + 1] || {}).apertado), depois: b.apertado ? 20 : 80, antes: b.esp ? 240 : 0, jc: b.label || b.apertado || b.b ? null : "both" });
    if (b.k === "nota") return mdPara(mdRun(b.t, { i: true, sz: 17, cor: "666666" }), { ind: 0 });
    if (b.k === "tab") return mdDocxTabela(b, LARG);
    if (b.k === "quebra") return mdPara("", { quebra: true });
    if (b.k === "ass") return b.linhas.map(par => mdDocxTabela({ linhas: [par.map(t => "\n\n______________________________\n" + t)], larg: par.map(() => 100 / par.length), centro: false, livre: true }, LARG).replace(/<w:tblBorders>[\s\S]*?<\/w:tblBorders>/, "<w:tblBorders><w:top w:val=\"nil\"/><w:left w:val=\"nil\"/><w:bottom w:val=\"nil\"/><w:right w:val=\"nil\"/><w:insideH w:val=\"nil\"/><w:insideV w:val=\"nil\"/></w:tblBorders>")).join("");
    return "";
  }).join("");
  const minuta = mdMinuta(m);
  const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"`;
  const marcaDagua = minuta ? mdMarcaDagua() : "";
  const cab = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${marcaDagua}<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="${MD_AZUL}"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="${LARG}"/></w:tabs><w:spacing w:after="0"/></w:pPr>${mdRun(doc.titulo, { b: true, sz: 16, cor: MD_AZUL })}<w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:tab/></w:r>${mdRun(minuta ? "MINUTA — " + (m.rev == null ? "não emitido" : "alterações após a Rev. " + rev2(m.rev)) : mdRevTxt(m), { sz: 16, b: minuta, cor: minuta ? "B3261E" : MD_AZUL })}</w:p><w:p><w:pPr><w:spacing w:after="120"/></w:pPr>${mdRun(doc.tipo, { sz: 15, cor: "777777" })}</w:p></w:hdr>`;
  const fld = c => `<w:r><w:rPr><w:sz w:val="15"/><w:color w:val="777777"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="15"/><w:color w:val="777777"/></w:rPr><w:instrText xml:space="preserve"> ${c} </w:instrText></w:r><w:r><w:rPr><w:sz w:val="15"/><w:color w:val="777777"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="15"/><w:color w:val="777777"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="15"/><w:color w:val="777777"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>`;
  const rod = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="BBBBBB"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="${LARG}"/></w:tabs><w:spacing w:after="0"/></w:pPr>${mdRun(doc.rodape || "Setor de Incorporação · Blue Empreendimentos", { sz: 15, cor: "777777" })}<w:r><w:rPr><w:sz w:val="15"/></w:rPr><w:tab/></w:r>${mdRun("Página ", { sz: 15, cor: "777777" })}${fld("PAGE")}${mdRun(" de ", { sz: 15, cor: "777777" })}${fld("NUMPAGES")}</w:p></w:ftr>`;
  const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corpo}<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="510" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
  const arquivos = [
    { nome: "[Content_Types].xml", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { nome: "_rels/.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { nome: "docProps/core.xml", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xEsc(doc.titulo)}</dc:title><dc:creator>Setor de Incorporação</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>` },
    { nome: "word/_rels/document.xml.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>` },
    { nome: "word/document.xml", texto: mdWordArrumar(documento, 20) },
    { nome: "word/styles.xml", texto: estilos },
    { nome: "word/header1.xml", texto: cab },
    { nome: "word/footer1.xml", texto: rod }
  ];
  return new Blob([zipCriar(arquivos)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
function mdArquivoNome(t) { return String(t).replace(/[\\/:*?"<>|–]+/g, "-").replace(/\s+/g, " ").trim(); }
function mdBaixar(blob, nome) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function mdGerar(k, qual) {
  const m = db.memoriais[k]; if (!m) return;
  const doc = qual === "obra" ? mdDocConstrutora(k) : qual === "cx" ? mdDocCaixa(k) : qual === "infra" ? mdDocInfra(k) : mdDocComercial(k, qual === "compdf");
  if (qual === "compdf") return mdPdfComercial(k, doc);
  const nome = `${mdArquivoNome(doc.arquivo)} - ${mdMinuta(m) ? "MINUTA" : "Rev " + rev2(m.rev)} - ${iso(today0())}.docx`;
  const aviso = `📄 "${nome}" salvo na pasta de Downloads.${mdMinuta(m) ? " Sai com a marca MINUTA (há alterações não emitidas)." : ""}`;
  if (typeof MD_MOLDES !== "undefined" && MD_MOLDES[qual]) {       // construtora, Caixa e infraestrutura: no molde do Word original
    mdDocxMolde(doc, m, qual, k).then(blob => { mdBaixar(blob, nome); toast(aviso); })
      .catch(e => { console.error(e); mdBaixar(mdDocx(doc, m), nome); toast("⚠ Não consegui usar o modelo original; saiu no modelo simples. " + aviso); });
    return nome;
  }
  mdBaixar(mdDocx(doc, m), nome);
  toast(aviso);
  return nome;
}
// Comercial em PDF (janela de impressão, igual ao briefing)
function mdHtmlBlocos(B) {
  const e = t => esc(t).replace(/\n/g, "<br>");
  return B.map(b => {
    if (b.k === "titulo") return "";
    if (b.k === "faixa") return `<h2 class="fx">${e(b.t)}</h2>`;
    if (b.k === "h") return b.n === 1 ? `<h2>${e(b.t)}</h2>` : `<h3>${e(b.t)}</h3>`;
    if (b.k === "p") return `<p class="${b.bullet ? "bl" : ""} i${b.ind || 0} ${b.b ? "b" : ""}">${b.label ? `<b>${e(b.label)}</b> ` : ""}${e(b.t)}</p>`;
    if (b.k === "nota") return `<p class="nota">${e(b.t)}</p>`;
    if (b.k === "tab") return `<table class="tb">${b.titulo ? `<tr><th colspan="9" class="tt">${e(b.titulo)}</th></tr>` : ""}${b.cab ? `<tr>${b.colunas.map(c => `<th>${e(c)}</th>`).join("")}</tr>` : ""}${b.linhas.map(r => `<tr>${r.map(c => `<td>${e(c)}</td>`).join("")}</tr>`).join("")}</table>`;
    return "";
  }).join("");
}
function mdPdfComercial(k, doc) {
  const m = db.memoriais[k], q = mdDoBriefing(k), b = (db.briefings || {})[k] || {}, minuta = mdMinuta(m);
  const logoEmp = b.logo ? `<img src="${b.logo}" alt="">` : `<span class="nm">${esc(q.nome)}</span>`;
  const html = `<!DOCTYPE html><html lang="pt-br"><head><meta charset="utf-8"><title>${esc(doc.arquivo)}</title><style>
    @page { size: A4; margin: 0; }
    body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 10pt; color: #1b1f24; margin: 0; }
    table.pagina { width: 100%; border-collapse: collapse; }
    table.pagina > thead > tr > td { padding: 10mm 14mm 0; }
    table.pagina > tfoot > tr > td { height: 14mm; padding: 0 14mm; font-size: 8pt; color: #777; vertical-align: top; }
    table.pagina > tbody > tr > td { padding: 0 14mm; }
    .cab { display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #b9cbe6; padding-bottom: 2.5mm; margin-bottom: 5mm; height: 11mm; }
    .cab img { max-height: 10mm; max-width: 55mm; object-fit: contain; } .cab .blue { max-height: 7mm; opacity: .85; } .cab .nm { font-size: 9pt; color: #0c2140; font-weight: 700; }
    .rvh { font-size: 8.5pt; color: #0c2140; font-weight: 600; } .rvh.mi { color: #b3261e; }
    header { text-align: center; margin: 6mm 0 8mm; } header small { color: #0c2140; letter-spacing: 2px; font-weight: 700; font-size: 9pt; } header h1 { margin: 4px 0; color: #0c2140; font-size: 22pt; }
    h2 { font-size: 11pt; margin: 12px 0 6px; padding: 3px 7px; background: #e7eef8; border-left: 4px solid #0c2140; color: #0c2140; break-after: avoid; }
    h2.fx { background: #0c2140; color: #fff; }
    h3 { font-size: 10pt; color: #0c2140; margin: 10px 0 4px; break-after: avoid; }
    p { margin: 2px 0 3px; line-height: 1.4; text-align: justify; } p.b { font-weight: 700; color: #0c2140; margin-top: 7px; break-after: avoid; } p.i1 { margin-left: 5mm; } p.i2 { margin-left: 10mm; }
    p.bl::before { content: "•"; margin-right: 5px; color: #0c2140; } p b { color: #0c2140; } .nota { color: #777; font-style: italic; }
    .tb { width: 100%; border-collapse: collapse; font-size: 8.8pt; margin: 4px 0 8px; } .tb th { background: #eef3fa; color: #0c2140; text-align: left; } .tb th.tt { background: #0c2140; color: #fff; }
    .tb th, .tb td { border: 1px solid #dcdcdc; padding: 3px 6px; vertical-align: top; } .tb tr { break-inside: avoid; }
    .marca { position: fixed; top: 45%; left: 0; right: 0; text-align: center; transform: rotate(-35deg); font-size: 110pt; font-weight: 800; color: rgba(179,38,30,.07); letter-spacing: 12px; z-index: 0; pointer-events: none; }
  </style></head><body>${minuta ? `<div class="marca">MINUTA</div>` : ""}
  <table class="pagina"><thead><tr><td><div class="cab">${logoEmp}<span class="rvh ${minuta ? "mi" : ""}">${esc(minuta ? "MINUTA — NÃO EMITIDO" : mdRevTxt(m))}</span><img class="blue" src="${BLUE_LOGO}" alt="Blue"></div></td></tr></thead>
  <tfoot><tr><td>${esc(doc.rodape || "")}</td></tr></tfoot>
  <tbody><tr><td><header><small>MEMORIAL DESCRITIVO</small><h1>${esc(q.nome)}</h1><div class="rvh ${minuta ? "mi" : ""}">${esc(mdRevTxt(m))}</div></header>
  ${mdHtmlBlocos(doc.blocos)}</td></tr></tbody></table>
  <script>window.onload = () => { window.focus(); window.print(); };<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) { toast("O navegador bloqueou a janela do PDF. Permita pop-ups para este arquivo e tente de novo."); return; }
  w.document.open(); w.document.write(html); w.document.close();
  return html;
}

