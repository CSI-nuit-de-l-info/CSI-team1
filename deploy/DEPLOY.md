# Déploiement de Horizon 2046 (CSI-team1) sur csi.nuit2026.com

Ce guide remplace CSI-team2 par CSI-team1 sur le même VPS et le même domaine. CSI-team2 reste intact et peut être remis en ligne en une minute.

## Architecture

| Élément | Valeur |
| --- | --- |
| Code | `/home/csi/CSI-team1` (clone de `CSI-nuit-de-l-info/CSI-team1`, branche `main`) |
| Python | `/home/csi/CSI-team1/backend/venv` (Python 3.12, `backend/requirements-prod.txt`) |
| Variables | `/home/csi/CSI-team1/backend/.env` (modèle : `backend/.env.example`) |
| SQLite | `/home/csi/csi-team1-data/db.sqlite3` (hors du dépôt) |
| API | `csi-team1.service` : Gunicorn `museum_api.wsgi` sur `127.0.0.1:8001` |
| Frontend | build Vite `frontend/dist`, publié dans `/var/www/csi.nuit2026.com/frontend` |
| Nginx | `/etc/nginx/sites-available/csi.nuit2026.com` (modèle : `deploy/nginx-csi.nuit2026.com.conf`) |
| Sauvegardes | `/home/csi/backups` |

Pas d'admin Django ni de fichiers statiques Django : l'API ne renvoie que du JSON. Les vues du musée sont des paramètres de requête sur `/` (`/?view=map`, `/?exhibit=webb`…).

Node.js 22.12 ou ultérieur est nécessaire pour le build. Il est attendu dans `~/.local/node/bin`.

## 1. Préparation (sans sudo, le site en ligne n'est pas modifié)

```bash
node -v || echo "Installer Node.js 22.12+ dans ~/.local/node"
cd ~ && git clone -b main https://github.com/CSI-nuit-de-l-info/CSI-team1.git
mkdir -p ~/csi-team1-data ~/backups && chmod 700 ~/csi-team1-data
cd ~/CSI-team1/backend
SK=$(python3 -c "import secrets; print(secrets.token_urlsafe(64))")
sed "s|^DJANGO_SECRET_KEY=.*|DJANGO_SECRET_KEY=$SK|" .env.example > .env && chmod 600 .env && unset SK
bash ~/CSI-team1/deploy/deploy.sh          # venv, migrate, check --deploy, build (sans publier)
```

## 2. Installation et test du service sur le port 8001 (sudo)

```bash
sudo install -m 644 /home/csi/CSI-team1/deploy/csi-team1.service /etc/systemd/system/csi-team1.service
sudo systemctl daemon-reload
sudo systemctl enable --now csi-team1
systemctl --no-pager status csi-team1 | head -12

H=(-H "Host: csi.nuit2026.com" -H "X-Forwarded-Proto: https")
for u in / /api/exhibits/ /api/investigation/ /api/account/; do
  curl -s -o /dev/null -w "%{http_code} $u\n" "${H[@]}" http://127.0.0.1:8001$u
done
curl -s "${H[@]}" -H "Content-Type: application/json" -d '{"stage":"signalement","choice":"observation"}' \
  -w "\n%{http_code} resolve\n" http://127.0.0.1:8001/api/investigation/resolve/ | tail -1
curl -s -o /dev/null -w "%{http_code} CSI-team2 toujours actif\n" "${H[@]}" http://127.0.0.1:8000/api/
```

Résultat attendu : `200` partout. Django sert aussi `/` et `/assets/` depuis `frontend/dist`. Pour voir le musée dans un navigateur avant la bascule, ouvrir un tunnel depuis le PC (`ssh -L 8001:127.0.0.1:8001 csi@77.216.173.13`), puis http://localhost:8001. La connexion aux comptes n'y fonctionne pas, car les cookies sécurisés exigent HTTPS.

## 3. Sauvegarde de CSI-team2 (avant la bascule)

```bash
B=~/backups/csi-team2-$(date +%Y%m%d-%H%M%S) && mkdir -p "$B" && echo "$B" > ~/backups/LAST_TEAM2
rsync -a /var/www/csi.nuit2026.com/frontend/ "$B/frontend/"
cp -p /etc/nginx/sites-available/csi.nuit2026.com "$B/nginx-csi.nuit2026.com.conf"
[ -f ~/CSI-team2/backend/db.sqlite3 ] && python3 -c "import sqlite3,sys; sqlite3.connect(sys.argv[1]).backup(sqlite3.connect(sys.argv[2]))" ~/CSI-team2/backend/db.sqlite3 "$B/db.sqlite3"
cp -p ~/CSI-team2/backend/.env "$B/env" && chmod 600 "$B/env"
ls -la "$B"
```

`/var/www/csi.nuit2026.com/static`, `/home/csi/CSI-team2` et `csi-team2.service` ne sont pas modifiés.

## 4. Bascule vers CSI-team1

```bash
rsync -a --delete ~/CSI-team1/frontend/dist/ /var/www/csi.nuit2026.com/frontend/
sudo install -m 644 /home/csi/CSI-team1/deploy/nginx-csi.nuit2026.com.conf /etc/nginx/sites-available/csi.nuit2026.com
if sudo nginx -t; then sudo systemctl reload nginx && echo "BASCULE OK"
else sudo install -m 644 "$(cat ~/backups/LAST_TEAM2)/nginx-csi.nuit2026.com.conf" /etc/nginx/sites-available/csi.nuit2026.com
     rsync -a --delete "$(cat ~/backups/LAST_TEAM2)/frontend/" /var/www/csi.nuit2026.com/frontend/
     echo "nginx -t a échoué : CSI-team2 restauré"; fi
```

Vérification publique (depuis le VPS ou le PC) :

```bash
curl -sI https://csi.nuit2026.com/ | head -1
curl -s https://csi.nuit2026.com/ | grep -o "<title>.*</title>"
curl -s -o /dev/null -w "%{http_code} api\n" https://csi.nuit2026.com/api/exhibits/
curl -s -o /dev/null -w "%{http_code} spa fallback\n" "https://csi.nuit2026.com/?view=map"
```

Puis, dans un navigateur : la frise, une exposition, l'enquête, la création d'un compte et la connexion.

## 5. Retour arrière vers CSI-team2

CSI-team2 tourne toujours sur le port 8000 tant qu'il n'a pas été arrêté.

```bash
B=$(cat ~/backups/LAST_TEAM2)
rsync -a --delete "$B/frontend/" /var/www/csi.nuit2026.com/frontend/
sudo install -m 644 "$B/nginx-csi.nuit2026.com.conf" /etc/nginx/sites-available/csi.nuit2026.com
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl start csi-team2      # seulement s'il avait été arrêté
curl -s https://csi.nuit2026.com/api/
```

## 6. Après validation (facultatif)

Arrêter CSI-team2 sans rien supprimer : `sudo systemctl disable --now csi-team2`. Ses fichiers, sa base et son `.env` restent en place.

## Mises à jour suivantes

```bash
bash ~/CSI-team1/deploy/deploy.sh --publish   # sauvegarde la base, migre, reconstruit et publie le frontend
sudo systemctl restart csi-team1
```
