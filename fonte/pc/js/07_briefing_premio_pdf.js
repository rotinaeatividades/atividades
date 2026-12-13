/* ---------- 📒 Briefing técnico do empreendimento + 📝 Bloco de notas ---------- */
const BR_MODELO = [
  { id: "ident", titulo: "Identificação", tipo: "campos", campos: ["Nome comercial", "Incorporadora (SPE)", "CNPJ", "Sede da incorporadora", "Construtora", "Endereço do terreno", "CEP", "Uso", "Matrícula", "Indicação fiscal", "Inscrição imobiliária", "Registro de incorporação"] },
  { id: "terreno", titulo: "Terreno e urbanismo", tipo: "campos", campos: ["CIL – Consulta Informativa de Lote (nº / data)", "Zoneamento (zona / setor)", "Usos permitidos", "Coeficiente de aproveitamento",
    "Taxa de ocupação", "Altura máxima / nº de pavimentos", "Recuos", "Taxa de permeabilidade", "Área do terreno pela matrícula", "Área real do terreno", "Testada(s)",
    "Alertas do lote (drenagem, atingimento viário etc.)", "Outorga onerosa / potencial construtivo", "Origem do terreno (compra / permuta)", "Proprietário anterior / permutantes"] },
  { id: "registro", titulo: "Registro e jurídico", tipo: "campos", campos: ["Cartório de Registro de Imóveis", "Matrícula-mãe", "Data do registro da incorporação", "Patrimônio de afetação (averbação / data)",
    "Regime tributário (RET)", "Prazo de carência", "Convenção de condomínio", "Procuração / mandato do incorporador"] },
  { id: "socios", titulo: "Sócios e administradores", tipo: "tabela",
    colunas: ["Nome completo / Razão social", "CPF / CNPJ", "Nascimento", "Nacionalidade", "Estado civil / regime de bens", "Profissão", "RG / órgão emissor", "Endereço", "Participação / cargo", "Representante (se pessoa jurídica)"],
    cids: ["k-nome-completo", "k-cpf", "k-nascimento", "k-nacionalidade", "k-estado-civil", "k-profissao", "k-rg", "k-endereco", "k-participacao-cargo", "k-representante"],
    linhas: [["", "", "", "", "", "", "", "", "", ""]] },
  { id: "projetistas", titulo: "Projetistas", tipo: "campos", campos: ["Arquitetura", "Interiores", "Paisagismo"] },
  { id: "responsaveis", titulo: "Responsáveis técnicos", tipo: "tabela", colunas: ["Disciplina", "Profissional / empresa", "CREA / CAU", "ART / RRT"],
    linhas: [["Execução da obra", "", "", ""], ["Estrutural", "", "", ""], ["Fundações", "", "", ""], ["Elétrico", "", "", ""], ["Hidrossanitário", "", "", ""], ["Prevenção de incêndio (PPCI)", "", "", ""], ["Sondagem", "", "", ""]] },
  { id: "numeros", titulo: "Números do empreendimento", tipo: "campos", campos: ["Área do terreno", "Área construída", "Área privativa total", "Área comum total", "Área equivalente total (NBR 12.721)",
    "Torres", "Pavimentos", "Unidades residenciais", "Unidades comerciais", "Vagas", "Elevadores"] },
  { id: "tipologias", titulo: "Tipologias", tipo: "tabela", colunas: ["Tipo", "Quantidade", "Área privativa", "Observações"], linhas: [["", "", "", ""]] },
  { id: "comuns", titulo: "Áreas comuns", tipo: "texto", texto: "" },
  { id: "tecnico", titulo: "Resumo técnico", tipo: "campos", campos: ["Estrutura", "Paredes", "Água quente", "Gás", "Ar-condicionado", "Elétrica e outros", "Internet / lógica", "Impermeabilização"] },
  { id: "exclusoes", titulo: "O que NÃO é entregue", tipo: "texto", texto: "" },
  { id: "aprovacoes", titulo: "Aprovações e licenças", tipo: "tabela", colunas: ["Documento", "Número / protocolo", "Data", "Validade", "Situação"],
    linhas: [["Alvará de construção", "", "", "", ""], ["Registro de incorporação", "", "", "", ""], ["Projeto aprovado – Bombeiros", "", "", "", ""], ["AEO – Autorização Ambiental para Execução de Obras", "", "", "", ""],
      ["PGRCC – Plano de Gerenciamento de Resíduos", "", "", "", ""], ["Viabilidade COPEL", "", "", "", ""], ["Viabilidade SANEPAR", "", "", "", ""], ["RAP / PGT / EIV (se exigido)", "", "", "", ""],
      ["CNO – Cadastro Nacional de Obras (Receita)", "", "", "", ""], ["Habite-se / CVCO", "", "", "", ""]] },
  { id: "prazos", titulo: "Prazos e marcos", tipo: "campos", campos: ["Lançamento", "Início da obra", "Entrega contratual", "Entrega com tolerância (180 dias)", "Habite-se / CVCO",
    "Averbação da construção", "Individualização das matrículas", "Instalação do condomínio"] },
  { id: "financiamento", titulo: "Financiamento", tipo: "campos", campos: ["Banco", "Programa / modalidade", "Faixa do Minha Casa Minha Vida", "Nº do contrato", "Gerente / contato"] },
  { id: "seguros", titulo: "Seguros", tipo: "tabela", colunas: ["Tipo de seguro", "Nº da apólice", "Seguradora", "Vigência", "Endosso", "Motivo do endosso", "Nº do endosso"],
    linhas: [["Risco de engenharia", "", "", "", "", "", ""], ["Garantia de término de obra", "", "", "", "", "", ""], ["Responsabilidade civil", "", "", "", "", "", ""]] },
  { id: "comercial", titulo: "Comercial e custos", tipo: "campos", campos: ["VGV", "Preço médio por m²", "Unidades vendidas", "Estoque", "Unidades de permutantes", "Orçamento / custo da obra", "CUB de referência (padrão NBR 12.721)"] },
  { id: "contatos", titulo: "Contatos", tipo: "tabela", colunas: ["Nome", "Empresa / função", "Telefone", "E-mail"], linhas: [["", "", "", ""]] },
  { id: "arquivos", titulo: "Arquivos importantes", tipo: "tabela", colunas: ["Arquivo", "Onde está"], linhas: [["Memorial descritivo", ""], ["Quadros de áreas NBR 12.721", ""], ["CIL – Consulta Informativa de Lote", ""]] },
  { id: "observacoes", titulo: "Observações", tipo: "texto", texto: "" }
];
// cria um briefing a partir do modelo; vals: { idDaSeção: {Rótulo: valor} | [[linha], …] | "texto" }
// ---- modelo padrão: a ESTRUTURA (seções, campos, colunas) é a mesma em todos os briefings; só os valores mudam
function cidsDe(m) { return m.cids || m.colunas.map(c => "k-" + brSlug(c)); }
function brSlug(t) { return norm(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x"; }
function brGarantirIds(b) {
  (b.secoes || []).forEach(s => {
    if (s.tipo === "campos") s.campos.forEach(c => { if (!c.id) c.id = "f-" + brSlug(c.r); });
    if (s.tipo === "tabela" && (!s.cids || s.cids.length !== s.colunas.length)) s.cids = s.colunas.map(c => "k-" + brSlug(c));
  });
  return b;
}
function brEstrutura(b) {
  return b.secoes.map(s => s.tipo === "campos" ? { id: s.id, titulo: s.titulo, tipo: s.tipo, campos: s.campos.map(c => ({ id: c.id, r: c.r })) }
    : s.tipo === "tabela" ? { id: s.id, titulo: s.titulo, tipo: s.tipo, colunas: [...s.colunas], cids: [...s.cids] } : { id: s.id, titulo: s.titulo, tipo: s.tipo });
}
function brModeloPadrao() {
  return db.brModelo || BR_MODELO.map(s => s.tipo === "campos" ? { id: s.id, titulo: s.titulo, tipo: s.tipo, campos: s.campos.map(r => ({ id: "f-" + brSlug(r), r })) }
    : s.tipo === "tabela" ? { id: s.id, titulo: s.titulo, tipo: s.tipo, colunas: [...s.colunas], cids: cidsDe(s) } : { id: s.id, titulo: s.titulo, tipo: s.tipo });
}
function brTemDados(s) {
  if (s.tipo === "campos") return s.campos.some(c => String(c.v).trim());
  if (s.tipo === "tabela") return s.linhas.some(l => l.some(x => String(x).trim()));
  return !!String(s.texto || "").trim();
}
// encaixa um briefing na estrutura padrão, mantendo os valores (casados pelo id do campo/coluna)
function aplicarEstrutura(b, est) {
  brGarantirIds(b);
  const perdas = [], velhas = new Map(b.secoes.map(s => [s.id, s]));
  const secoes = est.map(e => {
    const v = velhas.get(e.id), mesma = v && v.tipo === e.tipo;
    if (e.tipo === "campos") {
      const vals = new Map(mesma ? v.campos.map(c => [c.id, c.v]) : []);
      if (mesma) v.campos.forEach(c => { if (!e.campos.some(x => x.id === c.id) && String(c.v).trim()) perdas.push(`campo "${c.r}" (${c.v})`); });
      return { id: e.id, titulo: e.titulo, tipo: e.tipo, campos: e.campos.map(c => ({ id: c.id, r: c.r, v: vals.get(c.id) || "" })) };
    }
    if (e.tipo === "tabela") {
      const base = { id: e.id, titulo: e.titulo, tipo: e.tipo, colunas: [...e.colunas], cids: [...e.cids] };
      if (!mesma) { const m = BR_MODELO.find(x => x.id === e.id && x.tipo === "tabela");
        return { ...base, linhas: m ? m.linhas.map(l => e.cids.map(id => l[cidsDe(m).indexOf(id)] || "")) : [e.cids.map(() => "")] }; }
      v.cids.forEach((id, j) => { if (!e.cids.includes(id) && v.linhas.some(l => String(l[j] || "").trim())) perdas.push(`coluna "${v.colunas[j]}" da tabela ${e.titulo}`); });
      const idx = e.cids.map(id => v.cids.indexOf(id));
      return { ...base, linhas: v.linhas.map(l => idx.map(j => j >= 0 ? (l[j] || "") : "")) };
    }
    return { id: e.id, titulo: e.titulo, tipo: e.tipo, texto: mesma ? v.texto || "" : "" };
  });
  velhas.forEach((v, id) => { if (!est.some(e => e.id === id) && brTemDados(v)) perdas.push(`seção "${v.titulo}"`); });
  return { secoes, perdas };
}
// cria um briefing com a estrutura padrão; vals (das sementes): { idDaSeção: {Rótulo: valor} | [[linha], …] | "texto" }
function novoBriefing(vals = {}) {
  const b = { upd: new Date().toISOString(), secoes: aplicarEstrutura({ secoes: [] }, brModeloPadrao()).secoes };
  b.secoes.forEach(s => {
    const v = vals[s.id]; if (!v) return;
    if (s.tipo === "campos") s.campos.forEach(c => { if (v[c.r]) c.v = v[c.r]; });
    else if (s.tipo === "tabela") s.linhas = v.map(l => s.colunas.map((_, i) => l[i] || ""));
    else s.texto = v;
  });
  return b;
}
// atualização do modelo (versão 2): acrescenta as seções/campos/colunas/linhas novos do BR_MODELO, sem apagar nada do que existe
const BR_VERSAO = 3;
function brAtualizarModelo() {
  if ((db.brModeloV || 1) >= BR_VERSAO) return false;
  db.brModeloV = BR_VERSAO;
  const bs = db.briefings || {}, ks = Object.keys(bs);
  if (!db.brModelo) return !!ks.length;
  const est = JSON.parse(JSON.stringify(db.brModelo));
  BR_MODELO.forEach((m, i) => {
    let e = est.find(x => x.id === m.id);
    const pm = padraoDe(m);
    if (!e) {                                  // seção nova: entra logo depois da anterior do modelo
      let pos = -1;
      for (let k = i - 1; k >= 0 && pos < 0; k--) pos = est.findIndex(x => x.id === BR_MODELO[k].id);
      est.splice(pos + 1, 0, pm); return;
    }
    if (e.tipo === "campos" && m.tipo === "campos") pm.campos.forEach((c, j) => {
      if (e.campos.some(x => x.id === c.id)) return;
      let pos = -1;
      for (let k = j - 1; k >= 0 && pos < 0; k--) pos = e.campos.findIndex(x => x.id === pm.campos[k].id);
      e.campos.splice(pos + 1, 0, c);
    });
    if (e.tipo === "tabela" && m.tipo === "tabela") pm.cids.forEach((id, j) => {
      if (e.cids.includes(id)) return;
      const pos = j > 0 ? e.cids.indexOf(pm.cids[j - 1]) : -1;
      e.cids.splice(pos + 1, 0, id); e.colunas.splice(pos + 1, 0, pm.colunas[j]);
    });
  });
  // v3: colunas dos sócios renomeadas (o id continua o mesmo, os valores ficam)
  const es = est.find(x => x.id === "socios" && x.tipo === "tabela"), ms = BR_MODELO.find(x => x.id === "socios");
  if (es && ms) es.cids.forEach((id, j) => { const i = ms.cids.indexOf(id); if (i >= 0 && ["k-nome-completo", "k-cpf"].includes(id)) es.colunas[j] = ms.colunas[i]; });
  db.brModelo = est;
  ks.forEach(k => {
    const b = bs[k];
    b.secoes = aplicarEstrutura(b, est).secoes;
    // linhas novas das tabelas-padrão (ex.: AEO, PGRCC, CNO nas aprovações)
    b.secoes.forEach(s => {
      const m = BR_MODELO.find(x => x.id === s.id && x.tipo === "tabela" && s.tipo === "tabela"); if (!m) return;
      m.linhas.forEach(l => {
        if (!l[0] || s.linhas.some(x => norm(x[0] || "") === norm(l[0]))) return;
        const nova = s.cids.map(id => { const j = cidsDe(m).indexOf(id); return j >= 0 ? l[j] || "" : ""; });
        const vazia = s.linhas.findIndex(x => x.every(v => !String(v).trim()));
        if (vazia >= 0) s.linhas.splice(vazia, 0, nova); else s.linhas.push(nova);
      });
    });
  });
  return true;
}
function padraoDe(m) {
  return m.tipo === "campos" ? { id: m.id, titulo: m.titulo, tipo: m.tipo, campos: m.campos.map(r => ({ id: "f-" + brSlug(r), r })) }
    : m.tipo === "tabela" ? { id: m.id, titulo: m.titulo, tipo: m.tipo, colunas: [...m.colunas], cids: cidsDe(m) } : { id: m.id, titulo: m.titulo, tipo: m.tipo };
}
// ⚑ datas da seção "Prazos e marcos" viram marcos na agenda (e são atualizadas quando o briefing muda)
function brData(v) {
  let m = String(v || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = String(v || "").match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}
function brDatas(v) { return [...String(v || "").matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g)].map(m => `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`); }
// ⚑ datas do briefing que viram marcos na agenda: Prazos e marcos; Validade das aprovações; fim da Vigência dos seguros (aviso de 60 dias)
function brSincronizarMarcos(k, b) {
  const t = iso(today0()), fontes = [];
  const sec = (b.secoes || []).find(s => s.id === "prazos" && s.tipo === "campos");
  if (sec) {
    const contr = sec.campos.find(c => c.id === "f-entrega-contratual"), tol = sec.campos.find(c => c.id === "f-entrega-com-tolerancia-180-dias");
    const mais180 = d => fmtFull(iso(addDays(new Date(d + "T00:00"), 180)));
    if (contr && tol && brData(contr.v)) {
      const antiga = db.atividades.find(a => a.brMarco === k + "|" + contr.id), base = antiga && (antiga.brValor || antiga.data);
      if (!String(tol.v).trim() || (base && String(tol.v).trim() === mais180(base))) tol.v = mais180(brData(contr.v));
    }
    sec.campos.forEach(c => fontes.push({ chave: k + "|" + c.id, titulo: c.r, data: brData(c.v), aviso: cfg().avisoMarco }));
  }
  const ap = (b.secoes || []).find(s => s.id === "aprovacoes" && s.tipo === "tabela");
  if (ap) { const jV = brCol(ap, "Validade");
    if (jV >= 0) ap.linhas.forEach(l => { const doc = String(l[0] || "").trim(), d = brDatas(l[jV]).pop() || "";
      if (doc) fontes.push({ chave: `${k}|venc|${brSlug(doc)}`, titulo: `Vencimento: ${doc}`, data: d, aviso: 60 }); }); }
  const sg = (b.secoes || []).find(s => s.id === "seguros" && s.tipo === "tabela");
  if (sg) { const jA = brCol(sg, "Nº da apólice"), jV = brCol(sg, "Vigência"), grupos = new Map();
    if (jV >= 0) sg.linhas.forEach(l => { const tipo = String(l[0] || "").trim(), apol = jA >= 0 ? String(l[jA] || "").trim() : "", d = brDatas(l[jV]).pop() || "";
      if (!tipo && !apol) return; const id = brSlug(apol || tipo), g = grupos.get(id);
      if (!g || d > g.data) grupos.set(id, { chave: `${k}|vig|${id}`, titulo: `Fim da vigência do seguro: ${tipo}${apol ? ` (apólice ${apol})` : ""}`, data: d, aviso: 60 }); });
    grupos.forEach(g => fontes.push(g)); }
  let n = 0;
  const vistas = new Set();
  fontes.forEach(f => {
    vistas.add(f.chave);
    const m = db.atividades.find(a => a.brMarco === f.chave);
    if (f.data && m) {
      // só mexe no marco se a data do BRIEFING mudou — se você ajustou o marco à mão, fica como você deixou
      if ((m.brValor || m.data) !== f.data || m.titulo !== f.titulo) { if ((m.brValor || m.data) !== f.data) m.data = f.data; m.titulo = f.titulo; m.brValor = f.data; n++; }
      else if (!m.brValor) m.brValor = f.data;
    } else if (f.data && f.data >= t) { db.atividades.push({ id: uid(), titulo: f.titulo, tipo: "marco", projeto: k, data: f.data, feita: false, aviso: f.aviso, brMarco: f.chave, brValor: f.data, criadaEm: Date.now() }); n++; }
    else if (!f.data && m) { db.atividades = db.atividades.filter(a => a !== m); n++; }
  });
  // linha apagada no briefing: o marco dela sai da agenda
  db.atividades = db.atividades.filter(a => { const apagar = a.brMarco && a.brMarco.startsWith(k + "|") && /\|(venc|vig)\|/.test(a.brMarco) && !vistas.has(a.brMarco); if (apagar) n++; return !apagar; });
  return n;
}
// uma vez: junta os campos/seções extras que existirem em qualquer briefing e iguala a estrutura de todos
function brPadronizar() {
  const bs = db.briefings || {}, ks = Object.keys(bs);
  if (db.brModelo || !ks.length) return false;
  ks.forEach(k => brGarantirIds(bs[k]));
  const est = JSON.parse(JSON.stringify(brModeloPadrao()));
  ks.forEach(k => bs[k].secoes.forEach((s, i) => {
    let e = est.find(x => x.id === s.id);
    if (!e) {
      const prev = i > 0 ? est.findIndex(x => x.id === bs[k].secoes[i - 1].id) : -1;
      e = brEstrutura({ secoes: [s] })[0];
      est.splice(prev + 1, 0, e); return;
    }
    if (e.tipo === "campos" && s.tipo === "campos") s.campos.forEach((c, j) => {
      if (e.campos.some(x => x.id === c.id)) return;
      const prev = j > 0 ? e.campos.findIndex(x => x.id === s.campos[j - 1].id) : -1;
      e.campos.splice(prev + 1, 0, { id: c.id, r: c.r });
    });
    if (e.tipo === "tabela" && s.tipo === "tabela") s.cids.forEach((id, j) => { if (!e.cids.includes(id)) { e.cids.push(id); e.colunas.push(s.colunas[j]); } });
  }));
  ks.forEach(k => { bs[k].secoes = aplicarEstrutura(bs[k], est).secoes; });
  db.brModelo = est;
  return true;
}
function brCampo(b, rotulo) {
  for (const s of b.secoes || []) if (s.tipo === "campos") { const c = s.campos.find(c => c.r === rotulo); if (c) return c.v; }
  return "";
}
/* ---------- 🏆 Prêmio do briefing (V1.00.39): ao passar de 90% preenchido, comemoração uma única vez ----------
   A lista dos já premiados fica só neste computador (localStorage "brPremios"); o atividades.json não muda. */
const BR_PREMIO_PCT = 90;
function brPremiosLer() { try { return JSON.parse(localStorage.getItem("brPremios") || "null"); } catch (e) { return null; } }
function brPremiosGravar(o) { try { localStorage.setItem("brPremios", JSON.stringify(o)); } catch (e) {} }
function brCompletos() {
  const bs = db.briefings || {};
  return brLista().filter(p => bs[p] && brProgresso(bs[p]).pct >= BR_PREMIO_PCT);
}
function brPctHtml(p, pr) {
  const tit = `${pr.ok} de ${pr.tot} itens preenchidos`;
  if (pr.pct >= BR_PREMIO_PCT) return `<small class="br-trof" title="🏆 Briefing completo (${BR_PREMIO_PCT}% ou mais) · ${tit}">🏆 ${pr.pct}%</small>`;
  if ((brPremiosLer() || {})[p]) return `<small class="br-trof cinza" title="Já foi premiado, mas caiu abaixo de ${BR_PREMIO_PCT}% · ${tit}">🏆 ${pr.pct}%</small>`;
  return `<small title="${tit}">${pr.pct}%</small>`;
}
function brPlacarHtml() {
  const tot = brLista().length; if (!tot) return "";
  const n = brCompletos().length;
  return `<div class="br-placar" title="Briefings com ${BR_PREMIO_PCT}% ou mais preenchido"><span>🏆 <b>${n}</b> de ${tot} completos</span><span class="br-bar"><i style="width:${Math.round(n / tot * 100)}%"></i></span></div>`;
}
// confere quem passou de 90% e ainda não ganhou o prêmio; na 1ª vez, só registra os que já estavam completos (sem festa)
function brChecarPremios() {
  const bs = db.briefings || {};
  let reg = brPremiosLer();
  const primeira = !reg; reg = reg || {};
  const novos = brCompletos().filter(p => !reg[p]);
  if (!novos.length && !primeira) return;
  novos.forEach(p => { reg[p] = new Date().toISOString().slice(0, 10); });
  brPremiosGravar(reg);
  if (primeira || !novos.length) return;
  const p = novos[0], pr = brProgresso(bs[p]);
  comemorar(`🏆 Briefing do ${p} completo!`, novos.length > 1 ? `${novos.length} briefings passaram de ${BR_PREMIO_PCT}%: ${novos.join(", ")}` : `${pr.pct}% preenchido · ${pr.ok} de ${pr.tot} itens`);
}
// chuva de confete de ~2,5 s + mensagem no centro
function comemorar(titulo, sub) {
  document.querySelectorAll(".premio-cv, .premio-msg").forEach(e => e.remove());
  const msg = document.createElement("div"); msg.className = "premio-msg";
  msg.innerHTML = `<div class="t">${esc(titulo)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ""}`;
  document.body.appendChild(msg); requestAnimationFrame(() => msg.classList.add("on"));
  setTimeout(() => { msg.classList.remove("on"); setTimeout(() => msg.remove(), 400); }, 3200);
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas"); cv.className = "premio-cv";
  const W = cv.width = innerWidth, H = cv.height = innerHeight; document.body.appendChild(cv);
  const ctx = cv.getContext("2d"), cores = ["#e5c07b", "#f39a2e", "#5fc77a", "#6fb3ff", "#ef5b5b", "#e6e9ee"];
  const ps = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * .5, vx: (Math.random() - .5) * 2.4, vy: 2 + Math.random() * 3.5,
    r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: cores[Math.floor(Math.random() * cores.length)] }));
  const t0 = performance.now(), DUR = 2600;
  (function passo(t) {
    const dt = t - t0; ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = dt > DUR - 600 ? Math.max(0, (DUR - dt) / 600) : 1;
    ps.forEach(q => { q.x += q.vx; q.y += q.vy; q.vy += .05; q.r += q.vr;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.fillStyle = q.c; ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); ctx.restore(); });
    if (dt < DUR) requestAnimationFrame(passo); else cv.remove();
  })(t0);
}
function brProgresso(b) {
  let tot = 0, ok = 0;
  (b.secoes || []).forEach(s => {
    if (s.tipo === "campos") s.campos.forEach(c => { tot++; if (String(c.v).trim()) ok++; });
    else if (s.tipo === "tabela") { tot++; if (s.linhas.some(l => l.some(x => String(x).trim()))) ok++; }
    else { tot++; if (String(s.texto || "").trim()) ok++; }
  });
  return { tot, ok, pct: tot ? Math.round(ok / tot * 100) : 0 };
}
// os 5 briefings tirados dos memoriais descritivos (entram uma única vez; depois é tudo editável)
function semearBriefings() {
  if (db.briefingsIniciais) return false;
  db.briefings = db.briefings || {};
  Object.entries(BR_SEMENTES).forEach(([k, v]) => { if (!db.briefings[k]) db.briefings[k] = novoBriefing(v); });
  db.briefingsIniciais = true;
  if (!db.brModelo) db.brModeloV = BR_VERSAO;
  return true;
}

let brSel = "__nota", brDraft = null, brNotasT = null, brPadraoOn = true;
function abrirBriefing(k) {
  closeWait();
  if (k) brSel = k;
  brDraft = null;
  document.getElementById("brOv").hidden = false;
  renderBr();
}
function fecharBriefing() {
  if (brDraft && JSON.stringify(brDraft) !== JSON.stringify((db.briefings || {})[brSel]) && !confirm("Descartar as alterações deste briefing?")) return;
  brDraft = null; brImport = null; brRevisao = null; salvarNotasJa();
  document.getElementById("brOv").hidden = true;
}
function brLista() {
  return [...new Set([...allProjects(), ...Object.keys(db.briefings || {})])].filter(p => tagOpc(p).br || p === brSel).sort((a, b) => norm(a).localeCompare(norm(b)));
}
function renderBr() {
  const bs = db.briefings || {};
  brChecarPremios();
  document.getElementById("brSide").innerHTML = `
    <div class="br-h">📝 Blocos de notas</div>
    ${blocosLista().map(n => `<div class="br-item ${brSel === "__nota:" + n.id ? "on" : ""}" data-k="__nota:${esc(n.id)}"><span class="nm">${esc(n.titulo || "Sem título")}</span></div>`).join("")}
    <div class="br-item novo" data-k="__novo">＋ Novo bloco de notas</div>
    <div class="br-h">📒 Briefing dos empreendimentos</div>
    ${brPlacarHtml()}
    ${brLista().map(p => { const b = bs[p], pr = b && brProgresso(b);
      return `<div class="br-item ${brSel === p ? "on" : ""} ${b ? "" : "sem"}" data-k="${esc(p)}"><span class="dot" style="background:${colorOf(p)}"></span><span class="nm">${esc(p)}</span>${b ? brPctHtml(p, pr) : `<small>—</small>`}</div>`; }).join("")}
    <div class="br-item ${brSel === "__notaspdf" ? "on" : ""}" data-k="__notaspdf" style="margin-top:10px"><span class="nm">📄 Notas importantes do PDF</span></div>
    <div class="br-dica">Os empreendimentos são as etiquetas da agenda. Para criar um novo, crie uma atividade com a etiqueta.<br><br><button class="btn mini" id="brImpLado">📥 Importar planilha Excel</button><br>(o empreendimento é reconhecido pela própria planilha)</div>`;
  const main = document.getElementById("brMain");
  if (brSel === "__notaspdf") {
    main.innerHTML = `<div class="br-head"><h2>📄 Notas importantes do PDF</h2><span class="spacer"></span><button class="btn" id="npPadrao">Restaurar o texto padrão</button><button class="btn primary" id="npSalvar">Salvar</button><button class="btn" id="brFechar">Fechar</button></div>
      <div class="br-prog">Aparecem no final de todos os PDFs de briefing, numeradas. Uma nota por linha. Vale a pena o jurídico revisar este texto.</div>
      <textarea id="npTxt" class="np-txt">${esc(db.brNotasPdf != null ? db.brNotasPdf : BR_NOTAS_PADRAO)}</textarea>`;
    return;
  }
  if (brSel.startsWith("__nota")) {
    const lista = blocosLista();
    let id = brSel.split(":")[1];
    if (!id || !(db.blocos || {})[id]) {
      if (!lista.length) { db.blocos = { n1: { titulo: "Bloco de notas", texto: "", upd: new Date().toISOString(), ordem: 0 } }; persist({ semDesfazer: true }); }
      id = blocosLista()[0].id; brSel = "__nota:" + id; return renderBr();
    }
    const n = db.blocos[id];
    main.innerHTML = `<div class="br-head"><input id="brNotaTit" class="br-nota-tit" value="${esc(n.titulo || "")}" placeholder="Título do bloco"><span class="spacer"></span>
        <button class="btn" id="brNotaDel" title="Apagar este bloco de notas">🗑</button><button class="btn" id="brFechar">Fechar</button></div>
      <div class="br-prog" id="brNotasInfo">${n.upd ? `Salvo automaticamente · última alteração ${quandoTxt(n.upd)}` : "Escreva à vontade: tudo é salvo automaticamente no seu atividades.json."}</div>
      <textarea id="brNotas" data-id="${esc(id)}" spellcheck="true" placeholder="Anotações rápidas, números, lembretes…">${esc(n.texto || "")}</textarea>`;
    const ta = document.getElementById("brNotas"), ti = document.getElementById("brNotaTit");
    [ta, ti].forEach(el => { el.addEventListener("input", () => { clearTimeout(brNotasT); brNotasT = setTimeout(salvarNotasJa, 800); }); el.addEventListener("blur", salvarNotasJa); });
    document.getElementById("brNotaDel").onclick = () => {
      if (!confirm(`Apagar o bloco "${n.titulo || "Sem título"}"${String(n.texto || "").trim() ? " e todo o texto dele" : ""}?`)) return;
      clearTimeout(brNotasT); delete db.blocos[id]; persist({ semDesfazer: true }); brSel = "__nota"; renderBr(); toast("Bloco de notas apagado.");
    };
    return;
  }
  if (brImport && brImport.k === brSel) { renderImport(main); return; }
  if (brRevisao && brDraft) { renderRevisao(main); return; }
  const b = brDraft || bs[brSel];
  if (!b) {
    main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(brSel)}">${esc(brSel)}</span><h2>Sem briefing</h2><span class="spacer"></span><button class="btn" id="brFechar">Fechar</button></div>
      <div class="br-vazio">Este empreendimento ainda não tem briefing.<br><br><button class="btn primary" id="brCriar">📒 Criar o briefing de ${esc(brSel)}</button> <button class="btn" id="brImp">📥 Importar planilha Excel</button>
      <p>Ele começa com as seções padrão (identificação, sócios, números, tipologias, resumo técnico, aprovações, financiamento, contatos, arquivos…). Você preenche o que tiver e pode acrescentar campos e seções.</p></div>`;
    return;
  }
  const nome = brCampo(b, "Nome comercial") || brSel;
  if (!brDraft) {
    const pr = brProgresso(b);
    main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(brSel)}">${esc(brSel)}</span>${b.logo ? `<img class="br-logo-h" src="${b.logo}" alt="">` : ""}<h2>${esc(nome)}</h2><span class="spacer"></span>
        <button class="btn" id="brLogo" title="${b.logo ? "Trocar ou remover o logotipo do empreendimento (vai no cabeçalho do PDF)" : "Colocar o logotipo do empreendimento (vai no cabeçalho do PDF)"}">🖼 Logo</button>
        <button class="btn" id="brEditar">✏️ Editar</button><button class="btn" id="brXlsx" title="Baixa uma planilha Excel deste briefing para outras pessoas preencherem">📤 Excel</button><button class="btn" id="brImp" title="Lê a planilha Excel preenchida e mostra o que vai mudar antes de aplicar">📥 Importar</button><button class="btn" id="brPdf">🖨 Gerar PDF</button><button class="btn" id="brAtiv">📂 Atividades</button><button class="btn" id="brFechar">Fechar</button></div>
      <div class="br-prog"><span class="br-revchip ${b.rev == null ? "minuta" : ""}">${b.rev == null ? "📝 Minuta — documento oficial não emitido" : `${REV_SVG} ${esc(revTitulo(b))}`}</span>${(() => { const pend = revPendentes(b); return pend && pend.length ? `<span class="br-pend" title="${esc(pend.slice(0, 12).map(i => i.rotulo).join(", "))}">⚠ ${pend.length} alteração(ões) ainda fora de revisão</span>` : ""; })()}</div>
      <div class="br-prog"><span class="br-bar"><i style="width:${pr.pct}%"></i></span> ${pr.pct >= BR_PREMIO_PCT ? `<span class="br-trof-h" title="Briefing completo: ${BR_PREMIO_PCT}% ou mais preenchido">🏆 ${pr.pct}%</span> · ` : ""}${pr.ok} de ${pr.tot} itens preenchidos · atualizado em ${quandoTxt(b.upd)} · <b>clique em qualquer informação para copiar</b></div>
      ${b.secoes.map((s, i) => `<div class="br-sec"><h3>${i + 1}. ${esc(s.titulo)}</h3>${s.id === "prazos" ? `<div class="br-nota">⚑ As datas desta seção (dd/mm/aaaa) viram marcos na agenda, com aviso antecipado.</div>` : s.id === "aprovacoes" ? `<div class="br-nota">⚑ A coluna Validade vira um marco de vencimento na agenda, com aviso de 60 dias.</div>` : s.id === "seguros" ? `<div class="br-nota">⚑ O fim da Vigência de cada apólice vira um marco na agenda, com aviso de 60 dias.</div>` : ""}${brSecaoVer(s, brSel)}</div>`).join("")}
      ${revHistoricoHtml(b)}`;
    return;
  }
  // modo edição
  main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(brSel)}">${esc(brSel)}</span><h2>✏️ ${esc(nome)}</h2><span class="spacer"></span>
      <label class="br-revck" title="Deixe desmarcado para correções pequenas. Marque só quando este salvamento for uma nova revisão do documento."><input type="checkbox" id="brRev"> ${b.rev == null ? "Emitir como <b>Primeira Emissão – Rev. 00</b>" : `Gerar <b>Revisão ${rev2(b.rev + 1)}</b>`}</label>
      <button class="btn" id="brCancelar">Cancelar</button><button class="btn primary" id="brSalvar">Salvar</button></div>
    <div class="br-prog">Editando. Mude rótulos, valores e títulos à vontade; use <b>+ campo</b>, <b>+ linha</b> e <b>+ seção</b> para acrescentar. Nada é gravado até clicar em <b>Salvar</b>.</div>
    <label class="br-padrao"><input type="checkbox" id="brPadrao" ${brPadraoOn ? "checked" : ""}> 📐 <b>Modelo padrão:</b> campos, colunas e seções que eu criar, renomear, mover ou apagar valem para <b>todos os briefings</b> (os valores de cada um continuam separados)</label>
    ${b.secoes.map((s, i) => `<div class="br-sec ed" data-s="${i}">
      <div class="br-sh"><span class="br-n">${i + 1}.</span><input class="br-tit" value="${esc(s.titulo)}">
        <button class="btn mini" data-a="up" title="Subir">↑</button><button class="btn mini" data-a="down" title="Descer">↓</button><button class="btn mini" data-a="delsec" title="Apagar a seção">🗑</button></div>
      ${s.id === "prazos" ? `<div class="br-nota">⚑ Digite as datas como <b>dd/mm/aaaa</b>: ao salvar, elas viram marcos na agenda. Se a "Entrega com tolerância" estiver vazia, ela é calculada (entrega contratual + 180 dias).</div>` : ""}
      ${brSecaoEditar(s)}</div>`).join("")}
    <div class="br-add">+ Nova seção: <button class="btn" data-a="addsec" data-t="campos">Campos</button><button class="btn" data-a="addsec" data-t="tabela">Tabela</button><button class="btn" data-a="addsec" data-t="texto">Texto livre</button>
      <span class="spacer"></span><button class="btn danger" id="brExcluir">🗑 Excluir este briefing</button></div>`;
  main.querySelectorAll("textarea").forEach(autoGrow);
}
function brValHtml(v) { return String(v).trim() ? esc(v).replace(/\n/g, "<br>") : `<span class="br-falta">a preencher</span>`; }
function revChaves(s) {          // mesma chave usada em revItens, linha a linha
  const vistos = {};
  return s.linhas.map(l => { if (!l.some(x => String(x).trim())) return ""; const base = norm(String(l[0] || "").trim() || "(sem nome)"); vistos[base] = (vistos[base] || 0) + 1; return `${s.id}|r|${base}${vistos[base] > 1 ? "#" + vistos[base] : ""}`; });
}
function brSociosVer(s, b) {
  const ch = revChaves(s), mk = l => b ? revMarca(b, ch[s.linhas.indexOf(l)]) : "";
  const ls = s.linhas.filter(l => l.some(x => String(x).trim()));
  if (!ls.length) return `<span class="br-falta">a preencher</span>`;
  const quals = ls.map(l => qualificacao(s, l)).filter(Boolean);
  return `<div class="br-socios">${quals.length > 1 ? `<button class="btn mini cp" data-copy="${esc(quals.join(";\n\n"))}">📋 Copiar todas as qualificações</button>` : ""}
    ${ls.map(l => { const q = socioCampos(s, l), txt = qualificacao(s, l), pf = socioPF(q);
      return `<div class="br-socio"><div class="br-socio-h"><b>${esc(q.nome || "—")}</b> ${mk(l)}<small>${pf ? "pessoa física" : "pessoa jurídica"}${q.part ? " · " + esc(q.part) : ""}</small></div>
        ${txt ? `<div class="br-qual cp" data-copy="${esc(txt)}" title="Clique para copiar a qualificação">📋 ${esc(txt)}</div>` : ""}
        <div class="br-socio-d">${s.colunas.map((c, j) => String(l[j] || "").trim() ? `<span class="cp" data-copy="${esc(l[j])}"><i>${esc(c)}:</i> ${esc(l[j])}</span>` : "").join("")}</div></div>`; }).join("")}</div>`;
}
function brSecaoVer(s, k) {
  const b = k ? (db.briefings || {})[k] : null, mk = key => b ? revMarca(b, key) : "";
  if (s.tipo === "tabela" && s.id === "socios") return brSociosVer(s, b);
  if (s.tipo === "campos") return `<div class="br-campos">${s.campos.map(c => `<div class="br-r">${esc(c.r)}</div><div class="br-v ${String(c.v).trim() ? "cp" : ""}" data-copy="${esc(c.v)}">${brValHtml(c.v)}${mk(`${s.id}|${c.id}`)}${k ? vincBotaoCampo(k, s, c) : ""}</div>`).join("")}</div>`;
  if (s.tipo === "tabela") {
    const ch = revChaves(s);
    const linhas = s.linhas.filter(l => l.some(x => String(x).trim()));
    const ac = k && (s.id === "aprovacoes" || s.id === "seguros");
    return `<table class="br-t"><thead><tr>${s.colunas.map(c => `<th>${esc(c)}</th>`).join("")}${ac ? "<th></th>" : ""}</tr></thead><tbody>${linhas.length
      ? linhas.map(l => `<tr>${s.colunas.map((_, i) => `<td class="${String(l[i] || "").trim() ? "cp" : ""}" data-copy="${esc(l[i] || "")}">${brValHtml(l[i] || "")}${i === 0 ? mk(ch[s.linhas.indexOf(l)]) : ""}</td>`).join("")}${ac ? `<td class="br-ac">${vincCelulaLinha(k, s, l)}</td>` : ""}</tr>`).join("")
      : `<tr><td colspan="${s.colunas.length + (ac ? 1 : 0)}"><span class="br-falta">a preencher</span></td></tr>`}</tbody></table>`;
  }
  return `<div class="br-txt ${String(s.texto || "").trim() ? "cp" : ""}" data-copy="${esc(s.texto || "")}">${brValHtml(s.texto || "")}${mk(`${s.id}|t`)}</div>`;
}
function revHistoricoHtml(b) {
  const rs_ = (b.revisoes || []).slice().sort((x, y) => y.n - x.n);
  if (!rs_.length) return "";
  const det = r => (r.itens || []).map(i => `<div class="rv-i"><b>${esc(i.rotulo)}</b> <small>(${esc(i.sec)})</small> — ${i.tipo === "incluido" ? (i.depois ? `incluído: “${esc(i.depois)}”` : "incluído") : i.tipo === "excluido" ? (i.antes ? `excluído: “${esc(i.antes)}”` : "excluído") : `de “${esc(i.antes)}” para “${esc(i.depois)}”`}</div>`).join("");
  return `<div class="br-sec"><h3>🔁 Histórico de revisões</h3><table class="br-t rv-t"><thead><tr><th>Rev.</th><th>Data</th><th>Detalhe das alterações</th></tr></thead><tbody>
    ${rs_.map(r => `<tr><td class="nw"><b>${rev2(r.n)}</b></td><td class="nw">${fmtFull(r.data)}</td><td>${det(r) || (r.n === 0 ? "Primeira Emissão" : "—")}</td></tr>`).join("")}</tbody></table></div>`;
}
function brSecaoEditar(s) {
  if (s.tipo === "tabela" && s.id === "socios" && !brSocTabela) return socEditarHtml(s);
  if (s.tipo === "campos") return `<div class="br-ec">${s.campos.map((c, j) => `<div class="br-er" data-c="${j}"><input class="br-er-r" value="${esc(c.r)}" placeholder="Rótulo"><textarea class="br-er-v" rows="1" placeholder="a preencher">${esc(c.v)}</textarea><button class="btn mini" data-a="delc" title="Apagar o campo">×</button></div>`).join("")}</div>
    <button class="btn mini" data-a="addc">+ campo</button>`;
  if (s.tipo === "tabela") return `<table class="br-t ed"><thead><tr>${s.colunas.map((c, j) => `<th><input class="br-col" data-j="${j}" value="${esc(c)}"><button class="btn mini" data-a="delcol" data-j="${j}" title="Apagar a coluna">×</button></th>`).join("")}<th></th></tr></thead>
    <tbody>${s.linhas.map((l, li) => `<tr data-l="${li}">${s.colunas.map((_, j) => `<td><textarea class="br-cel" data-j="${j}" rows="1">${esc(l[j] || "")}</textarea></td>`).join("")}<td><button class="btn mini" data-a="dell" title="Apagar a linha">×</button></td></tr>`).join("")}</tbody></table>
    <button class="btn mini" data-a="addl">+ linha</button> <button class="btn mini" data-a="addcol">+ coluna</button>${s.id === "socios" ? ` <button class="btn mini" data-a="soctab">👥 voltar para a lista</button>` : ""}`;
  return `<textarea class="br-ta" rows="4" placeholder="Texto livre">${esc(s.texto || "")}</textarea>`;
}
// grava o rascunho (e, se pedido, registra a revisão)
let brRevisao = null;
function brGravar(rv) {
  db.briefings = db.briefings || {};
  const est = brEstrutura(brDraft), agora = new Date().toISOString();
  const mudouEstrutura = JSON.stringify(est) !== JSON.stringify(brModeloPadrao());
  const outros = Object.keys(db.briefings).filter(k => k !== brSel);
  let n = 0;
  if (mudouEstrutura && brPadraoOn) {
    const res = outros.map(k => ({ k, ...aplicarEstrutura(JSON.parse(JSON.stringify(db.briefings[k])), est) }));
    const perdas = res.filter(r => r.perdas.length).map(r => `• ${r.k}: ${r.perdas.join("; ")}`);
    if (perdas.length && !confirm(`Você apagou campos/colunas/seções que têm informação em outros briefings:\n\n${perdas.join("\n")}\n\nApagar também neles?`)) return;
    res.forEach(r => { const b = db.briefings[r.k]; if (JSON.stringify(b.secoes) !== JSON.stringify(r.secoes)) { b.secoes = r.secoes; b.upd = agora; n++; } });
    db.brModelo = est;
  }
  brDraft.upd = agora;
  if (rv) {
    brDraft.rev = rv.n;
    brDraft.revisoes = [...(brDraft.revisoes || []), { n: rv.n, data: iso(today0()),
      resumo: rv.resumo, itens: rv.itens.map(i => ({ key: i.key, sec: i.sec, rotulo: i.rotulo, tipo: i.tipo, antes: i.antes, depois: i.depois })) }];
    brDraft.revCampo = brDraft.revCampo || {};
    rv.itens.forEach(i => { brDraft.revCampo[i.key] = rv.n; });
    brDraft.revBase = JSON.parse(JSON.stringify(brDraft.secoes));
  }
  db.briefings[brSel] = brDraft; brDraft = null;
  socSincronizar();
  const nm = brSincronizarMarcos(brSel, db.briefings[brSel]);
  persist({ semDesfazer: true }); renderBr(); render();
  toast((rv ? (rv.n === 0 ? "📄 Primeira Emissão – Revisão 00 registrada." : `🔁 Revisão ${rev2(rv.n)} registrada.`) : n ? `Briefing salvo. A nova estrutura foi aplicada também em ${n} outro(s) briefing(s).` : "Briefing salvo.") + (nm ? ` ⚑ ${nm} marco(s) atualizado(s) na agenda.` : ""));
}
function renderRevisao(main) {
  const r = brRevisao, b = brDraft, v = x => String(x || "").trim() ? esc(x).replace(/\n/g, "<br>") : `<span class="br-falta">vazio</span>`;
  main.innerHTML = `<div class="br-head"><span class="proj" style="--c:${colorOf(brSel)}">${esc(brSel)}</span><h2>🔁 Revisão ${rev2(b.rev + 1)}</h2><span class="spacer"></span>
      <button class="btn" id="rvVoltar">‹ Voltar à edição</button><button class="btn" id="rvSemRev" title="Grava as alterações sem criar revisão">Salvar sem revisão</button><button class="btn primary" id="rvEmitir">Emitir Revisão ${rev2(b.rev + 1)}</button></div>
    <div class="br-prog">Estas são as alterações desde a Revisão ${rev2(b.rev)}. <b>Desmarque as insignificantes</b> (correções de português, ajustes de digitação): elas continuam salvas no briefing, mas não entram no histórico da revisão.</div>
    <div class="br-sec"><h3>${r.itens.length} alteração(ões)</h3><table class="br-t im">
      <tr><th style="width:26px"><input type="checkbox" id="rvTodos" checked></th><th>Seção</th><th>Item</th><th>Tipo</th><th>Na Revisão ${rev2(b.rev)}</th><th>Agora</th></tr>
      ${r.itens.map((i, n) => `<tr><td><input type="checkbox" class="rvCk" data-i="${n}" ${r.sel[n] ? "checked" : ""}></td><td>${esc(i.sec)}</td><td>${esc(i.rotulo)}</td><td>${i.tipo === "incluido" ? "incluído" : i.tipo === "excluido" ? "excluído" : "alterado"}</td><td>${v(i.antes)}</td><td class="novo">${v(i.depois)}</td></tr>`).join("")}
    </table></div>`;
}
function salvarNotasJa() {
  clearTimeout(brNotasT);
  const ta = document.getElementById("brNotas"); if (!ta) return;
  const id = ta.dataset.id, n = (db.blocos || {})[id]; if (!n) return;
  const ti = document.getElementById("brNotaTit"), tit = ti ? ti.value.trim() || "Sem título" : n.titulo;
  if (ta.value === (n.texto || "") && tit === n.titulo) return;
  const mudouTit = tit !== n.titulo;
  db.blocos[id] = { ...n, titulo: tit, texto: ta.value, upd: new Date().toISOString() };
  persist({ semDesfazer: true });
  const info = document.getElementById("brNotasInfo"); if (info) info.textContent = `Salvo automaticamente · última alteração ${quandoTxt(db.blocos[id].upd)}`;
  if (mudouTit) { const it = document.querySelector(`.br-item[data-k="__nota:${CSS.escape(id)}"] .nm`); if (it) it.textContent = tit; }
}
function gerarPdfBriefing(k) {
  const b = (db.briefings || {})[k]; if (!b) return;
  const nome = brCampo(b, "Nome comercial") || k, agora = new Date();
  const v = x => String(x || "").trim() ? esc(x).replace(/\n/g, "<br>") : "—";
  const curto = x => /^[\d\s.,/\-–:%ºª°R$a]+$/.test(String(x || "").trim()) || String(x || "").trim().length <= 12;
  const RV = key => { const n = (b.revCampo || {})[key]; return n ? ` <span class="rv">${REV_SVG}${rev2(n)}</span>` : ""; };
  const minuta = b.rev == null, rtit = revTitulo(b);
  const corpo = b.secoes.map((s, i) => {
    let h = `<h2>${i + 1}. ${esc(s.titulo)}</h2>`;
    if (s.tipo === "campos") h += `<table class="kv">${s.campos.map(c => `<tr><th>${esc(c.r)}</th><td>${v(c.v)}${RV(`${s.id}|${c.id}`)}</td></tr>`).join("")}</table>`;
    else if (s.tipo === "tabela" && s.id === "socios") {
      // sócios: um bloco por sócio; pessoa física com CPF parcial e sem o ano de nascimento (LGPD)
      const ls = s.linhas.filter(l => l.some(x => String(x).trim()));
      const chS = revChaves(s);
      h += ls.length ? ls.map(l => { const q = socioCampos(s, l), pf = socioPF(q);
        const dados = s.colunas.map((c, j) => {
          let val = l[j] || "";
          if (pf && s.cids[j] === "k-cpf") val = mascaraCPF(val);
          if (pf && s.cids[j] === "k-nascimento") val = semAno(val);
          return String(val).trim() ? `<tr><th>${esc(c)}</th><td>${esc(val)}</td></tr>` : "";
        }).join("");
        return `<table class="kv socio"><tr><td colspan="2" class="sn">${esc(q.nome || "—")}${RV(chS[s.linhas.indexOf(l)])} <span>${pf ? "pessoa física" : "pessoa jurídica"}</span></td></tr>${dados}</table>`; }).join("")
        : `<p>—</p>`;
    } else if (s.tipo === "tabela") {
      const ls = s.linhas.filter(l => l.some(x => String(x).trim())), chT = revChaves(s);
      const centro = s.colunas.map((_, j) => j > 0 && ls.length && ls.every(l => curto(l[j])));
      const fs = s.colunas.length >= 7 ? "f7" : s.colunas.length >= 5 ? "f5" : "";
      h += `<table class="tb ${fs}"><thead><tr>${s.colunas.map((c, j) => `<th class="${centro[j] ? "c" : ""}">${esc(c)}</th>`).join("")}</tr></thead><tbody>${ls.length
        ? ls.map(l => `<tr>${s.colunas.map((_, j) => { const x = String(l[j] || "").trim(); return `<td class="${centro[j] ? "c" : ""} ${x.length <= 32 ? "nw" : ""}">${v(x)}${j === 0 ? RV(chT[s.linhas.indexOf(l)]) : ""}</td>`; }).join("")}</tr>`).join("")
        : `<tr><td colspan="${s.colunas.length}">—</td></tr>`}</tbody></table>`;
    }
    else h += `<p>${v(s.texto)}${RV(`${s.id}|t`)}</p>`;
    return `<section>${h}</section>`;
  }).join("");
  const titulo = `Briefing - ${nome} - ${iso(agora)}`;
  const logoEmp = b.logo ? `<img src="${b.logo}" alt="">` : `<span class="nm">${esc(nome)}</span>`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${esc(titulo)}</title><style>
    @page { size: A4; margin: 0; }            /* margem zero: o navegador não imprime "about:blank", data e título nas bordas */
    html, body { margin: 0; }
    body { font-family: "Segoe UI", Arial, sans-serif; color: #1b1f24; font-size: 10pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    table.pagina { width: 100%; border-collapse: collapse; }
    table.pagina > thead > tr > td { padding: 9mm 14mm 0; }
    table.pagina > tfoot > tr > td { height: 12mm; }
    table.pagina > tbody > tr > td { padding: 0 14mm; }
    .cab { display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #b9cbe6; padding-bottom: 2.5mm; margin-bottom: 5mm; height: 11mm; }
    .cab img { max-height: 10mm; max-width: 55mm; object-fit: contain; }
    .cab .blue { max-height: 7mm; opacity: .85; }
    .cab .nm { font-size: 9pt; color: #0c2140; font-weight: 600; letter-spacing: .5px; }
    header { margin-bottom: 12px; }
    header small { color: #0c2140; letter-spacing: 1.5px; font-size: 8.5pt; font-weight: 700; }
    header h1 { margin: 2px 0 2px; font-size: 19pt; color: #0c2140; }
    header .m { color: #666; font-size: 9pt; }
    section { break-inside: avoid; margin-bottom: 11px; }
    h2 { font-size: 11pt; margin: 0 0 5px; padding: 3px 7px; background: #e7eef8; border-left: 4px solid #0c2140; color: #0c2140; break-after: avoid; }
    table { border-collapse: collapse; }
    .kv { width: 100%; }
    .kv th { text-align: left; width: 32%; color: #3d4f6b; font-weight: 600; }
    .kv th, .kv td { padding: 3px 7px; border-bottom: 1px solid #e8e8e8; vertical-align: middle; }
    .kv.socio { margin-bottom: 6px; border: 1px solid #e3e3e3; break-inside: avoid; }
    .kv.socio .sn { font-weight: 700; background: #f3f7fc; color: #0c2140; font-size: 10.5pt; }
    .kv.socio .sn span { font-weight: 400; color: #888; font-size: 8.5pt; margin-left: 6px; }
    .tb { width: 100%; font-size: 9pt; }
    .tb.f5 { font-size: 8.6pt; } .tb.f7 { font-size: 8.1pt; }
    .tb th { background: #eef3fa; color: #0c2140; font-weight: 700; text-align: left; white-space: nowrap; vertical-align: middle; }
    .tb th, .tb td { border: 1px solid #dcdcdc; padding: 4px 6px; vertical-align: middle; }
    .tb tr { break-inside: avoid; }
    .tb .c { text-align: center; }
    .tb .nw { white-space: nowrap; }
    p { margin: 0 4px; line-height: 1.45; }
    .rv { color: #2b6cc4; font-size: 7.5pt; font-weight: 700; white-space: nowrap; margin-left: 4px; }
    .rv svg { width: 9px; height: 9px; vertical-align: -1px; }
    .rvh { font-size: 8.5pt; color: #0c2140; font-weight: 600; letter-spacing: .3px; }
    .rvh.mi, .rt.mi { color: #b3261e; }
    .rt { font-size: 10pt; font-weight: 700; color: #0c2140; margin: 2px 0 1px; }
    .rt.mi { border: 1.5px solid #b3261e; display: inline-block; padding: 2px 8px; border-radius: 4px; letter-spacing: .5px; }
    .marca { position: fixed; top: 45%; left: 0; right: 0; text-align: center; transform: rotate(-35deg); font-size: 110pt; font-weight: 800; color: rgba(179,38,30,.07); letter-spacing: 12px; z-index: 0; pointer-events: none; }
    .hist { break-before: page; break-inside: auto; }      /* sempre começa numa página nova, no fim: dá para imprimir sem ela */
    .tb.hr { font-size: 7pt; } .tb.hr th, .tb.hr td { text-align: center; vertical-align: middle; } .hr .hi { font-size: 6.3pt; padding: 1px 0; }
    .notas ol { margin: 4px 0 0 18px; padding: 0; font-size: 8.6pt; color: #3d4f6b; line-height: 1.45; } .notas { break-inside: avoid; }
    footer { margin-top: 16px; color: #5a6b85; font-size: 8.5pt; border-top: 1px solid #ddd; padding-top: 5px; break-inside: avoid; }
  </style></head><body>
  ${minuta ? `<div class="marca">MINUTA</div>` : ""}
  <table class="pagina">
    <thead><tr><td><div class="cab">${logoEmp}<span class="rvh ${minuta ? "mi" : ""}">${minuta ? "MINUTA — NÃO EMITIDO" : (b.rev === 0 ? "Rev. 00 · Primeira Emissão" : `Rev. ${rev2(b.rev)}`) + ((b.revisoes || []).find(x => x.n === b.rev) ? " · " + fmtFull((b.revisoes || []).find(x => x.n === b.rev).data) : "")}</span><img class="blue" src="${BLUE_LOGO}" alt="Blue"></div></td></tr></thead>
    <tfoot><tr><td></td></tr></tfoot>
    <tbody><tr><td>
      <header><small>BRIEFING TÉCNICO DO EMPREENDIMENTO</small><h1>${esc(nome)}</h1>
        <div class="rt ${minuta ? "mi" : ""}">${esc(rtit)}</div>
        <div class="m">Última atualização do briefing: ${quandoTxt(b.upd)}</div></header>
      ${corpo}
      <section class="notas"><h2>Notas importantes</h2><ol>${String(db.brNotasPdf != null ? db.brNotasPdf : BR_NOTAS_PADRAO).split("\n").map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("")}</ol></section>
      <footer>Documento gerado pelo <b>Setor de Incorporação</b> — Blue Empreendimentos, em ${fmtFull(iso(agora))} às ${hm(agora)}. Informações sujeitas a conferência nos documentos oficiais. Por proteção de dados, CPFs e datas de nascimento de pessoas físicas aparecem parcialmente.</footer>
      ${(b.revisoes || []).length ? `<section class="hist"><h2>Histórico de revisões</h2><table class="tb hr"><thead><tr><th>Rev.</th><th>Data</th><th>Detalhe das alterações</th></tr></thead><tbody>
        ${(b.revisoes || []).slice().sort((x, y) => y.n - x.n).map(r => `<tr><td><b>${rev2(r.n)}</b></td><td class="nw">${fmtFull(r.data)}</td><td>${(r.itens || []).map(it => { const P = x => /^socios\|/.test(it.key || "") ? protegerPF(x) : x, q = x => `“${esc(P(x))}”`;
          return `<div class="hi"><b>${esc(it.rotulo)}</b>: ${it.tipo === "incluido" ? (it.depois ? `incluído ${q(it.depois)}` : "incluído") : it.tipo === "excluido" ? (it.antes ? `excluído ${q(it.antes)}` : "excluído") : `de ${q(it.antes)} para ${q(it.depois)}`}</div>`; }).join("") || (r.n === 0 ? "Primeira Emissão" : "—")}</td></tr>`).join("")}
      </tbody></table></section>` : ""}

    </td></tr></tbody>
  </table>
  <script>window.onload = () => { window.focus(); window.print(); };<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) { toast("O navegador bloqueou a janela do PDF. Permita pop-ups para este arquivo e tente de novo."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
