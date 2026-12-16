/* ---------- Backup automático (uma cópia por dia, guarda 30) ---------- */
let backupDir = null, startSnapshot = null, backupState = "off", appHandle = null;
// ---- tamanho do atividades.json
const TAM_AMARELO = 5, TAM_VERMELHO = 10;           // MB
function tamanhoMB() { return new Blob([JSON.stringify(db)]).size / 1048576; }
function tamanhoTxt(mb) { return mb < 1 ? Math.max(1, Math.round(mb * 1024)) + " KB" : mb.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB"; }
function tamanhoHtml() {
  const mb = tamanhoMB(), n = db.atividades.length, nf = db.atividades.filter(a => a.feita).length;
  const nivel = mb >= TAM_VERMELHO ? "r" : mb >= TAM_AMARELO ? "a" : "v";
  return `<span class="tam ${nivel}">${nivel === "v" ? "🟢" : nivel === "a" ? "🟡" : "🔴"} <b>${tamanhoTxt(mb)}</b></span> · ${n} atividades (${nf} concluídas)` +
    (nivel === "v" ? ` · saudável (o aviso aparece a partir de ${TAM_AMARELO} MB)` : nivel === "a" ? `<div class="tam-av">O arquivo está ficando grande. Ainda funciona bem, mas é hora de pensar em <b>arquivar as concluídas de anos anteriores</b>.</div>`
      : `<div class="tam-av r">O arquivo passou de ${TAM_VERMELHO} MB: o celular pode ficar lento para sincronizar. Vale <b>arquivar as concluídas de anos anteriores</b>.</div>`);
}
function avisoTamanho() {             // aviso automático, no máximo 1 vez por dia
  const mb = tamanhoMB(); if (mb < TAM_AMARELO) return;
  const k = "agenda-aviso-tam", hoje = iso(today0());
  try { if (localStorage.getItem(k) === hoje) return; localStorage.setItem(k, hoje); } catch (e) {}
  toast(`${mb >= TAM_VERMELHO ? "🔴" : "🟡"} O arquivo de atividades está com ${tamanhoTxt(mb)}. Veja em Ajustes → Arquivo e backup.`, "Ver", () => openAjustes("sArq"));
}
// ---- cópia do próprio app (HTML) na pasta de backup — uma cópia por versão
const APP_PREFIXO = "App de Atividades-";   // nome da cópia: "App de Atividades-V1.00.38.html" (até a V1.00.37 era "agenda-de-atividades-")
const APP_RE = /^(agenda-de-atividades-|App de Atividades-)V[\d.]+\.html$/;   // reconhece os dois nomes, para manter só as 10 últimas
const appVer = n => n.replace(/^.*-(V[\d.]+)\.html$/, "$1");
async function appCarregar() { if (!appHandle) appHandle = await idbGet("appHandle").catch(() => null); return appHandle; }
async function appInfo() {
  const el = document.getElementById("cfApp"); if (!el) return;
  await appCarregar();
  el.innerHTML = appHandle ? `arquivo <b>${esc(appHandle.name)}</b> · cópia <code>${APP_PREFIXO}${APP_VERSAO}.html</code>` : "não escolhido";
}
async function backupApp(pedir) {        // devolve "ok" | "ja" | "sem" | "auth" | "pasta" (pasta de backup sem autorização)
  if (!backupDir || !(await appCarregar())) return "sem";
  let perm = await appHandle.queryPermission({ mode: "read" });
  if (perm !== "granted" && pedir) perm = await appHandle.requestPermission({ mode: "read" });
  if (perm !== "granted") return "auth";
  if (await backupDir.queryPermission({ mode: "readwrite" }) !== "granted") return "pasta";
  const nome = `${APP_PREFIXO}${APP_VERSAO}.html`;
  let existe = true; try { await backupDir.getFileHandle(nome); } catch (e) { existe = false; }
  if (existe && !pedir) return "ja";
  const f = await appHandle.getFile(), txt = await f.text();
  if (!txt.includes("APP_VERSAO")) throw new Error(`"${appHandle.name}" não parece ser o arquivo do app`);
  const fh = await backupDir.getFileHandle(nome, { create: true }), w = await fh.createWritable(); await w.write(f); await w.close();
  const nomes = []; for await (const [n, h] of backupDir.entries()) if (h.kind === "file" && APP_RE.test(n)) nomes.push(n);
  nomes.sort((a, b) => appVer(b).localeCompare(appVer(a), undefined, { numeric: true })).slice(10).forEach(n => backupDir.removeEntry(n).catch(() => {}));
  return "ok";
}
async function escolherApp() {
  const [h] = await window.showOpenFilePicker({ id: "agenda-app", types: [{ description: "Arquivo do app (HTML)", accept: { "text/html": [".html", ".htm"] } }], multiple: false });
  const txt = await (await h.getFile()).text();
  if (!txt.includes("APP_VERSAO")) { alert(`"${h.name}" não parece ser o arquivo do app. Escolha o agenda-de-atividades.html.`); return false; }
  appHandle = h; await idbSet("appHandle", h); appInfo(); return true;
}
// a pasta de backup ainda não foi autorizada nesta sessão (ex.: o app mudou de pasta ou de computador):
// em vez do erro em inglês do navegador, avisa em português e oferece o botão Autorizar
async function autorizarPastaECopiarApp() {
  try {
    if (await backupDir.requestPermission({ mode: "readwrite" }) !== "granted") { toast("🛡 A pasta de backup não foi autorizada. O app não foi copiado."); return; }
    await backupIfNeeded();
    if (backupState === "err") throw new Error("pasta");
    const r = await backupApp(true);
    toast(r === "ok" ? `🛡 Pasta autorizada. Backup de hoje feito e app copiado: ${APP_PREFIXO}${APP_VERSAO}.html` : "🛡 Pasta autorizada e backup de hoje feito.");
  } catch (e) {
    console.error(e);
    alert(`Não consegui gravar na pasta de backup "${backupDir.name}". Ela pode ter mudado de lugar ou de nome.\n\nVá em Ajustes > Arquivo e backup > Backup automático > Configurar... e clique em "Trocar a pasta de backup".`);
  }
}
function avisoPastaSemAutorizacao() {
  toast(`🛡 Arquivo do app escolhido. Falta autorizar a pasta de backup "${backupDir.name}" para copiar o app.`, "Autorizar", autorizarPastaECopiarApp);
}
const BK_RE = /^atividades-backup-\d{4}-\d{2}-\d{2}\.json$/;
function setBackupBtn(state, title) {
  backupState = state;
  const b = document.getElementById("backupBtn");
  b.className = "btn bk " + (state === "ok" ? "ok" : state === "auth" || state === "err" ? "warn" : "");
  const mb = document.getElementById("menuBk");
  if (mb) { mb.textContent = state === "ok" ? "🛡 Backup ✓ (feito hoje)" : state === "auth" ? "🛡 Backup — autorizar" : state === "err" ? "🛡 Backup — erro" : "🛡 Backup (desligado)"; mb.classList.toggle("warn", state === "auth" || state === "err"); }
  b.textContent = state === "ok" ? "🛡 ✓" : state === "auth" ? "🛡 Autorizar" : state === "err" ? "🛡 Erro" : "🛡 Backup";
  b.title = title || "Backup automático";
  refreshAjInfo();
}
async function backupIfNeeded(force = false) {
  if (!backupDir) backupDir = await idbGet("backupDir").catch(() => null);
  if (!backupDir) { setBackupBtn("off", "Backup automático desligado — clique para ativar"); return; }
  if (await backupDir.queryPermission({ mode: "readwrite" }) !== "granted") { setBackupBtn("auth", "Clique para autorizar o backup de hoje"); return; }
  try {
    const name = `atividades-backup-${iso(today0())}.json`;
    let exists = true;
    try { await backupDir.getFileHandle(name); } catch (e) { exists = false; }
    if (!exists || force) {
      const fh = await backupDir.getFileHandle(name, { create: true });
      const w = await fh.createWritable();
      await w.write(force || !startSnapshot ? JSON.stringify(db) : startSnapshot);
      await w.close();
    }
    // mantém só os 30 mais recentes
    const names = [];
    for await (const [n, h] of backupDir.entries()) if (h.kind === "file" && BK_RE.test(n)) names.push(n);
    names.sort().reverse().slice(30).forEach(n => backupDir.removeEntry(n).catch(() => {}));
    try { await backupApp(false); } catch (e) { console.warn(e); }
    setBackupBtn("ok", `Backup de hoje salvo na pasta "${backupDir.name}" (${Math.min(names.length, 30)} cópias guardadas)`);
  } catch (e) { console.error(e); setBackupBtn("err", "Não consegui gravar o backup. A pasta de backup pode ter mudado de lugar ou de nome: clique aqui e depois em Trocar a pasta de backup."); }
}
// avisos em português quando o backup falha (ex.: pasta ou arquivo mudou de lugar ou de nome)
const BK_ERRO = {
  app: `<b>Não consegui copiar o app (HTML).</b> Ele pode ter mudado de lugar ou de nome.<br>Vá em <b>Ajustes</b>, procure por <b>Cópia do app (HTML) no backup</b>, clique em <b>Escolher o arquivo do app</b> e tente novamente.
    <div class="actions"><button class="btn primary" id="bkAppDeNovo">📄 Escolher o arquivo do app agora</button></div>`,
  pasta: `<b>Não consegui gravar na pasta de backup.</b> Ela pode ter mudado de lugar ou de nome.<br>Clique em <b>Trocar a pasta de backup</b> (abaixo), escolha a pasta e tente novamente.`
};
function bkFalha(parte) { return Object.assign(new Error("backup: " + parte), { parte }); }
function openBackup(anchor) {
  closeWait();
  pop = document.createElement("div");
  pop.className = "pop bk-pop";
  const temPasta = !!backupDir;
  pop.innerHTML = `
    <div class="ttl">🛡 Backup automático</div>
    <div class="note">${temPasta
      ? `Pasta: <b>${esc(backupDir.name)}</b>. Uma cópia por dia, com a lista como estava ao abrir a página (<code>atividades-backup-AAAA-MM-DD.json</code>). Ficam as 30 mais recentes.<br>${appHandle ? `O app (HTML) também é copiado, uma vez por versão (<code>${APP_PREFIXO}${APP_VERSAO}.html</code>). Ficam as 10 últimas versões.` : `<b>Cópia do app:</b> clique em "Copiar também o app" e escolha o <b>agenda-de-atividades.html</b> (só na primeira vez).`}`
      : `Escolha uma pasta (sugestão: crie uma pasta <b>backup</b> ao lado do atividades.json). Todo dia, ao abrir a página, é salva uma cópia da lista. Ficam as 30 mais recentes.`}</div>
    <div class="bk-erro" id="bkErro" ${backupState === "err" ? "" : "hidden"}>${backupState === "err" ? BK_ERRO.pasta : ""}</div>
    <div class="actions">
      ${backupState === "auth" ? `<button class="btn primary" id="bkAuth">Autorizar e fazer o backup de hoje</button>` : ""}
      <button class="btn ${temPasta ? "" : "primary"}" id="bkPick">${temPasta ? "Trocar a pasta de backup" : "Escolher a pasta de backup"}</button>
      ${temPasta && backupState === "ok" ? `<button class="btn" id="bkNow">Fazer um backup agora${appHandle ? " (lista + app)" : ""}</button>` : ""}
      ${temPasta && !appHandle ? `<button class="btn" id="bkApp">Copiar também o app (HTML)…</button>` : ""}
      <button class="btn" id="bkRestore">Restaurar de um backup…</button>
    </div>
    <div class="row"><button class="btn" id="bkClose">Fechar</button></div>`;
  document.body.appendChild(pop);
  placePop(anchor || document.getElementById("backupBtn"));
  pop.querySelector("#bkClose").onclick = closeWait;
  const mostrarErro = (parte, e) => {           // mostra o aviso na própria janelinha, com o caminho para resolver
    const box = pop && pop.querySelector("#bkErro"); if (!box) return;
    box.innerHTML = BK_ERRO[parte]; box.hidden = false; box.title = e && e.message ? "Detalhe técnico: " + e.message : "";
    const b = box.querySelector("#bkAppDeNovo");
    if (b) b.onclick = run(async () => {
      if (!(await escolherApp())) throw Object.assign(new Error(""), { name: "AbortError" });
      let r; try { r = await backupApp(true); } catch (e2) { throw Object.assign(e2, { parte: "app" }); }
      if (r === "ok") toast(`🛡 App copiado para a pasta de backup: ${APP_PREFIXO}${APP_VERSAO}.html`);
      else if (r === "pasta") avisoPastaSemAutorizacao();
    });
  };
  const run = fn => async () => {
    try { await fn(); closeWait(); }
    catch (e) {
      if (e.name === "AbortError") return;
      if (e.parte) { console.error(e); mostrarErro(e.parte, e); return; }
      alert("Não foi possível: " + e.message); closeWait();
    }
  };
  const confPasta = () => { if (backupState === "err") throw bkFalha("pasta"); };
  if (pop.querySelector("#bkAuth")) pop.querySelector("#bkAuth").onclick = run(async () => {
    if (await backupDir.requestPermission({ mode: "readwrite" }) === "granted") { await backupIfNeeded(); confPasta(); }
  });
  pop.querySelector("#bkPick").onclick = run(async () => {
    const dir = await window.showDirectoryPicker({ id: "agenda-backup", mode: "readwrite" });
    backupDir = dir; await idbSet("backupDir", dir); await backupIfNeeded(); confPasta();
  });
  if (pop.querySelector("#bkNow")) pop.querySelector("#bkNow").onclick = run(async () => {
    await backupIfNeeded(true); confPasta();
    if (appHandle) { let r; try { r = await backupApp(true); } catch (e) { throw Object.assign(e, { parte: "app" }); } toast(r === "ok" ? `🛡 Backup feito: lista + app (${APP_PREFIXO}${APP_VERSAO}.html).` : r === "auth" ? "🛡 Backup da lista feito. O app não foi copiado: falta autorizar a leitura do arquivo." : "🛡 Backup da lista feito."); }
    else toast("🛡 Backup da lista feito.");
  });
  if (pop.querySelector("#bkApp")) pop.querySelector("#bkApp").onclick = run(async () => {
    if (!(await escolherApp())) return;
    let r; try { r = await backupApp(true); } catch (e) { throw Object.assign(e, { parte: "app" }); }
    if (r === "ok") toast(`🛡 App copiado para a pasta de backup: ${APP_PREFIXO}${APP_VERSAO}.html`);
    else if (r === "pasta") avisoPastaSemAutorizacao();
  });
  pop.querySelector("#bkRestore").onclick = run(async () => {
    const [h] = await window.showOpenFilePicker({ types: JSON_TYPES, multiple: false });
    const data = normalizeDb(JSON.parse(await (await h.getFile()).text()));
    if (!confirm(`Restaurar "${h.name}" com ${data.atividades.length} atividade(s)?\n\nA lista atual será substituída.` +
        (backupDir ? " Antes disso, uma cópia dela é salva na pasta de backup." : ""))) return;
    if (backupDir && await backupDir.queryPermission({ mode: "readwrite" }) === "granted") {
      const d = new Date();
      const fh = await backupDir.getFileHandle(`atividades-antes-de-restaurar-${iso(d)}-${String(d.getHours()).padStart(2,"0")}${String(d.getMinutes()).padStart(2,"0")}.json`, { create: true });
      const w = await fh.createWritable(); await w.write(JSON.stringify(db)); await w.close();
    }
    db = data; rollover(); persist(); render();
  });
}
document.getElementById("backupBtn").onclick = async () => { if (pop && pop.classList.contains("bk-pop")) closeWait(); else { await appCarregar(); openBackup(); } };
document.getElementById("ajOv").addEventListener("mousedown", e => { if (pop && !pop.classList.contains("det-modal") && !pop.contains(e.target) && !e.target.closest("#cfBkBtn")) closeWait(); });
document.getElementById("cfAppBtn").onclick = async () => {
  try {
    if (!(await escolherApp())) return;
    if (!backupDir) { toast("Arquivo do app escolhido. Ative o backup automático para ele ser copiado."); return; }
    const r = await backupApp(true); if (r === "ok") toast(`🛡 App copiado para a pasta de backup: ${APP_PREFIXO}${APP_VERSAO}.html`);
    else if (r === "pasta") avisoPastaSemAutorizacao();
  } catch (e) { if (e.name !== "AbortError") alert("Não foi possível: " + e.message); }
};

/* ---------- Empreendimento (etiqueta) ---------- */
function placePop(itemEl) {
  const r = itemEl.getBoundingClientRect();
  let left = r.left + window.scrollX;
  const pw = pop.offsetWidth || 280;
  if (left + pw + 10 > window.scrollX + window.innerWidth) left = window.scrollX + window.innerWidth - pw - 10;
  let top = r.bottom + window.scrollY + 4;
  if (r.bottom + pop.offsetHeight + 10 > window.innerHeight && r.top > pop.offsetHeight + 60) top = r.top + window.scrollY - pop.offsetHeight - 4;
  pop.style.left = Math.max(8, left) + "px";
  pop.style.top = Math.max(window.scrollY + 56, top) + "px";
}
function allProjects() {
  return [...new Set([...db.atividades.map(a => a.projeto), ...Object.keys(db.cores || {})].filter(Boolean))]
    .sort((a, b) => (a === "Geral") - (b === "Geral") || a.localeCompare(b, "pt-BR"));
}
function openProj(itemEl, a) {
  closeWait();
  pop = document.createElement("div");
  pop.className = "pop proj-pop";
  pop.innerHTML = `
    <div class="ttl">🏷️ Empreendimento</div>
    <div class="chips">${allProjects().map(p =>
      `<button class="proj ${p === a.projeto ? "sel" : ""}" style="--c:${colorOf(p)}" data-p="${esc(p)}">${esc(p)}</button>`).join("")}</div>
    <label>Novo empreendimento</label>
    <input id="pNovo" placeholder="Digite o nome e aperte Enter">
    <div class="row">
      ${a.projeto ? `<button class="btn link" id="pNone">Tirar etiqueta</button>` : ""}
      ${a.projeto ? `<button class="btn" id="pPage">📂 Página de ${esc(a.projeto)}</button>` : ""}
      <button class="btn" id="pManage" title="Renomear, mudar a cor ou excluir empreendimentos">⚙ Gerenciar</button>
      <button class="btn" id="pCancel">Fechar</button>
    </div>`;
  document.body.appendChild(pop);
  placePop(itemEl);
  const set = p => { if (p) a.projeto = p; else delete a.projeto; closeWait(); persist(); render(); };
  pop.querySelectorAll(".chips .proj").forEach(b => b.onclick = () => set(b.dataset.p));
  const novo = pop.querySelector("#pNovo");
  novo.focus();
  novo.addEventListener("keydown", e => {
    if (e.key === "Enter" && novo.value.trim()) { e.preventDefault(); set(novo.value.trim()); }
    if (e.key === "Escape") closeWait();
  });
  pop.querySelector("#pCancel").onclick = closeWait;
  if (a.projeto) pop.querySelector("#pNone").onclick = () => set("");
  if (a.projeto) pop.querySelector("#pPage").onclick = () => openProjectPage(a.projeto);
  pop.querySelector("#pManage").onclick = () => { closeWait(); openAjustes("sEmp"); };
}

/* ---------- Aguardando resposta ---------- */
// soma dias úteis (pula sábado, domingo e feriados)
// Prazo rápido: cada clique soma dias úteis a partir de hoje (pula fins de semana e feriados)
function prazoRapidoHtml(cls) {
  return `<div class="quick">
    <button type="button" class="${cls}" data-bd="1" title="Cada clique soma 1 dia útil">+1 dia útil</button>
    <button type="button" class="${cls}" data-bd="5" title="Soma 5 dias úteis">+5</button>
    <button type="button" class="${cls}" data-bd="h" title="Coloca a espera para hoje">Hoje</button>
    <button type="button" class="${cls}" data-bd="0" title="Volta a contar do zero (hoje)">Zerar</button></div>
    <div class="pr-info"></div>`;
}
function contarDiasUteis(deIso, ateIso) {
  let n = 0, d = new Date(deIso + "T00:00");
  const fim = new Date(ateIso + "T00:00");
  while (d < fim) { d = addDays(d, 1); if (d.getDay() !== 0 && d.getDay() !== 6 && !holidays(d.getFullYear())[iso(d)]) n++; }
  return n;
}
function feriadosNoPeriodo(deIso, ateIso) {
  const out = []; let d = new Date(deIso + "T00:00");
  const fim = new Date(ateIso + "T00:00");
  while (d < fim) { d = addDays(d, 1); const h = holidays(d.getFullYear())[iso(d)]; if (h && d.getDay() !== 0 && d.getDay() !== 6) out.push(`${h} (${br(iso(d))})`); }
  return out;
}
function ligarPrazoRapido(box, input, hojeIso) {
  let n = null;                     // dias úteis somados pelos botões (null = data escolhida à mão)
  const info = box.querySelector(".pr-info");
  const SEM = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
  const mostrar = () => {
    const v = input.value;
    if (!v) { info.textContent = ""; return; }
    const dias = v > hojeIso ? contarDiasUteis(hojeIso, v) : 0;
    const dt = new Date(v + "T00:00");
    const fer = v > hojeIso ? feriadosNoPeriodo(hojeIso, v) : [];
    info.innerHTML = `<b>${dias} dia${dias === 1 ? "" : "s"} út${dias === 1 ? "il" : "eis"}</b> a partir de hoje → ${SEM[dt.getDay()]} ${fmtFull(v)}` +
      (fer.length ? `<br>pula: ${esc(fer.join(", "))}` : "");
  };
  box.querySelectorAll("[data-bd]").forEach(b => b.onclick = e => {
    e.preventDefault();
    const k = b.dataset.bd === "h" ? 0 : +b.dataset.bd;   // V1.00.47: "Hoje" (antes "+10") põe a espera para hoje
    n = k === 0 ? 0 : (n === null ? 0 : n) + k;
    input.value = addBusinessDays(hojeIso, n);
    mostrar();
  });
  input.addEventListener("input", () => { n = null; mostrar(); });
  input.addEventListener("change", () => { n = null; mostrar(); });
  mostrar();
}
function addBusinessDays(fromIso, n) {
  let d = new Date(fromIso + "T00:00");
  while (n > 0) {
    d = addDays(d, 1);
    if (d.getDay() !== 0 && d.getDay() !== 6 && !holidays(d.getFullYear())[iso(d)]) n--;
  }
  return iso(d);
}
let pop = null;
function closeWait() { if (pop) { if (pop._bg) pop._bg.remove(); pop.remove(); pop = null; } }

function openWait(itemEl, a) {
  closeWait();
  const t = iso(today0());
  const w = a.aguardando;
  const pessoas = [...new Set(db.atividades.map(x => x.aguardando && x.aguardando.quem).filter(Boolean))].sort();
  const defaultDate = w && w.ate ? w.ate : addBusinessDays(t, 3);

  pop = document.createElement("div");
  pop.className = "pop";
  pop.innerHTML = `
    <div class="ttl">⏳ ${w ? "Aguardando resposta" : "Fiz o pedido — aguardar resposta"}</div>
    ${w ? "" : `<div style="font-size:11.5px;color:var(--muted);line-height:1.4">"${esc(a.titulo)}" será concluída hoje e uma atividade <b>⏳ aguardando resposta</b> aparece já a partir de hoje, até a resposta chegar (se responderem hoje, você conclui hoje mesmo).</div>`}
    <label>Quem precisa responder?</label>
    <input id="wQuem" list="wPessoas" placeholder="Ex.: Caixa, Engenharia, Paulo" value="${esc(w ? w.quem || "" : "")}">
    <datalist id="wPessoas">${pessoas.map(p => `<option value="${esc(p)}">`).join("")}</datalist>
    <label>A resposta deve vir até:</label>
    <input id="wData" type="date" value="${defaultDate}">
    <div id="wQuick">${prazoRapidoHtml("btn")}</div>
    ${!w && a.brVinc && (vincDef(a.brVinc.v) || {}).tipo === "doc" ? `<label>📒 Nº do protocolo (opcional)</label><input id="wProt" placeholder="vai para a Situação no briefing">` : ""}
    <div class="row">
      ${w ? `<button class="btn link" id="wRemove">Não está mais aguardando</button>` : ""}
      <button class="btn" id="wCancel">Cancelar</button>
      <button class="btn primary" id="wSave">Salvar</button>
    </div>`;
  document.body.appendChild(pop);

  // posiciona perto da atividade, sem sair da tela
  const r = itemEl.getBoundingClientRect();
  let left = r.left + window.scrollX;
  if (left + 280 > window.scrollX + window.innerWidth) left = window.scrollX + window.innerWidth - 290;
  let top = r.bottom + window.scrollY + 4;
  if (r.bottom + 270 > window.innerHeight) top = r.top + window.scrollY - pop.offsetHeight - 4;
  pop.style.left = Math.max(8, left) + "px";
  pop.style.top = Math.max(window.scrollY + 56, top) + "px";

  const quem = pop.querySelector("#wQuem"), data = pop.querySelector("#wData");
  quem.focus();
  ligarPrazoRapido(pop.querySelector("#wQuick"), data, t);

  const save = () => {
    const ate = data.value || addBusinessDays(t, 3), q = quem.value.trim();
    if (w) {
      a.aguardando = { ...w, quem: q, ate };            // só altera quem/prazo
      const orig = a.origem && findTask(a.origem);
      if (orig && orig.pedido) orig.pedido = { ...orig.pedido, quem: q, ate };
    } else {
      // 1) o pedido está feito: conclui a atividade original hoje
      const n = { id: uid(), titulo: a.titulo, data: t, feita: false, criadaEm: Date.now(),
                  aguardando: { quem: q, desde: t, ate }, origem: a.id };
      if (a.projeto) n.projeto = a.projeto;
      a.feita = true; a.concluidaEm = new Date().toISOString();
      if (a.data !== t) { a.data = t; delete a.dataOriginal; }
      a.pedido = { quem: q, ate, espera: n.id };
      // 📒 vinculada ao briefing: a espera herda o vínculo (o documento sai quando a resposta chegar)
      if (a.brVinc) {
        n.brVinc = { ...a.brVinc };
        const pr = pop.querySelector("#wProt");
        vincPedido(a.brVinc.k, vincDef(a.brVinc.v), pr ? pr.value.trim() : "", q);
      }
      if (a.fin) n.fin = { ...a.fin, t: false };   // 💰 a entrega é registrada quando a resposta chegar
      // 2) nova atividade "aguardando resposta", já a partir de hoje, até ser concluída
      db.atividades.push(n);
    }
    closeWait(); persist(); render();
  };
  pop.querySelector("#wSave").onclick = save;
  pop.querySelector("#wCancel").onclick = closeWait;
  if (w) pop.querySelector("#wRemove").onclick = () => {
    delete a.aguardando;                // vira uma atividade comum
    closeWait(); persist(); render();
  };
  pop.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); save(); }
    if (e.key === "Escape") closeWait();
  });
}
document.addEventListener("mousedown", e => { if (pop && !pop.classList.contains("det-modal") && !pop.contains(e.target) && !e.target.closest(".wait, .wait-line, .wicon, .gw, .pedido-line, .proj, .tagbtn, .detbtn, .ck, .pz, .obs-ind, .ax, .preview, #backupBtn, #bellBtn, #lbOv")) closeWait(); });

// Colar lista
const pasteOv = document.getElementById("pasteOv");
document.getElementById("btnPaste").onclick = () => { document.getElementById("pasteText").value = ""; pasteOv.hidden = false; document.getElementById("pasteText").focus(); };
document.getElementById("pasteCancel").onclick = () => { pasteOv.hidden = true; };
document.getElementById("pasteOk").onclick = () => {
  const lines = document.getElementById("pasteText").value.split(/\r?\n/)
    .map(l => l.replace(/^\s*([*\-•·]|\d+[.)])\s*/, "").trim()).filter(Boolean);
  lines.forEach(l => addTask(l, null));
  if (lines.length) { persist(); render(); }
  pasteOv.hidden = true;
};

document.getElementById("undoBtn").onclick = undo;
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
    const el = document.activeElement;
    if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT")) return;   // dentro de um campo, Ctrl+Z é do texto
    if (pop && pop.classList.contains("det-modal")) return;                    // janela 📝 aberta: não mexe na agenda por trás
    e.preventDefault(); undo();
  }
});

/* ---------- Arrastar e soltar ---------- */
let dragId = null;
document.addEventListener("dragstart", e => {
  const it = e.target.closest && e.target.closest('.item[draggable="true"]');
  if (!it) return;
  dragId = it.dataset.id;
  e.dataTransfer.setData("text/plain", dragId);
  e.dataTransfer.effectAllowed = "move";
  it.classList.add("dragging");
});
document.addEventListener("dragend", () => {
  dragId = null;
  document.querySelectorAll(".dragging, .drag-over").forEach(el => el.classList.remove("dragging", "drag-over"));
});
function clearOver() { document.querySelectorAll(".drag-over").forEach(el => el.classList.remove("drag-over")); }

cal.addEventListener("dragover", e => {
  const day = e.target.closest(".day");
  if (!dragId || !day || day.classList.contains("past")) return;
  e.preventDefault();
  if (!day.classList.contains("drag-over")) { clearOver(); day.classList.add("drag-over"); }
});
cal.addEventListener("drop", e => {
  const day = e.target.closest(".day");
  const a = dragId && findTask(dragId);
  clearOver();
  if (!a || !day || day.classList.contains("past")) return;
  e.preventDefault();
  if (a.data === day.dataset.date) return;
  // mantém a data de início (dataOriginal) para o histórico e o relatório continuarem corretos
  if (!a.dataOriginal && a.data && a.data < day.dataset.date && a.tipo !== "marco") a.dataOriginal = a.data;
  a.data = day.dataset.date;
  if (a.dataOriginal && a.dataOriginal >= a.data) delete a.dataOriginal;
  persist(); render();
});

document.getElementById("verTopo").textContent = APP_VERSAO;
document.getElementById("cfVer").textContent = APP_VERSAO;
document.title = "Atividades " + APP_VERSAO;
render();
startup();
