/* ---------- + Nova atividade (qualquer data, com detalhes) ---------- */
let nfEdit = null;                       // atividade sendo editada (null = nova)
function openNova(dataSugerida, edit) {
  closeWait();
  const t = iso(today0());
  nfEdit = edit || null;
  document.getElementById("nfTit").value = "";
  document.getElementById("nfData").value = dataSugerida || t;
  const proj = view.filtro || "";
  document.getElementById("nfProj").innerHTML = `<option value="">— sem empreendimento —</option>` +
    allProjects().map(p => `<option value="${esc(p)}" ${p === proj ? "selected" : ""}>${esc(p)}</option>`).join("") +
    `<option value="__novo">+ Novo empreendimento…</option>`;
  ["nfNovo", "nfPrazo", "nfCheck", "nfObs"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("nfNovoWrap").hidden = true;
  document.getElementById("nfRep").value = "";
  document.getElementById("nfFoco").checked = false;
  document.getElementById("nfMarco").checked = false;
  document.getElementById("nfAviso").value = cfg().avisoMarco;
  document.getElementById("nfAnual").checked = false;
  document.getElementById("nfErr").textContent = "";
  document.getElementById("nfH").textContent = edit ? "✏️ Editar atividade" : "+ Nova atividade";
  document.getElementById("nfOk").textContent = edit ? "Salvar" : "OK";
  document.getElementById("nfMarco").disabled = false;
  const info = document.getElementById("nfInfo"); info.hidden = true; info.textContent = "";
  if (edit) preencherEdicao(edit, info);
  syncNova();
  document.getElementById("novaOv").hidden = false;
  document.getElementById("nfTit").focus();
}
function syncNova() {
  const d = document.getElementById("nfData").value;
  if (d) {
    const dt = new Date(d + "T00:00");
    document.getElementById("nfRepSem").textContent = `Toda semana (${["domingo","segunda","terça","quarta","quinta","sexta","sábado"][dt.getDay()]})`;
    document.getElementById("nfRepMes").textContent = `Todo mês (dia ${dt.getDate()})`;
  }
  const marco = document.getElementById("nfMarco").checked;
  const espera = !!(nfEdit && nfEdit.aguardando);
  ["nfPrazo", "nfRep", "nfFoco"].forEach(id => document.getElementById(id).disabled = marco || (espera && id === "nfRep"));
  document.getElementById("nfMarcoOpc").hidden = !marco;
}
document.getElementById("nfData").addEventListener("change", syncNova);
document.getElementById("nfMarco").addEventListener("change", syncNova);
document.getElementById("nfProj").addEventListener("change", e => {
  const novo = e.target.value === "__novo";
  document.getElementById("nfNovoWrap").hidden = !novo;
  if (novo) document.getElementById("nfNovo").focus();
});
document.getElementById("btnNova").onclick = () => openNova();
document.getElementById("nfCancel").onclick = () => { document.getElementById("novaOv").hidden = true; nfEdit = null; };
document.getElementById("novaOv").addEventListener("mousedown", e => { if (e.target.id === "novaOv") e.target.hidden = true; });
document.getElementById("novaOv").addEventListener("keydown", e => {
  if ((e.key === "Enter" && e.ctrlKey) || (e.key === "Enter" && e.target.id === "nfTit")) { e.preventDefault(); salvarNova(); }
});
document.getElementById("nfOk").onclick = salvarNova;

function preencherEdicao(a, info) {
  const $ = id => document.getElementById(id);
  $("nfTit").value = a.titulo || "";
  $("nfData").value = (a.tipo !== "marco" && !a.feita && a.dataOriginal) || a.data || iso(today0());
  const sel = $("nfProj");
  if (a.projeto && ![...sel.options].some(o => o.value === a.projeto))
    sel.insertAdjacentHTML("afterbegin", `<option value="${esc(a.projeto)}">${esc(a.projeto)}</option>`);
  sel.value = a.projeto || "";
  $("nfPrazo").value = a.prazo || "";
  $("nfCheck").value = (a.check || []).map(c => (c.ok ? "[x] " : "") + c.t).join("\n");
  $("nfObs").value = a.obs || "";
  $("nfFoco").checked = !!a.foco;
  $("nfMarco").checked = a.tipo === "marco";
  $("nfAviso").value = a.aviso != null ? a.aviso : cfg().avisoMarco;
  $("nfAnual").checked = !!a.anual;
  const r = (db.recorrencias || []).find(x => x.id === a.recorrencia);
  $("nfRep").value = r ? r.regra.tipo : "";
  const notas = [];
  if (a.aguardando || a.pedido) { $("nfMarco").disabled = true; notas.push("Atividade ligada a um pedido ⏳: não pode virar marco."); }
  if (a.anexos && a.anexos.length) notas.push(`Os ${a.anexos.length} anexo(s) continuam na atividade (para ver ou incluir, use o 📝).`);
  if (a.feita) notas.push("Esta atividade já está concluída.");
  if (notas.length) { info.textContent = notas.join(" "); info.hidden = false; }
  if (a.brVinc) {
    const d = vincDef(a.brVinc.v);
    info.insertAdjacentHTML("beforeend", `<div class="vc-info">📒 Vinculada ao briefing de <b>${esc(a.brVinc.k)}</b>: ${esc(d ? d.nome : a.brVinc.v)}. <button class="btn mini" id="nfDesv">Desvincular</button></div>`);
    info.hidden = false;
    document.getElementById("nfDesv").onclick = () => {
      const x = findTask(a.id); if (x) delete x.brVinc;
      const espera = db.atividades.find(y => y.origem === a.id && y.aguardando && !y.feita); if (espera) delete espera.brVinc;
      persist(); render(); document.getElementById("nfDesv").parentElement.remove(); toast("Vínculo com o briefing removido.");
    };
  }
}
function salvarEdicao(a, v) {
  const r = (db.recorrencias || []).find(x => x.id === a.recorrencia);
  const tirarRec = () => { if (r) db.recorrencias = db.recorrencias.filter(x => x !== r); delete a.recorrencia; };
  a.titulo = v.titulo;
  if (v.projeto) a.projeto = v.projeto; else delete a.projeto;
  if (v.obs) a.obs = v.obs; else delete a.obs;
  if (v.check.length) a.check = v.check; else delete a.check;
  if (v.marco) {
    a.tipo = "marco"; a.data = v.data; a.aviso = v.aviso;
    if (v.anual) a.anual = true; else delete a.anual;
    a.feita = false; ["dataOriginal", "concluidaEm", "prazo", "foco"].forEach(k => delete a[k]);
    tirarRec();
    return;
  }
  if (a.tipo === "marco") { delete a.tipo; delete a.aviso; delete a.anual; }
  const atual = (!a.feita && a.dataOriginal) || a.data;
  if (v.data !== atual) { a.data = v.data; delete a.dataOriginal; }
  if (v.prazo) a.prazo = v.prazo; else delete a.prazo;
  if (v.foco && !a.feita) a.foco = true; else delete a.foco;
  if (a.aguardando) return;                       // espera não repete
  if (!v.rep) { tirarRec(); return; }
  const dt = new Date(v.data + "T00:00");
  const regra = r && r.regra.tipo === v.rep ? r.regra
    : v.rep === "semanal" ? { tipo: "semanal", dias: [dt.getDay()] } : v.rep === "mensal" ? { tipo: "mensal", dia: dt.getDate() } : { tipo: "util" };
  const rr = r || { id: uid(), inicio: v.data, ultima: v.data };
  Object.assign(rr, { titulo: a.titulo, regra });
  if (a.projeto) rr.projeto = a.projeto; else delete rr.projeto;
  if (a.obs) rr.obs = a.obs; else delete rr.obs;
  if (!r) (db.recorrencias = db.recorrencias || []).push(rr);
  a.recorrencia = rr.id;
}
function salvarNova() {
  const err = m => { document.getElementById("nfErr").textContent = m; };
  const titulo = document.getElementById("nfTit").value.trim();
  const data = document.getElementById("nfData").value;
  if (!titulo) { err("Escreva o nome da atividade."); document.getElementById("nfTit").focus(); return; }
  if (!data) { err("Escolha a data em que a atividade será agendada."); return; }
  let projeto = document.getElementById("nfProj").value;
  if (projeto === "__novo") {
    const nome = document.getElementById("nfNovo").value.trim();
    if (!nome) { err("Escreva o nome do novo empreendimento."); document.getElementById("nfNovo").focus(); return; }
    projeto = allProjects().find(p => norm(p) === norm(nome)) || nome;
  }
  const marco = document.getElementById("nfMarco").checked;
  if (nfEdit) {
    const a = findTask(nfEdit.id);
    nfEdit = null;
    document.getElementById("novaOv").hidden = true;
    if (!a) { toast("A atividade não existe mais (foi excluída em outro aparelho?)."); return; }
    salvarEdicao(a, { titulo, data, projeto, marco,
      aviso: Math.max(0, Math.min(365, +document.getElementById("nfAviso").value || 0)),
      anual: document.getElementById("nfAnual").checked,
      obs: document.getElementById("nfObs").value.trim(),
      check: parseChecklist(document.getElementById("nfCheck").value),
      prazo: document.getElementById("nfPrazo").value,
      foco: document.getElementById("nfFoco").checked,
      rep: document.getElementById("nfRep").value });
    colorOf(projeto);
    rollover(); persist(); render();
    toast(marco ? "Alterações salvas — agora é um marco." : "Alterações salvas.");
    return;
  }
  const a = { id: uid(), titulo, data, feita: false, criadaEm: Date.now() };
  if (projeto) a.projeto = projeto;
  if (marco) {
    a.tipo = "marco";
    a.aviso = Math.max(0, Math.min(365, +document.getElementById("nfAviso").value || 0));
    if (document.getElementById("nfAnual").checked) a.anual = true;
  }
  const obs = document.getElementById("nfObs").value.trim(); if (obs) a.obs = obs;
  const ck = parseChecklist(document.getElementById("nfCheck").value); if (ck.length) a.check = ck;
  if (!marco) {
    const pz = document.getElementById("nfPrazo").value; if (pz) a.prazo = pz;
    if (document.getElementById("nfFoco").checked) a.foco = true;
    const rep = document.getElementById("nfRep").value;
    if (rep) {
      const dt = new Date(data + "T00:00");
      const regra = rep === "semanal" ? { tipo: "semanal", dias: [dt.getDay()] } : rep === "mensal" ? { tipo: "mensal", dia: dt.getDate() } : { tipo: "util" };
      const r = { id: uid(), titulo, regra, inicio: data, ultima: data };
      if (projeto) r.projeto = projeto;
      if (obs) r.obs = obs;
      (db.recorrencias = db.recorrencias || []).push(r);
      a.recorrencia = r.id;
    }
  }
  db.atividades.push(a);
  colorOf(projeto);
  document.getElementById("novaOv").hidden = true;
  rollover(); persist(); render();
  const visivel = !!document.querySelector(`.day[data-date="${a.data}"]`);
  const quando = a.data === iso(today0()) ? "hoje" : fmtFull(a.data);
  if (visivel && view.aba !== "rel") { flashDay(a.data); oferecerVinculo(a, `Atividade criada para ${quando}.`); }
  else if (!oferecerVinculo(a, `Atividade criada para ${quando}.`)) toast(`Atividade criada para ${quando}.`, "Mostrar no calendário", () => mostrarData(a.data));
}
// estende o calendário até a data e rola até ela
function mostrarData(key) {
  if (modo3()) { centro3 = key; view.aba = ""; saveView(); render(); flashDay(key); return; }
  const t0 = today0(), ini = addDays(t0, -t0.getDay());
  const semanas = Math.floor(daysBetween(iso(ini), key) / 7);
  if (semanas >= 0) view.depois = Math.max(view.depois, semanas + 1);
  else view.antes = Math.max(view.antes, -semanas);
  view.aba = ""; saveView(); render();
  flashDay(key);
}
function flashDay(key) {
  const el = document.querySelector(`.day[data-date="${key}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}

/* ---------- 📎 Anexos: arquivos numa pasta do Drive; o JSON guarda só o nome ---------- */
let anexosDir = null;
const axUrls = new Map();
idbGet("anexosDir").then(h => { if (h) anexosDir = h; }).catch(() => {});
async function pastaAnexos(interativo) {
  if (!anexosDir) anexosDir = await idbGet("anexosDir").catch(() => null);
  if (!anexosDir) return null;                 // a pasta só é escolhida por um clique direto (escolherPastaAnexos)
  if (await anexosDir.queryPermission({ mode: "readwrite" }) !== "granted") {
    if (!interativo) return null;
    try { if (await anexosDir.requestPermission({ mode: "readwrite" }) !== "granted") return null; } catch (e) { return null; }
  }
  apagarPendentes(anexosDir);
  return anexosDir;
}
// Precisa ser chamada DIRETO de um clique (o Chrome só abre a janela de pasta assim)
async function escolherPastaAnexos() {
  if (anexosDir) {
    if (await anexosDir.requestPermission({ mode: "readwrite" }) === "granted") { apagarPendentes(anexosDir); return anexosDir; }
  }
  anexosDir = await window.showDirectoryPicker({ id: "agenda-anexos", mode: "readwrite" });
  await idbSet("anexosDir", anexosDir); refreshAjInfo(); apagarPendentes(anexosDir);
  return anexosDir;
}
// arquivos que deviam ter sido apagados mas a pasta estava sem permissão: apaga na próxima vez que houver acesso
function pendApagar() { try { return JSON.parse(localStorage.getItem("agenda-anexos-apagar") || "[]"); } catch (e) { return []; } }
function setPendApagar(l) { try { localStorage.setItem("agenda-anexos-apagar", JSON.stringify(l)); } catch (e) {} }
async function apagarPendentes(dir) {
  const l = pendApagar(); if (!l.length) return;
  const resto = [];
  for (const arq of l) { try { await dir.removeEntry(arq); } catch (e) { if (e.name !== "NotFoundError") resto.push(arq); } }
  setPendApagar(resto);
}
function nomeLimpo(t) { return String(t).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim(); }
function extDe(blob, nome) {
  const m = /\.([a-z0-9]{2,5})$/i.exec(nome || "");
  if (m) return m[1].toLowerCase();
  return ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "application/pdf": "pdf" })[blob.type] || "bin";
}
async function salvarAnexo(a, blob, nomeOriginal) {
  const dir = await pastaAnexos(true);
  if (!dir) throw Object.assign(new Error("precisa escolher/autorizar a pasta de anexos"), { name: "PrecisaPasta" });
  const ext = extDe(blob, nomeOriginal);
  const baseNome = nomeLimpo(`${iso(today0())} ${a.projeto ? a.projeto + " - " : ""}${a.titulo}`).slice(0, 90);
  let nome = `${baseNome}.${ext}`, i = 2;
  for (;;) { try { await dir.getFileHandle(nome); nome = `${baseNome} (${i++}).${ext}`; } catch (e) { break; } }
  const fh = await dir.getFileHandle(nome, { create: true });
  const w = await fh.createWritable(); await w.write(blob); await w.close();
  const reg = { id: uid(), arq: nome, nome: nomeOriginal || nome, tipo: blob.type || "", tam: blob.size, em: new Date().toISOString() };
  if (ext === "msg") { try { const m = lerMsgOutlook(await blob.arrayBuffer()); if (m) reg.msg = m; } catch (e) { console.warn("msg", e); } }
  (a.anexos = a.anexos || []).push(reg);
  persist(); render();
}
async function urlAnexo(x, interativo) {
  if (axUrls.has(x.arq)) return axUrls.get(x.arq);
  const dir = await pastaAnexos(interativo);
  if (!dir) return null;
  try {
    const f = await (await dir.getFileHandle(x.arq)).getFile();
    const u = URL.createObjectURL(f); axUrls.set(x.arq, u); return u;
  } catch (e) { return "faltando"; }
}
async function apagarArquivoAnexo(x) {
  let feito = false;
  try { const dir = await pastaAnexos(true); if (dir) { await dir.removeEntry(x.arq); feito = true; } } catch (e) { if (e.name === "NotFoundError") feito = true; }
  if (!feito) setPendApagar([...new Set([...pendApagar(), x.arq])]);
  if (axUrls.has(x.arq)) { URL.revokeObjectURL(axUrls.get(x.arq)); axUrls.delete(x.arq); }
}
// V1.00.46: 📧 e-mail do Outlook (.msg): lê remetente, data e assunto do arquivo (formato "compound file" da Microsoft)
function ehMsg(x) { return /\.msg$/i.test(x.arq || "") || /\.msg$/i.test(x.nome || "") || /ms-outlook/i.test(x.tipo || ""); }
function lerMsgOutlook(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  if (buf.byteLength < 512 || v.getUint32(0, true) !== 0xE011CFD0 || v.getUint32(4, true) !== 0xE11AB1A1) return null;
  const ss = 1 << v.getUint16(30, true), mss = 1 << v.getUint16(32, true), corte = v.getUint32(56, true) || 4096;
  const off = n => (n + 1) * ss, FIM = 0xFFFFFFFA;
  // tabela FAT (setores listados no cabeçalho + cadeia DIFAT)
  const fatSet = [];
  for (let i = 0; i < 109; i++) { const n = v.getUint32(76 + i * 4, true); if (n < FIM) fatSet.push(n); }
  let dif = v.getUint32(68, true), guard = 0;
  while (dif < FIM && guard++ < 1000 && off(dif) + ss <= buf.byteLength) {
    for (let i = 0; i < ss / 4 - 1; i++) { const n = v.getUint32(off(dif) + i * 4, true); if (n < FIM) fatSet.push(n); }
    dif = v.getUint32(off(dif) + ss - 4, true);
  }
  const fat = []; fatSet.forEach(n => { for (let i = 0; i < ss / 4; i++) if (off(n) + i * 4 + 4 <= buf.byteLength) fat.push(v.getUint32(off(n) + i * 4, true)); });
  const cadeia = (ini, tab) => { const l = []; let n = ini; while (n < FIM && n < tab.length && l.length < 200000) { l.push(n); n = tab[n]; } return l; };
  const lerGrande = (ini, tam) => { const out = new Uint8Array(tam); let p = 0; for (const n of cadeia(ini, fat)) { const c = u8.subarray(off(n), off(n) + Math.min(ss, tam - p)); out.set(c, p); p += c.length; if (p >= tam) break; } return out; };
  // diretório
  const dirB = lerGrande(v.getUint32(48, true), cadeia(v.getUint32(48, true), fat).length * ss), dv = new DataView(dirB.buffer);
  const ents = [];
  for (let o = 0; o + 128 <= dirB.length; o += 128) {
    const nl = dv.getUint16(o + 64, true), nome = nl > 2 ? new TextDecoder("utf-16le").decode(dirB.subarray(o, o + nl - 2)) : "";
    ents.push({ nome, tipo: dirB[o + 66], esq: dv.getUint32(o + 68, true), dir: dv.getUint32(o + 72, true), filho: dv.getUint32(o + 76, true), ini: dv.getUint32(o + 116, true), tam: dv.getUint32(o + 120, true) });
  }
  const raiz = ents[0]; if (!raiz) return null;
  const miniFat = []; { const b = lerGrande(v.getUint32(60, true), v.getUint32(64, true) * ss), bv = new DataView(b.buffer); for (let i = 0; i + 4 <= b.length; i += 4) miniFat.push(bv.getUint32(i, true)); }
  const mini = lerGrande(raiz.ini, raiz.tam);
  const ler = e => { if (e.tam >= corte) return lerGrande(e.ini, e.tam); const out = new Uint8Array(e.tam); let p = 0; for (const n of cadeia(e.ini, miniFat)) { const c = mini.subarray(n * mss, n * mss + Math.min(mss, e.tam - p)); out.set(c, p); p += c.length; if (p >= e.tam) break; } return out; };
  // só as entradas do primeiro nível (o e-mail; anexos e destinatários ficam em pastas próprias)
  const topo = {}, pilha = [raiz.filho], vistos = new Set();
  while (pilha.length) { const i = pilha.pop(); if (i >= ents.length || vistos.has(i)) continue; vistos.add(i); const e = ents[i]; topo[e.nome] = e; pilha.push(e.esq, e.dir); }
  const txt = id => {
    const u = topo[`__substg1.0_${id}001F`], a = topo[`__substg1.0_${id}001E`];
    if (u) return new TextDecoder("utf-16le").decode(ler(u)).replace(/\0+$/, "").trim();
    if (a) return new TextDecoder("windows-1252").decode(ler(a)).replace(/\0+$/, "").trim();
    return "";
  };
  // data: propriedades de tamanho fixo (enviado em 0x0039; recebido em 0x0E06)
  let data = null; const pe = topo["__properties_version1.0"];
  if (pe) { const b = ler(pe), bv = new DataView(b.buffer); const ach = {};
    for (let o = 32; o + 16 <= b.length; o += 16) { const tag = bv.getUint32(o, true); if ((tag & 0xFFFF) === 0x0040) ach[tag >>> 16] = bv.getUint32(o + 8, true) + bv.getUint32(o + 12, true) * 4294967296; }
    const ft = ach[0x0039] || ach[0x0E06] || ach[0x3007];
    if (ft) { const d = new Date(ft / 10000 - 11644473600000); if (!isNaN(d)) data = d.toISOString(); } }
  const emails = [txt("5D01"), txt("0065"), txt("0C1F"), txt("5D02")].filter(e => /@/.test(e));
  const r = { assunto: txt("0037"), de: txt("0C1A") || txt("0042"), email: emails[0] || "", data };
  return r.assunto || r.de || r.email || r.data ? r : null;
}
function msgDataTxt(quando) { if (!quando) return ""; const d = new Date(quando); return isNaN(d) ? "" : `${fmtFull(iso(d))} ${hm(d)}`; }
function baixarAnexo(x, u) { const l = document.createElement("a"); l.href = u; l.download = /\.msg$/i.test(x.nome || "") ? x.nome : (x.nome || x.arq).replace(/\.[^.]*$/, "") + ".msg"; document.body.appendChild(l); l.click(); l.remove(); }
function ehImagem(x) { return /^image\//.test(x.tipo) || /\.(png|jpe?g|webp|gif)$/i.test(x.arq); }

function msgCardHtml(x, i) {
  const m = x.msg || {};
  return `<div class="anx-t anx-mail" data-i="${i}" title="Clique para baixar o e-mail e abrir no Outlook\n${esc(x.nome)}"><span class="doc">✉️</span><span class="mi">
    <b class="ms">${esc(m.assunto || x.nome.replace(/\.msg$/i, ""))}</b>
    ${m.de || m.email ? `<span class="md">De: ${esc(m.de || m.email)}${m.de && m.email ? ` &lt;${esc(m.email)}&gt;` : ""}</span>` : ""}
    ${m.data ? `<span class="mt">${esc(msgDataTxt(m.data))}</span>` : ""}<span class="mo">⬇ abrir no Outlook</span></span><button class="x" data-del="${i}" title="Excluir anexo">×</button></div>`;
}
function ligarAnexos(box, a) {
  const grid = box.querySelector("#axGrid"), msg = box.querySelector("#axMsg"), drop = box.querySelector("#axDrop");
  const ref = () => findTask(a.id) || a;
  const desenhar = async (interativo) => {
    const l = ref().anexos || [];
    box.querySelector("#axN").textContent = l.length ? `(${l.length})` : "";
    grid.innerHTML = l.map((x, i) => ehMsg(x) ? msgCardHtml(x, i) : `<div class="anx-t" data-i="${i}" title="${esc(x.nome)}">${ehImagem(x) ? `<img alt="">` :
      `<span><span class="doc">${/pdf/i.test(x.tipo + x.arq) ? "📄" : "📎"}</span><span class="nm">${esc(x.nome)}</span></span>`}<button class="x" data-del="${i}" title="Excluir anexo">×</button></div>`).join("");
    let faltam = 0, semPerm = false, mudou = false;
    for (const [i, x] of l.entries()) {
      if (ehMsg(x) && !x.msg && !x.msgLido) {   // .msg anexado antes da V1.00.46: lê agora (uma vez só)
        const u = await urlAnexo(x, interativo);
        if (u && u !== "faltando") { try { const m = lerMsgOutlook(await (await fetch(u)).arrayBuffer()); if (m) x.msg = m; else x.msgLido = 1; mudou = true; } catch (e) { x.msgLido = 1; }
          const c = grid.querySelector(`[data-i="${i}"]`); if (c) c.outerHTML = msgCardHtml(x, i); }
        else if (u === null) semPerm = true;
      }
      if (!ehImagem(x)) continue;
      const u = await urlAnexo(x, interativo);
      const img = grid.querySelector(`[data-i="${i}"] img`);
      if (u === null) semPerm = true;
      else if (u === "faltando") { faltam++; if (img) img.replaceWith(Object.assign(document.createElement("span"), { textContent: "não encontrado" })); }
      else if (img) img.src = u;
    }
    if (mudou) persist();
    msg.innerHTML = semPerm ? `<button class="btn" id="axAuth">Mostrar os anexos (autorizar a pasta)</button>` :
      faltam ? `${faltam} arquivo(s) não encontrado(s) na pasta — podem ter sido apagados ou ainda estar sincronizando.` : "";
    const au = msg.querySelector("#axAuth"); if (au) au.onclick = () => escolherPastaAnexos().then(() => desenhar(false), () => {});
  };
  const anexar = async (files) => {
    files = [...files].filter(Boolean); if (!files.length) return;
    msg.textContent = "Salvando…"; msg.title = "";
    try {
      for (const f of files) await salvarAnexo(ref(), f, f.name && f.name !== "image.png" ? f.name : `print ${new Date().toLocaleString("pt-BR").replace(/[/:]/g, "-")}.png`);
      await desenhar(true);
      if (!msg.textContent) msg.textContent = `✓ ${files.length} anexo(s) salvo(s) na pasta.`;
    } catch (e) {
      console.error(e);
      if (e.name === "AbortError") { msg.textContent = ""; return; }
      if (e.name === "PrecisaPasta") {
        msg.innerHTML = anexosDir
          ? `Para salvar, autorize a pasta de anexos (o Chrome pede isso de vez em quando). <button class="btn" id="axDir">Autorizar a pasta de anexos</button>`
          : `Primeiro, escolha a pasta onde os anexos vão ficar. Sugestão: crie uma pasta <b>Atividades - anexos</b> ao lado do atividades.json, no Google Drive. <button class="btn" id="axDir">📁 Escolher a pasta de anexos</button>`;
        msg.querySelector("#axDir").onclick = () => escolherPastaAnexos().then(() => anexar(files), err => { if (err.name !== "AbortError") msg.textContent = "Não consegui abrir a pasta: " + err.message; });
        return;
      }
      msg.innerHTML = `<b>Não consegui salvar o anexo.</b><br>Vá em <b>Ajustes</b>, procure por <b>Pasta de anexos</b>, clique em <b>Escolher</b> e siga os passos que o navegador indicar. Depois tente novamente.<br>
        <span style="display:inline-block;margin-top:6px"><button class="btn" id="axTrocar">📁 Escolher a pasta de anexos agora</button> <button class="btn" id="axRetry">Tentar de novo</button></span>`;
      msg.title = "Detalhe técnico: " + (e.message || e.name || "");
      msg.querySelector("#axRetry").onclick = () => anexar(files);
      msg.querySelector("#axTrocar").onclick = () => trocarPastaAnexos().then(ok => { if (ok) anexar(files); });
    }
  };
  box._anexar = anexar;
  grid.onclick = e => {
    const d = e.target.closest("[data-del]");
    if (d) {
      const x = (ref().anexos || [])[+d.dataset.del];
      if (x && confirm(`Excluir o anexo "${x.nome}"?\n\nO arquivo também será apagado da pasta de anexos.`)) {
        apagarArquivoAnexo(x); ref().anexos = ref().anexos.filter(y => y !== x); if (!ref().anexos.length) delete ref().anexos;
        persist(); render(); desenhar(false);
      }
      return;
    }
    const t = e.target.closest(".anx-t"); if (t) abrirVisualizador(ref(), +t.dataset.i);
  };
  box.querySelector("#axPick").onclick = () => box.querySelector("#axFile").click();
  box.querySelector("#axFile").onchange = e => { anexar(e.target.files); e.target.value = ""; };
  box.addEventListener("dragover", e => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); box.classList.add("over"); } });
  box.addEventListener("dragleave", e => { if (!box.contains(e.relatedTarget)) box.classList.remove("over"); });
  box.addEventListener("drop", e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); box.classList.remove("over"); anexar(e.dataTransfer.files); });
  desenhar(false);
}
// Ctrl+V com a janela 📝 aberta: se a área de transferência tiver imagem/arquivo, vira anexo
document.addEventListener("paste", e => {
  if (!pop || !pop.classList.contains("det-pop") || !pop._anexar) return;
  const files = [...(e.clipboardData || {}).items || []].filter(i => i.kind === "file").map(i => i.getAsFile());
  if (!files.length) return;               // texto normal: cola no campo, como sempre
  e.preventDefault();
  pop._anexar(files);
});

// visualizador (tela cheia)
async function abrirVisualizador(a, i) {
  const l = a.anexos || []; if (!l.length) return;
  i = (i + l.length) % l.length;
  const x = l[i], ov = document.getElementById("lbOv"), body = document.getElementById("lbBody");
  const u = await urlAnexo(x, true);
  if (!u || u === "faltando") { alert(`O arquivo "${x.arq}" não foi encontrado na pasta de anexos.`); return; }
  if (ehMsg(x)) { baixarAnexo(x, u); return; }      // V1.00.46: .msg é baixado e abre no Outlook (antes abria símbolos no navegador)
  if (!ehImagem(x)) { window.open(u, "_blank"); return; }
  body.innerHTML = `<img src="${u}" alt="">
    <div class="bar2">${l.length > 1 ? `<button class="btn" id="lbPrev">‹</button>` : ""}<span>${esc(x.nome)}${l.length > 1 ? ` · imagem ${i + 1} de ${l.length} desta atividade` : ""}</span>${l.length > 1 ? `<button class="btn" id="lbNext">›</button>` : ""}
      <button class="btn" id="lbTab">Abrir em nova aba</button><button class="btn" id="lbClose">Fechar (Esc)</button></div>`;
  ov.hidden = false;
  ov._nav = d => abrirVisualizador(a, i + d);
  body.querySelector("#lbClose").onclick = () => { ov.hidden = true; };
  body.querySelector("#lbTab").onclick = () => window.open(u, "_blank");
  if (l.length > 1) { body.querySelector("#lbPrev").onclick = () => ov._nav(-1); body.querySelector("#lbNext").onclick = () => ov._nav(1); }
}
document.getElementById("lbOv").addEventListener("mousedown", e => { if (e.target.id === "lbOv") e.target.hidden = true; });
document.addEventListener("keydown", e => {
  const ov = document.getElementById("lbOv"); if (ov.hidden) return;
  if (e.key === "ArrowLeft" && ov._nav) ov._nav(-1);
  if (e.key === "ArrowRight" && ov._nav) ov._nav(1);
});
async function trocarPastaAnexos() {        // escolhe a pasta de anexos do zero (ex.: a pasta mudou de lugar ou de nome)
  try {
    anexosDir = await window.showDirectoryPicker({ id: "agenda-anexos", mode: "readwrite" });
    await idbSet("anexosDir", anexosDir); refreshAjInfo(); apagarPendentes(anexosDir);
    return true;
  } catch (e) { return false; }
}
document.getElementById("cfAxBtn").onclick = () => trocarPastaAnexos();

/* ---------- 🕓 Histórico da atividade ("quando foi?") ---------- */
const DIA_SEM = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
function hm(d) { return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
// "qua. 03/12/2026 às 14:32" (com hora quando existe)
function quandoTxt(v, comHora = true) {
  if (!v) return "";
  if (typeof v === "number" || String(v).includes("T")) { const d = new Date(v); return `${DIA_SEM[d.getDay()]} ${fmtFull(iso(d))}${comHora ? " às " + hm(d) : ""}`; }
  const d = new Date(v + "T00:00"); return `${DIA_SEM[d.getDay()]} ${fmtFull(v)}`;
}
function diaDe(v) { return typeof v === "number" || String(v).includes("T") ? iso(new Date(v)) : v; }
function haTxt(v) {
  const n = daysBetween(diaDe(v), iso(today0()));
  return n === 0 ? "hoje" : n === 1 ? "ontem" : n === -1 ? "amanhã" : n > 0 ? `há ${n} dias` : `daqui a ${-n} dias`;
}
function quandoConcluiu(a) { return a.concluidaEm || doneDate(a); }
function historico(a) {
  const ev = [], add = (v, txt) => { if (v) ev.push({ v, k: typeof v === "number" ? new Date(v).toISOString() : String(v), txt }); };
  if (a.criadaEm) add(a.criadaEm, "Criada");
  const ini = startDate(a);
  if (ini && a.tipo !== "marco" && (!a.criadaEm || ini !== iso(new Date(a.criadaEm)))) add(ini, "Agendada para");
  if (a.tipo === "marco") add(a.data, "⚑ Data do marco");
  if (a.origem && a.aguardando) add(a.aguardando.desde, `Pedido feito${a.aguardando.quem ? " a " + a.aguardando.quem : ""}`);
  if (a.pedido) {
    add(a.feita ? quandoConcluiu(a) : null, `Pedido feito${a.pedido.quem ? " a " + a.pedido.quem : ""}`);
    const k = a.pedido.espera && findTask(a.pedido.espera);
    if (k && k.feita) add(quandoConcluiu(k), "Resposta recebida");
    else if (a.pedido.ate) add(a.pedido.ate, "Resposta prevista até");
  }
  if (a.prazo) add(a.prazo, "⏰ Prazo final");
  if (a.feita && !a.pedido) add(quandoConcluiu(a), a.aguardando ? "✓ Resposta recebida — concluída" : "✓ Concluída");
  return ev.sort((x, y) => x.k.localeCompare(y.k));
}
function historicoHtml(a) {
  const l = historico(a);
  return l.length ? l.map(e => `<div>${esc(e.txt)}: <b>${esc(quandoTxt(e.v))}</b></div>`).join("") : `<div>Sem registros.</div>`;
}

/* ---------- 🔎 Busca rápida: "quando terminei tal atividade?" ---------- */
let bsSel = 0, bsRes = [];
function statusBusca(a) {
  const pj = a.projeto ? a.projeto + " – " : "";
  if (a.tipo === "marco") return { cls: "marco", txt: `⚑ Marco em ${quandoTxt(a.data)} (${haTxt(a.data)})`, frase: `${pj}${a.titulo}: marco em ${quandoTxt(a.data)}.` };
  if (a.feita) {
    const q = quandoConcluiu(a), qt = quandoTxt(q);
    if (a.origem && a.aguardando) {
      const quem = a.aguardando.quem ? ` (${a.aguardando.quem})` : "";
      return { cls: "done", txt: `✓ Resposta${quem} recebida em ${qt} (${haTxt(q)})`, frase: `A resposta${quem} sobre "${pj}${a.titulo}" chegou em ${qt}.` };
    }
    if (a.pedido) {
      const quem = a.pedido.quem ? ` a ${a.pedido.quem}` : "";
      return { cls: "done", txt: `✓ Pedido feito${quem} em ${qt} (${haTxt(q)})`, frase: `Fiz o pedido "${pj}${a.titulo}"${quem} em ${qt}.` };
    }
    return { cls: "done", txt: `✓ Concluída em ${qt} (${haTxt(q)})`, frase: `Concluí "${pj}${a.titulo}" em ${qt}.` };
  }
  if (a.aguardando) {
    const quem = a.aguardando.quem ? ` ${a.aguardando.quem}` : " resposta";
    return { cls: "wait", txt: `⏳ Aguardando${quem} desde ${quandoTxt(a.aguardando.desde)} (${haTxt(a.aguardando.desde)})`,
             frase: `"${pj}${a.titulo}": pedido feito em ${quandoTxt(a.aguardando.desde)}, aguardando${quem}.` };
  }
  const ini = startDate(a);
  if (ini > iso(today0())) return { cls: "pend", txt: `○ Programada para ${quandoTxt(ini)} (${haTxt(ini)})`, frase: `"${pj}${a.titulo}" está programada para ${quandoTxt(ini)}.` };
  return { cls: "pend", txt: `○ Pendente desde ${quandoTxt(ini)} (${haTxt(ini)})`, frase: `"${pj}${a.titulo}" está pendente desde ${quandoTxt(ini)}.` };
}
function buscaRapida(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hay = a => norm([a.titulo, a.projeto, a.obs, (a.check || []).map(c => c.t).join(" "), (a.anexos || []).map(x => x.nome).join(" "),
                         a.pedido && a.pedido.quem, a.aguardando && a.aguardando.quem].filter(Boolean).join(" "));
  const ref = a => a.feita ? String(quandoConcluiu(a)) : a.tipo === "marco" ? a.data : startDate(a);
  const l = words.length ? db.atividades.filter(a => { const h = hay(a); return words.every(w => h.includes(w)); })
                         : db.atividades.filter(a => a.feita && a.tipo !== "marco");
  // pendentes primeiro; depois o que foi concluído mais recentemente
  l.sort((x, y) => (!!x.feita - !!y.feita) || ref(y).localeCompare(ref(x)));
  return { lista: words.length ? l : l.sort((x, y) => ref(y).localeCompare(ref(x))).slice(0, 20), words };
}
function marcar(txt, words) {
  let h = esc(txt);
  if (!words.length) return h;
  const n = norm(txt); const marks = new Array(txt.length).fill(false);
  words.forEach(w => { let i = n.indexOf(w); while (i >= 0) { for (let j = i; j < i + w.length; j++) marks[j] = true; i = n.indexOf(w, i + 1); } });
  let out = "", on = false;
  [...txt].forEach((c, i) => { if (marks[i] && !on) { out += "<mark>"; on = true; } if (!marks[i] && on) { out += "</mark>"; on = false; } out += esc(c); });
  return out + (on ? "</mark>" : "");
}
function renderBusca() {
  const q = document.getElementById("bsQ").value;
  const { lista, words } = buscaRapida(q);
  bsRes = lista.slice(0, 80); bsSel = Math.min(bsSel, Math.max(0, bsRes.length - 1));
  document.getElementById("bsInfo").textContent = !words.length ? "Concluídas mais recentemente (digite para buscar em todas as atividades):"
    : lista.length ? `${lista.length} atividade(s) encontrada(s)${lista.length > 80 ? " — mostrando as 80 primeiras" : ""}.` : "Nada encontrado. Tente outra palavra.";
  document.getElementById("bsList").innerHTML = bsRes.map((a, i) => {
    const s = statusBusca(a);
    const h = historico(a).filter(e => /^(Pedido|Resposta recebida$|⏰)/.test(e.txt)).map(e => `${e.txt.replace(/^[⚑⏰✓] /, "")} ${quandoTxt(e.v, false).replace(/^\S+ /, "")}`).join(" · ");
    return `<li data-i="${i}" class="${i === bsSel ? "sel" : ""}">
      <div class="bs-main"><div class="bs-t">${a.projeto ? `<span class="proj" style="--c:${colorOf(a.projeto)}">${marcar(a.projeto, words)}</span>` : ""}${a.anexos && a.anexos.length ? "📎 " : ""}${marcar(a.titulo, words)}</div>
        <div class="bs-q ${s.cls}">${esc(s.txt)}</div>${h ? `<div class="bs-h">${esc(h)}</div>` : ""}</div>
      <div class="bs-acts"><button class="btn" data-act="copy" title="Copiar uma frase pronta para colar no WhatsApp ou e-mail">📋 Copiar frase</button>
        <button class="btn" data-act="cal" title="Mostrar no calendário">📅 Ver no dia</button>
        <button class="btn" data-act="edit" title="Editar">✏️</button></div></li>`;
  }).join("");
}
function abrirBusca() {
  closeWait();
  document.getElementById("bsOv").hidden = false;
  const q = document.getElementById("bsQ"); q.select(); q.focus();
  bsSel = 0; renderBusca();
}
function mostrarNoCalendario(a) {
  document.getElementById("bsOv").hidden = true;
  const key = a.feita ? doneDate(a) : a.data;
  if (view.filtro && a.projeto !== view.filtro) view.filtro = "";
  view.aba = "";
  mostrarData(key);
  setTimeout(() => {
    const el = document.querySelector(`.day[data-date="${key}"] .item[data-id="${a.id}"]`);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash-item"); }
  }, 60);
}
function acaoBusca(i, act) {
  const a = bsRes[i]; if (!a) return;
  if (act === "copy") { const f = statusBusca(a).frase; copyText(f); toast("Copiado: " + f); }
  else if (act === "edit") { document.getElementById("bsOv").hidden = true; openNova(null, a); }
  else mostrarNoCalendario(a);
}
document.getElementById("buscaBtn").onclick = abrirBusca;
document.getElementById("bsClose").onclick = () => { document.getElementById("bsOv").hidden = true; };
document.getElementById("bsOv").addEventListener("mousedown", e => { if (e.target.id === "bsOv") e.target.hidden = true; });
document.getElementById("bsQ").addEventListener("input", () => { bsSel = 0; renderBusca(); });
document.getElementById("bsQ").addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault(); bsSel = Math.max(0, Math.min(bsRes.length - 1, bsSel + (e.key === "ArrowDown" ? 1 : -1))); renderBusca();
    const el = document.querySelector("#bsList li.sel"); if (el) el.scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter") { e.preventDefault(); acaoBusca(bsSel, "cal"); }
});
document.getElementById("bsList").addEventListener("click", e => {
  const li = e.target.closest("li[data-i]"); if (!li) return;
  const b = e.target.closest("[data-act]");
  acaoBusca(+li.dataset.i, b ? b.dataset.act : "cal");
});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "f" && document.getElementById("brOv").hidden && !(pop && pop.classList.contains("det-modal"))) { e.preventDefault(); abrirBusca(); }
});

