"""Publica no Instagram o post do calendário cujo horário chegou.

Roda no GitHub Actions (ver .github/workflows/instagram.yml).
Usa a API oficial do Instagram (Instagram API with Instagram Login).
Precisa do segredo IG_TOKEN no repositório.
"""
import json, os, sys, time, urllib.parse, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

BRT = timezone(timedelta(hours=-3))  # Brasília, sem horário de verão
BASE = "https://jplissari.github.io/SPHEREJOIAS/posts/midia/"
API = "https://graph.instagram.com"
AQUI = os.path.dirname(os.path.abspath(__file__))
ANTECEDENCIA = timedelta(minutes=15)   # pode sair até 15 min antes
LIMITE_ATRASO = timedelta(hours=20)    # se atrasou mais que isso, pula

def api(method, path, **params):
    params["access_token"] = os.environ["IG_TOKEN"]
    data = urllib.parse.urlencode(params).encode()
    url = f"{API}/{path}"
    if method == "GET":
        req = urllib.request.Request(url + "?" + data.decode())
    else:
        req = urllib.request.Request(url, data=data, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        corpo = e.read().decode(errors="replace").replace(os.environ["IG_TOKEN"], "***")
        raise SystemExit(f"Erro da API ({e.code}) em {path}: {corpo}")

def publicar(p):
    n = f"{p['n']:02d}"
    uid = api("GET", "me", fields="user_id")["user_id"]
    if p["tipo"] == "reel":
        c = api("POST", f"{uid}/media", media_type="REELS", video_url=BASE + n + ".mp4",
                cover_url=BASE + n + "-capa.jpg", caption=p["legenda"], share_to_feed="true")
    else:
        c = api("POST", f"{uid}/media", image_url=BASE + n + ".jpg", caption=p["legenda"])
    cid = c["id"]
    for _ in range(60):  # até 10 min processando
        st = api("GET", cid, fields="status_code,status").get("status_code")
        if st == "FINISHED":
            break
        if st in ("ERROR", "EXPIRED"):
            raise SystemExit(f"Instagram recusou a mídia do post {n}: {st}")
        time.sleep(10)
    else:
        raise SystemExit(f"Mídia do post {n} não ficou pronta a tempo")
    m = api("POST", f"{uid}/media_publish", creation_id=cid)
    info = api("GET", m["id"], fields="permalink")
    return {"media_id": m["id"], "link": info.get("permalink"),
            "publicado_em": datetime.now(BRT).isoformat(timespec="minutes")}

def main():
    if not os.environ.get("IG_TOKEN"):
        print("IG_TOKEN não configurado: nada publicado.")
        return
    if os.environ.get("SO_TESTE") == "true":
        me = api("GET", "me", fields="user_id,username,account_type")
        print(f"Token OK: @{me.get('username')} ({me.get('account_type')})")
        return
    cal = json.load(open(os.path.join(AQUI, "calendario.json"), encoding="utf-8"))
    fp = os.path.join(AQUI, "publicados.json")
    feitos = json.load(open(fp, encoding="utf-8"))
    agora = datetime.now(BRT)
    for p in cal:
        k = str(p["n"])
        if k in feitos:
            continue
        quando = datetime.fromisoformat(f"{p['data']}T{p['hora']}").replace(tzinfo=BRT)
        if agora + ANTECEDENCIA < quando:
            continue
        if agora - quando > LIMITE_ATRASO:
            print(f"Post {k} ({p['tema']}) passou do horário há muito tempo: pulado.")
            feitos[k] = {"pulado": True, "motivo": "atraso"}
            continue
        print(f"Publicando post {k}: {p['tema']}")
        feitos[k] = publicar(p)
        print("Publicado:", feitos[k].get("link"))
        break  # no máximo um por execução
    json.dump(feitos, open(fp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main()
