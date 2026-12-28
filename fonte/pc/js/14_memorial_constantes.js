
/* ---------- 📐 Memorial descritivo (V1.00.41) ----------
   Um memorial por empreendimento em db.memoriais[etiqueta]; a 📚 biblioteca (acabamentos, marcas, textos padrão) em db.memBiblioteca, para todos.
   O memorial "geral" (construtora) é a fonte; dele saem o Caixa, o de Infraestrutura (Caixa) e o Comercial (Word e PDF).
   Só no app do PC; o celular só guarda estes dados ao sincronizar (mergeDb). */
const MD_DOCS = [["obra", "Construtora"], ["com", "Comercial"], ["cx", "Caixa"]];
const MD_ITENS = ["Piso", "Rodapé", "Parede", "Teto", "Esquadrias", "Esquadrias de madeira", "Esquadrias de alumínio e vidro", "Tampo", "Louças", "Metais",
  "Louças e metais", "Guarda-corpo", "Peitoril", "Mobiliário e equipamentos", "Equipamentos", "Outros", "Não entregue", "Observação"];
const MD_GRUPOS = ["ÁREAS PRIVATIVAS", "ÁREAS COMUNS [AMBIENTES INTERNOS]", "ÁREAS COMUNS [AMBIENTES EXTERNOS]"];
const MD_ABAS = [["dados", "1. Dados gerais"], ["amb", "2. Ambientes e acabamentos"], ["sis", "3. Capítulos técnicos"], ["pontos", "4. Pontos"],
  ["excl", "5. Exclusões e informações"], ["caixa", "6. Caixa"], ["infra", "7. Infraestrutura"]];
const MD_TEXTOS_PADRAO = {
  exclIntro: "A relação a seguir não esgota os itens que não serão fornecidos. Integram a entrega do empreendimento exclusivamente os materiais, equipamentos, acabamentos e serviços expressamente descritos neste memorial. Qualquer item não especificado, ainda que representado em imagens, plantas humanizadas, maquetes, perspectivas, decorados ou demais materiais publicitários, não fará parte da entrega.\nSem prejuízo dessa regra, destacam-se os seguintes itens que não serão fornecidos:",
  exclFecho: "Os itens acima são citados apenas a título de exemplo. Todo e qualquer item, material, equipamento ou serviço que não esteja expressamente descrito neste memorial como integrante da entrega considera-se excluído, não cabendo à Incorporadora a obrigação de fornecê-lo.",
  info: "a) Fica reservado o direito à Incorporadora de realizar alterações nas especificações estabelecidas neste memorial, desde que mantida a qualidade dos produtos e serviços, sempre que:\na.1) Encontrar dificuldade por ocasião da aquisição ou contratação dos produtos e serviços;\na.2) Houver possibilidade de aplicação de produtos e serviços resultantes de novos lançamentos ou inovações tecnológicas;\na.3) Precisar atender exigências dos poderes públicos, concessionárias de serviços públicos e normas técnicas; e,\na.4) Surgirem novas marcas ou produtos com qualidade equivalente ou superior.\nb) Não serão permitidas visitas dos proprietários à obra, a não ser em casos excepcionais, com autorização por escrito da Incorporadora e com hora marcada com a Construtora, sempre na presença do engenheiro da obra.\nb.1) Estas autorizações, em hipótese alguma, serão concedidas durante os 90 (noventa) dias anteriores à data da entrega da obra, pois os serviços de acabamento, pintura e limpeza poderiam ser prejudicados.\nc) Os acabamentos deste memorial prevalecem sobre quaisquer outras especificações adotadas, tais como memorial de incorporação, de prefeitura, NBR 12.721, projeto arquitetônico e de interiores.\nd) No desenvolvimento dos projetos complementares poderão ocorrer pequenas variações nas medidas internas dos cômodos, deslocando elementos estruturais (para mais ou para menos), que não excederão 5% (cinco por cento) em tais medidas, bem como na posição dos equipamentos, golas, vãos e janelas, para adaptação às necessidades dos projetos.\ne) A Incorporadora poderá, sempre que se tornar necessário, alterar o projeto de construção do imóvel, em razão de imposição de boas normas técnicas de execução da obra ou de determinação ou exigência dos poderes públicos ou de empresas concessionárias de serviços públicos.\nf) Os revestimentos e tampos de granito estão sujeitos a variações de tonalidade, cor e veios, características dos materiais provenientes da natureza.\ng) As imagens, plantas humanizadas e perspectivas do material de vendas são meramente ilustrativas. Mobiliário, eletrodomésticos e objetos de decoração representados nas plantas das unidades não fazem parte do contrato.",
  comIntro: "Os acabamentos constantes neste memorial consistem em materiais especificados pela Incorporadora e visam atender às necessidades dos usuários e às condições técnicas de instalação e construção. As áreas comuns serão entregues mobiliadas e decoradas, conforme projeto de decoração. Não será entregue o enxoval da área comum.",
  cidade: "Curitiba"
};
const MD_CAPS_PADRAO = ["ESTRUTURA", "ALVENARIA", "FACHADA", "ESQUADRIAS I VIDROS I FERRAGENS", "PISOS", "PAREDES", "LOUÇAS", "METAIS", "TAMPOS",
  "INSTALAÇÕES DE GÁS", "INSTALAÇÕES HIDROSSANITÁRIAS", "INSTALAÇÕES ELÉTRICAS, TELEFÔNICAS E DE LÓGICA", "EXAUSTÃO", "PREVENÇÃO DE INCÊNDIO",
  "IMPERMEABILIZAÇÃO", "EQUIPAMENTOS", "PAISAGISMO", "DECORAÇÃO", "EQUIPAMENTOS DAS ÁREAS COMUNS"];
const MD_PONTOS_COLS = ["Ambiente", "Ponto de luz (teto)", "Interruptor", "Tomada", "Antena", "Telefone / interfone"];
const MD_CAIXA_PADRAO = [
  ["1 INFRAESTRUTURA", [["FUNDAÇÃO", ["ITEM", "DESCRIÇÃO", "ESPECIFICAÇÃO"]]]],
  ["2 SUPRAESTRUTURA", [["ESTRUTURA CONVENCIONAL", ["ITEM", "DESCRIÇÃO", "ESPECIFICAÇÃO"]]]],
  ["3 VEDAÇÕES", [["ALVENARIA DE VEDAÇÃO", ["ITEM", "DESCRIÇÃO", "ESPECIFICAÇÃO"]]]],
  ["4 COBERTURAS / IMPERMEABILIZAÇÕES / TRATAMENTOS", [["COBERTURA", ["ITEM", "DESCRIÇÃO", "ESPECIFICAÇÃO"]], ["IMPERMEABILIZAÇÃO", ["ITEM", "LOCAL", "REQUISITO MÍNIMO", "COMPLEMENTO OU ALTERNATIVA COM DESCRIÇÃO E JUSTIFICATIVA"]], ["TRATAMENTOS", ["ITEM", "LOCAL", "TIPO", "DESCRIÇÃO"]]]],
  ["5 REVESTIMENTOS, ACABAMENTOS E PINTURA", ["revestimentos", "marcas"]],
  ["6 ESQUADRIAS E SEUS COMPLEMENTOS", [["PORTAS", ["AMBIENTE", "MATERIAL", "TIPO E MODELO", "DIMENSÃO", "MARCA"]], ["JANELAS E BASCULANTES", ["AMBIENTE", "MATERIAL", "TIPO E MODELO", "DIMENSÃO", "MARCA"]],
    ["FECHADURAS", ["ESQUADRIA", "TIPO E MODELO", "MARCA"]], ["BATENTES", ["ITEM", "AMBIENTE E LOCAL", "LARGURA EM RELAÇÃO À PAREDE", "MATERIAL / ACABAMENTO", "FIXAÇÃO", "TIPO DE GUARNIÇÃO / ACABAMENTO"]],
    ["VIDROS", ["ESQUADRIA", "ESPESSURA, MODELO E ASSENTAMENTO"]], ["OUTRAS ESQUADRIAS", ["AMBIENTE", "MATERIAL", "TIPO E MODELO", "DIMENSÃO", "MARCA"]]]],
  ["7 INSTALAÇÕES", ["pontos", ["INSTALAÇÕES HIDRÁULICAS – NÚMERO DE PONTOS", ["", "AMBIENTE", "ÁGUA QUENTE", "ÁGUA FRIA", "ESGOTO"]], ["LOUÇAS E METAIS", []], ["SISTEMAS ESPECÍFICOS", []]]],
  ["8 COMPLEMENTOS DO EMPREENDIMENTO", ["complementos"]]
];
const MD_AUTO_TXT = { revestimentos: "Tabela de revestimentos (piso, parede, teto, peitoril): montada sozinha a partir dos ambientes marcados para a Caixa.",
  marcas: "Tabela de marcas: montada sozinha a partir do cadastro 🏷 de marcas.", pontos: "Pontos elétricos: montados sozinhos a partir da aba 4. Pontos.",
  complementos: "Complementos: montados sozinhos a partir dos itens dos ambientes (mobiliário, louças, equipamentos…)." };

let mdSel = null, mdAba = "amb", mdAmb = null, mdImport = null, mdBibAba = "acab", mdBibFiltro = "", mdBibBusca = "", mdItem = null, mdVoltar = null;

function mdBib() {
  db.memBiblioteca = db.memBiblioteca || {};
  const b = db.memBiblioteca;
  b.acab = b.acab || {}; b.marcas = b.marcas || []; b.textos = b.textos || {};
  return b;
}
function mdTxtPadrao(k) { const t = ((db.memBiblioteca || {}).textos || {})[k]; return t != null ? t : MD_TEXTOS_PADRAO[k]; }
function mdInfraModelo() { const t = ((db.memBiblioteca || {}).textos || {}).infra; return JSON.parse(JSON.stringify(Array.isArray(t) ? t : MD_INFRA_PADRAO)); }
function mdNorm(t) { return norm(t).replace(/\s+/g, " ").replace(/[\s.;:,]+$/, "").trim(); }
function mdSolto(t) { return mdNorm(t).replace(/\b(sera|serao|entregue|entregues|em|com|de|do|da|dos|das|e\/ou|ou|e|o|a|os|as|na|no)\b/g, " ").replace(/[^a-z0-9]+/g, ""); }
function mdTitulo(t) {          // "ESCADAS DE EMERGÊNCIA" → "Escadas de emergência" (só se estiver todo em maiúsculas)
  t = String(t || "").trim();
  if (/[a-zà-ÿ]/.test(t)) return t;
  const l = t.toLocaleLowerCase("pt-BR");
  return l.charAt(0).toLocaleUpperCase("pt-BR") + l.slice(1);
}
function mdDocsOk(x, d) { return !x || !x.docs || x.docs[d] !== false; }
function mdTexto(it) { const a = it.lib && mdBib().acab[it.lib]; return a ? a.texto || "" : it.texto || ""; }
function mdCurto(it) { const a = it.lib && mdBib().acab[it.lib]; if (a) return String(a.curto || "").trim() || a.texto || ""; return String(it.curto || "").trim() || it.texto || ""; }
function mdNovoId() { return uid(); }
function mdPrivativo(a) { return /privativ/i.test(norm(a.grupo || "")); }

// o que o briefing já sabe (para não digitar de novo)
function mdAcharBriefing(k) {        // o 📒 briefing do empreendimento, mesmo com o nome escrito um pouco diferente
  const bs = db.briefings || {}; if (bs[k]) return bs[k];
  const ap = typeof apelidoDe === "function" ? apelidoDe(k) : ""; if (ap && bs[ap]) return bs[ap];   // 🔗 apelido (V1.00.45)
  const n = t => mdNorm(t).replace(/\b(residencial|condominio|edificio|empreendimento)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const alvo = n(k); if (!alvo) return null;
  const ks = Object.keys(bs);
  const igual = ks.find(x => n(x) === alvo) || ks.find(x => n(brCampo(bs[x], "Nome comercial")) === alvo);
  if (igual) return bs[igual];
  const contem = ks.filter(x => { const a = n(x), c = n(brCampo(bs[x], "Nome comercial")); return (a && (a.includes(alvo) || alvo.includes(a))) || (c && (c.includes(alvo) || alvo.includes(c))); });
  return contem.length === 1 ? bs[contem[0]] : null;
}
function mdDoBriefing(k) {
  const b = mdAcharBriefing(k), c = r => b ? String(brCampo(b, r) || "").trim() : "";
  return { nome: c("Nome comercial") || k, spe: c("Incorporadora (SPE)"), cnpj: c("CNPJ"), sede: c("Sede da incorporadora"), construtora: c("Construtora"),
    endereco: c("Endereço do terreno"), cep: c("CEP"), uso: c("Uso"), arq: c("Arquitetura"), int: c("Interiores"), pais: c("Paisagismo"),
    terreno: c("Área do terreno"), construida: c("Área construída"), torres: c("Torres"), pavimentos: c("Pavimentos"), unidades: c("Unidades residenciais"),
    vagas: c("Vagas"), elevadores: c("Elevadores"), comuns: b ? String((((b.secoes || []).find(s => s.id === "comuns") || {}).texto) || "").trim() : "" };
}
function mdCabDoBriefing(k) {
  const q = mdDoBriefing(k);
  return { incorp: [q.spe && `Incorporação: ${q.spe}${q.cnpj ? " – CNPJ " + q.cnpj : ""}`, q.construtora && `Construtora: ${q.construtora}`, q.sede && `Sede da incorporadora: ${q.sede}`].filter(Boolean).join("\n"),
    proj: [q.arq && `Arquitetônico: ${q.arq}`, q.pais && `Paisagismo: ${q.pais}`, q.int && `Interiores: ${q.int}`].filter(Boolean).join("\n") };
}
function mdDadosDoBriefing(k) {
  const q = mdDoBriefing(k);
  return [["Uso", q.uso], ["Endereço", [q.endereco, q.cep && "CEP " + q.cep].filter(Boolean).join(" – ")], ["Nº de torres", q.torres], ["Nº de unidades", q.unidades],
    ["Nº de vagas", q.vagas], ["Elevadores", q.elevadores], ["Pavimentos", q.pavimentos], ["Áreas comuns", q.comuns], ["Área construída", q.construida], ["Área do terreno", q.terreno]]
    .map(([r, v]) => ({ r, v: v || "" }));
}
function mdIdentDoBriefing(k) {
  const q = mdDoBriefing(k);
  return { proponente: q.spe, construtora: q.construtora, empreendimento: q.nome, endereco: [q.endereco, q.cep && "CEP: " + q.cep].filter(Boolean).join(" - "), cidade: "Curitiba - PR" };
}
function mdCaixaPadrao() {
  return MD_CAIXA_PADRAO.map(([titulo, bl]) => ({ titulo, blocos: bl.map(x => typeof x === "string" ? { id: uid(), tipo: "auto", qual: x }
    : { id: uid(), tipo: "tabela", titulo: x[0], colunas: x[1].slice(), linhas: x[1].length ? [x[1].map(() => "")] : [["", ""]] }) }));
}
function mdNovo(k) {
  const est = [{ id: uid(), tipo: "faixa", titulo: "DETALHAMENTO GERAL" }];
  MD_CAPS_PADRAO.forEach((t, i) => {
    if (i === 9) est.push({ id: uid(), tipo: "faixa", titulo: "INSTALAÇÕES DE GÁS, ELÉTRICA, HIDROSSANITÁRIA E PREVENÇÃO DE INCÊNDIO" });
    if (i === 16) est.push({ id: uid(), tipo: "faixa", titulo: "ÁREAS COMUNS" });
    est.push({ id: uid(), tipo: "cap", titulo: t, texto: i === 11 ? "## Pontos das instalações elétricas, telefônicas e de lógica\n### ÁREAS PRIVATIVAS\n[[PONTOS]]" : "", curto: "" });
    if (i === 8) { est.push({ id: uid(), tipo: "faixa", titulo: "ACABAMENTOS ÁREA PRIVATIVA E ÁREA COMUM" }); est.push({ id: uid(), tipo: "acab" }); }
  });
  est.push({ id: uid(), tipo: "faixa", titulo: "EXCLUSÕES" }, { id: uid(), tipo: "excl", titulo: "EXCLUSÕES ÁREAS PRIVATIVAS" }, { id: uid(), tipo: "info", titulo: "INFORMAÇÕES RELEVANTES" });
  return { criado: new Date().toISOString(), upd: new Date().toISOString(), rev: null, revisoes: [], revBase: null,
    cab: mdCabDoBriefing(k), dados: mdDadosDoBriefing(k), dadosNota: "", descricao: "",
    ambientes: [], estrutura: est, pontos: { colunas: MD_PONTOS_COLS.slice(), linhas: [["Sala", "", "", "", "", ""], ["Dormitórios (cada)", "", "", "", "", ""], ["Banheiros (cada)", "", "", "", "", ""], ["Cozinha / área de serviço", "", "", "", "", ""], ["Sacada", "", "", "", "", ""]] },
    excl: { intro: mdTxtPadrao("exclIntro"), listas: [{ grupo: "Apartamentos", itens: [] }, { grupo: "Áreas comuns", itens: [] }], fecho: mdTxtPadrao("exclFecho") },
    info: mdTxtPadrao("info"), caixa: { ident: mdIdentDoBriefing(k), secoes: mdCaixaPadrao() }, infra: mdInfraModelo() };
}
function mdGarantir(m) {         // memoriais antigos/importados: completa o que faltar
  m.ambientes = m.ambientes || []; m.estrutura = m.estrutura || []; m.revisoes = m.revisoes || [];
  m.pontos = m.pontos || { colunas: MD_PONTOS_COLS.slice(), linhas: [] };
  m.excl = m.excl || { intro: "", listas: [], fecho: "" }; m.excl.listas = m.excl.listas || [];
  m.caixa = m.caixa || { ident: {}, secoes: mdCaixaPadrao() }; m.caixa.ident = m.caixa.ident || {}; m.caixa.secoes = m.caixa.secoes || [];
  m.infra = m.infra || mdInfraModelo(); m.cab = m.cab || { incorp: "", proj: "" }; m.dados = m.dados || [];
  m.ambientes.forEach(a => { a.id = a.id || uid(); a.itens = a.itens || []; a.itens.forEach(it => { it.id = it.id || uid(); }); });
  m.estrutura.forEach(e => { e.id = e.id || uid(); });
  return m;
}
function mdSalvar(k, semRender) {
  const m = (db.memoriais || {})[k]; if (m) m.upd = new Date().toISOString();
  persist({ semDesfazer: true });
  if (!semRender) renderMd(); else mdAtualizarPct();
}
// onde um acabamento da biblioteca é usado
function mdUso(cod) {
  let amb = 0; const emp = new Set();
  Object.entries(db.memoriais || {}).forEach(([k, m]) => (m.ambientes || []).forEach(a => (a.itens || []).forEach(it => { if (it.lib === cod) { amb++; emp.add(k); } })));
  return { amb, emp: emp.size, lista: [...emp] };
}
function mdNovoCodigo(item, ocupados) {
  const pre = (norm(item).toUpperCase().replace(/[^A-Z ]/g, "").trim().split(/\s+/)[0] || "ITEM").slice(0, 6);
  let n = 1, c; do { c = `${pre}-${String(n).padStart(2, "0")}`; n++; } while (mdBib().acab[c] || (ocupados && ocupados.has(c)));
  return c;
}
// marcas: [[MARCAS:Categoria]] nos textos vira "Marca A ou Marca B ou Marca C"
function mdMarcasCat(nome) { return mdBib().marcas.find(c => mdNorm(c.cat) === mdNorm(nome)); }
function mdExpandir(t, m, k) {
  return String(t || "").replace(/\[\[MARCAS:([^\]]+)\]\]/g, (x, n) => { const c = mdMarcasCat(n); return c && c.marcas.length ? c.marcas.join(" ou ") : `[marcas de "${n}" não cadastradas]`; })
    .replace(/\[\[AREAS_COMUNS\]\]/g, () => m ? mdAreasComuns(m).map(n => "- " + n).join("\n") : "");
}
function mdAreasComuns(m) { return (m.ambientes || []).filter(a => !mdPrivativo(a)).map(a => (a.sub ? a.sub + " – " : "") + a.nome); }
// conteúdo que entra nos documentos (para saber se há alterações desde a última revisão)
function mdConteudo(m) {
  const amb = (m.ambientes || []).map(a => ({ g: a.grupo, s: a.sub, n: a.nome, d: a.docs, i: a.itens.map(it => [it.item, mdTexto(it), mdCurto(it), it.docs]) }));
  return JSON.stringify([m.cab, m.dados, m.dadosNota, m.descricao, amb, m.estrutura, m.pontos, m.excl, m.info, m.caixa, m.infra, mdBib().marcas]);
}
function mdMinuta(m) { return m.rev == null || m.revBase !== mdConteudo(m); }
function mdRevTxt(m) {
  if (m.rev == null) return "MINUTA — documento não emitido";
  const r = (m.revisoes || []).find(x => x.n === m.rev);
  return `Revisão ${rev2(m.rev)}${r ? " · " + fmtFull(r.data) : ""}${mdMinuta(m) ? " · com alterações (MINUTA)" : ""}`;
}
function mdAvisos(m) {
  const av = [], bib = mdBib();
  m.ambientes.forEach(a => {
    const nm = (a.sub ? a.sub + " · " : "") + a.nome;
    if (!a.itens.length) av.push({ amb: a.id, t: `"${nm}" está sem itens` });
    a.itens.forEach(it => {
      if (it.lib && !bib.acab[it.lib]) av.push({ amb: a.id, t: `"${nm}" · ${it.item}: o acabamento ${it.lib} não existe mais na biblioteca` });
      else if (!String(mdTexto(it)).trim()) av.push({ amb: a.id, t: `"${nm}" · ${it.item} está sem texto` });
    });
  });
  const todos = [...m.estrutura.map(e => e.texto || ""), ...m.estrutura.map(e => e.curto || "")].join("\n");
  [...new Set([...todos.matchAll(/\[\[MARCAS:([^\]]+)\]\]/g)].map(x => x[1]))].forEach(n => { const c = mdMarcasCat(n); if (!c || !c.marcas.length) av.push({ t: `Marcas "${n}" não cadastradas (📚 Biblioteca → 🏷 Marcas)` }); });
  const k = Object.keys(db.memoriais || {}).find(x => db.memoriais[x] === m);
  if (k && !mdAcharBriefing(k)) av.push({ t: `Não achei o 📒 briefing de "${k}": proponente, construtora e endereço não vêm sozinhos (preencha na aba 6. Caixa ou dê ao briefing o mesmo nome da etiqueta)` });
  const id = mdIdentFinal(m, k);
  if (!String(id.proponente || "").trim()) av.push({ t: "Caixa: falta o proponente (aba 6. Caixa)" });
  return av;
}

