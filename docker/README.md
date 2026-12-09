# Local Docker services

Run commands from the repository root. Image references are centralized in
`docker-compose.yml` under `x-images`; service configuration lives in
`docker/<service>/`, and persistent files live in `volumes/<service>/`.
Docker itself stores image layers in its managed image store, not these bind mounts.

Copy `.env.example` to `.env` if needed and replace the Langfuse secret placeholders.
PostgreSQL and MinIO settings are shared with all their consumers. Credentials used
in connection URLs must be URL-safe. Published ports accept local connections only.

## Start services as needed

```sh
docker compose config --quiet
docker compose up -d --wait mysql redis
docker compose up -d --wait langfuse-web langfuse-worker
docker compose up -d --wait milvus
docker compose up -d --wait nginx prometheus grafana
docker compose up -d --wait mongo postgres kafka
docker compose up -d ubuntu22 ubuntu24
docker compose exec ubuntu22 bash
docker compose exec ubuntu24 bash
docker compose up -d nix
docker compose exec nix bash
```

Plain `docker compose up -d --wait` starts MySQL, Redis, MongoDB, PostgreSQL
and Nginx. Start the other services by naming them or enabling a profile.

| Profile      | Services                           |
| ------------ | ---------------------------------- |
| `tracing`    | Langfuse, ClickHouse and MinIO     |
| `vector`     | Milvus, etcd and MinIO             |
| `messaging`  | Kafka                              |
| `monitoring` | Prometheus and Grafana             |
| `tools`      | Ubuntu 22.04, Ubuntu 24.04 and Nix |

Both Ubuntu services mount `~/github` at `/root/github` and `~/Downloads` at
`/root/Downloads`. These host directories must exist and are writable from Ubuntu.

`mc` and `milvus-volume-init` are initialization jobs, not additional servers. They
finish with exit code zero. Start their consumers with `--wait`; when running the
initialization jobs directly, use `docker compose up mc` without `--wait`.

## Ubuntu host egress

The `ubuntu22` and `ubuntu24` tool containers carry no proxy configuration. They
rely on the host's TUN-mode proxy: Docker Desktop NATs container egress through
the host, where the Clash Verge TUN default route takes over.

Requirements:

- Clash Verge running in TUN mode.
- No manual proxy in Docker Desktop (Settings → Resources → Proxies). That value
  is applied to container egress and resolved on the host, where
  `host.docker.internal` does not resolve; a stale entry fails every container
  connection with `500 ... lookup host.docker.internal: no such host`.

Verify that TUN carries container traffic:

```sh
docker compose --profile tools run --rm ubuntu22 \
  bash -c 'exec 3<>/dev/tcp/www.google.com/443'
```

A silent exit means the connection succeeded. Programs that ignore proxy
environment variables, such as SSH, follow the same route. Docker image pulls use
[Docker Desktop's proxy settings](https://docs.docker.com/desktop/features/networking/#using-docker-desktop-with-a-proxy)
and are unaffected by the containers' network configuration.

Re-add `http_proxy`/`https_proxy` (and the uppercase variants) to a service if
that container should use an explicit proxy instead.

## Nix

Use `docker compose exec nix nix --version` to check the running service or
`docker compose run --rm --no-deps nix` for a disposable shell. Flakes and the
`nix` command are enabled. Files in `/workspace` are stored in `volumes/nix/workspace`.

The image supplies the base store. New packages stay in the container's writable
layer across stops and starts. Removing or recreating the container discards downloaded
packages and container-local profiles. A disposable shell removes its writable layer
on exit. Keeping `/nix` in the container avoids copying the bundled store into a volume.

Nix deduplicates new store files and skips saving local build logs. During builds,
when free space on the store filesystem falls below 4 GiB, Nix collects unused paths
until 8 GiB is free or it runs out of eligible paths. To collect unused store paths
in the running service, use `docker compose exec nix nix store gc`.

## Images and storage

Versions checked on 2026-10-06. Fixed release tags keep database major versions
predictable; mutable release channels are pinned to the manifests tested locally.

| Service                | Image version                                           | Persistent directory                                                  | Local port      |
| ---------------------- | ------------------------------------------------------- | --------------------------------------------------------------------- | --------------- |
| MySQL                  | `mysql:26.7.0`                                          | `volumes/mysql/data`                                                  | 3306            |
| Redis                  | `redis:8.10.2-alpine`                                   | `volumes/redis/data`                                                  | 6379            |
| MongoDB                | `mongo:9.0.2`                                           | `volumes/mongo/data`, `volumes/mongo/configdb`                        | 27017           |
| PostgreSQL             | `postgres:18.6-alpine`                                  | `volumes/postgres/data/18/docker`                                     | 5432            |
| MinIO                  | Chainguard MinIO, digest pinned                         | `volumes/minio/data`                                                  | 9000, 9001      |
| MinIO client           | Chainguard MinIO client, digest pinned                  | None                                                                  | None            |
| Langfuse web / worker  | Official `:4` manifests reporting 4.53.0, digest pinned | Shared PostgreSQL, ClickHouse, Redis, MinIO                           | 3100 / internal |
| ClickHouse             | `clickhouse/clickhouse-server:26.9.11.2-alpine`         | `volumes/clickhouse/data`                                             | Internal        |
| etcd                   | `quay.io/coreos/etcd:v3.7.2`                            | `volumes/etcd/data`                                                   | Internal        |
| Milvus                 | `milvusdb/milvus:v3.0.2`                                | `volumes/milvus/data`, shared etcd and MinIO                          | 19530, 9091     |
| Kafka                  | `apache/kafka:4.3.1`                                    | `volumes/kafka/data`, `volumes/kafka/config`, `volumes/kafka/secrets` | 9092            |
| Nginx                  | `nginx:1.31.6-alpine-slim`                              | `volumes/nginx/html` (website files)                                  | 8080            |
| Prometheus             | `prom/prometheus:v3.15.0`                               | `volumes/prometheus/data`                                             | 9090            |
| Grafana                | `grafana/grafana:13.2.3`                                | `volumes/grafana/data`                                                | 3000            |
| Ubuntu 22 (`ubuntu22`) | `ubuntu:22.04`                                          | `volumes/ubuntu22/workspace`                                          | None            |
| Ubuntu 24 (`ubuntu24`) | `ubuntu:24.04`                                          | `volumes/ubuntu24/workspace`                                          | None            |
| Nix                    | `nixos/nix:2.36.0`, digest pinned                       | `volumes/nix/workspace`                                               | None            |

The PostgreSQL mount targets `/var/lib/postgresql`, as required by the PostgreSQL
18+ image layout. Old database directories are not migrated. MinIO initializes the
valid S3 bucket names `langfuse` and `milvus`; bucket names need at least three characters.
Grafana provisions a Prometheus datasource at `http://prometheus:9090`.
Kafka host clients use `localhost:9092`; Compose clients use `kafka:19092`.
Milvus has a 2 GiB memory limit for this local setup.

Redis uses the current
[Docker official Alpine image](https://github.com/docker-library/official-images/blob/master/library/redis).
Its server options are passed directly to `redis-server`, including AOF persistence, warning logging and the
`noeviction` policy needed by Langfuse's queues. RedisInsight is no longer bundled,
and port 8001 is no longer published.

One upstream lifecycle exception: [MinIO Community is archived](https://github.com/minio/minio).
The maintained Chainguard builds follow the storage choice in
[Langfuse's official Compose](https://github.com/langfuse/langfuse/blob/main/docker-compose.yml).
These builds are from Chainguard, not MinIO upstream.

Other version sources: [Docker official image definitions](https://github.com/docker-library/official-images/tree/master/library),
[Kafka](https://kafka.apache.org/blog/), [Milvus](https://github.com/milvus-io/milvus/releases),
[etcd](https://github.com/etcd-io/etcd/releases), [ClickHouse](https://github.com/ClickHouse/ClickHouse/releases),
[Prometheus](https://github.com/prometheus/prometheus/releases),
[Grafana](https://github.com/grafana/grafana/releases). The pulled Langfuse image labels
confirm the web and worker versions and source revision match.

## Disk and logs

- New containers use Docker's compressed `local` logging driver. Docker deletes
  the oldest file when rotation exceeds two 1 MiB files. Rotation is size-based.
  A running container keeps the log options it was created with until it is
  recreated. Preserve any development tools installed in its writable layer
  before replacing a tool container.
- Application log thresholds are warning or error. The MySQL, PostgreSQL and
  MongoDB wrappers filter informational server output from the official
  entrypoints. Some image startup scripts still print unclassified status lines.
- Redis uses AOF for persistence and skips separate periodic RDB snapshots.
  ClickHouse and Kafka write application logs to the container stream.
  ClickHouse retains the diagnostic `system.query_log` table for one day
  because Langfuse reads it. The ClickHouse log directory uses a 16 MiB tmpfs.
- MySQL uses 32 MiB of InnoDB redo capacity and disables binary logging.
  PostgreSQL targets 32–128 MiB of WAL. WAL may temporarily exceed that range
  under load or while PostgreSQL retains records needed for recovery.
- Kafka checks retention every five minutes and deletes eligible segments after
  24 hours or approximately 64 MiB **per partition**. Segments roll after 16 MiB
  or an hour. The active segment and internal topics affect total disk use.
- Prometheus retains metrics for one day or 128 MiB of stored blocks. WAL and
  current head data need additional space.
- etcd limits its backend quota to 512 MiB, retains two WAL files and two snapshots,
  and compacts revisions automatically. These limits do not periodically defragment
  the backend file; use `etcdctl defrag` when necessary.
- Grafana does not automatically preinstall optional plugins. User database and
  object storage records are kept until explicitly deleted.

Inspect usage with `docker system df` and `du -sh volumes/*`. Stop unused services
with `docker compose stop <service>`. Pull only selected services to avoid downloading
every image. To update a pinned manifest, inspect the upstream image, update its digest
in `x-images`, then validate and recreate that service.

`docker compose down` removes this project's containers and network; bind-mounted
files under `volumes/` remain on disk even with `down -v`.

## Database initialization

Starting a service with an empty data directory recreates its required system
catalogs and configured empty databases. MySQL also runs files from `sql/` on
first boot. Starting Langfuse applies its migrations and creates the bootstrap
organization and project using the environment configuration.
