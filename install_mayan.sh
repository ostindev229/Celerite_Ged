#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$HOME/Mayan-EDMS"
VENV_DIR="${PROJECT_DIR}/.venv"

DB_NAME="mayan"
DB_USER="mayan"
DB_PASS="mayandbpass"

RABBIT_USER="mayan"
RABBIT_PASS="mayanrabbitpass"
RABBIT_VHOST="mayan"

REDIS_PASS="mayanredispassword"

MEDIA_ROOT="${PROJECT_DIR}/media"

echo "[0/9] Vérification Python..."
if ! command -v python >/dev/null 2>&1; then
  echo "Erreur: 'python' introuvable. Charge pyenv d'abord."
  exit 1
fi

PY_VER="$(python - <<'PY'
import sys
print(f"{sys.version_info.major}.{sys.version_info.minor}")
PY
)"

if [[ "$PY_VER" != "3.10" ]]; then
  echo "Erreur: Python 3.10 requis, version actuelle: $(python --version)"
  echo "Active pyenv: pyenv shell 3.10.13"
  exit 1
fi

echo "[1/9] Installation dépendances système..."
sudo apt-get update
sudo apt-get install -y \
  python3 python3-venv python3-dev build-essential gcc \
  exiftool gettext gnupg graphviz libcairo2 libffi-dev \
  libjpeg-dev libpng-dev libmagic1 \
  libpq-dev libsasl2-dev libldap2-dev \
  poppler-utils sane-utils tesseract-ocr libreoffice \
  postgresql postgresql-contrib redis-server rabbitmq-server

echo "[2/9] Démarrage services..."
sudo systemctl enable --now postgresql redis-server rabbitmq-server

echo "[3/9] PostgreSQL..."
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';"

sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1 || \
  sudo -u postgres createdb -O "${DB_USER}" "${DB_NAME}"

echo "[4/9] RabbitMQ..."
sudo rabbitmqctl list_users | grep -q "^${RABBIT_USER}\b" || \
  sudo rabbitmqctl add_user "${RABBIT_USER}" "${RABBIT_PASS}"

sudo rabbitmqctl list_vhosts | grep -q "^${RABBIT_VHOST}$" || \
  sudo rabbitmqctl add_vhost "${RABBIT_VHOST}"

sudo rabbitmqctl set_permissions -p "${RABBIT_VHOST}" "${RABBIT_USER}" ".*" ".*" ".*"

echo "[5/9] Redis..."
sudo sed -i \
  '/^maxmemory-policy /d;/^save ""/d;/^databases /d;/^requirepass /d' \
  /etc/redis/redis.conf

echo "maxmemory-policy allkeys-lru" | sudo tee -a /etc/redis/redis.conf >/dev/null
echo 'save ""' | sudo tee -a /etc/redis/redis.conf >/dev/null
echo "databases 3" | sudo tee -a /etc/redis/redis.conf >/dev/null
echo "requirepass ${REDIS_PASS}" | sudo tee -a /etc/redis/redis.conf >/dev/null

sudo systemctl restart redis-server

echo "[6/9] Environnement Python..."
cd "${PROJECT_DIR}"

python -m venv "${VENV_DIR}"
# shellcheck disable=SC1091
source "${VENV_DIR}/bin/activate"

python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install psycopg2 redis amqp

echo "[7/9] Préparation MEDIA_ROOT..."
mkdir -p "${MEDIA_ROOT}"

echo "[8/9] Variables Mayan..."
cat > "${PROJECT_DIR}/.env.local.mayan" <<EOF
export MAYAN_DATABASES="{'default': {'ENGINE':'django.db.backends.postgresql','NAME':'${DB_NAME}','USER':'${DB_USER}','PASSWORD':'${DB_PASS}','HOST':'127.0.0.1'}}"
export MAYAN_CELERY_BROKER_URL="amqp://${RABBIT_USER}:${RABBIT_PASS}@127.0.0.1:5672/${RABBIT_VHOST}"
export MAYAN_CELERY_RESULT_BACKEND="redis://:${REDIS_PASS}@127.0.0.1:6379/1"
export MAYAN_LOCK_MANAGER_BACKEND="mayan.apps.lock_manager.backends.redis_lock.RedisLock"
export MAYAN_LOCK_MANAGER_BACKEND_ARGUMENTS="{'redis_url':'redis://:${REDIS_PASS}@127.0.0.1:6379/2'}"
export MAYAN_MEDIA_ROOT="${MEDIA_ROOT}"
EOF

# shellcheck disable=SC1091
source "${PROJECT_DIR}/.env.local.mayan"

echo "[9/9] Initialisation Mayan..."
./manage.py common_initial_setup --settings=mayan.settings.development

echo
echo "✅ Terminé."
echo "Pour relancer plus tard :"
echo "cd ${PROJECT_DIR}"
echo "source .venv/bin/activate"
echo "source .env.local.mayan"
echo "./manage.py runserver --settings=mayan.settings.development"
echo "URL: http://127.0.0.1:8000"
