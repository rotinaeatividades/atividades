/* =====================================================================
   2. REGRA: atividades não concluídas passam para hoje
   (não vale para marcos nem para atividades sem data)
   ===================================================================== */
function rollover() {
  const t = iso(today0());
  let changed = generateRecurring();
  // 📝 o bloco de notas único virou vários blocos
  if (db.notas && !db.blocos) { db.blocos = { n1: { titulo: "Bloco de notas", texto: db.notas.texto || "", upd: db.notas.upd || new Date().toISOString(), ordem: 0 } }; delete db.notas; changed = true; }
  // espera sem pedido feito não existe: se o pedido de origem não está concluído, a espera é removida
  const antes = db.atividades.length;
  db.atividades = db.atividades.filter(x => {
    if (!(x.origem && x.aguardando && !x.feita)) return true;
    const o = findTask(x.origem) ||
      db.atividades.find(y => y !== x && !y.aguardando && y.titulo === x.titulo && (y.projeto || "") === (x.projeto || ""));
    return !(o && !o.feita);
  });
  if (db.atividades.length !== antes) changed = true;
  db.atividades.forEach(a => { if (a.pedido && !a.feita) { delete a.pedido; changed = true; } });

  const grupos = {};
  db.atividades.forEach(a => { if (a.origem && a.aguardando && !a.feita) (grupos[a.origem] ||= []).push(a); });
  Object.entries(grupos).forEach(([orig, lista]) => {
    if (lista.length < 2) return;
    const o = findTask(orig);
    const manter = lista.find(x => o && o.pedido && o.pedido.espera === x.id) ||
                   lista.reduce((m, x) => (x.criadaEm || 0) > (m.criadaEm || 0) ? x : m);
    db.atividades = db.atividades.filter(x => !lista.includes(x) || x === manter);
    if (o && o.pedido) o.pedido = { ...o.pedido, quem: manter.aguardando.quem, ate: manter.aguardando.ate, espera: manter.id };
    changed = true;
  });
  db.atividades.forEach(a => { if (a.tipo === "marco" && a.aviso === undefined) { a.aviso = 30; changed = true; } });
  // "aguardando resposta" começa no mesmo dia do pedido (antes começava no dia seguinte)
  db.atividades.forEach(a => {
    if (a.aguardando && a.origem && !a.feita && a.aguardando.desde && a.data > t && a.data === iso(addDays(new Date(a.aguardando.desde + "T00:00"), 1))) {
      a.data = a.aguardando.desde; changed = true;
    }
  });
  [...db.atividades].forEach(a => {
    if (a.aguardando && !a.origem) {
      const w = a.aguardando;
      const ate = w.ate || a.data || t;
      a.pedido = { quem: w.quem, ate };
      delete a.aguardando;
      if (!a.feita) {
        const n = { id: uid(), titulo: a.titulo, data: w.desde, feita: false,
                    criadaEm: Date.now(), aguardando: { quem: w.quem, desde: w.desde, ate }, origem: a.id };
        if (a.projeto) n.projeto = a.projeto;
        a.pedido.espera = n.id;
        a.feita = true; a.concluidaEm = new Date(w.desde + "T12:00").toISOString();
        a.data = w.desde; delete a.dataOriginal;
        db.atividades.push(n);
      }
      changed = true;
    }
    if (!a.data) { a.data = t; changed = true; return; }       // toda atividade sem dia vai para hoje
    if (a.tipo !== "marco" && !a.feita && a.data < t) {
      if (!a.dataOriginal) a.dataOriginal = a.data;
      a.data = t;
      changed = true;
    }
  });
  return changed;
}
let lastDay = iso(today0());
setInterval(() => {
  const t = iso(today0());
  if (t !== lastDay && fileHandle) {
    startSnapshot = JSON.stringify(db);
    if (rollover()) persist({ semDesfazer: true });
    render(); backupIfNeeded();
  }
  lastDay = t;
}, 60000);

/* =====================================================================
   3. DATAS, FERIADOS, CORES
   ===================================================================== */
const MESES = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const MES_CURTO = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
function iso(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function today0() { const d = new Date(); d.setHours(0,0,0,0); return d; }
function br(isoStr) { const [, m, d] = isoStr.split("-"); return `${d}/${m}`; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function easter(y) {
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
        h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
        month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  return new Date(y, month-1, day);
}
const holidayCache = {};
function holidays(y) {
  // feriados locais cadastrados em Ajustes (cidade/estado); se mudarem, refaz a lista
  const loc = ((db && db.config && db.config.feriados) || []);
  const sig = JSON.stringify(loc);
  if (holidayCache.__sig !== sig) { Object.keys(holidayCache).forEach(k => delete holidayCache[k]); holidayCache.__sig = sig; }
  if (holidayCache[y]) return holidayCache[y];
  const h = {
    [`${y}-01-01`]: "Confraternização", [`${y}-04-21`]: "Tiradentes", [`${y}-05-01`]: "Dia do Trabalho",
    [`${y}-09-07`]: "Independência", [`${y}-10-12`]: "N. Sra. Aparecida", [`${y}-11-02`]: "Finados",
    [`${y}-11-15`]: "Proclamação da República", [`${y}-11-20`]: "Consciência Negra", [`${y}-12-25`]: "Natal"
  };
  const p = easter(y);
  h[iso(addDays(p,-47))] = "Carnaval";
  h[iso(addDays(p,-2))] = "Sexta-feira Santa";
  h[iso(addDays(p,60))] = "Corpus Christi";
  loc.forEach(f => {
    if (/^\d{2}-\d{2}$/.test(f.d)) h[`${y}-${f.d}`] = f.nome || "Feriado local";          // todo ano
    else if (f.d && f.d.startsWith(y + "-")) h[f.d] = f.nome || "Feriado local";         // só naquele ano
  });
  return holidayCache[y] = h;
}

// Cada empreendimento recebe uma cor própria (guardada no arquivo, para não mudar)
const PALETTE = ["#6fb3ff","#f39a2e","#5fc77a","#c792ea","#ef7aa8","#4fd1c5","#e5c07b","#ff6b6b",
                 "#9fa8da","#a3d977","#ffb3d1","#7fdbff","#d19a66","#b39ddb","#80cbc4","#fff59d"];
let colorsChanged = false;
function colorOf(name) {
  if (!name || name === "Sem projeto") return "#9aa4b1";
  db.cores = db.cores || {};
  if (name === "Geral" && !db.cores.Geral) return "#9aa4b1";
  if (!db.cores[name]) {
    const used = Object.values(db.cores);
    db.cores[name] = PALETTE.find(c => !used.includes(c)) || PALETTE[used.length % PALETTE.length];
    colorsChanged = true;
  }
  return db.cores[name];
}

// "NP2: Renovar alvará" -> projeto NP2 ; "! ..." -> marco
function parseInput(v) {
  let tipo;
  v = v.trim();
  if (v.startsWith("!")) { tipo = "marco"; v = v.slice(1).trim(); }
  const m = v.match(/^([^:]{1,30}):\s*(.+)$/s);
  if (m) {
    // só reconhece como empreendimento um nome que já existe (evita "Reunião: 10h" virar empreendimento)
    const nome = allProjects().find(p => norm(p) === norm(m[1].trim()));
    if (nome) return { projeto: nome, titulo: m[2].trim(), tipo };
  }
  return { projeto: "", titulo: v, tipo };
}
function fullText(a) { return (a.tipo === "marco" ? "! " : "") + (a.projeto ? a.projeto + ": " : "") + a.titulo; }

/* =====================================================================
   4. VISUALIZAÇÃO (semanas antes/depois, janela ⏳ Aguardando)
   ===================================================================== */
let view = { antes: 0, depois: 6, lateral: true, modo: "painel" };
try { Object.assign(view, JSON.parse(localStorage.getItem(VIEW_KEY)) || {}); } catch (e) {}
// V1.00.35: o painel (⏳ | hoje | 💰⚑) passa a ser a tela principal, uma vez só; depois vale a escolha do botão de modo
if (!view.painelV) { view.painelV = 1; if (view.modo !== "semana") view.modo = "painel"; try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch (e) {} }
function saveView() { try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch (e) {} }

document.getElementById("addBefore").onclick = () => { view.antes++; saveView(); render(); };
document.getElementById("remBefore").onclick = () => { if (view.antes > 0) { view.antes--; saveView(); render(); } };
document.getElementById("addAfter").onclick  = () => { view.depois++; saveView(); render(); };
document.getElementById("remAfter").onclick  = () => { if (view.depois > 1) { view.depois--; saveView(); render(); } };
let aguardAberto = false;                     // janela ⏳ Aguardando (não fica gravado)
function abrirAguardando(abrir) {
  aguardAberto = abrir; document.body.classList.toggle("aguard-on", abrir);
  if (abrir) { renderSide(); document.getElementById("side").scrollTop = 0; }
}
document.getElementById("toggleSide").onclick = () => abrirAguardando(!aguardAberto);
document.getElementById("aguardBg").onclick = () => abrirAguardando(false);
document.getElementById("aguardX").onclick = () => abrirAguardando(false);
document.addEventListener("keydown", e => {   // Esc fecha a janela ⏳, mas só se não houver outra janelinha/edição aberta por cima
  if (e.key !== "Escape" || !aguardAberto) return;
  if (document.querySelector(".pop, .det-bg") || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
  if ([...document.querySelectorAll(".overlay")].some(o => !o.hidden)) return;
  e.stopImmediatePropagation(); abrirAguardando(false);
}, true);
document.getElementById("goToday").onclick = () => { if (modo3()) { centro3 = iso(today0()); render(); } scrollToToday(true); };
function pagDias() { return [30, 60, 90, 180].includes(+view.pagDias) ? +view.pagDias : 90; }
// modos: painel (⏳ | dia | 💰⚑) · 3 dias (ontem | HOJE | amanhã) · semana. No painel e nos 3 dias o dia do meio anda para trás e para frente
let centro3 = iso(today0());
function modo3() { return view.modo !== "semana"; }
function modoPainel() { return view.modo === "painel"; }
function andar3(n) { centro3 = iso(addDays(new Date(centro3 + "T00:00"), n)); render(); }
document.getElementById("dPrev").onclick = () => andar3(-1);
document.getElementById("dNext").onclick = () => andar3(1);
// campo de data: vai para o dia digitado (Enter, sair do campo ou escolher no calendarinho). Ano entre 2000 e 2100.
(function () {
  const inp = document.getElementById("dData"); let tmr = null;
  const ir = () => { clearTimeout(tmr); const v = inp.value; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && +v.slice(0, 4) >= 2000 && +v.slice(0, 4) <= 2100) { if (v !== centro3) { centro3 = v; render(); } } else inp.value = centro3; };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ir(); } if (e.key === "Escape") { inp.value = centro3; inp.blur(); } e.stopPropagation(); });
  inp.addEventListener("change", () => { clearTimeout(tmr); const v = inp.value; if (/^\d{4}-/.test(v) && +v.slice(0, 4) >= 2000) tmr = setTimeout(ir, 900); });
  inp.addEventListener("blur", () => { if (inp.value !== centro3) ir(); });
})();
const MODOS = ["painel", "3d", "semana"];
const MODO_TXT = { painel: ["◫", "Painel", "Painel: ⏳ aguardando à esquerda, o dia no centro, pagamentos e marcos à direita"],
                   "3d": ["▥", "3 dias", "Mostrar ontem, hoje e amanhã"], semana: ["▦", "Semana", "Mostrar a semana inteira (7 dias por linha)"] };
function proxModo() { return MODOS[(MODOS.indexOf(view.modo) + 1) % MODOS.length] || "painel"; }
document.getElementById("modoBtn").onclick = () => {
  view.modo = proxModo(); centro3 = iso(today0()); saveView(); render(); scrollToToday(false);
};
function scrollToToday(smooth) {
  const el = document.querySelector(".day.today");
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: smooth ? "smooth" : "auto" });
}

