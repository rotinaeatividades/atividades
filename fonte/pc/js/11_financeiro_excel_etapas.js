/* ---------- 🔁 Financeiro no Excel (V1.00.32): baixar a planilha com tudo, editar/acrescentar no Excel e importar de volta ----------
   Regras: a importação NUNCA apaga nada (excluir, só no app) · desmarcar um pagamento (Pago S → N) só passa com confirmação ·
   antes de gravar, mostra a conferência · faz uma cópia do arquivo antes · dá para desfazer a última importação. */
const FX_ABA = { ce: "Contratos e etapas", pg: "Pagamentos", av: "Gastos avulsos", ins: "Instruções", ls: "Listas" };
const FX_CE = ["ID (não alterar)", "Código do contrato", "Empreendimento", "Fornecedor", "Objeto do contrato", "Valor do contrato (R$)", "Reajuste (índice)",
  "Nº da etapa", "Etapa / condição", "% do contrato", "Valor da etapa (R$)", "Data prevista", "Dias após", "Após a etapa nº", "Cobrar na agenda (S/N)",
  "Lembrete (se não houver data)", "Observações do contrato", "Situação (só informação)"];
const FX_PG = ["ID (não alterar)", "Código do contrato", "Nº da etapa", "Etapa (só informação)", "Data prevista do pagamento", "Valor (R$)", "Reajuste (R$)", "Pago? (S/N)", "Data do pagamento"];
const FX_AV = ["ID (não alterar)", "Empreendimento", "Descrição", "Valor (R$)", "Data prevista", "Pago? (S/N)", "Data do pagamento"];
const FX_LIVRES = { ce: 25, pg: 15, av: 15 };        // linhas em branco no fim de cada aba, para acrescentar

// código curto de cada contrato (ex.: ALFA-01). Fica gravado no contrato na primeira importação.
function fxCodigos() {
  const cs = finContratos(), out = {}, usados = new Set();
  cs.forEach(c => { if (c.codigo) { out[c.id] = c.codigo; usados.add(norm(c.codigo)); } });
  cs.filter(c => !c.codigo).sort((a, b) => (a.criadoEm || "").localeCompare(b.criadoEm || "")).forEach(c => {
    const base = siglaDe(c.projeto) || (c.projeto ? norm(c.projeto).toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(/\s+/).filter(w => w.length > 2).map(w => w[0]).join("").slice(0, 4) : "") || "CT";
    let i = 1, cod; do { cod = `${base}-${String(i++).padStart(2, "0")}`; } while (usados.has(norm(cod)));
    usados.add(norm(cod)); out[c.id] = cod;
  });
  return out;
}
const fxBr = d => d ? fmtFull(d) : "";
function fxSituacaoEtapa(c, e) {
  const p = [];
  if (e.entregueEm) p.push(`entregue ${fmtFull(e.entregueEm)}`);
  const lanc = e.lanc || [], pago = r2(lanc.filter(l => l.pago).reduce((s, l) => s + (+l.valor || 0), 0));
  if (lanc.length) p.push(`lançado ${rs(etLancado(e))}${pago ? ` · pago ${rs(pago)}` : ""}`);
  const sd = etSaldo(e); if (lanc.length && sd > 0.004) p.push(`saldo ${rs(sd)}`);
  if (!e.previsao && e.apos && etPrevisao(c, e)) p.push(`previsão calculada: ${fmtFull(etPrevisao(c, e))}`);
  return p.join(" · ");
}

/* ---- gerar a planilha ---- */
function fxEstilos() {
  return XLSX_STYLES.replace('<fonts count="5">', () => '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="5">')
    .replace('<cellXfs count="8">', '<cellXfs count="10">')
    .replace('</cellXfs>', '<xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyProtection="1"><alignment vertical="top"/><protection locked="0"/></xf>' +
      '<xf numFmtId="49" fontId="2" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs>');
}
// tipos de coluna: i = ID cinza · t = texto · v = valor (número) · x = só informação (cinza)
function fxAbaXml(titulo, instrucao, cab, tipos, larg, linhas, livres, valid) {
  let r = 0; const rows = [];
  const cel = (c, v, st) => v === "" || v == null ? `<c r="${COL(c)}${r}" s="${st}"/>` : `<c r="${COL(c)}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xEsc(v)}</t></is></c>`;
  const num = (c, v, st) => v === "" || v == null || isNaN(+v) ? `<c r="${COL(c)}${r}" s="${st}"/>` : `<c r="${COL(c)}${r}" s="${st}"><v>${r2(v)}</v></c>`;
  const row = (fn, ht) => { r++; rows.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${fn()}</row>`); };
  const st = { i: 9, t: 5, v: 8, x: 9 };
  row(() => cel(0, titulo, 1), 24);
  row(() => cel(0, instrucao, 2), 46);
  row(() => cab.map((h, j) => cel(j, h, 6)).join(""), 32);
  const ini = r + 1;
  [...linhas, ...Array.from({ length: livres }, () => cab.map(() => ""))].forEach(l =>
    row(() => l.map((v, j) => tipos[j] === "v" ? num(j, v, st.v) : cel(j, v, st[tipos[j]])).join("")));
  const fim = Math.max(r, ini) + 200;
  const dv = valid.map(([col, f]) => `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${col}${ini}:${col}${fim}"><formula1>${f}</formula1></dataValidation>`);
  const ult = COL(cab.length - 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="2" ySplit="3" topLeftCell="C4" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/><cols>${larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>
<sheetData>${rows.join("")}</sheetData><mergeCells count="2"><mergeCell ref="A1:${ult}1"/><mergeCell ref="A2:${ult}2"/></mergeCells>
${dv.length ? `<dataValidations count="${dv.length}">${dv.join("")}</dataValidations>` : ""}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
function fxGerarPlanilha() {
  const cods = fxCodigos(), cs = finContratos().sort((a, b) => norm(a.projeto || "~").localeCompare(norm(b.projeto || "~")) || norm(a.fornecedor || "").localeCompare(norm(b.fornecedor || "")) || (cods[a.id] || "").localeCompare(cods[b.id] || ""));
  const ce = [], pg = [];
  cs.forEach(c => {
    const cab = [cods[c.id], c.projeto || "", c.fornecedor || "", c.descricao || "", c.valor || "", c.reajuste || ""];
    const ets = c.etapas || [];
    if (!ets.length) ce.push([`C:${c.id}|E:`, ...cab, "", "", "", "", "", "", "", "", "", c.obs || "", "sem etapas"]);
    ets.forEach((e, i) => {
      const de = e.apos && e.apos.de ? ets.findIndex(x => x.id === e.apos.de) + 1 : 0;
      ce.push([`C:${c.id}|E:${e.id}`, ...cab, i + 1, e.desc || "", e.pct != null && e.pct !== "" ? String(e.pct).replace(".", ",") + "%" : "", e.valor || "",
        fxBr(e.previsao), !e.previsao && e.apos ? (e.apos.dias || 0) : "", !e.previsao && e.apos && de ? de : "", e.agenda ? "S" : "N",
        fxBr(e.lembrete), c.obs || "", fxSituacaoEtapa(c, e)]);
      (e.lanc || []).forEach(l => pg.push([`L:${c.id}|${e.id}|${l.id}`, cods[c.id], i + 1, e.desc || "", fxBr(l.data), l.valor || "", l.reaj || "", l.pago ? "S" : "N", fxBr(l.pagoEm)]));
    });
  });
  const av = Object.entries(db.avulsos || {}).sort((a, b) => (a[1].data || "").localeCompare(b[1].data || ""))
    .map(([id, a]) => [`A:${id}`, a.projeto || "", a.descricao || "", a.valor || "", fxBr(a.data), a.pago ? "S" : "N", fxBr(a.pagoEm)]);
  const projs = allProjects().filter(p => tagOpc(p).fin);
  const abaCE = fxAbaXml("Contratos e etapas — Financeiro do Setor de Incorporação",
    "Uma linha por etapa. Os dados do contrato (colunas B a G) se repetem em cada etapa. CONTRATO NOVO: use as linhas amarelas em branco no fim, com um código novo (ex.: ALFA-03) igual em todas as etapas dele. ETAPA NOVA num contrato que já existe: linha em branco com o mesmo código. Não altere a coluna A (cinza). Datas: dd/mm/aaaa. Previsão: preencha a data OU \"dias após\" + \"após a etapa nº\". Nada é apagado ao importar: para excluir, use o app.",
    FX_CE, ["i", "t", "t", "t", "t", "v", "t", "t", "t", "t", "v", "t", "t", "t", "t", "t", "t", "x"], [16, 12, 30, 26, 32, 15, 14, 8, 30, 10, 15, 12, 8, 9, 10, 13, 28, 40], ce, FX_LIVRES.ce,
    [["C", `${FX_ABA.ls}!$A$2:$A$300`], ["O", `"S,N"`]]);
  const abaPG = fxAbaXml("Pagamentos — um por linha (pagamento parcial = mais de uma linha na mesma etapa)",
    "PAGAMENTO NOVO: linha em branco com o código do contrato e o nº da etapa (veja na aba Contratos e etapas). Valor em branco = saldo da etapa. Data em branco = hoje. Pago? S só depois da nota fiscal e do lançamento no SIENGE. Desmarcar um pagamento (S → N) pede confirmação na importação.",
    FX_PG, ["i", "t", "t", "x", "t", "v", "v", "t", "t"], [16, 12, 8, 34, 14, 15, 13, 9, 14], pg, FX_LIVRES.pg, [["H", `"S,N"`]]);
  const abaAV = fxAbaXml("Gastos avulsos — sem contrato (certidões, matrículas, taxas…)",
    "GASTO NOVO: linha em branco no fim. Empreendimento: escolha na lista (ou digite a sigla). Pago? S ou N.",
    FX_AV, ["i", "t", "t", "v", "t", "t", "t"], [12, 30, 40, 15, 14, 9, 14], av, FX_LIVRES.av, [["B", `${FX_ABA.ls}!$A$2:$A$300`], ["F", `"S,N"`]]);
  const ins = ["Como usar esta planilha", "",
    "1. No app: 💰 Financeiro → 🔁 Excel → ⬇ Baixar planilha. Ela já vem com tudo o que existe hoje.",
    "2. Edite ou acrescente nas abas Contratos e etapas, Pagamentos e Gastos avulsos (células amarelas).",
    "3. No app: 💰 Financeiro → 🔁 Excel → ⬆ Importar planilha. O app mostra uma conferência antes de gravar.",
    "", "Regras", "• Não altere a coluna A (ID, cinza): é por ela que o app reconhece cada linha.",
    "• Linha sem ID = item novo. Linha com ID = item que já existe (o app atualiza só o que mudou).",
    "• A importação nunca apaga nada. Se você apagar uma linha aqui, o item continua no app. Para excluir, use o app.",
    "• Desmarcar um pagamento (Pago S → N) só acontece se você confirmar na conferência.",
    "• Valores: 1.234,56 · Percentual: 10% ou 10 · Datas: dd/mm/aaaa · S/N: S para sim, N ou vazio para não.",
    "• % preenchido manda no valor da etapa (o app calcula % × valor do contrato).",
    "• Cobrar na agenda = S cria a atividade \"Cobrar entrega\" na agenda, como no app.",
    "• Antes de importar, o app guarda uma cópia do arquivo e permite desfazer a última importação.",
    "", `Planilha gerada em ${fmtFull(iso(today0()))} pelo app ${APP_VERSAO}.`];
  let ri = 0;
  const abaIns = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols><col min="1" max="1" width="130" customWidth="1"/></cols><sheetData>${ins.map((t, i) => { ri++; return `<row r="${ri}">${t ? `<c r="A${ri}" s="${i === 0 ? 1 : t === "Regras" ? 4 : 0}" t="inlineStr"><is><t xml:space="preserve">${xEsc(t)}</t></is></c>` : ""}</row>`; }).join("")}</sheetData></worksheet>`;
  const abaLs = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Empreendimentos</t></is></c></row>${projs.map((p, i) => `<row r="${i + 2}"><c r="A${i + 2}" t="inlineStr"><is><t xml:space="preserve">${xEsc(p)}</t></is></c></row>`).join("")}</sheetData></worksheet>`;
  const abas = [[FX_ABA.ce, abaCE], [FX_ABA.pg, abaPG], [FX_ABA.av, abaAV], [FX_ABA.ins, abaIns], [FX_ABA.ls, abaLs]];
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
  return zipCriar([
    { nome: "[Content_Types].xml", texto: ct },
    { nome: "_rels/.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nome: "xl/workbook.xml", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas.map(([n], i) => `<sheet name="${xEsc(n)}" sheetId="${i + 1}"${n === FX_ABA.ls ? ` state="hidden"` : ""} r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { nome: "xl/_rels/workbook.xml.rels", texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    ...abas.map(([, x], i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, texto: x })),
    { nome: "xl/styles.xml", texto: fxEstilos() }
  ]);
}
function fxBaixar() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(fxGerarPlanilha()); a.download = `Financeiro - contratos e pagamentos - ${iso(today0())}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Planilha "${a.download}" salva na pasta de Downloads.`);
}

/* ---- ler a planilha (todas as abas) ---- */
async function lerXlsxAbas(file) {
  const fs = await zipLer(await file.arrayBuffer()), P = new DOMParser();
  const xml = t => P.parseFromString(t, "application/xml");
  const txt = el => [...el.getElementsByTagName("t")].map(t => t.textContent).join("");
  const ss = fs["xl/sharedStrings.xml"] ? [...xml(fs["xl/sharedStrings.xml"]).getElementsByTagName("si")].map(txt) : [];
  const datas = new Set(), pcts = new Set();
  if (fs["xl/styles.xml"]) {
    const st = xml(fs["xl/styles.xml"]), custom = {};
    [...st.getElementsByTagName("numFmt")].forEach(n => { custom[n.getAttribute("numFmtId")] = n.getAttribute("formatCode") || ""; });
    const xfs = st.getElementsByTagName("cellXfs")[0];
    if (xfs) [...xfs.getElementsByTagName("xf")].forEach((x, i) => { const id = +x.getAttribute("numFmtId"), f = (custom[id] || "").replace(/\[[^\]]*\]|"[^"]*"/g, "");
      if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (custom[id] && /[dy]/i.test(f))) datas.add(i);
      else if (id === 9 || id === 10 || /%/.test(f)) pcts.add(i); });
  }
  if (!fs["xl/workbook.xml"] || !fs["xl/_rels/workbook.xml.rels"]) throw new Error("o arquivo não parece uma planilha do Excel");
  const rels = [...xml(fs["xl/_rels/workbook.xml.rels"]).getElementsByTagName("Relationship")];
  const out = {};
  [...xml(fs["xl/workbook.xml"]).getElementsByTagName("sheet")].forEach(sh => {
    const rid = sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const rel = rels.find(x => x.getAttribute("Id") === rid); if (!rel) return;
    const caminho = "xl/" + rel.getAttribute("Target").replace(/^\/?xl\//, ""); if (!fs[caminho]) return;
    const rows = [];
    [...xml(fs[caminho]).getElementsByTagName("row")].forEach(row => {
      const r = +row.getAttribute("r") || rows.length + 1, o = [];
      [...row.getElementsByTagName("c")].forEach(c => {
        const ref = c.getAttribute("r") || "", col = ref ? ref.replace(/\d+/g, "").split("").reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1 : o.length;
        const t = c.getAttribute("t"), vEl = c.getElementsByTagName("v")[0], v = vEl ? vEl.textContent : "", s = +c.getAttribute("s");
        let val;
        if (t === "s") val = ss[+v] || "";
        else if (t === "inlineStr") val = txt(c);
        else if (t === "str") val = v;
        else if (t === "b") val = v === "1" ? "S" : "N";
        else if (v !== "" && datas.has(s)) val = fmtFull(iso(new Date(Date.UTC(1899, 11, 30) + Math.round(+v * 86400000) + new Date().getTimezoneOffset() * 60000)));
        else if (v !== "" && pcts.has(s) && !isNaN(+v)) val = String(r2(+v * 100 * 100) / 100).replace(".", ",") + "%";
        else val = v !== "" && !isNaN(+v) ? String(+v).replace(".", ",") : v;
        o[col] = val;
      });
      rows[r - 1] = o;
    });
    out[sh.getAttribute("name")] = rows.map(l => l || []);
  });
  return out;
}
// devolve as linhas de uma aba como objetos { n: nº da linha no Excel, v: { "cabeçalho": valor } }
function fxTabela(abas, nome, cab) {
  const rows = abas[nome]; if (!rows) return null;
  const h = rows.findIndex(r => String(r[0] || "").trim() === cab[0] || cab.filter(c => (r || []).some(x => String(x || "").trim() === c)).length >= 3);
  if (h < 0) return null;
  const idx = {}; (rows[h] || []).forEach((x, j) => { const k = cab.find(c => norm(c) === norm(String(x || "").trim())); if (k && idx[k] === undefined) idx[k] = j; });
  const out = [];
  for (let i = h + 1; i < rows.length; i++) {
    const r = rows[i] || [], v = {};
    cab.forEach(c => { v[c] = idx[c] === undefined ? "" : String(r[idx[c]] == null ? "" : r[idx[c]]).trim(); });
    if (cab.some(c => !/^ID |só informação/.test(c) && v[c])) out.push({ n: i + 1, v });
    else if (v[cab[0]]) out.push({ n: i + 1, v, soId: true });
  }
  return out;
}
function fxData(s) {                       // "" | "aaaa-mm-dd" | undefined (inválida)
  s = String(s || "").trim(); if (!s) return "";
  let m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/.exec(s);
  if (m) { const a = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = new Date(a, +m[2] - 1, +m[1]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? iso(d) : undefined; }
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  if (/^\d{5}$/.test(s) && +s > 30000 && +s < 80000) return iso(new Date(Date.UTC(1899, 11, 30) + +s * 86400000 + new Date().getTimezoneOffset() * 60000));
  return undefined;
}
function fxNum(s) {                        // null (vazio) | número | undefined (inválido)
  s = String(s || "").trim(); if (!s) return null;
  if (/[a-qs-z]/i.test(s.replace(/r\$/i, ""))) return undefined;
  return lerValor(s);
}
function fxPct(s) {
  s = String(s || "").trim(); if (!s) return null;
  if (!/^-?[\d.,]+\s*%?$/.test(s)) return undefined;
  return r2(+s.replace("%", "").trim().replace(/\./g, "").replace(",", ".") * 100) / 100;
}
function fxSN(s) {
  s = norm(String(s || "").trim()); if (!s) return false;
  if (/^(s|sim|x|v|verdadeiro|true|1|yes|y)$/.test(s)) return true;
  if (/^(n|nao|f|falso|false|0|no)$/.test(s)) return false;
  return undefined;
}
function fxProj(s) {                       // nome da etiqueta | "" | undefined (não encontrada)
  s = String(s || "").trim(); if (!s) return "";
  const ps = allProjects();
  return ps.find(p => norm(p) === norm(s)) || ps.find(p => siglaDe(p) && siglaDe(p) === s.toUpperCase()) || ps.find(p => p === apelidoDe(s)) || undefined;
}
function fxSugestao(s) {
  const n = norm(s), ps = allProjects();
  const p = ps.find(p => norm(p).includes(n) || n.includes(norm(p))) || ps.find(p => n.split(/\s+/).filter(w => w.length > 3).some(w => norm(p).includes(w)));
  return p ? ` Você quis dizer "${p}"?` : "";
}

/* ---- conferência: compara a planilha com o app, sem gravar nada ---- */
function fxPlanejar(abas) {
  const C = JSON.parse(JSON.stringify(db.contratos || {})), A = JSON.parse(JSON.stringify(db.avulsos || {}));
  const erros = [], avisos = [], mud = [], despagar = [], tocados = new Set(), novosC = new Set();
  const cods = fxCodigos(), porCod = {};
  Object.entries(cods).forEach(([cid, cod]) => { porCod[norm(cod)] = cid; });
  const L = (aba, n) => `${aba}, linha ${n}`;
  const t1 = fxTabela(abas, FX_ABA.ce, FX_CE), t2 = fxTabela(abas, FX_ABA.pg, FX_PG), t3 = fxTabela(abas, FX_ABA.av, FX_AV);
  if (!t1 && !t2 && !t3) { erros.push("Esta planilha não é a do Financeiro (não encontrei as abas Contratos e etapas, Pagamentos e Gastos avulsos). Baixe a planilha pelo botão ⬇ Baixar planilha."); return { C, A, erros, avisos, mud, despagar, tocados }; }
  const mudou = (a, b) => JSON.stringify(a == null ? "" : a) !== JSON.stringify(b == null ? "" : b);
  const novoCod = {};                       // código novo na planilha → cid criado
  const etapaPorNum = {};                   // cid → { nº → etapa }
  /* ---------- contratos e etapas ---------- */
  if (t1) {
    const grupos = new Map();
    t1.forEach(l => {
      if (l.soId) { avisos.push(`${L("Contratos e etapas", l.n)}: a linha foi esvaziada, mas tem ID. Nada foi apagado (para excluir, use o app).`); return; }
      const mId = /^C:([^|]+)\|E:(.*)$/.exec(l.v[FX_CE[0]]);
      if (l.v[FX_CE[0]] && !mId) { erros.push(`${L("Contratos e etapas", l.n)}: o ID da coluna A foi alterado. Linha ignorada.`); return; }
      const cidId = mId && mId[1];
      if (cidId && !C[cidId]) { erros.push(`${L("Contratos e etapas", l.n)}: este contrato não existe mais no app (foi excluído?). Linha ignorada.`); return; }
      let cod = l.v[FX_CE[1]];
      if (!cod && cidId) cod = cods[cidId];
      if (!cod) { erros.push(`${L("Contratos e etapas", l.n)}: falta o código do contrato. Linha ignorada.`); return; }
      // todas as linhas do mesmo contrato ficam juntas: pelo ID (contrato que já existe) ou pelo código
      const cidG = cidId || porCod[norm(cod)] || null, k = cidG ? "id:" + cidG : "cod:" + norm(cod);
      if (!grupos.has(k)) grupos.set(k, { cod: cidG ? (cods[cidG] && norm(cods[cidG]) === norm(cod) ? cods[cidG] : cod) : cod, cid: cidG, ls: [] });
      const g = grupos.get(k);
      if (cidId && l.v[FX_CE[1]] && norm(l.v[FX_CE[1]]) !== norm(cods[cidId] || "")) g.cod = l.v[FX_CE[1]];      // código trocado na planilha
      g.ls.push({ ...l, eid: mId ? mId[2] : "" });
    });
    for (const g of grupos.values()) {
      const ls = g.ls.sort((a, b) => a.n - b.n), pri = (c) => { const x = ls.find(l => l.v[c]); return x ? x.v[c] : ""; };
      // dados do contrato (o primeiro preenchido entre as linhas do contrato)
      [FX_CE[2], FX_CE[3], FX_CE[4], FX_CE[5], FX_CE[6], FX_CE[16]].forEach(c => {
        const vs = [...new Set(ls.map(l => l.v[c]).filter(Boolean))];
        if (vs.length > 1) avisos.push(`Contrato ${g.cod}: "${c}" tem valores diferentes entre as linhas (${vs.slice(0, 3).join(" / ")}). Usei o primeiro.`);
      });
      const proj = fxProj(pri(FX_CE[2]));
      if (proj === undefined) { erros.push(`Contrato ${g.cod} (${L("Contratos e etapas", ls[0].n)}): o empreendimento "${pri(FX_CE[2])}" não existe.${fxSugestao(pri(FX_CE[2]))} Contrato ignorado.`); continue; }
      const valC = fxNum(pri(FX_CE[5]));
      if (valC === undefined) { erros.push(`Contrato ${g.cod}: valor do contrato inválido ("${pri(FX_CE[5])}"). Contrato ignorado.`); continue; }
      let cid = g.cid, c;
      if (cid) c = C[cid];
      else {
        if (!pri(FX_CE[3])) { erros.push(`Contrato novo ${g.cod} (${L("Contratos e etapas", ls[0].n)}): falta o fornecedor. Contrato ignorado.`); continue; }
        if (novoCod[norm(g.cod)]) { erros.push(`Código ${g.cod} repetido.`); continue; }
        cid = "c" + uid(); const agora = new Date().toISOString();
        c = C[cid] = { projeto: "", fornecedor: "", descricao: "", valor: 0, reajuste: "", obs: "", etapas: [], criadoEm: agora, upd: agora };
        novoCod[norm(g.cod)] = cid; porCod[norm(g.cod)] = cid; novosC.add(cid);
        mud.push({ t: "novo", txt: `Contrato novo ${g.cod}: ${pri(FX_CE[3])}${pri(FX_CE[4]) ? " — " + pri(FX_CE[4]) : ""}${proj ? ` (${proj})` : ""}` });
      }
      const nomeC = `${g.cod} · ${pri(FX_CE[3]) || c.fornecedor}`;
      const antes = JSON.stringify([c.projeto || "", c.fornecedor || "", c.descricao || "", +c.valor || 0, c.reajuste || "", c.obs || "", c.codigo || ""]);
      c.projeto = proj; if (pri(FX_CE[3])) c.fornecedor = pri(FX_CE[3]);
      else if (!novosC.has(cid)) avisos.push(`Contrato ${g.cod}: o fornecedor ficou em branco na planilha; mantive "${c.fornecedor}".`);
      c.descricao = pri(FX_CE[4]); c.reajuste = pri(FX_CE[6]); c.obs = pri(FX_CE[16]);
      if (valC === null && !novosC.has(cid) && c.valor) avisos.push(`Contrato ${g.cod}: o valor do contrato ficou em branco; mantive ${rs(c.valor)}.`);
      else c.valor = valC || 0;
      c.codigo = g.cod;
      if (!novosC.has(cid) && antes !== JSON.stringify([c.projeto || "", c.fornecedor || "", c.descricao || "", +c.valor || 0, c.reajuste || "", c.obs || "", c.codigo || ""])) {
        const ant = JSON.parse(antes), dif = [];
        if (ant[0] !== (c.projeto || "")) dif.push(`empreendimento → ${c.projeto || "—"}`);
        if (ant[1] !== c.fornecedor) dif.push(`fornecedor → ${c.fornecedor}`);
        if (ant[2] !== c.descricao) dif.push("objeto");
        if (ant[3] !== (+c.valor || 0)) dif.push(`valor ${rs(ant[3])} → ${rs(c.valor)}`);
        if (ant[4] !== c.reajuste) dif.push("reajuste");
        if (ant[5] !== c.obs) dif.push("observações");
        if (dif.length) mud.push({ t: "alt", txt: `Contrato ${nomeC}: ${dif.join(", ")}` });
        tocados.add(cid);
      }
      if (novosC.has(cid)) tocados.add(cid);
      // etapas
      const nums = {}, linhasEt = [];
      for (const l of ls) {
        const temEt = l.eid || l.v[FX_CE[7]] || l.v[FX_CE[8]] || l.v[FX_CE[9]] || l.v[FX_CE[10]] || l.v[FX_CE[11]] || l.v[FX_CE[12]];
        if (!temEt) continue;
        const pct = fxPct(l.v[FX_CE[9]]), val = fxNum(l.v[FX_CE[10]]), prev = fxData(l.v[FX_CE[11]]), lemb = fxData(l.v[FX_CE[15]]), cob = fxSN(l.v[FX_CE[14]]);
        const dias = l.v[FX_CE[12]] ? fxNum(l.v[FX_CE[12]]) : null, deN = l.v[FX_CE[13]] ? fxNum(l.v[FX_CE[13]]) : null, num = l.v[FX_CE[7]] ? fxNum(l.v[FX_CE[7]]) : null;
        const ruim = [[pct, "% do contrato"], [val, "valor da etapa"], [prev, "data prevista"], [lemb, "lembrete"], [cob, "cobrar (S/N)"], [dias, "dias após"], [deN, "após a etapa nº"], [num, "nº da etapa"]].find(([x]) => x === undefined);
        if (ruim) { erros.push(`${L("Contratos e etapas", l.n)}: "${ruim[1]}" inválido. Etapa ignorada.`); continue; }
        let e = l.eid ? (c.etapas || []).find(x => x.id === l.eid) : null;
        if (l.eid && !e) { erros.push(`${L("Contratos e etapas", l.n)}: esta etapa não existe mais no app (foi excluída?). Linha ignorada.`); continue; }
        const nova = !e;
        if (nova) {
          if (!l.v[FX_CE[8]] && pct == null && val == null) continue;
          e = { id: "e" + uid(), desc: "", pct: null, valor: 0, previsao: "", lanc: [] };
          (c.etapas = c.etapas || []).push(e);
        }
        const ant = JSON.stringify([e.desc || "", e.pct ?? null, +e.valor || 0, e.previsao || "", e.apos || null, !!e.agenda, e.lembrete || ""]);
        e.desc = l.v[FX_CE[8]] || e.desc || `Etapa ${num || (c.etapas.indexOf(e) + 1)}`;
        e.pct = pct; if (pct != null) e.valor = r2((+c.valor || 0) * pct / 100); else if (val != null) e.valor = val; else e.valor = 0;
        if (pct != null && val != null && Math.abs(val - e.valor) > 0.009) avisos.push(`${L("Contratos e etapas", l.n)}: o % (${pctTxt(pct)}) dá ${rs(e.valor)}, diferente do valor digitado (${rs(val)}). Valeu o %.`);
        e.agenda = !!cob; if (lemb) e.lembrete = lemb; else delete e.lembrete;
        linhasEt.push({ l, e, nova, ant, prev, dias, deN, num });
        if (num != null) { if (nums[num]) erros.push(`Contrato ${g.cod}: o nº de etapa ${num} aparece duas vezes. Previsões "após a etapa ${num}" podem ficar erradas.`); nums[num] = e; }
      }
      // previsão: na data, ou X dias após a etapa nº (resolvido depois de ler todas as etapas do contrato)
      for (const x of linhasEt) {
        if (x.prev) { x.e.previsao = x.prev; x.e.apos = null; }
        else if (x.deN != null) {
          const de = nums[x.deN] || (c.etapas || [])[x.deN - 1];
          if (!de || de === x.e) { erros.push(`${L("Contratos e etapas", x.l.n)}: "após a etapa nº ${x.deN}" não encontrei essa etapa no contrato ${g.cod}. Ficou sem data.`); x.e.previsao = ""; x.e.apos = null; }
          else { x.e.previsao = ""; x.e.apos = { de: de.id, dias: x.dias || 0 }; }
        } else { x.e.previsao = ""; x.e.apos = null; }
        if (x.e.agenda && !x.e.entregueEm && !x.e.previsao && !x.e.apos && !x.e.lembrete) { x.e.lembrete = iso(today0()); avisos.push(`${L("Contratos e etapas", x.l.n)}: "cobrar" sem data nem lembrete. Coloquei o lembrete para hoje.`); }
        const agora = JSON.stringify([x.e.desc || "", x.e.pct ?? null, +x.e.valor || 0, x.e.previsao || "", x.e.apos || null, !!x.e.agenda, x.e.lembrete || ""]);
        if (x.nova) { mud.push({ t: "novo", txt: `Etapa nova em ${nomeC}: ${x.e.desc} · ${rs(x.e.valor)}${x.e.previsao ? " · " + fmtFull(x.e.previsao) : ""}${x.e.agenda ? " · 📅 cobrar" : ""}` }); tocados.add(cid); }
        else if (agora !== x.ant) {
          const a0 = JSON.parse(x.ant), dif = [];
          if (a0[0] !== x.e.desc) dif.push(`nome → ${x.e.desc}`);
          if (a0[2] !== (+x.e.valor || 0) || a0[1] !== (x.e.pct ?? null)) dif.push(`valor ${rs(a0[2])} → ${rs(x.e.valor)}`);
          if (a0[3] !== (x.e.previsao || "") || JSON.stringify(a0[4]) !== JSON.stringify(x.e.apos || null)) dif.push("previsão");
          if (a0[5] !== !!x.e.agenda) dif.push(x.e.agenda ? "📅 passa a cobrar na agenda" : "deixa de cobrar na agenda");
          if (a0[6] !== (x.e.lembrete || "")) dif.push("lembrete");
          mud.push({ t: "alt", txt: `Etapa "${x.e.desc}" (${nomeC}): ${dif.join(", ") || "ajustes"}` }); tocados.add(cid);
        }
        if (x.num != null) etapaPorNum[cid] = etapaPorNum[cid] || {};
      }
      // ordem das etapas: a da planilha (pelo nº); as que não estão na planilha continuam no fim
      const ord = linhasEt.filter(x => x.num != null).sort((a, b) => a.num - b.num).map(x => x.e);
      if (ord.length) { const resto = (c.etapas || []).filter(e => !ord.includes(e)); const nova = [...ord, ...resto]; if (nova.some((e, i) => e !== c.etapas[i])) { c.etapas = nova; tocados.add(cid); } }
      etapaPorNum[cid] = {}; (c.etapas || []).forEach((e, i) => { etapaPorNum[cid][i + 1] = e; });
      Object.entries(nums).forEach(([n, e]) => { etapaPorNum[cid][n] = e; });
      if (c.valor && (c.etapas || []).length) {
        const soma = r2(c.etapas.reduce((s, e) => s + (+e.valor || 0), 0));
        if (Math.abs(soma - c.valor) > 0.009) avisos.push(`Contrato ${g.cod}: as etapas somam ${rs(soma)} (${pctTxt(r2(soma / c.valor * 100))}) e o contrato vale ${rs(c.valor)}.`);
      }
    }
  }
  // contratos que só aparecem nos Pagamentos: mapa de etapas por posição
  Object.entries(C).forEach(([cid, c]) => { if (!etapaPorNum[cid]) { etapaPorNum[cid] = {}; (c.etapas || []).forEach((e, i) => { etapaPorNum[cid][i + 1] = e; }); } });
  /* ---------- pagamentos ---------- */
  if (t2) t2.forEach(l => {
    const lin = L("Pagamentos", l.n);
    if (l.soId) { avisos.push(`${lin}: a linha foi esvaziada, mas tem ID. Nada foi apagado (para excluir, use o app).`); return; }
    const mId = /^L:([^|]+)\|([^|]+)\|(.+)$/.exec(l.v[FX_PG[0]]);
    if (l.v[FX_PG[0]] && !mId) { erros.push(`${lin}: o ID da coluna A foi alterado. Linha ignorada.`); return; }
    const data = fxData(l.v[FX_PG[4]]), val = fxNum(l.v[FX_PG[5]]), reaj = fxNum(l.v[FX_PG[6]]), pago = fxSN(l.v[FX_PG[7]]), pagoEm = fxData(l.v[FX_PG[8]]);
    const ruim = [[data, "data prevista"], [val, "valor"], [reaj, "reajuste"], [pago, "pago (S/N)"], [pagoEm, "data do pagamento"]].find(([x]) => x === undefined);
    if (ruim) { erros.push(`${lin}: "${ruim[1]}" inválido. Linha ignorada.`); return; }
    let c, e, lc, cid;
    if (mId) {
      cid = mId[1]; c = C[cid]; e = c && (c.etapas || []).find(x => x.id === mId[2]); lc = e && (e.lanc || []).find(x => x.id === mId[3]);
      if (!lc) { erros.push(`${lin}: este pagamento não existe mais no app (foi apagado?). Linha ignorada.`); return; }
    } else {
      const cod = l.v[FX_PG[1]]; cid = cod && porCod[norm(cod)]; c = cid && C[cid];
      if (!c) { erros.push(`${lin}: não encontrei o contrato "${cod || "(sem código)"}". Linha ignorada.`); return; }
      const nE = fxNum(l.v[FX_PG[2]]);
      e = nE ? etapaPorNum[cid][nE] : null;
      if (!e && l.v[FX_PG[3]]) e = (c.etapas || []).find(x => norm(x.desc) === norm(l.v[FX_PG[3]]));
      if (!e) { erros.push(`${lin}: não encontrei a etapa ${l.v[FX_PG[2]] || l.v[FX_PG[3]] || "(sem nº)"} no contrato ${cod}. Linha ignorada.`); return; }
      const v = val != null ? val : etSaldo(e);
      if (!(v > 0)) { erros.push(`${lin}: a etapa "${e.desc}" já está toda lançada; informe o valor. Linha ignorada.`); return; }
      lc = { id: "l" + uid(), valor: v, reaj: reaj || 0, data: data || iso(today0()), pago: !!pago, ...(pago ? { pagoEm: pagoEm || iso(today0()) } : {}) };
      (e.lanc = e.lanc || []).push(lc); tocados.add(cid);
      mud.push({ t: "novo", txt: `Pagamento novo: ${c.fornecedor} — ${e.desc} · ${rs(lc.valor)}${lc.reaj ? ` + ${rs(lc.reaj)} reaj.` : ""} · ${fmtFull(lc.data)}${lc.pago ? " · ✓ pago" : ""}` });
      if (etSaldo(e) < -0.009) avisos.push(`${lin}: os pagamentos da etapa "${e.desc}" passam do valor dela (${rs(e.valor)}).`);
      return;
    }
    const ant = { data: lc.data || "", valor: +lc.valor || 0, reaj: +lc.reaj || 0, pago: !!lc.pago, pagoEm: lc.pagoEm || "" };
    if (data) lc.data = data;
    if (val != null) lc.valor = val; else avisos.push(`${lin}: valor em branco; mantive ${rs(lc.valor)}.`);
    lc.reaj = reaj || 0;
    if (pago && !ant.pago) { lc.pago = true; lc.pagoEm = pagoEm || iso(today0()); }
    else if (pago && pagoEm) lc.pagoEm = pagoEm;
    else if (!pago && ant.pago) { lc.pago = false; delete lc.pagoEm; despagar.push({ obj: lc, pagoEm: ant.pagoEm, txt: `${c.fornecedor} — ${e.desc} · ${rs(lc.valor)} (pago em ${fxBr(ant.pagoEm) || "?"})` }); }
    const dif = [];
    if (ant.data !== (lc.data || "")) dif.push(`data → ${fmtFull(lc.data)}`);
    if (ant.valor !== (+lc.valor || 0)) dif.push(`valor ${rs(ant.valor)} → ${rs(lc.valor)}`);
    if (ant.reaj !== (+lc.reaj || 0)) dif.push(`reajuste → ${rs(lc.reaj)}`);
    if (!ant.pago && lc.pago) dif.push("✓ marcado como pago");
    else if (ant.pago && lc.pago && ant.pagoEm !== (lc.pagoEm || "")) dif.push(`pago em → ${fmtFull(lc.pagoEm)}`);
    if (dif.length) { mud.push({ t: "alt", txt: `Pagamento ${c.fornecedor} — ${e.desc}: ${dif.join(", ")}` }); tocados.add(cid); }
    if (ant.pago && !lc.pago) tocados.add(cid);
    if (etSaldo(e) < -0.009) avisos.push(`${lin}: os pagamentos da etapa "${e.desc}" passam do valor dela (${rs(e.valor)}).`);
  });
  /* ---------- gastos avulsos ---------- */
  const avTocados = new Set();
  if (t3) t3.forEach(l => {
    const lin = L("Gastos avulsos", l.n);
    if (l.soId) { avisos.push(`${lin}: a linha foi esvaziada, mas tem ID. Nada foi apagado (para excluir, use o app).`); return; }
    const mId = /^A:(.+)$/.exec(l.v[FX_AV[0]]);
    if (l.v[FX_AV[0]] && !mId) { erros.push(`${lin}: o ID da coluna A foi alterado. Linha ignorada.`); return; }
    const proj = fxProj(l.v[FX_AV[1]]), val = fxNum(l.v[FX_AV[3]]), data = fxData(l.v[FX_AV[4]]), pago = fxSN(l.v[FX_AV[5]]), pagoEm = fxData(l.v[FX_AV[6]]);
    if (proj === undefined) { erros.push(`${lin}: o empreendimento "${l.v[FX_AV[1]]}" não existe.${fxSugestao(l.v[FX_AV[1]])} Linha ignorada.`); return; }
    const ruim = [[val, "valor"], [data, "data prevista"], [pago, "pago (S/N)"], [pagoEm, "data do pagamento"]].find(([x]) => x === undefined);
    if (ruim) { erros.push(`${lin}: "${ruim[1]}" inválido. Linha ignorada.`); return; }
    if (!mId) {
      if (!l.v[FX_AV[2]] || !val) { erros.push(`${lin}: gasto novo precisa de descrição e valor. Linha ignorada.`); return; }
      const id = "a" + uid();
      A[id] = { projeto: proj, descricao: l.v[FX_AV[2]], valor: val, data: data || iso(today0()), pago: !!pago, ...(pago ? { pagoEm: pagoEm || iso(today0()) } : {}) };
      avTocados.add(id);
      mud.push({ t: "novo", txt: `Gasto avulso novo: ${A[id].descricao} · ${rs(val)} · ${fmtFull(A[id].data)}${proj ? ` (${proj})` : ""}${pago ? " · ✓ pago" : ""}` });
      return;
    }
    const a = A[mId[1]];
    if (!a) { erros.push(`${lin}: este gasto não existe mais no app (foi excluído?). Linha ignorada.`); return; }
    const ant = JSON.stringify([a.projeto || "", a.descricao || "", +a.valor || 0, a.data || "", !!a.pago, a.pagoEm || ""]), antPago = { pago: !!a.pago, pagoEm: a.pagoEm || "" };
    a.projeto = proj; if (l.v[FX_AV[2]]) a.descricao = l.v[FX_AV[2]];
    if (val != null) a.valor = val; if (data) a.data = data;
    if (pago && !a.pago) { a.pago = true; a.pagoEm = pagoEm || iso(today0()); }
    else if (pago && pagoEm) a.pagoEm = pagoEm;
    else if (!pago && a.pago) { a.pago = false; delete a.pagoEm; despagar.push({ obj: a, pagoEm: antPago.pagoEm, txt: `Gasto avulso ${a.descricao} · ${rs(a.valor)} (pago em ${fxBr(antPago.pagoEm) || "?"})` }); }
    if (ant !== JSON.stringify([a.projeto || "", a.descricao || "", +a.valor || 0, a.data || "", !!a.pago, a.pagoEm || ""])) {
      avTocados.add(mId[1]);
      if (!(antPago.pago && !a.pago && JSON.parse(ant).slice(0, 4).join("|") === [a.projeto || "", a.descricao || "", +a.valor || 0, a.data || ""].join("|")))
        mud.push({ t: "alt", txt: `Gasto avulso ${a.descricao}: ${!antPago.pago && a.pago ? "✓ marcado como pago" : "alterado"}` });
    }
  });
  tocados.forEach(cid => { if (C[cid]) C[cid].upd = new Date().toISOString(); });
  return { C, A, erros, avisos, mud, despagar, tocados, avTocados, novosC };
}

/* ---- telas ---- */
let fxPlano = null;
async function fxDesfazerInfo() { try { const s = await idbGet("fxDesfazer"); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
async function abrirFinExcel() {
  ctEd = { fx: true };
  const u = await fxDesfazerInfo();
  finPainel(`<h2>🔁 Financeiro no Excel</h2>
    <p class="fx-p">Edite e acrescente contratos, etapas, pagamentos e gastos avulsos numa planilha, e traga tudo de volta de uma vez.</p>
    <ol class="fx-ol"><li><b>Baixe a planilha.</b> Ela já vem com tudo o que existe hoje, mais linhas em branco no fim de cada aba.</li>
      <li><b>Edite no Excel.</b> Contrato novo: preencha as linhas em branco. Fechamento do mês: marque <b>Pago? = S</b>.</li>
      <li><b>Importe de volta.</b> O app mostra uma conferência e só grava quando você confirmar.</li></ol>
    <div class="fx-acoes"><button class="btn primary" id="fxBaixar">⬇ Baixar planilha</button><button class="btn" id="fxImportar">⬆ Importar planilha…</button>
      <input type="file" id="fxArq" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div>
    <div class="fx-regras">A importação <b>nunca apaga</b> nada (excluir, só no app). Desmarcar um pagamento só passa com a sua confirmação. Antes de gravar, o app guarda uma cópia do arquivo.</div>
    ${u ? `<div class="fx-undo">Última importação: <b>${new Date(u.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</b> — ${esc(u.resumo || "")} <button class="btn" id="fxDesfazer">↩ Desfazer esta importação</button></div>` : ""}
    <div class="row"><span style="flex:1"></span><button class="btn" id="fxFechar">Fechar</button></div>`);
  document.getElementById("fxBaixar").onclick = () => fxBaixar();
  document.getElementById("fxImportar").onclick = () => document.getElementById("fxArq").click();
  document.getElementById("fxArq").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (f) await fxConferir(f); };
  document.getElementById("fxFechar").onclick = finFechar;
  if (u) document.getElementById("fxDesfazer").onclick = () => fxDesfazer(u);
}
async function fxConferir(file) {
  let abas;
  try { abas = await lerXlsxAbas(file); } catch (e) { toast("Não consegui ler a planilha: " + e.message); return; }
  finContratos();                               // garante o formato atual dos contratos antes de comparar
  const p = fxPlanejar(abas); fxPlano = p;
  const novos = p.mud.filter(m => m.t === "novo"), alts = p.mud.filter(m => m.t === "alt");
  const lista = (l, cls) => l.length ? `<ul class="fx-l ${cls}">${l.slice(0, 300).map(x => `<li>${esc(x.txt || x)}</li>`).join("")}${l.length > 300 ? `<li>… e mais ${l.length - 300}</li>` : ""}</ul>` : "";
  const nada = !p.mud.length && !p.despagar.length;
  ctEd = { fx: true };
  finPainel(`<h2>🔁 Conferência da importação</h2>
    <div class="fx-arq">${esc(file.name)}</div>
    <div class="fx-cards"><div><b>${novos.length}</b><span>novos</span></div><div><b>${alts.length}</b><span>alterados</span></div>
      <div class="${p.despagar.length ? "w" : ""}"><b>${p.despagar.length}</b><span>pagamentos desmarcados</span></div>
      <div class="${p.erros.length ? "e" : ""}"><b>${p.erros.length}</b><span>linhas com erro (ignoradas)</span></div></div>
    ${p.erros.length ? `<h3 class="fx-h e">⛔ Linhas ignoradas</h3>${lista(p.erros, "e")}` : ""}
    ${p.despagar.length ? `<h3 class="fx-h w">⚠ Pagamentos que estavam pagos e na planilha estão com Pago = N</h3>${lista(p.despagar, "w")}
      <label class="fx-conf"><input type="checkbox" id="fxConfDesp"> Confirmo: desmarcar estes pagamentos (voltam para "a pagar"). Sem esta marca, eles continuam pagos.</label>` : ""}
    ${novos.length ? `<h3 class="fx-h">➕ Novos</h3>${lista(novos, "")}` : ""}
    ${alts.length ? `<h3 class="fx-h">✏️ Alterados</h3>${lista(alts, "")}` : ""}
    ${p.avisos.length ? `<h3 class="fx-h a">💡 Avisos (não impedem a importação)</h3>${lista(p.avisos, "a")}` : ""}
    ${nada && !p.erros.length ? `<p class="fx-p">A planilha está igual ao que já existe no app. Nada a importar.</p>` : ""}
    <div class="fx-regras">Nada foi gravado ainda. Itens que estão no app e não aparecem na planilha <b>continuam como estão</b>.</div>
    <div class="row"><span style="flex:1"></span><button class="btn" id="fxCanc">Cancelar</button>${nada ? "" : `<button class="btn primary" id="fxOk">Importar</button>`}</div>`, true);
  document.getElementById("fxCanc").onclick = () => { fxPlano = null; abrirFinExcel(); };
  if (!nada) document.getElementById("fxOk").onclick = () => fxAplicar(p, !!(document.getElementById("fxConfDesp") || {}).checked);
}
async function fxCopiaAntes() {               // cópia do arquivo antes de importar, na pasta do backup (se estiver ligada)
  try {
    if (!backupDir) backupDir = await idbGet("backupDir").catch(() => null);
    if (!backupDir || await backupDir.queryPermission({ mode: "readwrite" }) !== "granted") return "";
    const d = new Date(), nome = `atividades-antes-da-importacao-${iso(d)}-${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}.json`;
    const fh = await backupDir.getFileHandle(nome, { create: true }), w = await fh.createWritable(); await w.write(JSON.stringify(db)); await w.close();
    return nome;
  } catch (e) { console.error(e); return ""; }
}
async function fxAplicar(p, confirmouDesp) {
  if (!confirmouDesp) p.despagar.forEach(d => { d.obj.pago = true; if (d.pagoEm) d.obj.pagoEm = d.pagoEm; });
  const copia = await fxCopiaAntes();
  const antesIds = new Set(db.atividades.map(a => a.id));
  const snap = { em: new Date().toISOString(), contratos: db.contratos || {}, avulsos: db.avulsos || {},
    fin: db.atividades.filter(a => a.fin).map(a => JSON.parse(JSON.stringify(a))) };
  db.contratos = p.C; db.avulsos = p.A;
  let nAg = 0; p.tocados.forEach(cid => { nAg += finSincronizarAgenda(cid); });
  snap.criadas = db.atividades.filter(a => !antesIds.has(a.id)).map(a => a.id);
  const nN = p.mud.filter(m => m.t === "novo").length, nA = p.mud.filter(m => m.t === "alt").length;
  snap.resumo = `${nN} novo(s), ${nA} alterado(s)${p.despagar.length && confirmouDesp ? `, ${p.despagar.length} desmarcado(s)` : ""}`;
  try { await idbSet("fxDesfazer", JSON.stringify(snap)); } catch (e) {}
  persist({ semDesfazer: true }); finFechar(); renderGastos();
  toast(`Planilha importada: ${snap.resumo}.${nAg ? " Agenda atualizada 📅." : ""}${copia ? " Cópia de antes guardada na pasta do backup." : ""}`);
}
async function fxDesfazer(u) {
  if (!confirm(`Desfazer a importação de ${new Date(u.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}?\n\nContratos, pagamentos e gastos avulsos voltam a ficar exatamente como antes dela. Alterações feitas no Financeiro DEPOIS da importação também serão desfeitas.`)) return;
  db.contratos = u.contratos; db.avulsos = u.avulsos;
  const criadas = new Set(u.criadas || []), antes = new Map((u.fin || []).map(a => [a.id, a]));
  db.atividades = db.atividades.filter(a => !(criadas.has(a.id) && !a.feita)).map(a => antes.has(a.id) && !a.feita ? antes.get(a.id) : a);
  try { const d = await idb(); await new Promise(r => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").delete("fxDesfazer"); t.oncomplete = r; t.onerror = r; }); } catch (e) {}
  persist({ semDesfazer: true }); finFechar(); renderGastos(); toast("Importação desfeita.");
}

function financeiroPdf() {
  const { pv, itens, meses, linhas, temAtr } = finResumo(), agora = new Date();
  const colsVal = [...(temAtr ? ["Atrasados"] : []), ...meses.map(m => mesCurto(m + "-01")), "Total"];
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Previsão de gastos - ${iso(agora)}</title><style>
    @page { size: A4 landscape; margin: 0; }
    html, body { margin: 0; } body { font-family: "Segoe UI", Arial, sans-serif; color: #1b1f24; font-size: 9pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    table.pagina { width: 100%; border-collapse: collapse; } table.pagina > thead > tr > td { padding: 8mm 14mm 0; } table.pagina > tfoot > tr > td { height: 11mm; } table.pagina > tbody > tr > td { padding: 0 14mm; }
    .cab { display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #b9cbe6; padding-bottom: 2.5mm; margin-bottom: 4mm; }
    .cab .blue { max-height: 7mm; } .cab span { font-size: 9pt; color: #0c2140; font-weight: 600; letter-spacing: .5px; }
    h1 { font-size: 15pt; margin: 0 0 2px; color: #0c2140; } h2 { font-size: 11pt; color: #0c2140; margin: 12px 0 4px; } .m { color: #5a6b85; font-size: 9pt; margin-bottom: 8px; }
    .tb { width: 100%; border-collapse: collapse; } .tb th { background: #eef3fa; color: #0c2140; text-align: left; white-space: nowrap; }
    .tb th, .tb td { border: 1px solid #dcdcdc; padding: 3px 6px; vertical-align: middle; } .tb tr { break-inside: avoid; }
    .c { text-align: center; } .v { text-align: right; white-space: nowrap; } .atr td { color: #b3261e; }
    .tot td { font-weight: 700; background: #e7eef8; color: #0c2140; } .muted { color: #8a96a8; }
    footer { margin-top: 12px; color: #5a6b85; font-size: 8.5pt; border-top: 1px solid #ddd; padding-top: 5px; }
  </style></head><body><table class="pagina"><thead><tr><td><div class="cab"><span>PREVISÃO DE GASTOS · SETOR DE INCORPORAÇÃO</span><img class="blue" src="${BLUE_LOGO}" alt="Blue"></div></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
    <h1>Previsão de gastos — próximos 60 dias</h1><div class="m">De ${fmtFull(pv.hoje)} a ${fmtFull(pv.fim)} · enviado em ${fmtFull(pv.hoje)}</div>
    <table class="tb"><thead><tr><th class="c">Seq.</th><th>Incorporadora (SPE)</th><th>Projeto</th><th>Observação</th>${colsVal.map(c => `<th class="v">${c}</th>`).join("")}</tr></thead><tbody>
      ${linhas.map((l, i) => `<tr><td class="c">${i + 1}</td><td class="${l.spe === "N/A" ? "muted" : ""}">${esc(l.spe)}</td><td>${esc(l.nome)}</td><td class="${l.obs === "N/A" ? "muted" : ""}">${esc(l.obs)}</td>${temAtr ? `<td class="v">${l.atr ? rs(l.atr) : "—"}</td>` : ""}${l.porMes.map(v => `<td class="v">${v ? rs(v) : "—"}</td>`).join("")}<td class="v"><b>${rs(l.total)}</b></td></tr>`).join("")}
      <tr class="tot"><td colspan="4">TOTAL</td>${temAtr ? `<td class="v">${rs(linhas.reduce((s, l) => s + l.atr, 0))}</td>` : ""}${meses.map((_, j) => `<td class="v">${rs(linhas.reduce((s, l) => s + l.porMes[j], 0))}</td>`).join("")}<td class="v">${rs(linhas.reduce((s, l) => s + l.total, 0))}</td></tr>
    </tbody></table>
    <h2>Detalhamento</h2>
    ${itens.length ? `<table class="tb"><thead><tr><th class="c">Data</th><th>Projeto</th><th>Fornecedor</th><th>Item / etapa</th><th class="c">Tipo</th><th class="v">Valor</th><th class="v">Reajuste</th><th class="v">Total</th></tr></thead><tbody>
      ${itens.map(x => `<tr class="${x.data < pv.hoje ? "atr" : ""}"><td class="c">${fmtFull(x.data)}</td><td>${esc(x.projeto ? finNomeProj(x.projeto) : "—")}</td><td>${esc(x.quem || "—")}</td><td>${esc(x.desc || "")}</td><td class="c">${x.data < pv.hoje ? "atrasado" : TIPO_TXT[x.tipo]}</td><td class="v">${rs(x.base)}</td><td class="v">${x.reaj ? rs(x.reaj) : "—"}</td><td class="v"><b>${rs(x.base + x.reaj)}</b></td></tr>`).join("")}
    </tbody></table>` : "<p>Nada previsto.</p>"}
    <footer>Documento gerado pelo <b>Setor de Incorporação</b> — Blue Empreendimentos, em ${fmtFull(pv.hoje)} às ${hm(agora)}.</footer>
  </td></tr></tbody></table><script>window.onload = () => { window.focus(); window.print(); };<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) { toast("O navegador bloqueou a janela do PDF. Permita pop-ups para este arquivo e tente de novo."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

// ---- 📅 etapas na agenda: atividade "Cobrar entrega" ligada à etapa (concluir ≠ pagar)
function finTarefa(cid, eid) { return db.atividades.find(a => a.fin && a.fin.c === cid && a.fin.e === eid && !a.aguardando) || null; }
function finTarefasEtapa(cid, eid) { return db.atividades.filter(a => a.fin && a.fin.c === cid && a.fin.e === eid); }
function finDataEtapa(c, e) { return etPrevisao(c, e) || e.lembrete || ""; }
// cria/atualiza/remove as atividades conforme o checkbox 📅 de cada etapa
function finSincronizarAgenda(cid) {
  const c = (db.contratos || {})[cid]; if (!c) return 0;
  let n = 0;
  (c.etapas || []).forEach(e => {
    const ts = finTarefasEtapa(cid, e.id), abertas = ts.filter(a => !a.feita);
    if (!e.agenda) { if (abertas.length) { db.atividades = db.atividades.filter(a => !abertas.includes(a)); n++; } return; }
    const titulo = `Cobrar entrega: ${e.desc || "etapa"} — ${c.fornecedor || "fornecedor"}`, data = finDataEtapa(c, e) || iso(today0());
    const t = ts.find(a => !a.aguardando);
    if (!t) { if (e.entregueEm) return;
      const a = { id: uid(), titulo, data, feita: false, criadaEm: Date.now(), fin: { c: cid, e: e.id, d: data } };
      if (c.projeto) a.projeto = c.projeto; db.atividades.push(a); n++; return; }
    abertas.forEach(a => {
      if (a.titulo !== titulo && a.fin.t !== false) { a.titulo = titulo; n++; }
      if (c.projeto && a.projeto !== c.projeto) { a.projeto = c.projeto; n++; }
      // a data só acompanha a etapa se você não mudou a data da atividade à mão
      if (!a.aguardando && a.fin.d !== data && (a.data === a.fin.d || !a.fin.d)) { a.data = data; delete a.dataOriginal; a.fin.d = data; n++; }
    });
  });
  return n;
}
function finHtml(a) {
  if (!a.fin) return "";
  const c = (db.contratos || {})[a.fin.c];
  return `<span class="fv" title="${c ? `Etapa do contrato com ${esc(c.fornecedor)}. Concluir registra a entrega — o pagamento continua pendente no Financeiro.` : "Contrato apagado"}">💰</span>`;
}
// ao concluir: registra a entrega na etapa e oferece a atividade da próxima etapa
function finAoConcluir(a) {
  if (!a || !a.fin || !a.feita) return;
  const c = (db.contratos || {})[a.fin.c]; if (!c) return;
  const i = (c.etapas || []).findIndex(x => x.id === a.fin.e); if (i < 0) return;
  const e = c.etapas[i];
  e.entregueEm = iso(new Date(a.concluidaEm || Date.now())); e.entregueTask = a.id; c.upd = new Date().toISOString();
  const prox = c.etapas.slice(i + 1).find(x => !x.agenda && !x.entregueEm && etSaldo(x) > 0.004);
  persist({ semDesfazer: true }); render();
  if (!prox) { toast(`💰 Entrega registrada: ${e.desc}. O pagamento continua pendente no Financeiro.`); return; }
  const ov = document.getElementById("vcOv"), dt = finDataEtapa(c, prox);
  document.getElementById("vcBody").innerHTML = `<h2>💰 Entrega registrada</h2>
    <div class="vc-sub"><b>${esc(c.fornecedor)}</b> — ${esc(e.desc)} ${c.projeto ? `<span class="proj" style="--c:${colorOf(c.projeto)}">${esc(c.projeto)}</span>` : ""}<br>
      O pagamento continua <b>pendente</b> no Financeiro até você marcar como pago.</div>
    <div class="nf vc"><label>Criar a atividade da próxima etapa?</label>
      <div class="vc-sub" style="margin:0"><b>${esc(prox.desc || "próxima etapa")}</b>${prox.pct != null ? " · " + pctTxt(prox.pct) : ""} · ${rs(prox.valor)}</div>
      <label>Data da atividade${dt ? "" : " (esta etapa não tem data: quando quer ser lembrado?)"}</label><input id="fnData" type="date" value="${dt}"></div>
    <div class="row"><button class="btn" id="fnNao">Agora não</button><button class="btn primary" id="fnSim">Criar atividade</button></div>`;
  ov.hidden = false; document.getElementById("fnData").focus();
  const criar = () => {
    const d = document.getElementById("fnData").value;
    if (!d) { toast("Escolha a data da atividade."); return; }
    const cc = db.contratos[a.fin.c], px = cc && cc.etapas.find(x => x.id === prox.id); if (!px) { ov.hidden = true; return; }
    px.agenda = true; if (!etPrevisao(cc, px)) px.lembrete = d;
    finSincronizarAgenda(a.fin.c);
    const t = finTarefa(a.fin.c, px.id); if (t && t.data !== d) { t.data = d; }
    cc.upd = new Date().toISOString(); ov.hidden = true; persist(); render();
    toast(`📅 Atividade criada para ${fmtFull(d)}: Cobrar entrega — ${px.desc}.`);
  };
  document.getElementById("fnSim").onclick = criar;
  document.getElementById("fnNao").onclick = () => { ov.hidden = true; toast("Ok. Você pode marcar 📅 na etapa, dentro do contrato, quando quiser."); };
  ov.onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); criar(); } if (ev.key === "Escape") { ev.stopPropagation(); ov.hidden = true; } };
}
// desmarcou a conclusão: a entrega deixa de valer
function finAoReabrir(a) {
  if (!a || !a.fin) return;
  const c = (db.contratos || {})[a.fin.c], e = c && (c.etapas || []).find(x => x.id === a.fin.e);
  if (e && e.entregueTask === a.id) { delete e.entregueEm; delete e.entregueTask; c.upd = new Date().toISOString(); }
}
// concluída no celular: registra a entrega quando o PC abrir o arquivo
function finSincronizarEntregas() {
  let n = 0;
  db.atividades.forEach(a => {
    if (!a.fin || !a.feita) return;
    const c = (db.contratos || {})[a.fin.c], e = c && (c.etapas || []).find(x => x.id === a.fin.e);
    if (e && !e.entregueEm) { e.entregueEm = iso(new Date(a.concluidaEm || Date.now())); e.entregueTask = a.id; c.upd = new Date().toISOString(); n++; }
  });
  Object.keys(db.contratos || {}).forEach(k => n += finSincronizarAgenda(k));
  return n;
}

