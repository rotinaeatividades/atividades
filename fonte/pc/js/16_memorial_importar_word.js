/* ---------- 📐 Importar memorial do Word (.docx): geral (construtora), Caixa ou Infraestrutura ---------- */
const MD_W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function mdDocxElementos(xml) {
  const d = new DOMParser().parseFromString(xml, "application/xml");
  const body = d.getElementsByTagNameNS(MD_W, "body")[0];
  if (!body) throw new Error("o arquivo não parece um documento do Word (.docx)");
  const filhos = (el, nome) => [...el.childNodes].filter(n => n.namespaceURI === MD_W && n.localName === nome);
  const pTexto = p => {
    let t = "";
    p.querySelectorAll("*").forEach(n => { if (n.namespaceURI !== MD_W) return; if (n.localName === "t") t += n.textContent; else if (n.localName === "tab") t += " "; else if (n.localName === "br" || n.localName === "cr") t += "\n"; });
    return t.replace(/ /g, " ");
  };
  const negrito = p => {
    const ppr = filhos(p, "pPr")[0], rprP = ppr && [...ppr.childNodes].find(n => n.localName === "rPr");
    const ehB = rpr => { const b = rpr && [...rpr.childNodes].find(n => n.localName === "b"); return !!b && !/^(0|false)$/.test(b.getAttributeNS(MD_W, "val") || ""); };
    const r = filhos(p, "r").find(r => (r.getElementsByTagNameNS(MD_W, "t")[0] || {}).textContent);
    return r ? ehB(filhos(r, "rPr")[0]) || (!filhos(r, "rPr")[0] && ehB(rprP)) : ehB(rprP);
  };
  const celula = tc => {
    const ps = filhos(tc, "p").map(pTexto);
    const vm = tc.getElementsByTagNameNS(MD_W, "vMerge")[0];
    if (vm && !/restart/.test(vm.getAttributeNS(MD_W, "val") || "")) return "";
    if (ps.length >= 3 && ps.every(x => x.trim().length <= 1)) return ps.join("").trim();      // rótulo em letras verticais
    return ps.map(x => x.trim()).filter(Boolean).join("\n");
  };
  const out = [];
  filhos(body, "p").length;   // (mantém a ordem real abaixo)
  [...body.childNodes].forEach(el => {
    if (el.namespaceURI !== MD_W) return;
    if (el.localName === "p") { const t = pTexto(el).trim(); if (t) out.push({ k: "p", t, b: negrito(el) }); }
    else if (el.localName === "tbl") out.push({ k: "t", rows: filhos(el, "tr").map(tr => filhos(tr, "tc").map(celula)) });
    else if (el.localName === "sdt") { const c = filhos(el, "sdtContent")[0]; if (c) [...c.childNodes].forEach(p => { if (p.localName === "p") { const t = pTexto(p).trim(); if (t) out.push({ k: "p", t, b: negrito(p) }); } }); }
  });
  return out;
}
function mdTipoDocx(els) {
  const tudo = els.map(e => e.k === "p" ? e.t : e.rows.flat().join(" ")).join("\n").toUpperCase();
  if (/ACABAMENTOS ÁREA PRIVATIVA|DETALHAMENTO GERAL/.test(tudo)) return "geral";
  if (/INFRAESTRUTURA/.test(tudo) && /TERRAPLENAGEM/.test(tudo)) return "infra";
  if (/MEMORIAL DESCRITIVO\s*-\s*ESPECIFICA/.test(tudo) || /HABITAÇÃO E EQUIPAMENTO COMUNITÁRIO/.test(tudo)) return "caixa";
  return "";
}
const mdSemMinusc = t => !/[a-zà-ÿ]/.test(t);
// lista "Marca A ou Marca B ou Marca C" dentro dos textos → categoria do cadastro + [[MARCAS:Categoria]]
function mdNomeMarcas(antes, base) {     // "Os interruptores e tomadas serão da marca" → "Interruptores e tomadas"
  let f = antes.split(/[.!?]\s+/).pop().replace(/^\s*(\(?[a-z]{1,2}(\.\d+)?\)|-)\s*/i, "").trim();
  if (f.includes(":")) { const c = f.split(":")[0].trim(); if (c && !/^marcas?$/i.test(c)) f = c; }
  f = f.replace(/,?\s*(ser[aã]o|ser[aá]|poder[aã]o ser|poder[aá] ser)?\s*(utilizad[oa]s?)?\s*(dentro\s+)?(da|das|de|as|nas)?\s*(seguintes\s+)?marcas?\s*:?\s*$/i, "").trim()
    .replace(/^(os|as|o|a)\s+/i, "").replace(/\s+(da|das|de|do|dos)$/i, "").trim();
  if (!f || f.length > 45 || /^marcas?$/i.test(f)) f = base;
  return f.charAt(0).toLocaleUpperCase("pt-BR") + f.slice(1);
}
function mdExtrairMarcas(texto, nomeBase, cats) {
  const re = /((?:[A-ZÀ-Ý][\wÀ-ÿ&'\-]*(?: [A-ZÀ-Ý][\wÀ-ÿ&'\-]*)?)(?: ou (?:[A-ZÀ-Ý][\wÀ-ÿ&'\-]*(?: [A-ZÀ-Ý][\wÀ-ÿ&'\-]*)?)){2,})/g;
  return texto.replace(re, (lista, _g, pos, tudo) => {
    const marcas = lista.split(/ ou /).map(x => x.trim()).filter(Boolean);
    const igual = cats.find(c => c.marcas.join("|") === marcas.join("|"));
    if (igual) return `[[MARCAS:${igual.cat}]]`;
    const base = mdNomeMarcas(tudo.slice(0, pos), nomeBase);
    let nome = base, i = 2;
    while (cats.some(c => mdNorm(c.cat) === mdNorm(nome))) nome = `${base} (${i++})`;
    cats.push({ cat: nome, marcas });
    return `[[MARCAS:${nome}]]`;
  });
}
function mdParseGeral(els) {
  const r = { cab: { incorp: "", proj: "" }, dados: [], dadosNota: "", estrutura: [], ambientes: [], pontos: null, excl: { intro: "", listas: [], fecho: "" }, info: "", ignorados: [], marcas: [] };
  let modo = null, cap = null, grupo = "", sub = "", amb = null, item = null, exclTabela = false;
  const linhasCap = [];
  const addLinha = t => { if (cap) cap.texto += (cap.texto ? "\n" : "") + t; else r.ignorados.push(t); };
  const umaCelula = e => e.k === "t" && e.rows.length === 1 && e.rows[0].filter(x => x.trim()).length === 1;
  for (let i = 0; i < els.length; i++) {
    const e = els[i];
    if (umaCelula(e)) {
      const t = e.rows[0].find(x => x.trim()).trim(), T = t.toUpperCase();
      cap = null; amb = null; item = null;
      if (/DADOS GERAIS/.test(T)) modo = "dados";
      else if (/CORTE/.test(T)) { modo = "corte"; r.ignorados.push("Corte esquemático (fica para uma próxima versão)"); }
      else if (/^SUM[AÁ]RIO/.test(T)) modo = "sumario";
      else if (/ACABAMENTO/.test(T)) { modo = "acab"; r.estrutura.push({ id: uid(), tipo: "faixa", titulo: t }, { id: uid(), tipo: "acab" }); grupo = ""; sub = ""; }
      else if (/^EXCLUS/.test(T)) { modo = "excl"; r.estrutura.push({ id: uid(), tipo: "faixa", titulo: t }); exclTabela = false; }
      else if (/INFORMA[CÇ][OÕ]ES RELEVANTES/.test(T)) { modo = "info"; r.estrutura.push({ id: uid(), tipo: "info", titulo: t }); }
      else { modo = "sis"; r.estrutura.push({ id: uid(), tipo: "faixa", titulo: t }); }
      continue;
    }
    if (e.k === "t" && modo === null) {                // cabeçalho: incorporação | projetistas
      const r2 = e.rows.find(row => row.length >= 2 && row.some(x => /:/.test(x)));
      if (r2) { r.cab.incorp = r2[0].trim(); r.cab.proj = r2.slice(1).join("\n").trim(); }
      continue;
    }
    if (modo === "dados") {
      if (e.k === "t") e.rows.forEach(row => { const c = row.map(x => x.trim()); if (!c[0] && !c[1]) return; r.dados.push({ r: c[0].replace(/:\s*$/, ""), v: c[1] || "", extra: c.slice(2).filter(Boolean).join(" · ") }); });
      else r.dadosNota += (r.dadosNota ? "\n" : "") + e.t;
      continue;
    }
    if (modo === "corte" || modo === "sumario") continue;
    if (modo === "sis") {
      if (e.k === "t") {
        const h = (e.rows[0] || []).map(x => norm(x)).join("|");
        if (/ambiente/.test(h) && /tomada/.test(h)) { r.pontos = { colunas: e.rows[0].map(x => x.trim()), linhas: e.rows.slice(1).map(row => row.map(x => x.trim())) }; addLinha("[[PONTOS]]"); }
        else { e.rows.forEach(row => addLinha("- " + row.filter(x => x.trim()).join(" | "))); r.ignorados.push("Tabela dentro de um capítulo (virou lista de texto)"); }
        continue;
      }
      let x;
      if (e.b && (x = e.t.match(/^(\d+)\.\s*([^\d].*)$/))) { cap = { id: uid(), tipo: "cap", titulo: x[2].trim(), texto: "", curto: "" }; r.estrutura.push(cap); continue; }
      if (e.b && (x = e.t.match(/^\d+\.\d+\.?\s+(.+)$/))) { addLinha("## " + x[1].trim()); continue; }
      if (e.b && mdSemMinusc(e.t) && e.t.length <= 70 && !/:/.test(e.t)) { addLinha("### " + e.t); continue; }
      addLinha(e.t);
      continue;
    }
    if (modo === "acab") {
      if (e.k === "t") { r.ignorados.push("Tabela entre os ambientes"); continue; }
      const t = e.t; let x;
      if ((x = t.match(/^([a-z])\.(\d+)\)\s*(.+?):?$/i))) { amb = { id: uid(), grupo, sub, nome: mdTitulo(x[3]), itens: [] }; r.ambientes.push(amb); item = null; continue; }
      if ((x = t.match(/^([a-z])\)\s*(.+?):?$/i)) && !/:\s*\S/.test(x[2])) {
        const prox = els.slice(i + 1).find(z => z.k === "p");
        if (prox && /^[a-z]\.\d+\)/i.test(prox.t)) { sub = x[2].trim(); amb = null; }
        else { sub = ""; amb = { id: uid(), grupo, sub: "", nome: mdTitulo(x[2]), itens: [] }; r.ambientes.push(amb); }
        item = null; continue;
      }
      if (mdSemMinusc(t) && !/:\s*\S/.test(t) && t.length <= 80) { grupo = t.replace(/:\s*$/, ""); sub = ""; amb = null; continue; }
      if ((x = t.match(/^\(([ivx]+)\)\s*(.+)$/i)) && amb) { item = { id: uid(), item: "Observação", texto: x[2].trim() }; amb.itens.push(item); continue; }
      if ((x = t.match(/^([A-ZÀ-Ý0-9][A-ZÀ-Ý0-9 \-\/().]{1,45}):\s*(.+)$/)) && amb) { item = { id: uid(), item: mdTitulo(x[1].trim()), texto: x[2].trim() }; amb.itens.push(item); continue; }
      if (item) { item.texto += "\n" + t; continue; }
      r.ignorados.push(t.slice(0, 80));
      continue;
    }
    if (modo === "excl") {
      let x;
      if (e.k === "p" && (x = e.t.match(/^(\d+)\.\s*(.+)$/))) { r.estrutura.push({ id: uid(), tipo: "excl", titulo: x[2].trim() }); continue; }
      if (e.k === "t") {
        exclTabela = true;
        e.rows.forEach(row => { const c = row.map(z => z.trim()); if (!c[0] || /exclus/i.test(c[0]) && /n[aã]o/i.test(c[0])) return; r.excl.listas.push({ grupo: c[0].replace(/:\s*$/, ""), itens: (c[1] || "").split("\n").map(z => z.replace(/^[-•]\s*/, "").trim()).filter(Boolean) }); });
        continue;
      }
      if (exclTabela) r.excl.fecho += (r.excl.fecho ? "\n" : "") + e.t; else r.excl.intro += (r.excl.intro ? "\n" : "") + e.t;
      continue;
    }
    if (modo === "info") {
      if (e.k === "p" && /^[A-ZÀ-Ý][a-zà-ÿ ]+,\s*\d{1,2} de [a-zç]+ de \d{4}/.test(e.t)) continue;   // "Curitiba, 02 de dezembro de 2026"
      if (e.k === "p") r.info += (r.info ? "\n" : "") + e.t;
      continue;
    }
    if (e.k === "p") r.ignorados.push(e.t.slice(0, 80));
  }
  if (!r.estrutura.some(x => x.tipo === "acab") && r.ambientes.length) r.estrutura.push({ id: uid(), tipo: "acab" });
  // marcas que estão escritas dentro dos capítulos → cadastro único
  const cats = JSON.parse(JSON.stringify(mdBib().marcas));
  r.estrutura.filter(e => e.tipo === "cap").forEach(e => {
    let base = mdTitulo(e.titulo).replace(/\s+I\s+/g, ", ");
    const linhas = e.texto.split("\n"); let tituloSub = "";
    e.texto = linhas.map(l => { const h = l.match(/^##\s*(.+)$/); if (h && !l.startsWith("###")) { tituloSub = h[1]; return l; } return mdExtrairMarcas(l, mdTitulo(tituloSub || base), cats); }).join("\n");
  });
  r.marcas = cats;
  return r;
}
function mdParseCaixa(els) {
  const r = { ident: {}, secoes: [], marcas: [], ignorados: [] };
  let sec = null, bloco = null, aposMarcas = false;
  const isCab = row => { const ne = row.filter(x => x.trim()); return ne.length >= 2 && ne.every(x => mdSemMinusc(x)) && ne.some(x => /^(AMBIENTE|ITEM|ESQUADRIA|LOCAL|TIPO)/.test(x.trim())); };
  for (const e of els) {
    if (e.k === "p") {
      let x;
      if (/^[A-ZÀ-Ý][a-zà-ÿ ]+,\s*(\d{1,2}|XX) de [a-zç]+ de \d{4}/.test(e.t)) break;
      if ((x = e.t.match(/^(Proponente|Construtora|Empreendimento|Endere[cç]o|Cidade)\s*:\s*(.*)$/i))) { r.ident[{ proponente: "proponente", construtora: "construtora", empreendimento: "empreendimento", endereco: "endereco", cidade: "cidade" }[norm(x[1])]] = x[2].trim(); continue; }
      if (/^IDENTIFICA/i.test(e.t)) continue;
      if ((x = e.t.match(/^(\d+)\s+([A-ZÀ-Ý].+)$/)) && mdSemMinusc(x[2])) { sec = { titulo: e.t.replace(/\s+/g, " ").trim(), blocos: [] }; r.secoes.push(sec); bloco = null; aposMarcas = false; continue; }
      if (!sec) continue;
      if (/^MARCAS:?$/i.test(e.t.trim())) { aposMarcas = true; continue; }
      const ult = sec.blocos[sec.blocos.length - 1];
      if (aposMarcas) { sec.blocos.push({ id: uid(), tipo: "texto", texto: "MARCAS: " + e.t }); aposMarcas = false; continue; }
      if (ult && ult.tipo === "texto") ult.texto += "\n" + e.t; else sec.blocos.push({ id: uid(), tipo: "texto", texto: e.t });
      bloco = null; continue;
    }
    if (!sec) continue;                           // tabela do título
    if (aposMarcas && e.rows.every(row => row.filter(x => x.trim()).length <= 2)) {   // tabela de marcas → cadastro
      e.rows.forEach(row => { const c = row.filter(x => x.trim()); if (c.length === 2) r.marcas.push({ cat: c[0].trim(), marcas: c[1].split(/\s*,\s*|\s+ou\s+/).map(z => z.replace(/\.$/, "").trim()).filter(Boolean) }); });
      if (!r.secoes.some(z => z.blocos.some(b => b.tipo === "auto" && b.qual === "marcas"))) sec.blocos.push({ id: uid(), tipo: "auto", qual: "marcas" });
      aposMarcas = false; continue;
    }
    aposMarcas = false;
    e.rows.forEach(row => {
      const ne = [...new Set(row.map(x => x.trim()).filter(Boolean))];
      if (!ne.length) return;
      if (ne.length === 1 && row.filter(x => x.trim()).length >= 1 && (row.length === 1 || row.filter(x => x.trim()).length === 1 || ne[0].length < 60) && mdSemMinusc(ne[0])) {
        const T = ne[0].toUpperCase();
        if (/REVESTIMENTOS, ACABAMENTOS/.test(T)) { bloco = { id: uid(), tipo: "auto", qual: "revestimentos", _drop: true }; sec.blocos.push(bloco); return; }
        if (/N[UÚ]MERO DE PONTOS/.test(T) && /EL[EÉ]TRIC/.test(T)) { bloco = { id: uid(), tipo: "auto", qual: "pontos", _drop: true }; sec.blocos.push(bloco); return; }
        if (/^COMPLEMENTOS$/.test(T)) { bloco = { id: uid(), tipo: "auto", qual: "complementos", _drop: true }; sec.blocos.push(bloco); return; }
        bloco = { id: uid(), tipo: "tabela", titulo: ne[0], colunas: [], linhas: [] }; sec.blocos.push(bloco); return;
      }
      if (!bloco) { bloco = { id: uid(), tipo: "tabela", titulo: "", colunas: [], linhas: [] }; sec.blocos.push(bloco); }
      if (bloco._drop) return;
      if (!bloco.colunas.length && !bloco.linhas.length && isCab(row)) { bloco.colunas = row.map(x => x.trim()); return; }
      bloco.linhas.push(row.map(x => x.trim()));
    });
  }
  r.secoes.forEach(s => s.blocos.forEach(b => { delete b._drop; }));
  return r;
}
function mdParseInfra(els) {
  const lista = [];
  for (const e of els) {
    if (e.k === "p") {
      if (/^[A-ZÀ-Ý][a-zà-ÿ ]+,\s*(\d{1,2}|XX) de [a-zç]+ de \d{4}/.test(e.t)) break;
      const x = e.t.match(/^(\d+)?\s*([A-ZÀ-Ý][A-ZÀ-Ý ,\/().–-]{4,})$/);
      if (x && !/^IDENTIFICA/.test(e.t)) lista.push({ t: "cap", titulo: x[2].trim() });
      continue;
    }
    e.rows.forEach(row => {
      const c = row.map(x => x.trim()), ne = c.filter(Boolean);
      if (!ne.length) return;
      let x;
      if (ne.length === 1 && (x = ne[0].match(/^(\d+(?:\.\d+)*)\s+(.+)$/))) { lista.push({ t: x[1].includes(".") ? "sub" : "cap", titulo: x[2].trim() }); return; }
      if (ne.length >= 3 && /^\d+(\.\d+)*$/.test(ne[0])) { lista.push({ t: "item", titulo: ne[1], texto: ne.slice(2).join("\n") }); return; }
      if (ne.length === 2 && /^\d+$/.test(ne[0])) { lista.push({ t: "cap", titulo: ne[1] }); return; }
    });
  }
  return lista;
}
// liga os itens à 📚 biblioteca: texto igual a um acabamento existente → usa o código; repetido 2+ vezes → acabamento novo
// --- textos parecidos (V1.00.42): mesma coisa escrita com 1-2 letras diferentes ou com as palavras em outra ordem
const MD_PALAVRAS_SOLTAS = new Set("sera serao entregue entregues em com de do da dos das e/ou ou e o a os as na no nas nos para por ao aos".split(" "));
function mdPalavras(t) { return mdNorm(t).replace(/[^a-z0-9\/ ]+/g, " ").split(/\s+/).filter(w => w && !MD_PALAVRAS_SOLTAS.has(w)); }
function mdLev(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const w = [i]; for (let j = 1; j <= b.length; j++) w[j] = Math.min(v[j] + 1, w[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = w; }
  return v[b.length];
}
function mdParecido(itemA, txtA, itemB, txtB) {
  if (norm(itemA) !== norm(itemB)) return false;
  const nums = t => (mdNorm(t).match(/\d+([.,]\d+)?/g) || []).sort().join("|");
  if (nums(txtA) !== nums(txtB)) return false;                 // 60x60 ≠ 60x120: nunca junta
  const A = mdPalavras(txtA), B = mdPalavras(txtB);
  if (!A.length || !B.length) return false;
  const so = (X, Y) => { const r = [...X]; Y.forEach(w => { const i = r.indexOf(w); if (i >= 0) r.splice(i, 1); }); return r; };
  const dA = so(A, B), dB = so(B, A);
  if (!dA.length && !dB.length) return true;                    // mesmas palavras (outra ordem, pontuação, "será entregue")
  if (dA.length !== dB.length || dA.length > 2) return false;
  const livres = [...dB];
  return dA.every(w => {                                          // cada palavra diferente = erro de digitação de outra
    const i = livres.findIndex(z => Math.min(w.length, z.length) >= 5 && mdLev(w, z) <= (Math.min(w.length, z.length) >= 8 ? 2 : 1));
    if (i < 0) return false; livres.splice(i, 1); return true;
  });
}
function mdLigarBiblioteca(ambs) {
  const bib = mdBib(), novos = {}, ocupados = new Set(), chave = it => norm(it.item) + "|" + mdNorm(it.texto);
  const cont = {};
  ambs.forEach(a => a.itens.forEach(it => { if (norm(it.item) !== "observacao") cont[chave(it)] = (cont[chave(it)] || 0) + 1; }));
  let ligados = 0, proprios = 0, sugeridos = 0; const sugBib = {};
  ambs.forEach(a => a.itens.forEach(it => {
    if (norm(it.item) === "observacao") { proprios++; return; }
    const ex = Object.keys(bib.acab).find(c => norm(bib.acab[c].item) === norm(it.item) && mdNorm(bib.acab[c].texto) === mdNorm(it.texto));
    if (ex) { it.lib = ex; delete it.texto; ligados++; return; }
    const ch = chave(it);
    const par = Object.keys(bib.acab).find(c => mdParecido(bib.acab[c].item, bib.acab[c].texto, it.item, it.texto));
    if (par) { it._sug = par; (sugBib[ch] = sugBib[ch] || { cod: par, item: it.item, texto: it.texto, n: 0 }).n++; sugeridos++; return; }
    if (cont[ch] >= 2) {
      let c = Object.keys(novos).find(k => chave(novos[k]) === ch);
      if (!c) { c = mdNovoCodigo(it.item, ocupados); ocupados.add(c); novos[c] = { item: it.item, texto: it.texto, curto: "" }; }
      it.lib = c; delete it.texto; ligados++;
    } else proprios++;
  }));
  // textos quase iguais (só pontuação/"e/ou"/"será entregue") entre os acabamentos novos
  const parecidos = [], ks = Object.keys(novos);
  ks.forEach((a, i) => ks.slice(i + 1).forEach(b => { if (mdParecido(novos[a].item, novos[a].texto, novos[b].item, novos[b].texto)) parecidos.push([a, b]); }));
  return { novos, ligados, proprios, parecidos, sugBib, sugeridos };
}
async function mdLerDocx(file) {
  if (/\.doc$/i.test(file.name)) throw new Error("este é um arquivo .doc antigo. Abra no Word e salve como .docx (Arquivo → Salvar como → Documento do Word)");
  const fs = await zipLer(await file.arrayBuffer());
  if (!fs["word/document.xml"]) throw new Error("o arquivo não parece um documento do Word (.docx)");
  return mdDocxElementos(fs["word/document.xml"]);
}
async function mdImportarArquivo(file, k) {
  try {
    const els = await mdLerDocx(file), tipo = mdTipoDocx(els);
    if (!tipo) throw new Error("não reconheci o modelo (geral da construtora, Caixa ou Infraestrutura)");
    const plano = { k, tipo, arquivo: file.name, marcarJuntar: {} };
    if (tipo === "geral") {
      plano.g = mdParseGeral(els);
      plano.lig = mdLigarBiblioteca(plano.g.ambientes);
      plano.lig.parecidos.forEach(p => { plano.marcarJuntar[p.join("|")] = true; });
      Object.keys(plano.lig.sugBib).forEach(ch => { plano.marcarJuntar["bib|" + ch] = true; });
    } else if (tipo === "caixa") plano.c = mdParseCaixa(els);
    else plano.inf = mdParseInfra(els);
    mdImport = plano; renderMd();
  } catch (e) { console.error(e); alert("Não consegui importar: " + e.message); }
}
function mdNovasMarcas(lista) {
  const bib = mdBib(); let n = 0;
  const conj = a => a.map(mdNorm).sort().join("|");
  lista.forEach(c => { if (bib.marcas.some(z => conj(z.marcas) === conj(c.marcas))) return; const ex = mdMarcasCat(c.cat); if (!ex) { bib.marcas.push({ cat: c.cat, marcas: c.marcas.slice() }); n++; } else c.marcas.forEach(x => { if (!ex.marcas.some(y => mdNorm(y) === mdNorm(x))) { ex.marcas.push(x); } }); });
  return n;
}
async function mdAplicarImport() {
  const p = mdImport; if (!p) return;
  const k = p.k; db.memoriais = db.memoriais || {};
  const copia = await fxCopiaAntes();
  const snap = { em: new Date().toISOString(), k, antes: db.memoriais[k] ? JSON.parse(JSON.stringify(db.memoriais[k])) : null, bib: JSON.parse(JSON.stringify(mdBib())), resumo: "" };
  const m = db.memoriais[k] ? mdGarantir(db.memoriais[k]) : mdNovo(k);
  // importou, então se aplica: desmarca o "Não se aplica" das abas que receberam conteúdo (V1.00.51)
  if (m.naoAplica) (p.tipo === "geral" ? [p.g.pontos && "pontos", (p.g.excl.intro || p.g.excl.listas.length || p.g.info) && "excl"] : [p.tipo === "caixa" ? "caixa" : "infra"]).forEach(x => { delete m.naoAplica[x]; });
  const bib = mdBib();
  if (p.tipo === "geral") {
    const g = p.g, L = p.lig;
    // juntar textos quase iguais (se marcado): o segundo código passa a usar o primeiro
    // parecidos com a biblioteca: marcado = usa o código que já existe; desmarcado = texto próprio (ou código novo se repete)
    const chv = it => norm(it.item) + "|" + mdNorm(it.texto), ocup = new Set(Object.keys(L.novos)), novoDe = {};
    g.ambientes.forEach(am => am.itens.forEach(it => {
      if (!it._sug) return;
      const ch = chv(it), s = L.sugBib[ch];
      if (p.marcarJuntar["bib|" + ch] !== false) { it.lib = it._sug; delete it.texto; }
      else if (s && s.n >= 2) { if (!novoDe[ch]) { novoDe[ch] = mdNovoCodigo(it.item, ocup); ocup.add(novoDe[ch]); L.novos[novoDe[ch]] = { item: it.item, texto: it.texto, curto: "" }; } it.lib = novoDe[ch]; delete it.texto; }
      delete it._sug;
    }));
    Object.entries(p.marcarJuntar).filter(([k, v]) => v && !k.startsWith("bib|")).forEach(([par]) => { const [a, b] = par.split("|"); delete L.novos[b]; g.ambientes.forEach(am => am.itens.forEach(it => { if (it.lib === b) it.lib = a; })); });
    Object.assign(bib.acab, L.novos);
    bib.marcas = g.marcas;
    if (g.cab.incorp || g.cab.proj) m.cab = g.cab;
    if (g.dados.length) m.dados = g.dados;
    m.dadosNota = g.dadosNota || m.dadosNota;
    m.ambientes = g.ambientes.map(a => ({ ...a, itens: a.itens.map(it => ({ ...it, curto: "" })) }));
    if (g.estrutura.length) m.estrutura = g.estrutura;
    if (g.pontos) m.pontos = g.pontos;
    if (g.excl.intro || g.excl.listas.length) m.excl = g.excl;
    if (g.info) m.info = g.info;
    snap.resumo = `memorial geral: ${g.ambientes.length} ambientes`;
  } else if (p.tipo === "caixa") {
    if (Object.values(p.c.ident).some(Boolean)) m.caixa.ident = { ...m.caixa.ident, ...Object.fromEntries(Object.entries(p.c.ident).filter(([, v]) => v)) };
    if (p.c.secoes.length) m.caixa.secoes = p.c.secoes;
    mdNovasMarcas(p.c.marcas);
    snap.resumo = `memorial Caixa: ${p.c.secoes.length} seções`;
  } else {
    m.infra = p.inf;
    snap.resumo = `infraestrutura: ${p.inf.filter(x => x.t === "item").length} itens`;
  }
  db.memoriais[k] = m; m.upd = new Date().toISOString();
  try { await idbSet("mdDesfazer", JSON.stringify(snap)); } catch (e) {}
  mdUltimoDesfazer = snap;
  mdImport = null; mdAba = p.tipo === "geral" ? "amb" : p.tipo === "caixa" ? "caixa" : "infra"; mdAmb = null;
  persist({ semDesfazer: true }); renderMd();
  toast(`📐 Importado (${snap.resumo}).${copia ? " Cópia de antes guardada na pasta do backup." : ""}`);
}
let mdUltimoDesfazer = null;
async function mdDesfazerInfo() { if (mdUltimoDesfazer) return mdUltimoDesfazer; try { const s = await idbGet("mdDesfazer"); mdUltimoDesfazer = s ? JSON.parse(s) : null; } catch (e) {} return mdUltimoDesfazer; }
async function mdDesfazer() {
  const u = await mdDesfazerInfo(); if (!u) return;
  if (!confirm(`Desfazer a importação de ${new Date(u.em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} (${u.resumo})?\n\nO memorial de ${u.k} e a 📚 biblioteca voltam a ficar exatamente como antes dela. Alterações feitas DEPOIS da importação também serão desfeitas.`)) return;
  db.memoriais = db.memoriais || {};
  if (u.antes) db.memoriais[u.k] = u.antes; else delete db.memoriais[u.k];
  db.memBiblioteca = u.bib;
  mdUltimoDesfazer = null;
  try { const d = await idb(); await new Promise(r => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").delete("mdDesfazer"); t.oncomplete = r; t.onerror = r; }); } catch (e) {}
  persist({ semDesfazer: true }); renderMd(); toast("Importação desfeita.");
}

