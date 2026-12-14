/* ---------- 📤📥 Briefing em planilha Excel (.xlsx): exportar para preencher fora e importar de volta ----------
   Sem bibliotecas externas: monta e lê o .xlsx (que é um .zip de arquivos XML) aqui mesmo. Funciona sem internet. */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipCriar(arquivos) {                       // arquivos: [{ nome, texto }] — gravados sem compressão
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
  arquivos.forEach(f => {
    const nome = enc.encode(f.nome), dados = enc.encode(f.texto), crc = crc32(dados);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, dados.length, true); h.setUint32(22, dados.length, true); h.setUint16(26, nome.length, true);
    partes.push(new Uint8Array(h.buffer), nome, dados);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, dados.length, true); c.setUint32(24, dados.length, true); c.setUint16(28, nome.length, true); c.setUint32(42, pos, true);
    central.push(new Uint8Array(c.buffer), nome);
    pos += 30 + nome.length + dados.length;
  });
  const tamC = central.reduce((s, x) => s + x.length, 0), fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamC, true); fim.setUint32(16, pos, true);
  return new Blob([...partes, ...central, new Uint8Array(fim.buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
async function zipLer(buf) {                        // devolve { "caminho": texto }
  const dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("o arquivo não é uma planilha .xlsx válida");
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
  for (let i = 0; i < n; i++) {
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), lx = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const nome = dec.decode(u8.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + lx + lc;
    if (!/\.(xml|rels)$/.test(nome)) continue;
    const ini = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), bruto = u8.subarray(ini, ini + tam);
    if (metodo === 0) out[nome] = dec.decode(bruto);
    else if (metodo === 8) out[nome] = await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  }
  return out;
}
const xEsc = v => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
const COL = i => String.fromCharCode(65 + i);       // 0 → A … 7 → H
// estilos: 1 título · 2 instrução · 3 seção · 4 rótulo · 5 valor (texto, preencher) · 6 cabeçalho de tabela · 7 id oculto
const XLSX_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF1B1F24"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FF444444"/><name val="Calibri"/></font></fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC97A1E"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F1F1"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE4E4E4"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFD0D0D0"/></left><right style="thin"><color rgb="FFD0D0D0"/></right><top style="thin"><color rgb="FFD0D0D0"/></top><bottom style="thin"><color rgb="FFD0D0D0"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="49" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment wrapText="1" vertical="top"/><protection locked="0"/></xf>
<xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
function briefingParaXlsx(k, b) {
  const linhas = [], merges = []; let r = 0;
  const cel = (c, v, st) => v === null ? "" : `<c r="${COL(c)}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xEsc(v)}</t></is></c>`;
  const vazia = (c, st) => `<c r="${COL(c)}${r}" s="${st}"/>`;
  const linha = (cels, ht) => { r++; linhas.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${cels()}</row>`); };
  const nome = brCampo(b, "Nome comercial") || k;
  linha(() => cel(0, `BRIEFING|${k}|${BR_VERSAO}`, 7) + cel(1, `Briefing técnico — ${nome} (${k})`, 1), 24); merges.push(`B${r}:H${r}`);
  linha(() => cel(0, "", 7) + cel(1, "Preencha as células amarelas. Nas tabelas, pode acrescentar linhas (Inserir linha) dentro da tabela. Não mude os títulos nem a coluna A (oculta). Depois, no aplicativo: 📒 Briefing → 📥 Importar Excel.", 2), 32); merges.push(`B${r}:H${r}`);
  b.secoes.forEach((s, i) => {
    linha(() => ""); 
    linha(() => cel(0, `S|${s.id}`, 7) + cel(1, `${i + 1}. ${s.titulo.toUpperCase()}`, 3) + [2, 3, 4, 5, 6, 7].map(c => vazia(c, 3)).join(""), 20);
    if (s.tipo === "campos") s.campos.forEach(c => { linha(() => cel(0, `F|${s.id}|${c.id}`, 7) + cel(1, c.r, 4) + cel(2, c.v, 5)); merges.push(`C${r}:H${r}`); });
    else if (s.tipo === "tabela") {
      linha(() => cel(0, `H|${s.id}|${s.cids.join(",")}`, 7) + s.colunas.map((c, j) => cel(1 + j, c, 6)).join(""));
      const ls = s.linhas.filter(l => l.some(x => String(x).trim()));
      const extra = Math.max(3, (s.id === "socios" || s.id === "contatos" || s.id === "seguros") ? 5 : 3);
      [...(ls.length ? ls : []), ...Array.from({ length: extra }, () => s.colunas.map(() => ""))].forEach(l =>
        linha(() => cel(0, `R|${s.id}`, 7) + s.colunas.map((_, j) => cel(1 + j, l[j] || "", 5)).join("")));
    } else { linha(() => cel(0, `T|${s.id}`, 7) + cel(1, "Texto", 4) + cel(2, s.texto || "", 5), Math.min(300, 18 * Math.max(3, String(s.texto || "").split("\n").length + 1))); merges.push(`C${r}:H${r}`); }
  });
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols><col min="1" max="1" width="4" hidden="1" customWidth="1"/><col min="2" max="2" width="38" customWidth="1"/><col min="3" max="3" width="34" customWidth="1"/><col min="4" max="12" width="20" customWidth="1"/></cols>
<sheetData>${linhas.join("")}</sheetData>
${merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  return zipCriar([
    { nome: "[Content_Types].xml", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { nome: "_rels/.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nome: "xl/workbook.xml", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Briefing" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">Briefing!$1:$2</definedName></definedNames></workbook>` },
    { nome: "xl/_rels/workbook.xml.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { nome: "xl/worksheets/sheet1.xml", texto: sheet },
    { nome: "xl/styles.xml", texto: XLSX_STYLES }
  ]);
}
// lê a 1ª planilha: devolve linhas como arrays de texto (colunas A, B, C…)
async function lerXlsx(file) {
  const fs = await zipLer(await file.arrayBuffer()), P = new DOMParser();
  const xml = t => P.parseFromString(t, "application/xml");
  const txt = el => [...el.getElementsByTagName("t")].map(t => t.textContent).join("");
  const ss = fs["xl/sharedStrings.xml"] ? [...xml(fs["xl/sharedStrings.xml"]).getElementsByTagName("si")].map(txt) : [];
  // estilos de data (para quando alguém digitar uma data e o Excel converter em número)
  const datas = new Set();
  if (fs["xl/styles.xml"]) {
    const st = xml(fs["xl/styles.xml"]), custom = {};
    [...st.getElementsByTagName("numFmt")].forEach(n => { custom[n.getAttribute("numFmtId")] = n.getAttribute("formatCode") || ""; });
    const xfs = st.getElementsByTagName("cellXfs")[0];
    if (xfs) [...xfs.getElementsByTagName("xf")].forEach((x, i) => { const id = +x.getAttribute("numFmtId");
      if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (custom[id] && /[dy]/i.test(custom[id].replace(/\[[^\]]*\]|"[^"]*"/g, "")))) datas.add(i); });
  }
  let caminho = "xl/worksheets/sheet1.xml";
  if (fs["xl/workbook.xml"] && fs["xl/_rels/workbook.xml.rels"]) {
    const prim = xml(fs["xl/workbook.xml"]).getElementsByTagName("sheet")[0];
    const rid = prim && (prim.getAttribute("r:id") || prim.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
    const rel = [...xml(fs["xl/_rels/workbook.xml.rels"]).getElementsByTagName("Relationship")].find(x => x.getAttribute("Id") === rid);
    if (rel) caminho = "xl/" + rel.getAttribute("Target").replace(/^\/?xl\//, "");
  }
  if (!fs[caminho]) throw new Error("não encontrei a planilha dentro do arquivo");
  const rows = [];
  [...xml(fs[caminho]).getElementsByTagName("row")].forEach(row => {
    const r = +row.getAttribute("r") || rows.length + 1, out = [];
    [...row.getElementsByTagName("c")].forEach(c => {
      const ref = c.getAttribute("r") || "", col = ref ? ref.replace(/\d+/g, "").split("").reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1 : out.length;
      const t = c.getAttribute("t"), vEl = c.getElementsByTagName("v")[0], v = vEl ? vEl.textContent : "";
      let val;
      if (t === "s") val = ss[+v] || "";
      else if (t === "inlineStr") val = txt(c);
      else if (t === "b") val = v === "1" ? "VERDADEIRO" : "FALSO";
      else if (v !== "" && datas.has(+c.getAttribute("s"))) val = fmtFull(iso(new Date(Date.UTC(1899, 11, 30) + Math.round(+v * 86400000) + new Date().getTimezoneOffset() * 60000)));
      else val = v !== "" && !isNaN(+v) ? String(+v).replace(".", ",") : v;
      out[col] = val;
    });
    rows[r - 1] = out;
  });
  return rows.map(l => l || []);
}
// compara a planilha com o briefing atual: devolve a lista de mudanças propostas
function briefingDaPlanilha(rows, b) {
  const meta = String((rows[0] || [])[0] || "").split("|");
  const mud = [], ignorados = [];
  let tab = null;
  const fechaTab = () => {
    if (!tab) return;
    const s = tab.s, novas = tab.linhas.filter(l => l.some(x => String(x).trim()));
    const atuais = s.linhas.filter(l => l.some(x => String(x).trim()));
    if (novas.length && JSON.stringify(novas) !== JSON.stringify(atuais.map(l => s.cids.map((_, j) => String(l[j] || "").trim()))))
      mud.push({ tipo: "tabela", s, antes: atuais, depois: novas });
    tab = null;
  };
  rows.forEach(l => {
    const id = String(l[0] || ""), p = id.split("|");
    if (p[0] === "S" || p[0] === "F" || p[0] === "H" || p[0] === "T") fechaTab();
    if (p[0] === "F") {
      const s = b.secoes.find(x => x.id === p[1] && x.tipo === "campos"), c = s && s.campos.find(x => x.id === p[2]);
      const v = String(l[2] || "").trim();
      if (!c) { if (v) ignorados.push(l[1] || p[2]); return; }
      if (v && v !== String(c.v).trim()) mud.push({ tipo: "campo", s, c, antes: c.v, depois: v });
    } else if (p[0] === "T") {
      const s = b.secoes.find(x => x.id === p[1] && x.tipo === "texto"), v = String(l[2] || "").trim();
      if (!s) { if (v) ignorados.push(p[1]); return; }
      if (v && v !== String(s.texto || "").trim()) mud.push({ tipo: "texto", s, antes: s.texto || "", depois: v });
    } else if (p[0] === "H") {
      const s = b.secoes.find(x => x.id === p[1] && x.tipo === "tabela");
      if (!s) { ignorados.push(p[1]); return; }
      const cidsArq = (p[2] || "").split(",");
      tab = { s, mapa: s.cids.map(id => cidsArq.indexOf(id)), linhas: [] };
    } else if (tab && p[0] !== "S") {           // linha da tabela (inclusive linhas inseridas sem o código na coluna A)
      tab.linhas.push(tab.mapa.map(j => j >= 0 ? String(l[1 + j] || "").trim() : ""));
    }
  });
  fechaTab();
  return { k: meta[0] === "BRIEFING" ? meta[1] : null, mud, ignorados };
}
function exportarBriefingXlsx(k) {
  const b = (db.briefings || {})[k]; if (!b) return;
  brGarantirIds(b);
  const nome = (brCampo(b, "Nome comercial") || k).replace(/[\\/:*?"<>|–]+/g, "-").replace(/\s+/g, " ").trim();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(briefingParaXlsx(k, b));
  a.download = `Briefing - ${nome} - ${iso(today0())}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Planilha "${a.download}" salva na pasta de Downloads.`);
}
let brImport = null;        // { k, b, mud, ignorados, arquivo }
async function importarBriefingXlsx(file) {
  try {
    const rows = await lerXlsx(file);
    const meta = String((rows[0] || [])[0] || "").split("|");
    let k = meta[0] === "BRIEFING" ? meta[1] : (!brSel.startsWith("__nota") ? brSel : null);
    if (!k) { toast("Não identifiquei o empreendimento desta planilha. Abra o briefing dele e importe por lá."); return; }
    if (!(db.briefings || {})[k] && apelidoDe(k)) k = apelidoDe(k);     // 🔗 apelido de um empreendimento juntado
    db.briefings = db.briefings || {};
    const b = db.briefings[k] ? JSON.parse(JSON.stringify(db.briefings[k])) : novoBriefing();
    brGarantirIds(b);
    const r = briefingDaPlanilha(rows, b);
    brSel = k; brDraft = null;
    brImport = { k, b, mud: r.mud, ignorados: r.ignorados, arquivo: file.name, novo: !db.briefings[k] };
    renderBr();
  } catch (e) { console.error(e); toast("Não consegui ler a planilha: " + e.message); }
}
function renderImport(main) {
  const im = brImport, v = x => String(x || "").trim() ? esc(x).replace(/\n/g, "<br>") : `<span class="br-falta">vazio</span>`;
  const tabHtml = (s, ls) => ls.length ? ls.map(l => `<div class="im-l">${l.map(x => String(x || "").trim()).filter(Boolean).map(esc).join(" · ")}</div>`).join("") : `<span class="br-falta">vazia</span>`;
  main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(im.k)}">${esc(im.k)}</span><h2>📥 Importar planilha</h2><span class="spacer"></span>
      <button class="btn" id="imCancelar">Cancelar</button><button class="btn primary" id="imAplicar" ${im.mud.length ? "" : "disabled"}>Aplicar ${im.mud.length ? "as marcadas" : ""}</button></div>
    <div class="br-prog">Arquivo <b>${esc(im.arquivo)}</b>${im.novo ? " · este empreendimento ainda não tinha briefing: ele será criado" : ""}. Confira o que vai mudar e desmarque o que não quiser. Células vazias na planilha <b>não apagam</b> nada do aplicativo.</div>
    ${im.ignorados.length ? `<div class="br-nota">⚠ ${im.ignorados.length} item(ns) da planilha não existem no modelo atual e foram ignorados: ${esc(im.ignorados.slice(0, 8).join(", "))}${im.ignorados.length > 8 ? "…" : ""}</div>` : ""}
    ${im.mud.length ? `<div class="br-sec"><h3>${im.mud.length} alteração(ões)</h3><table class="br-t im">
      <tr><th style="width:26px"><input type="checkbox" id="imTodos" checked></th><th>Seção</th><th>Item</th><th>Hoje no aplicativo</th><th>Na planilha</th></tr>
      ${im.mud.map((m, i) => `<tr><td><input type="checkbox" class="imCk" data-i="${i}" checked></td><td>${esc(m.s.titulo)}</td>
        <td>${m.tipo === "campo" ? esc(m.c.r) : m.tipo === "texto" ? "Texto" : "Tabela inteira"}</td>
        <td>${m.tipo === "tabela" ? tabHtml(m.s, m.antes) : v(m.antes)}</td><td class="novo">${m.tipo === "tabela" ? tabHtml(m.s, m.depois) : v(m.depois)}</td></tr>`).join("")}
    </table></div>` : `<div class="br-vazio">Nada para importar: a planilha tem as mesmas informações do aplicativo (ou está em branco).</div>`}`;
}
function aplicarImport() {
  const im = brImport, sel = new Set([...document.querySelectorAll(".imCk:checked")].map(x => +x.dataset.i));
  const b = im.b; let n = 0;
  im.mud.forEach((m, i) => {
    if (!sel.has(i)) return; n++;
    const s = b.secoes.find(x => x.id === m.s.id);
    if (m.tipo === "campo") s.campos.find(c => c.id === m.c.id).v = m.depois;
    else if (m.tipo === "texto") s.texto = m.depois;
    else s.linhas = m.depois.map(l => [...l]);
  });
  if (!n) { toast("Nenhuma alteração marcada."); return; }
  b.upd = new Date().toISOString();
  db.briefings[im.k] = b; brImport = null;
  socSincronizar();
  const nm = brSincronizarMarcos(im.k, b);
  persist({ semDesfazer: true }); renderBr(); render();
  toast(`${n} alteração(ões) importada(s) para o briefing de ${im.k}.` + (nm ? ` ⚑ ${nm} marco(s) atualizado(s) na agenda.` : ""));
}

/* ---------- 🔗 Vínculo atividade → briefing: ao concluir a atividade, o app pergunta os dados e preenche o briefing ----------
   Age uma única vez, no momento da conclusão. Depois, atividade e briefing são independentes. */
const BR_VINC = [
  { v: "alvara", nome: "Alvará de construção", tipo: "doc", linha: "Alvará de construção", titulo: "Tirar o Alvará de Construção", kw: ["alvara"] },
  { v: "registro", nome: "Registro de incorporação", tipo: "doc", linha: "Registro de incorporação", campo: ["registro", "Data do registro da incorporação"], titulo: "Registrar a incorporação", kw: ["registro de incorporacao", "registro da incorporacao", "memorial de incorporacao"] },
  { v: "bombeiros", nome: "Projeto aprovado nos Bombeiros", tipo: "doc", linha: "Projeto aprovado – Bombeiros", titulo: "Aprovar o projeto nos Bombeiros", kw: ["bombeiro", "bombeiros", "ppci", "psci"] },
  { v: "aeo", nome: "AEO", tipo: "doc", linha: "AEO – Autorização Ambiental para Execução de Obras", titulo: "Tirar a AEO (autorização ambiental)", kw: ["aeo", "autorizacao ambiental"] },
  { v: "pgrcc", nome: "PGRCC", tipo: "doc", linha: "PGRCC – Plano de Gerenciamento de Resíduos", titulo: "Aprovar o PGRCC", kw: ["pgrcc"] },
  { v: "copel", nome: "Viabilidade COPEL", tipo: "doc", linha: "Viabilidade COPEL", titulo: "Pedir a viabilidade da COPEL", kw: ["copel"] },
  { v: "sanepar", nome: "Viabilidade SANEPAR", tipo: "doc", linha: "Viabilidade SANEPAR", titulo: "Pedir a viabilidade da SANEPAR", kw: ["sanepar"] },
  { v: "rap", nome: "RAP / PGT / EIV", tipo: "doc", linha: "RAP / PGT / EIV (se exigido)", titulo: "Aprovar o RAP / PGT / EIV", kw: ["rap", "pgt", "eiv"] },
  { v: "cno", nome: "CNO", tipo: "doc", linha: "CNO – Cadastro Nacional de Obras (Receita)", titulo: "Fazer o CNO na Receita Federal", kw: ["cno", "cadastro nacional de obras"] },
  { v: "habite", nome: "Habite-se / CVCO", tipo: "doc", linha: "Habite-se / CVCO", campo: ["prazos", "Habite-se / CVCO"], titulo: "Tirar o Habite-se (CVCO)", kw: ["habite se", "habitese", "cvco"] },
  { v: "afetacao", nome: "Patrimônio de afetação", tipo: "evento", campo: ["registro", "Patrimônio de afetação (averbação / data)"], titulo: "Averbar o patrimônio de afetação", kw: ["afetacao"] },
  { v: "convencao", nome: "Convenção de condomínio", tipo: "evento", campo: ["registro", "Convenção de condomínio"], titulo: "Registrar a convenção de condomínio", kw: ["convencao"] },
  { v: "lancamento", nome: "Lançamento", tipo: "evento", campo: ["prazos", "Lançamento"], titulo: "Lançamento do empreendimento", kw: ["lancamento"] },
  { v: "inicio", nome: "Início da obra", tipo: "evento", campo: ["prazos", "Início da obra"], titulo: "Início da obra", kw: ["inicio da obra", "inicio de obra", "inicio das obras"] },
  { v: "averbacao", nome: "Averbação da construção", tipo: "evento", campo: ["prazos", "Averbação da construção"], titulo: "Averbar a construção", kw: ["averbacao da construcao", "averbar a construcao", "averbacao de construcao"] },
  { v: "individualizacao", nome: "Individualização das matrículas", tipo: "evento", campo: ["prazos", "Individualização das matrículas"], titulo: "Individualizar as matrículas", kw: ["individualizacao", "individualizar"] },
  { v: "instalacao", nome: "Instalação do condomínio", tipo: "evento", campo: ["prazos", "Instalação do condomínio"], titulo: "Instalar o condomínio (assembleia)", kw: ["instalacao do condominio", "assembleia de instalacao"] },
  { v: "contrato", nome: "Contrato de financiamento", tipo: "numero", campo: ["financiamento", "Nº do contrato"], titulo: "Assinar o contrato de financiamento", kw: ["contrato de financiamento"] },
  { v: "seg-re", nome: "Seguro de Risco de Engenharia", tipo: "seguro", linha: "Risco de engenharia", titulo: "Contratar o seguro de Risco de Engenharia", kw: ["risco de engenharia"] },
  { v: "seg-gt", nome: "Seguro Garantia de Término de Obra", tipo: "seguro", linha: "Garantia de término de obra", titulo: "Contratar o seguro Garantia de Término de Obra", kw: ["garantia de termino", "seguro garantia"] },
  { v: "seg-rc", nome: "Seguro de Responsabilidade Civil", tipo: "seguro", linha: "Responsabilidade civil", titulo: "Contratar o seguro de Responsabilidade Civil", kw: ["responsabilidade civil"] },
  { v: "endosso", nome: "Endosso de seguro", tipo: "endosso", titulo: "Endosso do seguro", kw: ["endosso"] }
];
function vincDef(v) {
  const d = BR_VINC.find(d => d.v === v); if (d) return d;
  const m = /^(doc|seg):(.+)$/.exec(v || ""); if (!m) return null;
  const linha = m[2];
  return m[1] === "doc" ? { v, nome: linha, tipo: "doc", linha, titulo: `Providenciar: ${linha}`, kw: [], gen: true }
                        : { v, nome: `Seguro ${linha}`, tipo: "seguro", linha, titulo: `Contratar o seguro: ${linha}`, kw: [], gen: true };
}
// vínculo genérico depende do nome da linha: se ela foi renomeada ou apagada, não há onde preencher
function vincLinhaExiste(k, d) {
  if (!d || !d.gen) return true;
  const b = (db.briefings || {})[k], s = brSecao(b, d.tipo === "doc" ? "aprovacoes" : "seguros", "tabela");
  return brLinhas(s, d.linha).length > 0;
}
function vincNorm(t) { return " " + norm(t).replace(/[^a-z0-9]+/g, " ").trim() + " "; }
function brSecao(b, id, tipo) { return ((b && b.secoes) || []).find(s => s.id === id && (!tipo || s.tipo === tipo)) || null; }
function brAcharCampo(b, par) {
  const s = brSecao(b, par[0], "campos"); if (!s) return null;
  return s.campos.find(c => c.id === "f-" + brSlug(par[1])) || s.campos.find(c => norm(c.r) === norm(par[1])) || null;
}
function brCol(s, rotulo) {
  const id = "k-" + brSlug(rotulo); let j = (s.cids || []).indexOf(id);
  if (j < 0) j = s.colunas.findIndex(c => norm(c) === norm(rotulo));
  return j;
}
function brLinhas(s, rotulo) { return s ? s.linhas.map((l, i) => ({ l, i })).filter(x => norm(x.l[0] || "") === norm(rotulo)) : []; }
// o item do briefing ligado a este vínculo já está preenchido?
function vincPreenchido(k, d) {
  const b = (db.briefings || {})[k]; if (!b || !d) return false;
  if (d.tipo === "doc") { const s = brSecao(b, "aprovacoes", "tabela"); const x = brLinhas(s, d.linha)[0], j = s ? brCol(s, "Número / protocolo") : -1; return !!(x && j >= 0 && String(x.l[j] || "").trim()); }
  if (d.tipo === "seguro") { const s = brSecao(b, "seguros", "tabela"), j = s ? brCol(s, "Nº da apólice") : -1; const ls = brLinhas(s, d.linha); return ls.length > 0 && ls.every(x => j >= 0 && String(x.l[j] || "").trim()); }
  if (d.tipo === "endosso") return false;
  const c = brAcharCampo(b, d.campo); return !!(c && String(c.v).trim());
}
function vincAberta(k, v, exceto) { return db.atividades.find(a => a.brVinc && a.brVinc.k === k && a.brVinc.v === v && !a.feita && a.id !== exceto) || null; }
function segurosComApolice(k) {
  const b = (db.briefings || {})[k], s = brSecao(b, "seguros", "tabela"); if (!s) return [];
  const j = brCol(s, "Nº da apólice"), vistos = new Set();
  return s.linhas.filter(l => j >= 0 && String(l[j] || "").trim()).map(l => ({ tipo: l[0] || "", apolice: l[j] })).filter(x => !vistos.has(x.apolice) && vistos.add(x.apolice));
}
// sugestão (C): ao criar uma atividade com etiqueta, reconhece palavras como "alvará", "habite-se", "endosso"…
function sugerirVinculo(a) {
  if (!a || a.brVinc || a.tipo === "marco" || !a.projeto || !(db.briefings || {})[a.projeto]) return null;
  const t = vincNorm(a.titulo);
  const d = BR_VINC.find(x => x.kw.some(k => t.includes(vincNorm(k))));
  if (!d) return null;
  if (d.tipo === "endosso") return segurosComApolice(a.projeto).length ? d : null;
  if (vincPreenchido(a.projeto, d) || vincAberta(a.projeto, d.v, a.id)) return null;
  return d;
}
const brDD = isoD => isoD ? fmtFull(isoD) : "";
// grava no briefing os dados informados na conclusão. vals: { num, data (aaaa-mm-dd), validade, seguradora, vigencia, motivo, numEnd, apolice }
function aplicarVinculo(k, d, vals) {
  const b = (db.briefings || {})[k]; if (!b || !d) return "";
  const vazio = x => !String(x || "").trim(), auto = x => vazio(x) || /^(protocolado|pedido feito|pedido em)/i.test(String(x).trim());
  const data = brDD(vals.data || iso(today0()));
  let feito = "";
  if (d.tipo === "doc") {
    const s = brSecao(b, "aprovacoes", "tabela");
    if (s) {
      let x = brLinhas(s, d.linha)[0];
      if (!x) { s.linhas.push(s.colunas.map((_, j) => j === 0 ? d.linha : "")); x = { l: s.linhas[s.linhas.length - 1] }; }
      const jN = brCol(s, "Número / protocolo"), jD = brCol(s, "Data"), jV = brCol(s, "Validade"), jS = brCol(s, "Situação");
      if (jN >= 0 && vals.num && vazio(x.l[jN])) x.l[jN] = vals.num;
      if (jD >= 0 && vazio(x.l[jD])) x.l[jD] = data;
      if (jV >= 0 && vals.validade && vazio(x.l[jV])) x.l[jV] = vals.validade;
      if (jS >= 0 && auto(x.l[jS])) x.l[jS] = "Emitido / concluído";
      feito = `${d.nome}${vals.num ? " nº " + vals.num : ""} em ${data}`;
    }
    if (d.campo) { const c = brAcharCampo(b, d.campo); if (c && vazio(c.v)) c.v = data; }
  } else if (d.tipo === "evento") {
    const c = brAcharCampo(b, d.campo); if (c && vazio(c.v)) { c.v = data; feito = `${c.r}: ${data}`; }
  } else if (d.tipo === "numero") {
    const c = brAcharCampo(b, d.campo); if (c && vazio(c.v) && vals.num) { c.v = vals.num; feito = `${c.r}: ${vals.num}`; }
  } else if (d.tipo === "seguro" || d.tipo === "endosso") {
    const s = brSecao(b, "seguros", "tabela"); if (!s) return "";
    const J = r => brCol(s, r), jA = J("Nº da apólice"), jS = J("Seguradora"), jV = J("Vigência"), jE = J("Endosso"), jM = J("Motivo do endosso"), jNE = J("Nº do endosso");
    if (d.tipo === "seguro") {
      let x = brLinhas(s, d.linha).find(y => jA >= 0 && vazio(y.l[jA]));
      if (!x) { s.linhas.push(s.colunas.map((_, j) => j === 0 ? d.linha : "")); x = { l: s.linhas[s.linhas.length - 1] }; }
      if (jA >= 0 && vals.num) x.l[jA] = vals.num;
      if (jS >= 0 && vals.seguradora) x.l[jS] = vals.seguradora;
      if (jV >= 0 && vals.vigencia) x.l[jV] = vals.vigencia;
      feito = `${d.linha}${vals.num ? " – apólice " + vals.num : ""}`;
    } else {
      const ix = s.linhas.map((l, i) => i).filter(i => jA >= 0 && String(s.linhas[i][jA] || "").trim() === String(vals.apolice || "").trim());
      const base = ix.length ? s.linhas[ix[0]] : s.colunas.map(() => "");
      const nova = s.colunas.map((_, j) => [0, jA, jS, jV].includes(j) ? base[j] || "" : "");
      if (jE >= 0) nova[jE] = data; if (jM >= 0) nova[jM] = vals.motivo || ""; if (jNE >= 0) nova[jNE] = vals.numEnd || "";
      s.linhas.splice(ix.length ? ix[ix.length - 1] + 1 : s.linhas.length, 0, nova);   // cada endosso é uma linha nova, logo abaixo da apólice
      feito = `Endosso${vals.numEnd ? " nº " + vals.numEnd : ""} da apólice ${vals.apolice || ""} em ${data}`;
    }
  }
  if (feito) { b.upd = new Date().toISOString(); brSincronizarMarcos(k, b); }
  return feito;
}
// ⏳ "Fiz o pedido" numa atividade vinculada: a Situação do documento vira "Protocolado em … — aguardando …"
function vincPedido(k, d, prot, quem) {
  const b = (db.briefings || {})[k]; if (!b || !d || d.tipo !== "doc") return;
  const s = brSecao(b, "aprovacoes", "tabela"); if (!s) return;
  const x = brLinhas(s, d.linha)[0], jS = brCol(s, "Situação"); if (!x || jS < 0) return;
  const atual = String(x.l[jS] || "").trim();
  if (atual && !/^(protocolado|pedido em)/i.test(atual)) return;          // nunca sobrescreve o que foi digitado
  x.l[jS] = `${prot ? "Protocolado" : "Pedido feito"} em ${fmtFull(iso(today0()))}${prot ? ` (prot. ${prot})` : ""}${quem ? ` — aguardando ${quem}` : ""}`;
  b.upd = new Date().toISOString();
}
// situação ao vivo para o briefing: atividade vinculada ainda aberta
function vincStatus(k, v) {
  const a = vincAberta(k, v); if (!a) return "";
  if (a.aguardando) return `⏳ aguardando ${a.aguardando.quem || "resposta"} desde ${br(a.aguardando.desde)}`;
  return `🔗 em andamento desde ${br(startDate(a))}`;
}
// ---- PC: janelinha da conclusão, criação de atividade a partir do briefing, sugestão ao criar
function vincHtml(a) {
  if (!a.brVinc) return "";
  const d = vincDef(a.brVinc.v);
  return `<span class="bv" title="Vinculada ao briefing de ${esc(a.brVinc.k)}: ${esc(d ? d.nome : a.brVinc.v)}. Ao concluir, o app pergunta os dados para o briefing.">📒</span>`;
}
function vincCampos(d, k) {
  const hoje = iso(today0()), inp = (id, rot, extra = "") => `<label>${rot}</label><input id="${id}" ${extra}>`;
  if (d.tipo === "doc") return inp("vcNum", "Número do documento", `placeholder="opcional"`) + inp("vcData", "Data de emissão", `type="date" value="${hoje}"`) + inp("vcVal", "Validade", `placeholder="opcional — ex.: 31/12/2027"`);
  if (d.tipo === "evento") return inp("vcData", "Data", `type="date" value="${hoje}"`);
  if (d.tipo === "numero") return inp("vcNum", "Número", `placeholder="opcional"`);
  if (d.tipo === "seguro") return inp("vcNum", "Nº da apólice") + inp("vcSeg", "Seguradora", `placeholder="opcional"`) + inp("vcVig", "Vigência", `placeholder="opcional — ex.: 01/12/2026 a 01/12/2028"`);
  const aps = segurosComApolice(k);
  return `<label>Apólice</label><select id="vcAp">${aps.map(x => `<option value="${esc(x.apolice)}">${esc(x.tipo)} · ${esc(x.apolice)}</option>`).join("")}</select>` +
    inp("vcData", "Data do endosso", `type="date" value="${hoje}"`) + inp("vcMot", "Motivo do endosso", `placeholder="opcional"`) + inp("vcNE", "Nº do endosso", `placeholder="opcional"`);
}
function vincAoConcluir(a, antes) {
  if (!a || !a.brVinc || !a.feita) return;
  const k = a.brVinc.k, d = vincDef(a.brVinc.v), b = (db.briefings || {})[k];
  if (!d || !b) return;
  if (!vincLinhaExiste(k, d)) { toast(`📒 A linha "${d.linha}" não existe mais no briefing de ${k} (foi renomeada ou apagada). Nada foi preenchido.`); return; }
  if (vincPreenchido(k, d)) { toast(`📒 O briefing de ${k} já tem ${d.nome} — mantido como está.`); return; }
  const ov = document.getElementById("vcOv");
  document.getElementById("vcBody").innerHTML = `<h2>📒 ${esc(d.nome)}</h2>
    <div class="vc-sub"><span class="proj" style="--c:${colorOf(k)}">${esc(k)}</span> Atividade concluída. Preencha o que tiver para o briefing — tudo é opcional.</div>
    <div class="nf vc">${vincCampos(d, k)}</div>
    <div class="row"><button class="btn" id="vcCancelar" title="Desfaz a conclusão: a atividade volta a ficar em aberto. O briefing não muda.">Cancelar</button><button class="btn" id="vcPular" title="Conclui a atividade sem preencher o briefing">Pular</button><button class="btn primary" id="vcOk">Salvar no briefing</button></div>`;
  ov.hidden = false;
  const first = ov.querySelector("input, select"); if (first) first.focus();
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
  const salvar = () => {
    const antes = JSON.stringify(db.briefings[k]), marcosAntes = JSON.stringify(db.atividades.filter(x => x.brMarco));
    const feito = aplicarVinculo(k, d, { num: val("vcNum"), data: val("vcData"), validade: val("vcVal"), seguradora: val("vcSeg"), vigencia: val("vcVig"),
      apolice: val("vcAp"), motivo: val("vcMot"), numEnd: val("vcNE") });
    ov.hidden = true;
    if (!feito) { toast("Nada foi preenchido no briefing."); return; }
    persist({ semDesfazer: true }); render();
    toast(`📒 Briefing de ${k} atualizado: ${feito}`, "Desfazer", () => {
      db.briefings[k] = JSON.parse(antes);
      db.atividades = db.atividades.filter(x => !x.brMarco).concat(JSON.parse(marcosAntes));
      persist({ semDesfazer: true }); render(); toast("Preenchimento do briefing desfeito.");
    });
  };
  document.getElementById("vcOk").onclick = salvar;
  document.getElementById("vcCancelar").onclick = () => {     // desfaz a conclusão; não mexe no briefing
    ov.hidden = true;
    const x = findTask(a.id) || a;
    x.feita = false; delete x.concluidaEm;
    if (antes) { x.data = antes.data; if (antes.foco) x.foco = antes.foco; }
    rollover(); persist(); render();
    toast(`↩ Conclusão cancelada. "${x.titulo}" voltou a ficar em aberto; o briefing não mudou.`);
  };
  document.getElementById("vcPular").onclick = () => { ov.hidden = true; toast(`📒 Pulado. ${d.nome} continua "a preencher" no briefing.`); };
  ov.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); salvar(); } if (e.key === "Escape") { e.stopPropagation(); ov.hidden = true; } };
}
function criarAtividadeVinculada(k, v, base) {
  const d = vincDef(v); if (!d) return;
  const a = { id: uid(), titulo: d.tipo === "endosso" && base ? `Endosso do seguro ${base}` : d.titulo, projeto: k, data: iso(today0()), feita: false, criadaEm: Date.now(), brVinc: { k, v } };
  db.atividades.push(a);
  persist(); render();
  toast(`Atividade criada para hoje: "${a.titulo}" 📒`, "Editar", () => { document.getElementById("brOv").hidden = true; openNova(null, findTask(a.id)); });
  return a;
}
function oferecerVinculo(a, prefixo = "") {
  const d = sugerirVinculo(a);
  if (!d) { if (prefixo) toast(prefixo); return false; }
  toast(`${prefixo ? prefixo + " " : ""}📒 Vincular ao ${d.nome} do briefing de ${a.projeto}?`, "Vincular", () => {
    const x = findTask(a.id); if (!x) return;
    x.brVinc = { k: a.projeto, v: d.v };
    persist(); render(); toast("📒 Vinculada. Ao concluir, o app pergunta os dados para o briefing.");
  });
  return true;
}
// botões/situação dentro do briefing (modo leitura)
function vincBotaoCampo(k, s, c) {
  const d = BR_VINC.find(x => x.campo && x.campo[0] === s.id && ("f-" + brSlug(x.campo[1]) === c.id || norm(x.campo[1]) === norm(c.r)) && (x.tipo === "evento" || x.tipo === "numero"));
  if (!d || String(c.v).trim()) return "";
  const st = vincStatus(k, d.v);
  return st ? ` <span class="br-st">${esc(st)}</span>` : ` <button class="br-vb" data-vinc="${d.v}" title="Cria uma atividade para hoje, já vinculada: ao concluir, o app preenche este campo">➕ atividade</button>`;
}
function vincCelulaLinha(k, s, l) {
  if (s.id === "aprovacoes") {
    const nm = String(l[0] || "").trim(); if (!nm) return "";
    const d = BR_VINC.find(x => x.tipo === "doc" && norm(x.linha) === norm(nm)) || vincDef("doc:" + nm);
    const st = vincStatus(k, d.v); if (st) return `<span class="br-st">${esc(st)}</span>`;
    const j = brCol(s, "Número / protocolo");
    return j >= 0 && !String(l[j] || "").trim() ? `<button class="br-vb" data-vinc="${esc(d.v)}" title="Cria uma atividade para hoje, já vinculada a este documento">➕ atividade</button>` : "";
  }
  if (s.id === "seguros") {
    const nm = String(l[0] || "").trim();
    const d = BR_VINC.find(x => x.tipo === "seguro" && norm(x.linha) === norm(nm)) || (nm ? vincDef("seg:" + nm) : null), j = brCol(s, "Nº da apólice");
    const temAp = j >= 0 && String(l[j] || "").trim();
    if (temAp) { const st = vincStatus(k, "endosso"); return `<button class="br-vb" data-vinc="endosso" data-base="${esc(l[0] || "")}" title="Cria uma atividade de endosso desta apólice">➕ endosso</button>${st ? ` <span class="br-st">${esc(st)}</span>` : ""}`; }
    if (!d) return "";
    const st = vincStatus(k, d.v); if (st) return `<span class="br-st">${esc(st)}</span>`;
    return `<button class="br-vb" data-vinc="${esc(d.v)}" title="Cria uma atividade para hoje, já vinculada a este seguro">➕ atividade</button>`;
  }
  return "";
}

