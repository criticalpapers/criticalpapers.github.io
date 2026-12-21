#!/usr/bin/env python3
"""Monta edicoes/index.json a partir de todos os arquivos edicoes/AAAA-MM-DD.json
(edições semanais) e edicoes/AAAA-MM-DD-menno.json (lotes de artigos indicados
por um especialista que o leitor acompanha, que ficam na lista "menno" e não mudam a edição da semana).

Rode depois de criar uma edição ou um lote novo:  python3 scripts/gerar-indice.py
Também confere os campos obrigatórios de cada artigo e as questões de cada arquivo
(pelo menos 2 por artigo; uma questão pode valer para mais de um artigo) e para com
erro se faltar algo.
"""
import json, pathlib, re, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PASTA = RAIZ / "edicoes"
AREAS = {"terapia-intensiva", "medicina-emergencia", "clinica-medica", "fisiopatologia-mbe"}
OBRIG = ["id", "area", "titulo", "original", "autores", "revista", "ano", "doi", "tipo",
         "nota", "nivel", "umaLinha", "porque", "ficha", "numeros", "secoes",
         "limitacoes", "aplicacao", "glossario", "perguntas", "minutos"]

QTIPOS = {"multipla", "discursiva"}
QOBRIG = ["id", "tipo", "estilo", "banca", "nivel", "artigos", "enunciado", "resposta"]
# Guia completo em questoes/BANCA.md
BANCAS = ["Faculdade", "ENADE", "EF referência", "Medicina", "Biomedicina", "Fisioterapia", "Ortopedia", "Nutrição"]
SAUDE = {"Medicina", "Biomedicina", "Fisioterapia", "Ortopedia", "Nutrição"}
NIVEIS = ["lembrar", "entender", "aplicar", "analisar", "avaliar", "criar"]

arquivos = []
for f in sorted(PASTA.glob("*.json")):
    m = re.fullmatch(r"\d{4}-\d{2}-\d{2}(-menno)?\.json", f.name)
    if m:
        arquivos.append((f, bool(m.group(1)), json.loads(f.read_text(encoding="utf-8"))))
todos_ids = {a.get("id") for _, _, e in arquivos for a in e.get("artigos", [])}


def conferir_questoes(f, e, erros):
    qs = e.get("questoes")
    if not isinstance(qs, list) or not qs:
        erros.append(f"{f.name}: falta a lista questoes (pelo menos 2 por artigo)")
        return
    vistos, conta = set(), {a.get("id"): 0 for a in e.get("artigos", [])}
    for q in qs:
        rot = f"{f.name} / questão {q.get('id')}"
        for c in QOBRIG:
            if not q.get(c):
                erros.append(f"{rot}: falta o campo {c}")
        if q.get("id") in vistos:
            erros.append(f"{rot}: id repetido")
        vistos.add(q.get("id"))
        if q.get("tipo") not in QTIPOS:
            erros.append(f"{rot}: tipo deve ser multipla ou discursiva")
        if q.get("tipo") == "multipla":
            alt = q.get("alternativas") or []
            if not 4 <= len(alt) <= 5:
                erros.append(f"{rot}: múltipla escolha precisa de 4 ou 5 alternativas")
            if not isinstance(q.get("correta"), int) or not 0 <= q["correta"] < len(alt):
                erros.append(f"{rot}: campo correta inválido (índice da alternativa, começando em 0)")
        for aid in q.get("artigos") or []:
            if aid not in todos_ids:
                erros.append(f"{rot}: artigo {aid} não existe no app")
            if aid in conta:
                conta[aid] += 1
    for aid, n in conta.items():
        if n < 2:
            erros.append(f"{f.name}: o artigo {aid} tem {n} questão(ões); o mínimo é 2")
    # Banca e nível (questoes/BANCA.md)
    cats, niv = set(), []
    for q in qs:
        cat = next((b for b in BANCAS if str(q.get("banca", "")).startswith(b)), None)
        if not cat:
            erros.append(f"{f.name} / questão {q.get('id')}: banca deve começar com uma destas: {', '.join(BANCAS)}")
        cats.add(cat)
        if q.get("nivel") not in NIVEIS:
            erros.append(f"{f.name} / questão {q.get('id')}: nivel deve ser um destes: {', '.join(NIVEIS)}")
        else:
            niv.append(NIVEIS.index(q["nivel"]))
    cats.discard(None)
    if len(cats) < 2:
        erros.append(f"{f.name}: use pelo menos 2 bancas diferentes")
    if not cats & SAUDE:
        erros.append(f"{f.name}: inclua pelo menos 1 questão de banca de curso de saúde vizinho ({', '.join(sorted(SAUDE))})")
    if niv:
        if sum(n >= 2 for n in niv) / len(niv) < 0.6:
            erros.append(f"{f.name}: pelo menos 60% das questões devem ser de nível aplicar ou acima")
        if sum(n <= 1 for n in niv) > 1:
            erros.append(f"{f.name}: no máximo 1 questão de nível lembrar ou entender")
        if not any(n >= 4 for n in niv):
            erros.append(f"{f.name}: inclua pelo menos 1 questão de nível avaliar ou criar")


edicoes, menno, ids, dois, erros = [], [], set(), {}, []
for f, eh_menno, e in arquivos:
    conferir_questoes(f, e, erros)
    if e.get("id") != f.stem:
        erros.append(f"{f.name}: id da edição deve ser {f.stem}")
    for a in e.get("artigos", []):
        for c in OBRIG:
            if c not in a:
                erros.append(f"{f.name} / {a.get('id')}: falta o campo {c}")
        if a.get("area") not in AREAS:
            erros.append(f"{f.name} / {a.get('id')}: área inválida {a.get('area')}")
        if eh_menno and not a.get("post"):
            erros.append(f"{f.name} / {a.get('id')}: falta o campo post (link do post original)")
        if a.get("id") in ids:
            erros.append(f"artigo repetido: {a.get('id')}")
        ids.add(a.get("id"))
        doi = (a.get("doi") or "").lower()
        if doi and doi in dois:
            erros.append(f"DOI repetido: {doi} ({dois[doi]} e {a.get('id')})")
        dois[doi] = a.get("id")
    (menno if eh_menno else edicoes).append({
        "id": e["id"], "numero": e.get("numero"), "data": e.get("data", e["id"]),
        "titulo": e.get("titulo"), "chamada": e.get("chamada", ""),
        "dica": (e.get("dica") or {}).get("titulo", ""),
        "questoes": len(e.get("questoes") or []),
        "artigos": [{k: a.get(k) for k in ("id", "area", "titulo", "umaLinha", "nota", "nivel",
                                            "minutos", "revista", "ano", "doi", "tipo", "post")
                     if k != "post" or eh_menno}
                    for a in e.get("artigos", [])],
    })

if erros:
    print("\n".join(erros)); sys.exit(1)

edicoes.sort(key=lambda x: x["id"], reverse=True)
menno.sort(key=lambda x: x["id"], reverse=True)
datas = [x["id"][:10] for x in edicoes + menno]
(PASTA / "index.json").write_text(
    json.dumps({"atualizado": max(datas) if datas else None, "edicoes": edicoes, "menno": menno},
               ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"index.json: {len(edicoes)} edições, {len(menno)} lotes de indicados, {len(ids)} artigos, "
      f"{sum(x['questoes'] for x in edicoes + menno)} questões")
