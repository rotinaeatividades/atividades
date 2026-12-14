

/* ---------- 📐 Word a partir dos moldes originais (V1.00.43) ----------
   Construtora, Caixa e Infraestrutura saem com a "casca" do Word original (estilos, fontes, cabeçalho, rodapé,
   logo CAIXA) e com parágrafos e células copiados das tabelas do original (MD_MOLDES, gerado por prep_moldes.py). */
function mdB64(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
async function mdZipLerBin(u8) {                      // { caminho: Uint8Array } (também imagens)
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dec = new TextDecoder(), out = {};
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let i = 0; i < n; i++) {
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), lx = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const nome = dec.decode(u8.subarray(p + 46, p + 46 + ln)); p += 46 + ln + lx + lc;
    if (nome.endsWith("/")) continue;
    const ini = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), bruto = u8.slice(ini, ini + tam);
    out[nome] = metodo === 0 ? bruto : new Uint8Array(await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  }
  return out;
}
async function mdZipCriarBin(arquivos) {               // [{ nome, dados: Uint8Array }] — comprimido (deflate)
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
  for (const f of arquivos) {
    const nome = enc.encode(f.nome), crc = crc32(f.dados);
    const comp = new Uint8Array(await new Response(new Blob([f.dados]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 8, true);
    h.setUint32(14, crc, true); h.setUint32(18, comp.length, true); h.setUint32(22, f.dados.length, true); h.setUint16(26, nome.length, true);
    partes.push(new Uint8Array(h.buffer), nome, comp);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 8, true);
    c.setUint32(16, crc, true); c.setUint32(20, comp.length, true); c.setUint32(24, f.dados.length, true); c.setUint16(28, nome.length, true); c.setUint32(42, pos, true);
    central.push(new Uint8Array(c.buffer), nome);
    pos += 30 + nome.length + comp.length;
  }
  const tamC = central.reduce((s, x) => s + x.length, 0), fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamC, true); fim.setUint32(16, pos, true);
  return new Blob([...partes, ...central, new Uint8Array(fim.buffer)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
// peças de texto com a formatação do molde
function mdMRun(rPr, t) { return String(t).split("\n").map((l, i) => `<w:r>${rPr || ""}${i ? "<w:br/>" : ""}<w:t xml:space="preserve">${xEsc(l)}</w:t></w:r>`).join(""); }
function mdMP(pp, t, label) {
  if (!pp) pp = { pPr: "", r: "", rb: "" };
  const tt = String(t == null ? "" : t);
  return `<w:p>${pp.pPr || ""}${label ? mdMRun(pp.rb || pp.r, label + " ") : ""}${tt ? mdMRun(pp.r, tt) : ""}</w:p>`;
}
function mdMTc(c, larg, span, texto, o = {}) {
  let tcPr = c.tcPr || "<w:tcPr/>";
  const ins = `<w:tcW w:w="${Math.round(larg)}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ""}`;
  tcPr = tcPr === "<w:tcPr/>" ? `<w:tcPr>${ins}</w:tcPr>` : tcPr.replace("<w:tcPr>", "<w:tcPr>" + ins);
  const linhas = String(texto == null ? "" : texto).split("\n");
  const ps = linhas.map(l => {
    if (o.rotulos) { const x = l.match(/^([^:]{1,40}:)\s*(.*)$/); if (x) return mdMP(c.p.rb ? c.p : o.pRot || c.p, x[2], x[1]); }
    return mdMP(c.p, l);
  }).join("");
  return `<w:tc>${tcPr}${ps || `<w:p>${c.p.pPr || ""}</w:p>`}</w:tc>`;
}
function mdMTbl(t, larg, linhas) {
  const tblPr = (t.tblPr || "<w:tblPr></w:tblPr>").replace(/^<w:tblPr\/>$/, "<w:tblPr></w:tblPr>").replace("<w:tblPr>", `<w:tblPr><w:tblW w:w="${Math.round(larg.reduce((s, x) => s + x, 0))}" w:type="dxa"/>`);
  return `<w:tbl>${tblPr}<w:tblGrid>${larg.map(x => `<w:gridCol w:w="${Math.round(x)}"/>`).join("")}</w:tblGrid>${linhas.join("")}</w:tbl>`;
}
function mdMLarg(W, n, larg, padrao) {
  const pc = larg && larg.length === n ? larg : padrao && padrao.length === n ? padrao : n === 1 ? [100] : n === 2 ? [35, 65] : n >= 5 ? [11, ...Array.from({ length: n - 1 }, () => 89 / (n - 1))] : [7, ...Array.from({ length: n - 1 }, () => 93 / (n - 1))];
  const soma = pc.reduce((s, x) => s + x, 0);
  return pc.map(x => W * x / soma);
}
// células de uma linha (a última célula ocupa o resto das colunas)
function mdMLinha(trPr, r, larg, escolhe, o = {}) {
  const n = larg.length; let j = 0; const cs = [];
  r.forEach((t, i) => { const span = i === r.length - 1 ? n - j : 1; cs.push(mdMTc(escolhe(j, span), larg.slice(j, j + span).reduce((s, x) => s + x, 0), span, t, o)); j += span; });
  const tp = !o.cab ? trPr || "" : !trPr || trPr === "<w:trPr/>" ? "<w:trPr><w:tblHeader/></w:trPr>" : trPr.replace("</w:trPr>", "<w:tblHeader/></w:trPr>");
  return `<w:tr>${tp}${cs.join("")}</w:tr>`;
}

// ----- Caixa e Infraestrutura
function mdMoldeCaixa(M, doc, qual) {
  const T = M.T, P = M.P, texto = P.texto && P.texto.r ? P.texto : { ...(P.texto || {}), r: T.desc.p.r, rb: T.desc.p.rb };
  const out = [];
  const tabela = b => {
    const ncol = Math.max(b.colunas ? b.colunas.length : 0, ...b.linhas.map(r => r.length), 1);
    const padrao = ncol === 3 ? T.grid : null;
    const larg = mdMLarg(T.W, ncol, b.larg, padrao);
    const faixas = b.faixas || [];
    const marcas = ncol === 2 && !b.titulo && T.m1;
    const cel = (j, span, n) => marcas ? (j === 0 ? T.m1 : T.m2) : n >= 3 && j === 0 ? T.item : j + span >= n ? T.spec : T.desc;
    const tabs = []; let rows = [];
    const fecha = () => { if (rows.length) tabs.push(mdMTbl(T, larg, rows)); rows = []; };
    if (b.titulo) rows.push(mdMLinha(T.trPrT, [b.titulo], larg, () => T.tit, { cab: true }));
    if (b.cab && (b.colunas || []).some(c => String(c).trim())) rows.push(mdMLinha(T.trPrC || T.trPrT, b.colunas, larg, () => T.cab || T.tit, { cab: true }));
    b.linhas.forEach((r, i) => {
      if (faixas.includes(i)) { if (qual === "infra" && rows.length) fecha(); rows.push(mdMLinha(T.trPrT, [r[0]], larg, () => T.tit, { cab: true })); return; }
      rows.push(mdMLinha(T.trPr, r, larg, (j, span) => cel(j, span, ncol)));
    });
    fecha();
    return tabs.join(M.vazio);
  };
  doc.blocos.forEach((b, i) => {
    if (b.cxCab === "sub") { out.push(mdLivre(M.cab).replace("§SUB§", xEsc(b.linhas[0][0]))); return; }
    if (b.cxCab === "tit") { out.push(M.identTit, M.vazio); return; }
    if (b.cxCab === "lin") { out.push((M.ident[b.i] || "").replace("§V§", xEsc(b.t))); if (b.i === 4) out.push(M.vazio); return; }
    if (b.k === "h") { out.push(M.vazio, mdMP(P.sec, b.t)); return; }
    if (b.k === "tab") { out.push(tabela(b), M.vazio); return; }
    if (b.k === "p" || b.k === "nota") { if (b.esp) out.push(M.vazio, M.vazio); out.push(mdMP(b.b || (doc.blocos[i + 1] || {}).k === "ass" ? mdPPrPreso(texto) : texto, b.t, b.label)); return; }
    if (b.k === "ass") {
      out.push(M.vazio, M.vazio);
      const W = T.W, sem = `<w:tblPr><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(x => `<w:${x} w:val="nil"/>`).join("")}</w:tblBorders></w:tblPr>`;
      const pc = { pPr: '<w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr>', r: texto.r };
      b.linhas.forEach(par => {
        const larg = par.map(() => W / par.length);
        out.push(MD_LIVRE + mdMTbl({ tblPr: sem }, larg, [`<w:tr>${par.map((t, i) => mdMTc({ tcPr: "<w:tcPr/>", p: pc }, larg[i], 1, t ? "\n\n______________________________\n" + t : "")).join("")}</w:tr>`]), M.vazio);
      });
      return;
    }
    if (b.k === "quebra") out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  });
  return out.join("");
}

// ----- Construtora
function mdMoldeObra(M, doc) {
  const P = M.P, out = [], V = M.vazio;
  const grade = (G, b, cab0) => {
    const ncol = Math.max(b.colunas ? b.colunas.length : 0, ...b.linhas.map(r => r.length), 1);
    const larg = mdMLarg(G.W, ncol, b.larg, ncol === G.grid.length ? G.grid : null);
    const rows = [];
    if (b.titulo) rows.push(mdMLinha(G.trPrC, [b.titulo], larg, () => G.cab, { cab: true }));
    if (b.cab && (b.colunas || []).length) rows.push(mdMLinha(G.trPrC, b.colunas, larg, j => (j === 0 && cab0 ? cab0 : G.cab), { cab: true }));
    b.linhas.forEach(r => rows.push(mdMLinha(G.trPr, r, larg, j => (j === 0 ? G.c0 : G.c))));
    return mdMTbl(G, larg, rows);
  };
  doc.blocos.forEach((b, i) => {
    if (b.k === "titulo") return;
    if (b.k === "tab" && i === 0 && b.colunas && b.colunas.length === 2 && b.cab) {
      const C = M.cabTab, larg = C.grid;
      out.push(mdLivre(M.cab2).replace("§A§", xEsc(b.colunas[0])).replace("§B§", xEsc(b.colunas[1])), V);
      out.push(MD_LIVRE + mdMTbl(C, larg, [`<w:tr>${(b.linhas[0] || ["", ""]).map((t, j) => mdMTc(j ? C.c2 : C.c1, larg[j], 1, t, { rotulos: true, pRot: C.p })).join("")}</w:tr>`]), V);
      return;
    }
    if (b.k === "faixa") { if (out.length && out[out.length - 1] !== V) out.push(V); out.push(mdLivre(M.faixa).replace("§T§", xEsc(b.t)), V); return; }
    if (b.k === "tab" && b.rotulos) {
      const D = M.dados, larg = D.grid;
      out.push(MD_LIVRE + mdMTbl(D, larg, b.linhas.map(r => `<w:tr>${mdMTc(D.lab, larg[0], 1, r[0])}${mdMTc(D.val, larg[1], 1, r.slice(1).join("\n"))}</w:tr>`)));
      return;
    }
    if (b.k === "tab") {
      const c0 = String((b.colunas || [])[0] || "");
      if (/^exclus/i.test(c0)) out.push(grade(M.excl, b, null), V);
      else if (/^ambiente/i.test(c0)) out.push(grade(M.grade, b, M.grade.cab0), V);
      else out.push(grade(M.gen, b, null), V);
      return;
    }
    if (b.k === "nota") { out.push(mdMP(P.nota, b.t)); return; }
    if (b.k === "h") { out.push(mdMP(b.n === 1 ? P.h1 : b.n === 2 ? P.h2 : P.grupo, b.t)); return; }
    if (b.k === "p") {
      const t = String(b.t || "");
      if (b.label) out.push(mdMP(P.item, t, b.label));
      else if (b.apertado) out.push(mdMP((doc.blocos[i + 1] || {}).apertado ? mdPPrPreso(P.sum) : P.sum, t));   // sumário inteiro na mesma página
      else if (b.esp) out.push(V, mdMP(P.data, t));
      else if (b.b) out.push(mdMP(P.amb, t));
      else if ((b.ind || 0) >= 2) out.push(mdMP(/^\(/.test(t) ? P.obs : P.infoB, t));
      else if (/^- /.test(t)) out.push(mdMP(P.bullet, t));
      else if (/^[a-z]\)/.test(t)) out.push(mdMP(P.infoA, t));
      else out.push(mdMP(P.texto, t));
      return;
    }
    if (b.k === "quebra") out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  });
  return out.join("");
}
async function mdLogoBriefing(k) {                     // logo do 📒 briefing (PNG) e o tamanho, para o cabeçalho da construtora
  const b = mdAcharBriefing(k);
  if (!b || !b.logo || !/^data:image\/png;base64,/.test(b.logo)) return null;
  const dados = mdB64(b.logo.split(",")[1]);
  const dim = await new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([1, 1]); im.src = b.logo; });
  return { dados, w: dim[0], h: dim[1] };
}
const MD_PNG_VAZIO = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
async function mdDocxMolde(doc, m, qual, k) {
  const M = MD_MOLDES[qual], arq = await mdZipLerBin(mdB64(M.zip)), enc = new TextEncoder(), dec = new TextDecoder();
  const corpo = qual === "obra" ? mdMoldeObra(M, doc) : mdMoldeCaixa(M, doc, qual);
  const txt = n => dec.decode(arq[n]), poe = (n, t) => { arq[n] = enc.encode(t); };
  const documento = mdWordArrumar(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${M.root}<w:body>${corpo}${M.sect}</w:body></w:document>`, arq["word/styles.xml"] ? mdTamPadrao(txt("word/styles.xml")) : 20);
  arq["word/document.xml"] = enc.encode(documento);
  const q = mdDoBriefing(k), hoje = today0(), data = `${String(hoje.getDate()).padStart(2, "0")}.${String(hoje.getMonth() + 1).padStart(2, "0")}.${hoje.getFullYear()}`;
  if (qual === "obra") {
    Object.keys(arq).filter(n => /^word\/(header|footer)\d*\.xml$/.test(n)).forEach(n => poe(n, txt(n).replace(/§EMP§/g, xEsc(q.nome)).replace(/§DATA§/g, data).replace(/§LOCAL§/g, xEsc(doc.arquivo + ".docx"))));
    if (M.img) {
      const logo = await mdLogoBriefing(k);
      arq[M.img] = logo ? logo.dados : mdB64(MD_PNG_VAZIO);
      if (!logo) Object.keys(arq).filter(n => /^word\/header\d*\.xml$/.test(n)).forEach(n => poe(n, txt(n).replace(/<w:drawing>[\s\S]*?<\/w:drawing>/g, "")));
      if (logo) Object.keys(arq).filter(n => /^word\/header\d*\.xml$/.test(n)).forEach(n => {
        let x = txt(n); const e = x.match(/<wp:extent cx="(\d+)" cy="(\d+)"\/>/); if (!e) return;
        const cy = +e[2], cx = Math.round(Math.min(cy * logo.w / logo.h, cy * 3.2));
        const cy2 = Math.round(cx * logo.h / logo.w);
        x = x.replace(/<wp:extent cx="\d+" cy="\d+"\/>/g, `<wp:extent cx="${cx}" cy="${cy2}"/>`).replace(/<a:ext cx="\d+" cy="\d+"\/>/g, `<a:ext cx="${cx}" cy="${cy2}"/>`);
        poe(n, x);
      });
    }
  }
  if (mdMinuta(m)) (M.hdrs || []).forEach(n => {
    if (!arq[n]) return;
    let x = txt(n);
    x = x.replace(/<w:hdr\b[^>]*>/, tag => {
      let t = tag;
      if (!/xmlns:v=/.test(t)) t = t.replace("<w:hdr", '<w:hdr xmlns:v="urn:schemas-microsoft-com:vml"');
      if (!/xmlns:o=/.test(t)) t = t.replace("<w:hdr", '<w:hdr xmlns:o="urn:schemas-microsoft-com:office:office"');
      return t + mdMarcaDagua();
    });
    poe(n, x);
  });
  return mdZipCriarBin(Object.entries(arq).map(([nome, dados]) => ({ nome, dados })));
}

/* ---------- 📐 Arrumar a paginação dos Word do memorial (V1.00.45) ----------
   Vale para construtora, Caixa, infraestrutura e comercial. Depois de montar o document.xml:
   · linha de tabela nunca dividida entre páginas e altura "pelo menos" (cresce com o texto, nunca "exatamente");
   · linhas de título/cabeçalho repetidas em cada página e presas à linha seguinte;
   · título de capítulo/seção preso ao texto ou à tabela que vem depois (também através de parágrafos vazios);
   · textos das tabelas centralizados (horizontal e vertical), sem hifenização;
   · coluna larga o bastante para a maior palavra (tira largura das colunas folgadas; se não der, fonte menor nessa coluna).
   Tabelas marcadas com <?md livre?> (faixas, rótulo: valor, assinaturas) não são centralizadas. */
const MD_WNS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const MD_ORDEM = {
  pPr: ["pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr", "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap", "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc", "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr", "sectPr", "pPrChange"],
  tcPr: ["cnfStyle", "tcW", "gridSpan", "hMerge", "vMerge", "tcBorders", "shd", "noWrap", "tcMar", "textDirection", "tcFitText", "vAlign", "hideMark"],
  rPr: ["rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline", "shadow", "emboss", "imprint", "noProof", "snapToGrid", "vanish", "webHidden", "color", "spacing", "w", "kern", "position", "sz", "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText", "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath"],
  trPr: []
};
function mdFilhos(el, nome) { return Array.from(el.childNodes).filter(n => n.nodeType === 1 && n.namespaceURI === MD_WNS && n.localName === nome); }
function mdFilho(el, nome) { return mdFilhos(el, nome)[0] || null; }
function mdProps(el, nome) {                           // <w:pPr>/<w:tcPr>/<w:rPr>/<w:trPr> do elemento (cria se faltar, sempre o 1º filho)
  let pr = mdFilho(el, nome);
  if (!pr) { pr = el.ownerDocument.createElementNS(MD_WNS, "w:" + nome); el.insertBefore(pr, el.firstChild); }
  return pr;
}
function mdPoe(pr, nome, attrs) {                      // põe/atualiza um filho na ordem que o Word exige
  let el = mdFilho(pr, nome);
  if (!el) {
    el = pr.ownerDocument.createElementNS(MD_WNS, "w:" + nome);
    const ordem = MD_ORDEM[pr.localName] || [], i = ordem.indexOf(nome);
    const depois = i < 0 ? null : Array.from(pr.childNodes).find(n => n.nodeType === 1 && ordem.indexOf(n.localName) > i);
    pr.insertBefore(el, depois || null);
  }
  Object.entries(attrs || {}).forEach(([a, v]) => el.setAttributeNS(MD_WNS, "w:" + a, v));
  return el;
}
function mdTextoDe(el) { return Array.from(el.getElementsByTagNameNS(MD_WNS, "t")).map(t => t.textContent).join(""); }
function mdLarguraPalavra(p, meiosPontos) {            // largura estimada (twips) de uma palavra; conta como Verdana (a fonte mais larga dos moldes)
  let em = 0;
  for (const c of p) {
    if (/[WM]/.test(c)) em += 0.95; else if (/[IJ]/.test(c)) em += 0.45; else if (/[A-ZÀ-Ý]/.test(c)) em += 0.74;
    else if (/[ilj]/.test(c)) em += 0.3; else if (/[mw]/.test(c)) em += 0.95; else if (/[a-zà-ÿ]/.test(c)) em += 0.62;
    else if (/\d/.test(c)) em += 0.64; else em += 0.42;
  }
  return em * meiosPontos * 10 * 1.08;                 // meios-pontos × 10 = twips por em; +8% de folga
}
function mdTamRun(r, padrao) { const rp = mdFilho(r, "rPr"), sz = rp && mdFilho(rp, "sz"); return sz ? +sz.getAttributeNS(MD_WNS, "val") || padrao : padrao; }
function mdMargensCel(tbl, tc) {
  const lado = (pai, a) => { if (!pai) return null; const m = mdFilho(pai, a); return m ? +m.getAttributeNS(MD_WNS, "w") : null; };
  const tblPr = mdFilho(tbl, "tblPr"), tm = tblPr && mdFilho(tblPr, "tblCellMar"), tcPr = mdFilho(tc, "tcPr"), cm = tcPr && mdFilho(tcPr, "tcMar");
  const esq = lado(cm, "left") ?? lado(cm, "start") ?? lado(tm, "left") ?? lado(tm, "start") ?? 108;
  const dir = lado(cm, "right") ?? lado(cm, "end") ?? lado(tm, "right") ?? lado(tm, "end") ?? 108;
  return esq + dir;
}
function mdLargurasSemQuebra(tbl, tamPadrao) {
  const grid = mdFilho(tbl, "tblGrid"); if (!grid) return;
  const cols = mdFilhos(grid, "gridCol"), w = cols.map(c => +c.getAttributeNS(MD_WNS, "w") || 0), n = w.length;
  if (!n || w.some(x => !x)) return;
  const precisa = w.map(() => 0), celsCol = w.map(() => []);
  const linhas = mdFilhos(tbl, "tr");
  linhas.forEach(tr => {
    let j = 0;
    mdFilhos(tr, "tc").forEach(tc => {
      const tcPr = mdFilho(tc, "tcPr"), gs = tcPr && mdFilho(tcPr, "gridSpan"), span = gs ? +gs.getAttributeNS(MD_WNS, "val") || 1 : 1;
      if (span === 1 && j < n) {
        celsCol[j].push(tc);
        let maior = 0;
        Array.from(tc.getElementsByTagNameNS(MD_WNS, "r")).forEach(r => {
          const sz = mdTamRun(r, tamPadrao);
          mdTextoDe(r).split(/[\s/]+/).forEach(p => { if (p) maior = Math.max(maior, mdLarguraPalavra(p, sz)); });
        });
        if (maior) precisa[j] = Math.max(precisa[j], Math.ceil(maior + mdMargensCel(tbl, tc)));
      }
      j += span;
    });
  });
  const novo = w.slice();
  for (let j = 0; j < n; j++) {
    let falta = precisa[j] - novo[j]; if (falta <= 0) continue;
    const folga = novo.map((x, k) => k === j ? 0 : Math.max(0, x - Math.max(precisa[k], w[k] * 0.7)));
    const total = folga.reduce((s, x) => s + x, 0), tira = Math.min(falta, total);
    if (tira > 0) folga.forEach((f, k) => { if (f) { const t = Math.floor(tira * f / total); novo[k] -= t; novo[j] += t; } });
    falta = precisa[j] - novo[j];
    if (falta > 0) {                                     // ainda não coube: fonte menor só nesta coluna
      const fator = Math.max(0.6, (novo[j] - 160) / Math.max(1, precisa[j] - 160));
      celsCol[j].forEach(tc => Array.from(tc.getElementsByTagNameNS(MD_WNS, "r")).forEach(r => {
        const sz = Math.max(12, Math.floor(mdTamRun(r, tamPadrao) * fator)), rp = mdProps(r, "rPr");
        mdPoe(rp, "sz", { val: String(sz) }); mdPoe(rp, "szCs", { val: String(sz) });
      }));
    }
  }
  if (novo.every((x, k) => x === w[k])) return;
  cols.forEach((c, k) => c.setAttributeNS(MD_WNS, "w:w", String(novo[k])));
  linhas.forEach(tr => {
    let j = 0;
    mdFilhos(tr, "tc").forEach(tc => {
      const tcPr = mdProps(tc, "tcPr"), gs = mdFilho(tcPr, "gridSpan"), span = gs ? +gs.getAttributeNS(MD_WNS, "val") || 1 : 1;
      mdPoe(tcPr, "tcW", { w: String(novo.slice(j, j + span).reduce((s, x) => s + x, 0)), type: "dxa" });
      j += span;
    });
  });
}
function mdWordArrumar(xml, tamPadrao) {
  const d = new DOMParser().parseFromString(xml, "application/xml");
  if (d.getElementsByTagName("parsererror").length) return xml;
  const body = d.getElementsByTagNameNS(MD_WNS, "body")[0]; if (!body) return xml;
  const livre = tbl => { let s = tbl.previousSibling; while (s && s.nodeType === 3) s = s.previousSibling; return !!(s && s.nodeType === 7 && s.target === "md"); };
  const prende = p => mdPoe(mdProps(p, "pPr"), "keepNext");
  Array.from(d.getElementsByTagNameNS(MD_WNS, "tbl")).forEach(tbl => {
    const ehLivre = livre(tbl), linhas = mdFilhos(tbl, "tr");
    let inicio = true;
    linhas.forEach((tr, i) => {
      const trPr = mdProps(tr, "trPr");
      if (!mdFilho(trPr, "cantSplit")) mdPoe(trPr, "cantSplit");
      mdFilhos(trPr, "trHeight").forEach(h => { if (h.getAttributeNS(MD_WNS, "hRule") === "exact" || h.getAttribute("w:hRule") === "exact") h.setAttributeNS(MD_WNS, "w:hRule", "atLeast"); });
      const cab = mdFilho(trPr, "tblHeader");
      if (cab) {
        Array.from(tr.getElementsByTagNameNS(MD_WNS, "p")).forEach(prende);        // título/cabeçalho preso à linha seguinte
        if (!inicio || i === linhas.length - 1) trPr.removeChild(cab);         // só repete se estiver no topo (e houver linhas abaixo)
      } else inicio = false;
    });
    if (ehLivre && linhas.length === 1 && mdFilhos(linhas[0], "tc").length === 1)
      Array.from(tbl.getElementsByTagNameNS(MD_WNS, "p")).forEach(prende);        // faixa ("ÁREAS COMUNS", "SUMÁRIO"…) presa ao que vem depois
    if (ehLivre) return;
    linhas.forEach(tr => mdFilhos(tr, "tc").forEach(tc => {
      mdPoe(mdProps(tc, "tcPr"), "vAlign", { val: "center" });
      mdFilhos(tc, "p").forEach(p => { const pp = mdProps(p, "pPr"); mdPoe(pp, "suppressAutoHyphens"); mdPoe(pp, "jc", { val: "center" }); });
    }));
    mdLargurasSemQuebra(tbl, tamPadrao || 20);
  });
  // títulos presos ao que vem depois (também através de parágrafos vazios)
  const filhos = Array.from(body.childNodes).filter(n => n.nodeType === 1);
  filhos.forEach((el, i) => {
    if (el.localName !== "p") return;
    const pPr = mdFilho(el, "pPr"), est = pPr && mdFilho(pPr, "pStyle");
    if (est && /^(t[ií]?tulo|ttulo|heading)/i.test(est.getAttributeNS(MD_WNS, "val") || est.getAttribute("w:val") || "")) prende(el);
  });
  filhos.forEach((el, i) => {
    const pPr = el.localName === "p" && mdFilho(el, "pPr");
    const ultimaFaixa = el.localName === "tbl" && livre(el) && mdFilhos(el, "tr").length === 1 && mdFilhos(mdFilhos(el, "tr")[0], "tc").length === 1;
    if (!(pPr && mdFilho(pPr, "keepNext")) && !ultimaFaixa) return;
    for (let k = i + 1; k < filhos.length; k++) {
      const x = filhos[k];
      if (x.localName !== "p" || mdTextoDe(x).trim() || x.getElementsByTagNameNS(MD_WNS, "drawing").length || x.getElementsByTagNameNS(MD_WNS, "br").length) break;
      prende(x);
    }
  });
  Array.from(d.childNodes).concat(Array.from(d.getElementsByTagNameNS(MD_WNS, "body")[0].childNodes)).filter(n => n.nodeType === 7 && n.target === "md").forEach(n => n.parentNode.removeChild(n));
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + new XMLSerializer().serializeToString(d.documentElement);
}
const MD_LIVRE = "<?md livre?>";
function mdLivre(x) { return String(x).replace(/<w:tbl>/g, MD_LIVRE + "<w:tbl>"); }
function mdPPrPreso(pp) {                              // o mesmo parágrafo do molde, com "manter com o próximo"
  const pPr = (pp && pp.pPr) || "";
  if (/<w:keepNext\/>/.test(pPr)) return pp;
  const novo = !pPr || pPr === "<w:pPr/>" ? "<w:pPr><w:keepNext/></w:pPr>" : /<w:pStyle [^>]*\/>/.test(pPr) ? pPr.replace(/(<w:pStyle [^>]*\/>)/, "$1<w:keepNext/>") : pPr.replace("<w:pPr>", "<w:pPr><w:keepNext/>");
  return { ...(pp || {}), pPr: novo };
}
function mdTamPadrao(stylesXml) {                       // tamanho padrão (meios-pontos) do estilo Normal / docDefaults
  const s = String(stylesXml || ""), n = s.match(/<w:style [^>]*w:styleId="Normal"[^>]*>[\s\S]*?<\/w:style>/), z = x => { const m = x && x.match(/<w:sz w:val="(\d+)"/); return m ? +m[1] : 0; };
  return z(n && n[0]) || z((s.match(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/) || [])[0]) || 20;
}

mdLigarEventos();
</script>
