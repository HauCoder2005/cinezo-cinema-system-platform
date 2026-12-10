#!/usr/bin/env bash
set -euo pipefail

# Run from anywhere; DB_URL, DB_USERNAME and DB_PASSWORD must be exported.
backend_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
: "${DB_URL:?Set DB_URL to jdbc:postgresql://host:port/database}"
: "${DB_USERNAME:?Set DB_USERNAME}"
: "${DB_PASSWORD:?Set DB_PASSWORD}"

if [[ ! "$DB_URL" =~ ^jdbc:postgresql://([^/:]+):([0-9]+)/([A-Za-z_][A-Za-z0-9_]*)$ ]]; then
    echo "DB_URL must be jdbc:postgresql://host:port/database (simple database name)." >&2
    exit 2
fi

db_host=${BASH_REMATCH[1]}
db_port=${BASH_REMATCH[2]}
db_name=${BASH_REMATCH[3]}

if ! command -v java >/dev/null 2>&1 && [[ -x /opt/intellij/jbr/bin/java ]]; then
    export JAVA_HOME=/opt/intellij/jbr
    export PATH="$JAVA_HOME/bin:$PATH"
fi

for command_name in psql createdb java; do
    if ! command -v "$command_name" >/dev/null 2>&1; then
        echo "Missing required command: $command_name" >&2
        exit 2
    fi
done

export PGHOST="$db_host" PGPORT="$db_port" PGUSER="$DB_USERNAME" PGPASSWORD="$DB_PASSWORD"

if [[ $(psql -X -A -t -v ON_ERROR_STOP=1 -d postgres \
    -c "select count(*) from pg_database where datname = '$db_name'") == 0 ]]; then
    createdb --owner="$DB_USERNAME" "$db_name"
    echo "Created database $db_name"
else
    echo "Database $db_name already exists"
fi

export FLYWAY_URL="$DB_URL" FLYWAY_USER="$DB_USERNAME" FLYWAY_PASSWORD="$DB_PASSWORD"
cd "$backend_dir"
./mvnw -Dflyway.locations=filesystem:src/main/resources/db/migration/postgresql flyway:migrate

psql -X -A -t -v ON_ERROR_STOP=1 -d "$db_name" \
    -c 'select version, description, success from flyway_schema_history order by installed_rank;'
