<script>
/* =====================================================================
   1. ARQUIVO JSON (File System Access API — Chrome / Edge)
   ===================================================================== */
const APP_VERSAO = "V1.00.51";     // versão do aplicativo do computador
const FILE_NAME = "atividades.json";
const CACHE_KEY = "agenda-atividades-v1";
const VIEW_KEY = "agenda-atividades-view";
let fileHandle = null;
let fileLastModified = 0;
let db = { versao: 1, atividades: [] };
let writeChain = Promise.resolve();

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("agenda-atividades", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const d = await idb();
  return new Promise(res => { const q = d.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
}
async function idbSet(k, v) {
  const d = await idb();
  return new Promise(res => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = res; t.onerror = res; });
}

function setStatus(kind, text) {
  const st = document.getElementById("status");
  st.className = "status " + kind;
  st.title = text;
  const curto = kind === "ok" ? (text.match(/\d{2}:\d{2}/) ? "Salvo " + text.match(/\d{2}:\d{2}/)[0] : "Conectado")
              : kind === "saving" ? "Salvando…" : kind === "err" ? "⚠ Erro ao salvar" : text;
  document.getElementById("statusText").textContent = curto;
}
function hhmm() { const d = new Date(); return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; }

// junta duas edições do mesmo briefing: cada campo/tabela/texto vem de quem mexeu nele (se os dois mexeram no mesmo, vale o deste aparelho)
function mergeBriefing(b, l, r) {
  const J = x => JSON.stringify(x === undefined ? null : x), tres = (bv, lv, rv) => J(lv) !== J(bv) ? lv : rv;
  const out = {};
  new Set([...Object.keys(r), ...Object.keys(l)]).forEach(k => { if (k !== "secoes" && k !== "revisoes" && k !== "revCampo") { const v = tres(b[k], l[k], r[k]); if (v !== undefined) out[k] = v; } });
  const revs = new Map(); [...(r.revisoes || []), ...(l.revisoes || [])].forEach(x => revs.set(x.n, x));
  if (revs.size) out.revisoes = [...revs.values()].sort((x, y) => x.n - y.n);
  const rc = { ...(r.revCampo || {}) }; Object.entries(l.revCampo || {}).forEach(([k, n]) => { rc[k] = Math.max(rc[k] || 0, n); });
  if (Object.keys(rc).length) out.revCampo = rc;
  if (out.rev != null || l.rev != null || r.rev != null) out.rev = Math.max(l.rev ?? -1, r.rev ?? -1) < 0 ? undefined : Math.max(l.rev ?? -1, r.rev ?? -1);
  if (out.rev === undefined) delete out.rev;
  const bs = new Map((b.secoes || []).map(x => [x.id, x])), rs = new Map((r.secoes || []).map(x => [x.id, x]));
  out.secoes = (l.secoes || []).map(ls => {
    const bsx = bs.get(ls.id), rsx = rs.get(ls.id);
    if (!rsx || rsx.tipo !== ls.tipo) return ls;
    if (ls.tipo === "campos") {
      const bc = new Map(((bsx && bsx.campos) || []).map(c => [c.id, c.v])), rc2 = new Map(rsx.campos.map(c => [c.id, c.v]));
      return { ...ls, campos: ls.campos.map(c => rc2.has(c.id) ? { ...c, v: tres(bc.get(c.id), c.v, rc2.get(c.id)) } : c) };
    }
    if (ls.tipo === "tabela") return J(ls.cids) === J(rsx.cids) ? { ...ls, linhas: tres(bsx && bsx.linhas, ls.linhas, rsx.linhas) } : ls;
    return { ...ls, texto: tres(bsx && bsx.texto, ls.texto, rsx.texto) };
  });
  (r.secoes || []).forEach(x => { if (!out.secoes.some(y => y.id === x.id)) out.secoes.push(x); });   // seção criada no outro aparelho
  return out;
}
function blocosLista() {
  return Object.entries(db.blocos || {}).map(([id, b]) => ({ id, ...b })).sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || norm(a.titulo || "").localeCompare(norm(b.titulo || "")));
}
function normalizeDb(obj) {
  if (obj && Array.isArray(obj.atividades)) return { versao: 1, ...obj };
  if (Array.isArray(obj)) return { versao: 1, atividades: obj };
  return { versao: 1, atividades: [] };
}
/* ---------- Mesclagem: junta alterações feitas em outro aparelho (celular) ----------
   base = como o arquivo estava na última sincronização; local = o que está aqui; remoto = o arquivo agora.
   Para cada atividade: se mudou aqui, vale a versão daqui; senão, vale a do arquivo (inclusive exclusões). */
function mergeDb(base, local, remoto) {
  base = base || { atividades: [] };
  const J = x => JSON.stringify(x === undefined ? null : x);
  const porId = (lista, b, l, r) => {
    const mb = new Map((b || []).map(x => [x.id, x])), ml = new Map((l || []).map(x => [x.id, x])), mr = new Map((r || []).map(x => [x.id, x]));
    const ids = [...new Set([...(r || []).map(x => x.id), ...(l || []).map(x => x.id)])];
    const out = [];
    ids.forEach(id => {
      const vb = mb.get(id), vl = ml.get(id), vr = mr.get(id);
      const mudouAqui = J(vl) !== J(vb);
      const v = mudouAqui ? vl : vr;
      if (v) out.push(v);
    });
    return out;
  };
  const porChave = (b, l, r) => {
    b = b || {}; l = l || {}; r = r || {};
    const out = {};
    new Set([...Object.keys(r), ...Object.keys(l)]).forEach(k => {
      const v = J(l[k]) !== J(b[k]) ? l[k] : r[k];
      if (v !== undefined) out[k] = v;
    });
    return out;
  };
  const m = { ...remoto };
  m.atividades = porId("atividades", base.atividades, local.atividades, remoto.atividades);
  m.recorrencias = porId("recorrencias", base.recorrencias, local.recorrencias, remoto.recorrencias);
  m.cores = porChave(base.cores, local.cores, remoto.cores);
  m.config = J(local.config) !== J(base.config) ? local.config : remoto.config;
  { const b0 = base.briefings || {}, l0 = local.briefings || {}, r0 = remoto.briefings || {}, out = {};
    new Set([...Object.keys(r0), ...Object.keys(l0)]).forEach(k => {
      const vb = J(b0[k]), vl = J(l0[k]), vr = J(r0[k]); let v;
      if (vl === vb) v = r0[k];
      else if (vr === vb || vr === vl) v = l0[k];
      else if (!l0[k] || !r0[k]) v = l0[k] || r0[k];
      else v = mergeBriefing(b0[k] || {}, l0[k], r0[k]);       // os dois aparelhos mexeram: junta campo a campo
      if (v) out[k] = v;
    });
    m.briefings = out; }
  m.contratos = porChave(base.contratos, local.contratos, remoto.contratos);
  if (local.socios || remoto.socios) m.socios = porChave(base.socios, local.socios, remoto.socios);    // 👥 cadastro de sócios (V1.00.40): sócio a sócio
  if (local.memoriais || remoto.memoriais) m.memoriais = porChave(base.memoriais, local.memoriais, remoto.memoriais);    // 📐 memorial descritivo (V1.00.41): um por empreendimento
  if (m.memoriais && !Object.keys(m.memoriais).length) delete m.memoriais;
  if (local.memBiblioteca || remoto.memBiblioteca) m.memBiblioteca = J(local.memBiblioteca) !== J(base.memBiblioteca) ? local.memBiblioteca : remoto.memBiblioteca;   // 📚 biblioteca do memorial (todos os empreendimentos)
  if (!m.memBiblioteca) delete m.memBiblioteca;
  if (local.kpi || remoto.kpi) {      // 📊 KPI (V1.00.48): empreendimento a empreendimento, cidade a cidade
    const kb = base.kpi || {}, kl = local.kpi || {}, kr = remoto.kpi || {};
    m.kpi = { ...kr, emp: porChave(kb.emp, kl.emp, kr.emp), metas: porChave(kb.metas, kl.metas, kr.metas) };
    const cd = J(kl.cefDias) !== J(kb.cefDias) ? kl.cefDias : kr.cefDias; if (cd) m.kpi.cefDias = cd; else delete m.kpi.cefDias;
  }
  m.avulsos = porChave(base.avulsos, local.avulsos, remoto.avulsos);
  if (!Object.keys(m.avulsos).length) delete m.avulsos;
  m.brNotasPdf = J(local.brNotasPdf) !== J(base.brNotasPdf) ? local.brNotasPdf : remoto.brNotasPdf;
  if (m.brNotasPdf === undefined) delete m.brNotasPdf;
  if (!Object.keys(m.contratos).length) delete m.contratos;
  if (!Object.keys(m.briefings).length) delete m.briefings;
  if (local.briefingsIniciais || remoto.briefingsIniciais) m.briefingsIniciais = true;
  m.brModelo = J(local.brModelo) !== J(base.brModelo) ? local.brModelo : remoto.brModelo;
  if (!m.brModelo) delete m.brModelo;
  if (local.brModeloV || remoto.brModeloV) m.brModeloV = Math.max(local.brModeloV || 0, remoto.brModeloV || 0);
  // bloco de notas: se os dois aparelhos mexeram, junta os dois textos (nada se perde)
  const nb = J(base.notas), nl = J(local.notas), nr = J(remoto.notas);
  if (nl === nb) m.notas = remoto.notas;
  else if (nr === nb || nr === nl) m.notas = local.notas;
  else m.notas = { texto: ((local.notas || {}).texto || "") + "\n\n——— texto que veio do outro aparelho ———\n" + ((remoto.notas || {}).texto || ""), upd: new Date().toISOString() };
  if (!m.notas) delete m.notas;
  // 📝 blocos de notas: cada bloco separado; se os dois aparelhos mexeram no mesmo bloco, junta os textos
  { const b0 = base.blocos || {}, l0 = local.blocos || {}, r0 = remoto.blocos || {}, out = {};
    new Set([...Object.keys(r0), ...Object.keys(l0)]).forEach(k => {
      const vb = J(b0[k]), vl = J(l0[k]), vr = J(r0[k]); let v;
      if (vl === vb) v = r0[k];
      else if (vr === vb || vr === vl) v = l0[k];
      else if (!l0[k] || !r0[k]) v = l0[k] || r0[k];
      else v = { ...l0[k], texto: (l0[k].texto || "") + "\n\n——— texto que veio do outro aparelho ———\n" + (r0[k].texto || ""), upd: new Date().toISOString() };
      if (v) out[k] = v;
    });
    if (Object.keys(out).length) m.blocos = out; else delete m.blocos; }
  if (!m.recorrencias.length) delete m.recorrencias;
  if (!m.config) delete m.config;
  return m;
}
let syncBase = null;     // texto do arquivo na última leitura/gravação

// cópia de emergência dentro do Chrome (IndexedDB: cabe muito mais que os ~5 MB do localStorage)
let cacheTimer = null;
function cacheSalvar() {             // várias alterações seguidas viram uma gravação só
  clearTimeout(cacheTimer);
  cacheTimer = setTimeout(() => {
    let t; try { t = JSON.stringify(db); } catch (e) { return; }
    idbSet("cacheDb", t).then(() => { try { localStorage.removeItem(CACHE_KEY); } catch (e) {} }).catch(() => {});
  }, 800);
}
async function cacheLer() {
  try { const t = await idbGet("cacheDb"); if (t) return JSON.parse(t); } catch (e) {}
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; }   // cópia antiga (até a V1.00.30)
}
async function readFile() {
  const f = await fileHandle.getFile();
  fileLastModified = f.lastModified;
  const txt = (await f.text()).trim();
  if (txt) syncBase = txt;
  return txt ? normalizeDb(JSON.parse(txt)) : null;
}

/* ---------- Desfazer: guarda só as atividades (com repetições e cores), últimos 20 passos ---------- */
const UNDO_MAX = 20;
let undoStack = [], lastCore = null;
function coreOf() { return JSON.stringify([db.atividades, db.recorrencias || [], db.cores || {}]); }
function resetUndo() { undoStack = []; lastCore = coreOf(); updateUndoBtn(); }
function updateUndoBtn() {
  const b = document.getElementById("undoBtn");
  if (b) { b.disabled = !undoStack.length; b.title = undoStack.length ? `Desfazer a última alteração (Ctrl+Z) — ${undoStack.length} disponível(is)` : "Nada para desfazer"; }
}
function undo() {
  if (!undoStack.length) return;
  closeWait();
  const [at, rec, cores] = JSON.parse(undoStack.pop());          // o Ctrl+Z é só das atividades: o resto fica como está
  db.atividades = at; db.recorrencias = rec; db.cores = cores;
  rollover();
  persist({ semDesfazer: true });
  render();
  setStatus("ok", `Alteração desfeita · salvo às ${hhmm()}`);
}

function persist(opts = {}) {
  kpiSincronizar();                               // 📊 datas do KPI ligadas a atividades
  const core = coreOf();
  if (!opts.semDesfazer && lastCore !== null && lastCore !== core) {
    undoStack.push(lastCore);
    if (undoStack.length > UNDO_MAX) undoStack.shift();
  }
  db.atualizadoEm = new Date().toISOString();
  lastCore = core; updateUndoBtn();
  cacheSalvar();                                  // cópia de emergência (no IndexedDB, sem travar a tela)
  if (!fileHandle) return;
  setStatus("saving", "Salvando…");
  writeChain = writeChain.then(async () => {
    // o arquivo mudou por fora (ex.: celular)? junta as alterações antes de gravar
    const f = await fileHandle.getFile();
    let juntou = false;
    if (f.lastModified !== fileLastModified && syncBase) {
      const txt = (await f.text()).trim();
      if (txt && txt !== syncBase) {
        db = mergeDb(JSON.parse(syncBase), db, normalizeDb(JSON.parse(txt)));
        rollover(); juntou = true;
      }
    }
    const out = JSON.stringify(db);                // sempre grava o estado mais recente (compacto: arquivo menor, sincroniza mais rápido)
    const w = await fileHandle.createWritable();
    await w.write(out);
    await w.close();
    syncBase = out.trim();
    cacheSalvar();
    fileLastModified = (await fileHandle.getFile()).lastModified;
    setStatus("ok", `Salvo em ${fileHandle.name} às ${hhmm()}`);
    if (juntou) { lastCore = coreOf(); render(); toast("Alterações feitas em outro aparelho foram juntadas às suas."); }
  }).catch(err => {
    console.error(err);
    setStatus("err", "Erro ao salvar! Clique em Arquivo… para reconectar");
  });
}

async function connect(handle, { createNew = false } = {}) {
  fileHandle = handle;
  await idbSet("handle", handle);
  let data = createNew ? null : await readFile();
  const precisaGravar = !data;
  if (!data) {
    data = normalizeDb(await cacheLer());
  }
  db = data;
  if (!document.getElementById("ajOv").hidden) { closeAjustes(); toast(`Arquivo trocado para ${handle.name}. Abra os Ajustes de novo se precisar.`); }
  startSnapshot = JSON.stringify(db);              // como o arquivo estava ao abrir (vai para o backup do dia)
  hideOverlay();
  let mudou = rollover() | semearBriefings() | brPadronizar() | brAtualizarModelo() | socSincronizar();
  Object.keys(db.briefings || {}).forEach(k => { if (brSincronizarMarcos(k, db.briefings[k])) mudou = true; });
  if (finSincronizarEntregas()) mudou = true;
  if (kpiSincronizar()) mudou = true;
  resetUndo();
  if (mudou || precisaGravar) persist({ semDesfazer: true });
  else setStatus("ok", `Conectado a ${fileHandle.name}`);
  render();
  scrollToToday(false);
  backupIfNeeded();
  setTimeout(socAvisar, 1500);
  setTimeout(avisoTamanho, 2500);
  notifyAlerts();
}

const JSON_TYPES = [{ description: "Arquivo de atividades (JSON)", accept: { "application/json": [".json"] } }];
async function pickExisting() { const [h] = await window.showOpenFilePicker({ types: JSON_TYPES, multiple: false }); await connect(h); }
async function createNew() { const h = await window.showSaveFilePicker({ suggestedName: FILE_NAME, types: JSON_TYPES }); await connect(h, { createNew: true }); }

const overlay = document.getElementById("overlay");
function showOverlay(title, text, buttons, err = "") {
  document.getElementById("ovTitle").textContent = title;
  document.getElementById("ovText").innerHTML = text;
  document.getElementById("ovErr").textContent = err;
  const box = document.getElementById("ovActions");
  box.innerHTML = "";
  buttons.forEach(([label, fn, primary]) => {
    const b = document.createElement("button");
    b.className = "btn" + (primary ? " primary" : "");
    b.textContent = label;
    b.onclick = async () => {
      try { await fn(); }
      catch (e) { if (e.name !== "AbortError") { console.error(e); document.getElementById("ovErr").textContent = "Não foi possível abrir o arquivo: " + e.message; } }
    };
    box.appendChild(b);
  });
  overlay.hidden = false;
}
function hideOverlay() { overlay.hidden = true; }
function askForFile(err = "") {
  showOverlay("Conectar ao arquivo de atividades",
    `Escolha o arquivo <b>${FILE_NAME}</b> que fica na mesma pasta desta página (no seu Google Drive). Se ainda não existe, crie um novo nessa pasta.`,
    [["Abrir atividades.json existente", pickExisting, true], ["Criar novo atividades.json", createNew],
     // já conectado (veio do botão "Arquivo…"): dá para cancelar e continuar com o arquivo atual
     ...(fileHandle ? [[`Cancelar — continuar com ${fileHandle.name}`, async () => hideOverlay()]] : [])], err);
}
// Esc ou clique fora da janela também cancelam (só quando já existe um arquivo conectado)
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!document.getElementById("lbOv").hidden) { document.getElementById("lbOv").hidden = true; return; }
  if (!document.getElementById("mdItOv").hidden) { mdFecharItem(); return; }
  if (!document.getElementById("kpOv").hidden) { if (kpPlano) { kpPlano = null; renderKpi(); } else fecharKpi(); return; }
  if (!document.getElementById("mdOv").hidden && document.getElementById("novaOv").hidden) { fecharMemorial(); return; }
  if (!document.getElementById("socOv").hidden) { socFechar(); return; }
  if (!document.getElementById("brOv").hidden && document.getElementById("novaOv").hidden && document.getElementById("ppOv").hidden) { fecharBriefing(); return; }
  if (!document.getElementById("vcOv").hidden) return;           // a janelinha do briefing trata o próprio Esc
  if (!document.getElementById("ctOv").hidden) { finFechar(); return; }
  const aberta = ["stOv", "bsOv", "novaOv", "mkOv", "ppOv", "sumOv", "helpOv", "pasteOv"].map(id => document.getElementById(id)).find(o => !o.hidden);
  if (pop) { if (pop._tentarFechar) pop._tentarFechar(); else closeWait(); }
  else if (aberta) aberta.hidden = true;                                 // atalhos etc. (por cima dos Ajustes)
  else if (!overlay.hidden && fileHandle) hideOverlay();                 // escolher arquivo (por cima dos Ajustes)
  else if (!document.getElementById("ajOv").hidden) closeAjustes();     // Esc nos Ajustes = Cancelar
});
overlay.addEventListener("mousedown", e => { if (e.target === overlay && fileHandle) hideOverlay(); });

async function startup() {
  if (!("showOpenFilePicker" in window)) {
    showOverlay("Navegador não compatível", "Para gravar no arquivo JSON, abra esta página no <b>Google Chrome</b> ou no <b>Microsoft Edge</b>.", []);
    return;
  }
  const saved = await idbGet("handle").catch(() => null);
  if (!saved) { askForFile(); return; }
  const perm = await saved.queryPermission({ mode: "readwrite" });
  if (perm === "granted") {
    try { await connect(saved); return; } catch (e) { askForFile("O arquivo anterior não foi encontrado. Escolha-o novamente."); return; }
  }
  showOverlay("Bom dia! 👋",
    `Clique para continuar usando <b>${saved.name}</b>. O navegador vai pedir sua autorização para ler e gravar no arquivo.`,
    [[`Continuar com ${saved.name}`, async () => {
        try {
          if (await saved.requestPermission({ mode: "readwrite" }) !== "granted") throw new Error();
          await connect(saved);
        } catch (e) { askForFile("Não consegui abrir o arquivo anterior. Escolha-o novamente."); }
      }, true],
     ["Escolher outro arquivo", pickExisting]]);
}

async function checkExternalChange() {
  if (!fileHandle || !overlay.hidden || document.querySelector("textarea:focus") || pop) return;
  try {
    await writeChain;
    const f = await fileHandle.getFile();
    let mudou = false;
    if (f.lastModified !== fileLastModified) { const data = await readFile(); if (data) { db = data; resetUndo(); mudou = true; } }
    if (rollover() | kpiSincronizar()) { persist({ semDesfazer: true }); mudou = true; }
    if (mudou || diaDesenhado !== iso(today0())) render();
  } catch (e) { setStatus("err", "Arquivo inacessível — clique em Arquivo…"); }
}
window.addEventListener("focus", checkExternalChange);
setInterval(() => { if (!document.hidden) checkExternalChange(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkExternalChange(); });


