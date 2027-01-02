"""Landing nas três línguas: confere a estrutura e refaz os textos para revisão.

uso: python scripts/landing.py          confere data/landing e escreve .revisao/textos.en.md e textos.es.md
     python scripts/landing.py check    só confere (sai com 1 se houver problema)

pt.yaml, en.yaml e es.yaml têm de ter as mesmas chaves, nas mesmas linhas: para repetir uma mudança do
português, basta ir à mesma linha nos outros dois. Precisa de PyYAML.
"""
import sys
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "data" / "landing"


def chaves(no, caminho=""):
    """caminho -> linha de cada chave, item e texto do YAML"""
    saida = {}
    if isinstance(no, yaml.MappingNode):
        for k, v in no.value:
            c = f"{caminho}.{k.value}"
            saida[c] = k.start_mark.line + 1
            if c != ".textos.lista":  # cada língua tem os seus textos do blog
                saida.update(chaves(v, c))
    elif isinstance(no, yaml.SequenceNode):
        for i, v in enumerate(no.value):
            saida[f"{caminho}[{i}]"] = v.start_mark.line + 1
            saida.update(chaves(v, f"{caminho}[{i}]"))
    return saida


def conferir():
    base = chaves(yaml.compose((DADOS / "pt.yaml").read_text(encoding="utf-8")))
    erros = []
    for lingua in ("en", "es"):
        outra = chaves(yaml.compose((DADOS / f"{lingua}.yaml").read_text(encoding="utf-8")))
        erros += [f"{lingua}: falta {c} (linha {n} do pt)" for c, n in base.items() if c not in outra]
        erros += [f"{lingua}: {c} não existe no pt (linha {n})" for c, n in outra.items() if c not in base]
        erros += [f"{lingua}: {c} está na linha {outra[c]}, no pt está na {n}" for c, n in base.items() if c in outra and outra[c] != n]
    return erros


def textos(lingua, nome, comum):
    d = yaml.safe_load((DADOS / f"{lingua}.yaml").read_text(encoding="utf-8"))
    o = []
    p = lambda *l: o.extend([*l, ""])
    titulo = lambda n, t: p("---", f"## {n}. {t}")
    a, i, t, f, e, c = (d[k] for k in ("abertura", "ideia", "atividades", "familia", "espaco", "contacto"))
    p(f"# Landing em {nome}: textos para revisão",
      f"Gerado a partir de `data/landing/{lingua}.yaml` com `python scripts/landing.py`. Corrija lá, não aqui.")
    p(f"**Título da página:** {d['meta']['titulo']}", "", f"**Descrição:** {d['meta']['descricao']}",
      "", "**Menu:** " + " · ".join(m["nome"] for m in d["menu"]))
    titulo(1, "Abertura")
    p(f"### {a['frase']}", "", a["apoio"])
    p(f"**Botão:** {a['botao']}" + (f" · **Ligação:** {a['ligacao']}" if d["textos"]["lista"] else ""))
    p(a["discreta"], "", a["aviso"])
    titulo(2, i["titulo"])
    p(" ".join(i["passos"]))
    p("**Legendas do desenho:** " + ", ".join(i["legendas"].values()))
    for x in i["paragrafos"]:
        p(x)
    titulo(3, t["titulo"])
    for k in ("vingtsun", "filosofia", "consultoria", "mentorias"):
        p(f"### {t[k]['titulo']}")
        for x in t[k]["paragrafos"]:
            p(x)
        for x in t[k].get("detalhes", []):
            p(f"**{x['termo']}.** {x['texto']}")
        if "legenda" in t[k].get("foto", {}):
            p(f"*Foto: {t[k]['foto']['legenda']}{' ' + comum['licenca_filosofia']['nome'] if k == 'filosofia' else ''}*")
    titulo(4, f["titulo"])
    p(f"### {f['nome']} {comum['nome_kung_fu']}")
    for x in f["paragrafos"]:
        p(x)
    p(f"*Foto: {f['foto']['legenda']}*")
    p("", f"### {f['linhagem']['titulo']}")
    for x in comum["linhagem"]:
        y = f["linhagem"]["pessoas"].get(x.get("id"), x)
        resto = d["ui"]["geracoes"][x["geracao"] - 1] if "geracao" in x else y["resto"]
        o.append(f"- **{y['nome']}**" + (f", {resto}" if resto else ""))
    p("")
    p("*Fotos: " + "; ".join(x["legenda"] for x in f["linhagem"]["transmissao"].values()) + "*")
    p(f"### {f['instituto']['titulo']}")
    for x in f["instituto"]["paragrafos"]:
        p(x)
    p(f"**Ligação:** {f['instituto']['ligacao']['nome']} ({f['instituto']['ligacao']['href']})")
    p(f"*Foto: {f['instituto']['foto']['legenda']}*")
    titulo(5, d["textos"]["titulo"])
    if d["textos"]["lista"]:
        for x in d["textos"]["lista"]:
            p(f"- `{x['pagina']}/`: {x['resumo']}")
        p(f"**Ligação:** {d['textos']['ligacao']['nome']} ({d['textos']['ligacao']['href']})")
    else:
        p("Esta secção não aparece enquanto não houver textos do blog nesta língua.")
    titulo(6, e["titulo"])
    for x in comum["locais"]:
        p(f"### {x['cidade']}", "", ", ".join([*filter(None, [e.get(x["id"], {}).get("nome")]), *x["linhas"]]).replace("\u00a0", " "))
        if "mapa" in x:
            p(f"**Ligação:** {e['mapa']}")
        if x["id"] in e:
            p(e[x["id"]]["paragrafo"])
            p(f"**Ligação:** {e[x['id']]['ligacao']['nome']} ({e[x['id']]['ligacao']['href']})")
    titulo(7, c["titulo"])
    p(c["paragrafo"])
    p(f"**Botão:** {c['botao']} (leitores de ecrã: {c['botaoNome']})")
    for k, v in (("whatsapp", comum["contacto"]["whatsapp_texto"]), ("email", comum["contacto"]["email"]), ("horario", c["horario"])):
        p(f"{c['rotulos'][k]}: {v}")
    p(f"**Mensagem do WhatsApp:** {c['mensagem'].strip()}")
    novo = "\n".join(o).rstrip() + "\n"
    ficheiro = RAIZ / ".revisao" / f"textos.{lingua}.md"
    ficheiro.parent.mkdir(exist_ok=True)
    ficheiro.write_text(novo, encoding="utf-8", newline="\n")


erros = conferir()
print("\n".join(erros) or "landing: as três línguas têm a mesma estrutura, nas mesmas linhas")
if sys.argv[1:] != ["check"]:
    comum = yaml.safe_load((DADOS / "comum.yaml").read_text(encoding="utf-8"))
    for lingua, nome in (("en", "inglês"), ("es", "espanhol")):
        textos(lingua, nome, comum)
sys.exit(1 if erros else 0)
