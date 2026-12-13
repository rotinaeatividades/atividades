"""V1.00.44 (PC): código dividido em módulos (fonte/pc/) + montar_pc.py, que junta tudo no mesmo arquivo único.
Confere: a montagem é idêntica à versão anterior (só muda o número da versão), nada privado nos módulos do GitHub,
pasta privada recriável a partir do HTML instalado, celular gerado igual, e o app abre e funciona (telas sem erros,
mesmas imagens da versão anterior). Variáveis: PC_HTML (montado), PC_ANTIGO (V1.00.43 completo, opcional) e PRIVADO (pasta)."""
import os, re, sys, glob, shutil, subprocess, tempfile, filecmp
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTE = os.path.join(RAIZ, 'fonte'); PCDIR = os.path.join(FONTE, 'pc'); MONTAR = os.path.join(FONTE, 'montar_pc.py')
PC_HTML = os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
ANTIGO = os.environ.get("PC_ANTIGO", "")
PRIV = os.environ.get("PRIVADO", "/mnt/project-files/fonte-privada")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
VERSAO = "V1.00.44"
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)
def rodar(*a, **kw):
    return subprocess.run([sys.executable, MONTAR, *a], capture_output=True, text=True, **kw)
tmp = tempfile.mkdtemp()
ler = lambda p: open(p, encoding='utf-8', newline='').read()

print("--- módulos e ordem")
ordem = [l.strip() for l in open(os.path.join(PCDIR, 'ordem.txt'), encoding='utf-8') if l.strip() and not l.startswith('#')]
pcs = [l[3:] for l in ordem if l.startswith('pc:')]; privs = [l[8:] for l in ordem if l.startswith('privado:')]
ok(all(os.path.isfile(os.path.join(PCDIR, f)) for f in pcs), f"Todos os {len(pcs)} módulos da ordem existem")
soltos = [os.path.relpath(f, PCDIR) for f in glob.glob(PCDIR + '/**/*.*', recursive=True) if f.endswith(('.js', '.css', '.html'))]
ok(sorted(soltos) == sorted(pcs), "Nenhum módulo solto fora da ordem")
ok(sorted(privs) == sorted(['favicon.html', 'br_sementes.js', 'blue_logo.js', 'md_infra_padrao.js', 'md_moldes.js']), "5 pedaços privados na ordem")
maior = max(len(ler(os.path.join(PCDIR, f)).split('\n')) for f in pcs)
ok(maior <= 700, f"Módulos pequenos (o maior tem {maior} linhas; limite 700)")
leia = ler(os.path.join(PCDIR, 'LEIA-ME.md')) if os.path.isfile(os.path.join(PCDIR, 'LEIA-ME.md')) else ''
ok(leia and all(os.path.basename(f) in leia for f in pcs), "LEIA-ME.md do fonte/pc lista todos os módulos")

print("--- segurança")
r = rodar('--conferir'); ok(r.returncode == 0, "Conferência: nenhum dado privado nos módulos públicos")
ok(not any(os.path.basename(f) in ('atividades.json', 'agenda-de-atividades.html', 'config.js.bak') or f.endswith(tuple(privs))
           for f in glob.glob(RAIZ + '/**/*', recursive=True) if '.git' not in f), "Repositório sem atividades.json, sem o HTML do PC e sem arquivo privado")
falso = os.path.join(tmp, 'falso'); shutil.copytree(FONTE, falso)
with open(os.path.join(falso, 'pc', pcs[-2]), 'a', encoding='utf-8') as f: f.write('const BLUE_LOGO = "x";\n')
r = subprocess.run([sys.executable, os.path.join(falso, 'montar_pc.py'), '--conferir'], capture_output=True, text=True)
ok(r.returncode != 0 and 'PARADO' in (r.stdout + r.stderr), "Se alguém puser o logo num módulo, a montagem PARA")
with open(os.path.join(falso, 'pc', pcs[-2]), 'w', encoding='utf-8') as f: f.write(ler(os.path.join(PCDIR, pcs[-2])) + '// CNPJ 12.345.678/0001-90\n')
r = subprocess.run([sys.executable, os.path.join(falso, 'montar_pc.py'), '--conferir'], capture_output=True, text=True)
ok(r.returncode != 0, "Se aparecer um CNPJ num módulo, a montagem PARA")
r = rodar('--privado', os.path.join(tmp, 'nao-existe'), '--saida', os.path.join(tmp, 'x.html'))
ok(r.returncode != 0 and not os.path.exists(os.path.join(tmp, 'x.html')), "Sem a pasta privada: erro claro e nenhum arquivo pela metade")

print("--- montagem")
r = rodar('--privado', PRIV, '--saida', os.path.join(tmp, 'a.html')); ok(r.returncode == 0, "Monta com a pasta privada")
novo = ler(os.path.join(tmp, 'a.html'))
ok(novo == ler(PC_HTML), "Montagem igual ao arquivo entregue (PC_HTML)")
r = rodar('--privado-de', PC_HTML, '--saida', os.path.join(tmp, 'b.html'))
ok(r.returncode == 0 and ler(os.path.join(tmp, 'b.html')) == novo, "Montar tirando o privado do HTML instalado dá o mesmo arquivo")
r = rodar('--extrair-privado', PC_HTML, '--para', os.path.join(tmp, 'priv'))
ok(r.returncode == 0 and all(filecmp.cmp(os.path.join(tmp, 'priv', n), os.path.join(PRIV, n), shallow=False) for n in privs), "Pasta privada recriada do HTML é idêntica")
ok(f'const APP_VERSAO = "{VERSAO}"' in novo, f"Versão {VERSAO} no arquivo montado")
ok(novo.count('<script>') == novo.count('</script>') + novo.count('<\\/script>') and novo.endswith('</script>\n</body>\n</html>\n'), "Arquivo montado completo (scripts fechados, termina em </html>)")
for nome in ['BR_SEMENTES', 'BLUE_LOGO', 'MD_MOLDES', 'MD_INFRA_PADRAO']:
    ok(len(re.findall(rf'^const {nome} = ', novo, re.M)) == 1, f"{nome} presente uma única vez no app montado")
if ANTIGO and os.path.isfile(ANTIGO):
    velho = ler(ANTIGO)
    dif = [(a, b) for a, b in zip(velho.split('\n'), novo.split('\n')) if a != b]
    ok(len(velho.split('\n')) == len(novo.split('\n')) and len(dif) == 1 and 'APP_VERSAO' in dif[0][1], "Comparado à V1.00.43: só muda a linha da versão")
    fn = lambda s: sorted(re.findall(r'^(?:async )?function (\w+)\(', s, re.M))
    ok(fn(velho) == fn(novo), f"Mesmas {len(fn(novo))} funções da versão anterior")

print("--- celular")
cel = os.path.join(tmp, 'index.html')
r = subprocess.run([sys.executable, os.path.join(FONTE, 'build.py')], capture_output=True, text=True,
                   env={**os.environ, 'PC_HTML': PC_HTML, 'TEMPLATE': os.path.join(FONTE, 'index.template.html'), 'SAIDA': cel})
ok(r.returncode == 0 and ler(cel) == ler(os.path.join(RAIZ, 'index.html')), "Celular gerado do app montado = index.html publicado")
ok(len(re.findall(r'BR_SEMENTES|52\.933|_LOGO', ler(cel))) == 0, "Celular sem dados de exemplo e sem logo")

print("--- telas (1366x768)")
DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": "a1", "titulo": "Pedir alvará", "projeto": "Residencial Alfa", "data": "2026-12-13"},
                     {"id": "a2", "titulo": "Cobrar projeto", "projeto": "Residencial Beta", "data": "2026-12-13", "aguardando": {"quem": "IVAN", "desde": "2026-12-10", "ate": "2026-12-18"}}],
      "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#5fc77a"}}
def telas(url, pref):
    erros, fotos = [], {}
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        pg = br.new_page(viewport={"width": 1366, "height": 768})
        pg.on("pageerror", lambda e: erros.append(str(e))); pg.on("dialog", lambda d: d.accept())
        pg.clock.install(time="2026-12-13T12:00:00")   # mesma data e hora nas duas versões
        pg.goto("file://" + url); pg.wait_for_timeout(600)
        pg.evaluate("""d => { db = normalizeDb(d); persist = () => {};
          db.briefings = { "Residencial Alfa": novoBriefing({ ident: { "Nome comercial": "Residencial Alfa" } }) };
          document.getElementById('overlay').hidden = true; rollover(); render(); }""", DB)
        pg.wait_for_timeout(300)
        passos = [("painel", "null"), ("briefing", "abrirBriefing('Residencial Alfa')"),
                  ("financeiro", "fecharBriefing(); document.getElementById('tabGas').click()"),
                  ("memorial", "document.getElementById('tabAgenda').click(); abrirMemorial('Residencial Alfa')")]
        for nome, js in passos:
            try: pg.evaluate(js)
            except Exception as e: erros.append(f"{nome}: {e}")
            pg.wait_for_timeout(400)
            pg.add_style_tag(content="*{animation:none!important;transition:none!important;caret-color:transparent!important}")
            pg.mouse.move(0, 760); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(800)
            # o número da versão aparece no topo: igualar o texto para comparar as telas das duas versões
            pg.evaluate("""() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
              while (w.nextNode()) w.currentNode.nodeValue = w.currentNode.nodeValue.replace(/V1\\.00\\.4\\d/g, 'V1.00.44'); }""")
            f = f"{OUT}/v144_{pref}_{nome}_1366.png"; pg.screenshot(path=f); fotos[nome] = f
        info = pg.evaluate("[APP_VERSAO, typeof BLUE_LOGO, BR_SEMENTES && Object.keys(BR_SEMENTES).length, MD_MOLDES && Object.keys(MD_MOLDES).length]")
        br.close()
    return erros, fotos, info
erros, fotos, info = telas(PC_HTML, "novo")
ok(not erros, f"Painel, briefing, financeiro e memorial abrem sem erro {erros[:2]}")
ok(info[0] == VERSAO and info[1] == 'string' and info[2] > 0 and info[3] > 0, "Dentro do app: versão, logo, briefings de exemplo e moldes do Word carregados")
if ANTIGO and os.path.isfile(ANTIGO):
    from PIL import Image, ImageChops
    e2, f2, _ = telas(ANTIGO, "antigo")
    for nome in fotos:
        a, b = Image.open(fotos[nome]).convert('RGB'), Image.open(f2[nome]).convert('RGB')
        d = ImageChops.difference(a, b).convert('L')
        diferentes = sum(1 for v in d.getdata() if v > 8)     # ignora arredondamento invisível de 1-2 tons
        ok(diferentes == 0, f"Tela '{nome}' igual à da V1.00.43 (pixel a pixel; {diferentes} pontos diferentes)")

shutil.rmtree(tmp, ignore_errors=True)
print("RESULTADO: " + ("TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): {falhas}"))
