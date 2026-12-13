"""Monta o app do computador (agenda-de-atividades.html) juntando os módulos de fonte/pc/ na ordem de fonte/pc/ordem.txt.

Os pedaços "privado:" (dados de exemplo dos briefings, logo da Blue, ícone, moldes do Word, modelo de infraestrutura)
NUNCA vão para o GitHub. Eles vêm de uma destas fontes:
  --privado PASTA          pasta com os arquivos privados (padrão: /mnt/project-files/fonte-privada, se existir)
  --privado-de ARQUIVO     tira os pedaços privados de um agenda-de-atividades.html já instalado (qualquer versão recente)

Uso:   python3 fonte/montar_pc.py [--privado PASTA | --privado-de ARQUIVO.html] [--saida ARQUIVO.html]
Extra: python3 fonte/montar_pc.py --conferir      (só confere que nada privado está nos módulos do GitHub)
       python3 fonte/montar_pc.py --extrair-privado ARQUIVO.html --para PASTA   (recria a pasta privada)
"""
import os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
PC = os.path.join(AQUI, 'pc')
SAIDA_PADRAO = '/home/claude/agenda-de-atividades.html'
PRIV_PADRAO = ['/mnt/project-files/fonte-privada', '/home/claude/privado']

# O que é proibido nos módulos públicos (fonte/pc/): definições dos dados privados, CNPJs e imagens embutidas
PROIBIDO = [r'^const (BR_SEMENTES|BLUE_LOGO|MD_MOLDES|MD_INFRA_PADRAO)\b', r'\d{2}\.\d{3}\.\d{3}/\d{4}-?\d{0,2}',
            r'base64,[A-Za-z0-9+/]{200}', r'^<link rel="icon"']

def ordem():
    itens = []
    for l in open(os.path.join(PC, 'ordem.txt'), encoding='utf-8'):
        l = l.strip()
        if l and not l.startswith('#'):
            lado, rel = l.split(':', 1)
            assert lado in ('pc', 'privado'), l
            itens.append((lado, rel))
    return itens

def ler(p):
    return open(p, encoding='utf-8', newline='').read()

def conferir():
    erros = []
    for lado, rel in ordem():
        if lado != 'pc': continue
        for n, linha in enumerate(ler(os.path.join(PC, rel)).split('\n'), 1):
            for r in PROIBIDO:
                if re.search(r, linha): erros.append(f'{rel}:{n} contém dado privado ({r})')
    # também nenhum arquivo privado pode estar dentro do repositório
    for raiz, _, arqs in os.walk(os.path.dirname(AQUI)):
        if '.git' in raiz: continue
        for a in arqs:
            if a in ('br_sementes.js', 'blue_logo.js', 'md_moldes.js', 'md_infra_padrao.js', 'favicon.html', 'atividades.json'):
                erros.append(f'arquivo privado dentro do repositório: {os.path.join(raiz, a)}')
    return erros

def extrair_privado(html):
    """Tira os pedaços privados de um agenda-de-atividades.html completo (devolve {nome: texto})."""
    L = html.split('\n')
    def linha(prefixo):
        idx = [i for i, l in enumerate(L) if l.startswith(prefixo)]
        if len(idx) != 1: sys.exit(f'não achei (ou achei repetido) no HTML: {prefixo}')
        return idx[0]
    out = {}
    out['favicon.html'] = L[linha('<link rel="icon"')] + '\n'
    out['blue_logo.js'] = L[linha('const BLUE_LOGO = ')] + '\n'
    out['md_infra_padrao.js'] = L[linha('const MD_INFRA_PADRAO = ')] + '\n'
    out['md_moldes.js'] = L[linha('const MD_MOLDES = ')] + '\n'
    i = linha('const BR_SEMENTES = {')
    a = i - 1 if L[i - 1].startswith('// Dados tirados') else i
    j = i
    while L[j] != '};': j += 1
    out['br_sementes.js'] = '\n'.join(L[a:j + 1]) + '\n'
    return out

def montar(fonte_priv, saida):
    priv = {}
    if isinstance(fonte_priv, dict): priv = fonte_priv
    partes = []
    for lado, rel in ordem():
        if lado == 'pc': partes.append(ler(os.path.join(PC, rel)))
        elif rel in priv: partes.append(priv[rel])
        else: partes.append(ler(os.path.join(fonte_priv, rel)))
    html = ''.join(partes)
    open(saida, 'w', encoding='utf-8', newline='').write(html)
    v = re.search(r'const APP_VERSAO = "([^"]+)"', html)
    print(f'ok: {saida} montado com {len(partes)} pedaços ({len(html):,} caracteres) · versão {v and v.group(1)}')

if __name__ == '__main__':
    a = sys.argv[1:]
    def arg(nome, padrao=None):
        return a[a.index(nome) + 1] if nome in a else padrao
    erros = conferir()
    if erros:
        print('\n'.join(erros)); sys.exit('PARADO: há dado privado nos módulos públicos.')
    if '--conferir' in a:
        print('ok: nenhum dado privado nos módulos de fonte/pc/'); sys.exit(0)
    if '--extrair-privado' in a:
        dest = arg('--para') or sys.exit('falta --para PASTA')
        os.makedirs(dest, exist_ok=True)
        for nome, txt in extrair_privado(ler(arg('--extrair-privado'))).items():
            open(os.path.join(dest, nome), 'w', encoding='utf-8', newline='').write(txt)
        print('ok: pasta privada recriada em', dest); sys.exit(0)
    if '--privado-de' in a:
        fonte = extrair_privado(ler(arg('--privado-de')))
    else:
        fonte = arg('--privado') or next((p for p in PRIV_PADRAO if os.path.isdir(p)), None)
        if not fonte: sys.exit('Pasta privada não encontrada. Use --privado PASTA ou --privado-de agenda-de-atividades.html')
    montar(fonte, arg('--saida', SAIDA_PADRAO))
