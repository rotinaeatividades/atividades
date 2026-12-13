"""V1.00.38: ao escolher o arquivo do app com a pasta de backup ainda sem autorização (ex.: o app mudou
de pasta ou de conta do Google), não aparece mais o erro em inglês do navegador. O app avisa em português
e oferece o botão Autorizar, que autoriza a pasta, faz o backup do dia e copia o app. A cópia do app no backup passa a se chamar "App de Atividades-V….html". Só dados fictícios."""
import os
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

DB = {"versao": 1, "atividades": [{"id": "a1", "titulo": "Atividade comum", "projeto": "Residencial Alfa", "data": "2026-12-11"}],
      "cores": {"Residencial Alfa": "#2e7df3"}}

# pasta de backup que imita o navegador: sem autorização, gravar dá o mesmo erro em inglês do print do usuário
FAKES = """() => {
  const negado = () => { throw new DOMException("The request is not allowed by the user agent or the platform in the current context.", "NotAllowedError"); };
  const nf = () => { throw new DOMException("not found", "NotFoundError"); };
  const arqs = new Map(); window.bkArqs = arqs;
  window.permPasta = "prompt"; window.respostaPedido = "granted"; window.pedidos = 0;
  window.pastaBk = { name: "BKP de Tarefas JSON", kind: "directory",
    queryPermission: async () => permPasta,
    requestPermission: async () => { pedidos++; permPasta = respostaPedido; return permPasta; },
    getFileHandle: async (n, o) => { if (permPasta !== "granted") negado(); if (!arqs.has(n) && !(o && o.create)) nf();
      return { getFile: async () => arqs.get(n), createWritable: async () => ({ write: async b => arqs.set(n, b), close: async () => {} }) }; },
    removeEntry: async n => arqs.delete(n), entries: async function* () { for (const n of arqs.keys()) yield [n, { kind: "file" }]; } };
  window.appNovo = { name: "Atividades.html", kind: "file", queryPermission: async () => "granted", requestPermission: async () => "granted",
    getFile: async () => new File(['const APP_VERSAO = "V1.00.38";'], "Atividades.html", { type: "text/html" }) };
  window.showOpenFilePicker = async () => [appNovo];
  const idbOriginal = idbSet;
  idbSet = (k, v) => ["appHandle", "backupDir"].includes(k) ? Promise.resolve() : idbOriginal(k, v);
}"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768})
    ctx.add_init_script("""(() => { const R = Date; const f = new R('2026-12-11T09:30:00').getTime();
      class D extends R { constructor(...a) { if (!a.length) super(f); else super(...a); } static now() { return f; } } window.Date = D; })()""")
    pg = ctx.new_page(); erros = []; dialogos = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: (dialogos.append(d.message), d.dismiss()))
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { db = normalizeDb(d); rollover(); document.getElementById('overlay').hidden = true; render(); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.40", "PC mostra V1.00.40")
    pg.evaluate(FAKES)

    print("--- situação do usuário: pasta de backup com 'falta autorizar'")
    pg.evaluate("async () => { backupDir = pastaBk; appHandle = null; await backupIfNeeded(); }")
    ok(pg.evaluate("backupState") == "auth", "Backup mostra 'falta autorizar'")
    ok(pg.evaluate("async () => { appHandle = appNovo; const r = await backupApp(true); appHandle = null; return r; }") == "pasta",
       "backupApp percebe a pasta sem autorização (devolve 'pasta', sem erro)")
    pg.evaluate("openAjustes('sArq')"); pg.wait_for_timeout(300)
    pg.click("#cfAppBtn"); pg.wait_for_timeout(400)
    ok(not any("getFileHandle" in d or "not allowed" in d for d in dialogos), "Não aparece mais o erro em inglês")
    ok(dialogos == [], f"Nenhuma janela de erro (apareceu: {dialogos})")
    t = pg.locator(".toast")
    ok(t.count() == 1 and "Falta autorizar a pasta de backup" in t.inner_text() and "BKP de Tarefas JSON" in t.inner_text(), "Aviso em português com o nome da pasta")
    ok(t.locator("button").inner_text() == "Autorizar", "Aviso tem o botão Autorizar")
    ok(pg.evaluate("appHandle && appHandle.name") == "Atividades.html", "A escolha do arquivo do app ficou guardada")
    pg.screenshot(path=f"{OUT}/v138_aviso_autorizar_1366.png")

    print("--- clicar em Autorizar")
    t.locator("button").click(); pg.wait_for_timeout(500)
    ok(pg.evaluate("pedidos") == 1, "Pede a permissão da pasta ao navegador")
    ok(pg.evaluate("backupState") == "ok", "Backup fica ✓ (autorizado)")
    nomes = pg.evaluate("[...bkArqs.keys()]")
    ok("atividades-backup-2026-12-11.json" in nomes, "Backup da lista de hoje gravado")
    ok("App de Atividades-V1.00.40.html" in nomes, "Cópia do app gravada com o nome novo: App de Atividades-V1.00.40.html")
    ok("app copiado" in pg.locator(".toast").inner_text(), "Confirmação em português")
    pg.screenshot(path=f"{OUT}/v138_autorizado_1366.png")

    print("--- se o usuário recusar a permissão")
    pg.evaluate("() => { bkArqs.clear(); permPasta = 'prompt'; respostaPedido = 'denied'; pedidos = 0; appHandle = null; }")
    pg.evaluate("async () => { await backupIfNeeded(); }")
    pg.click("#cfAppBtn"); pg.wait_for_timeout(300)
    pg.locator(".toast button").click(); pg.wait_for_timeout(300)
    ok("não foi autorizada" in pg.locator(".toast").inner_text() and dialogos == [], "Recusou: aviso calmo, sem erro")
    ok(pg.evaluate("bkArqs.size") == 0, "Nada gravado sem autorização")

    print("--- pasta já autorizada continua igual")
    pg.evaluate("() => { permPasta = 'granted'; appHandle = null; }")
    pg.click("#cfAppBtn"); pg.wait_for_timeout(300)
    ok("App copiado para a pasta de backup" in pg.locator(".toast").inner_text(), "Copia direto, como antes")
    print("--- nome novo da cópia e limpeza das antigas (ficam as 10 últimas versões, nome antigo ou novo)")
    ok("App de Atividades-V1.00.40.html" in pg.locator("#cfApp").inner_text(), "Ajustes mostra o nome novo da cópia")
    pg.evaluate("""async () => { bkArqs.clear();
      for (let i = 20; i <= 37; i++) bkArqs.set(`agenda-de-atividades-V1.00.${i}.html`, 'x');
      await backupApp(true); await new Promise(r => setTimeout(r, 200)); }""")
    apps = sorted(n for n in pg.evaluate("[...bkArqs.keys()]") if n.endswith(".html"))
    print("  ficaram:", apps)
    ok(len(apps) == 10, f"Ficam 10 cópias do app ({len(apps)})")
    ok("App de Atividades-V1.00.40.html" in apps and "agenda-de-atividades-V1.00.37.html" in apps and "agenda-de-atividades-V1.00.29.html" in apps
       and "agenda-de-atividades-V1.00.28.html" not in apps, "Apaga as mais antigas e mantém a nova + as 9 anteriores (nome antigo)")
    ok(erros == [], f"Sem erros de JavaScript {erros}")
    br.close()

print("RESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): {falhas}")
