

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
  return `<w:tr>${trPr || ""}${cs.join("")}</w:tr>`;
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
    if (b.titulo) rows.push(mdMLinha(T.trPrT, [b.titulo], larg, () => T.tit));
    if (b.cab && (b.colunas || []).some(c => String(c).trim())) rows.push(mdMLinha(T.trPrC || T.trPrT, b.colunas, larg, () => T.cab || T.tit));
    b.linhas.forEach((r, i) => {
      if (faixas.includes(i)) { if (qual === "infra" && rows.length) fecha(); rows.push(mdMLinha(T.trPrT, [r[0]], larg, () => T.tit)); return; }
      rows.push(mdMLinha(T.trPr, r, larg, (j, span) => cel(j, span, ncol)));
    });
    fecha();
    return tabs.join(M.vazio);
  };
  doc.blocos.forEach(b => {
    if (b.cxCab === "sub") { out.push(M.cab.replace("§SUB§", xEsc(b.linhas[0][0]))); return; }
    if (b.cxCab === "tit") { out.push(M.identTit, M.vazio); return; }
    if (b.cxCab === "lin") { out.push((M.ident[b.i] || "").replace("§V§", xEsc(b.t))); if (b.i === 4) out.push(M.vazio); return; }
    if (b.k === "h") { out.push(M.vazio, mdMP(P.sec, b.t)); return; }
    if (b.k === "tab") { out.push(tabela(b), M.vazio); return; }
    if (b.k === "p" || b.k === "nota") { if (b.esp) out.push(M.vazio, M.vazio); out.push(mdMP(texto, b.t, b.label)); return; }
    if (b.k === "ass") {
      out.push(M.vazio, M.vazio);
      const W = T.W, sem = `<w:tblPr><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(x => `<w:${x} w:val="nil"/>`).join("")}</w:tblBorders></w:tblPr>`;
      const pc = { pPr: '<w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr>', r: texto.r };
      b.linhas.forEach(par => {
        const larg = par.map(() => W / par.length);
        out.push(mdMTbl({ tblPr: sem }, larg, [`<w:tr>${par.map((t, i) => mdMTc({ tcPr: "<w:tcPr/>", p: pc }, larg[i], 1, t ? "\n\n______________________________\n" + t : "")).join("")}</w:tr>`]), M.vazio);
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
    if (b.titulo) rows.push(mdMLinha(G.trPrC, [b.titulo], larg, () => G.cab));
    if (b.cab && (b.colunas || []).length) rows.push(mdMLinha(G.trPrC, b.colunas, larg, j => (j === 0 && cab0 ? cab0 : G.cab)));
    b.linhas.forEach(r => rows.push(mdMLinha(G.trPr, r, larg, j => (j === 0 ? G.c0 : G.c))));
    return mdMTbl(G, larg, rows);
  };
  doc.blocos.forEach((b, i) => {
    if (b.k === "titulo") return;
    if (b.k === "tab" && i === 0 && b.colunas && b.colunas.length === 2 && b.cab) {
      const C = M.cabTab, larg = C.grid;
      out.push(M.cab2.replace("§A§", xEsc(b.colunas[0])).replace("§B§", xEsc(b.colunas[1])), V);
      out.push(mdMTbl(C, larg, [`<w:tr>${(b.linhas[0] || ["", ""]).map((t, j) => mdMTc(j ? C.c2 : C.c1, larg[j], 1, t, { rotulos: true, pRot: C.p })).join("")}</w:tr>`]), V);
      return;
    }
    if (b.k === "faixa") { if (out.length && out[out.length - 1] !== V) out.push(V); out.push(M.faixa.replace("§T§", xEsc(b.t)), V); return; }
    if (b.k === "tab" && b.rotulos) {
      const D = M.dados, larg = D.grid;
      out.push(mdMTbl(D, larg, b.linhas.map(r => `<w:tr>${mdMTc(D.lab, larg[0], 1, r[0])}${mdMTc(D.val, larg[1], 1, r.slice(1).join("\n"))}</w:tr>`)));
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
      else if (b.apertado) out.push(mdMP(P.sum, t));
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
  const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${M.root}<w:body>${corpo}${M.sect}</w:body></w:document>`;
  arq["word/document.xml"] = enc.encode(documento);
  const txt = n => dec.decode(arq[n]), poe = (n, t) => { arq[n] = enc.encode(t); };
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

mdLigarEventos();
</script>
