# Local Docker services

Run commands from the repository root with a recent Docker Compose installation. Image references live in [docker-compose.yml](../docker-compose.yml) under `x-images`. All published ports bind to 127.0.0.1. This setup uses public development passwords, unauthenticated Redis and plaintext Kafka. Keep it on a trusted development machine.

## Choose a storage mode

### Disposable tests

Use the temporary project for short-lived data. Start only the services you need.

```sh
pnpm docker:tmp:up postgres redis
pnpm docker:tmp --profile '*' ps -a
pnpm docker:tmp:down
```

**Stopping, restarting or recreating a container discards its tmpfs data.** Recreate dependent services together to avoid inconsistencies. The separate `hangtiancheng-tmp` project applies [ephemeral.yml](ephemeral.yml) to replace database, queue, monitoring, vector and tracing data mounts with tmpfs. Each mount grows on demand up to 512 MiB and may use swap. A full mount can stop writes. Increase the budget or switch to persistent storage for larger datasets.

The two projects share host ports. Stop conflicting services before switching. Docker still uses disk space for images, writable layers and logs. Tool workspaces, Nginx content and initialization scripts remain host mounts.

### Persistent development

Plain `docker compose up -d --wait` starts only Nginx. Other services start when named or enabled through a profile. Automatic restarts are disabled. Run up again after a configuration change.

```sh
pnpm dc:up postgres redis
pnpm dc:ps
pnpm dc:logs postgres
pnpm dc:stop postgres redis
```

| Command             | Alias          | Behavior                                                                                                                                               |
| ------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dc`           |                | Pass arguments through to Docker Compose                                                                                                               |
| `pnpm docker:up`    | `pnpm dc:up`   | Start selected services in the background and wait for health checks                                                                                   |
| `pnpm docker:ps`    | `pnpm dc:ps`   | List all profiles, including completed jobs                                                                                                            |
| `pnpm docker:logs`  | `pnpm dc:logs` | Follow logs starting with the last 100 lines                                                                                                           |
| `pnpm docker:stop`  | `pnpm dc:stop` | Stop named services, or all project containers if no names are supplied                                                                                |
| `pnpm docker:down`  | `pnpm dc:down` | Remove all project containers and networks, including tool containers and their writable layers                                                        |
| `pnpm docker:tmp`   |                | Run Compose in the temporary project. Use `docker:tmp:up` to start services and `docker:tmp:down` to remove containers, networks and anonymous volumes |
| `pnpm docker:usage` |                | Show disk usage across the Docker engine                                                                                                               |
| `pnpm docker:check` |                | Check Compose configuration and environment generation without pulling images                                                                          |

## Profiles and connections

Naming a service brings in its dependencies. For example, `pnpm dc:up grafana` also starts Prometheus. A profile command such as `pnpm dc --profile db up -d --wait` includes default services. Avoid enabling every profile at once.

Paths below are relative to `volumes/` in persistent mode.

| Profile         | Service                          | Host port      | Storage and access                                                                     |
| --------------- | -------------------------------- | -------------- | -------------------------------------------------------------------------------------- |
| Default         | nginx                            | 8080           | Read-only `nginx/html`. Supply index.html for the homepage. Use /healthz for readiness |
| db              | mysql                            | 3306           | `mysql/data`, user `user`, database `db0`                                              |
| db              | mongo                            | 27017          | `mongo/data` and `mongo/configdb`. Authenticate root against admin                     |
| db, tracing     | postgres                         | 5432           | `postgres/data` mounted at /var/lib/postgresql for PostgreSQL 18                       |
| db, tracing     | redis                            | 6379           | `redis/data`                                                                           |
| tracing, vector | minio, mc                        | 9000, 9001     | API and console. `minio/data` holds both buckets. The client uses the server image     |
| tracing         | langfuse-web, langfuse-worker    | 3100, internal | Shared PostgreSQL, Redis, ClickHouse and MinIO                                         |
| tracing         | check-tracing, clickhouse        | Internal       | Credentials checked before ClickHouse starts with `clickhouse/data`                    |
| vector          | milvus, milvus-volume-init, etcd | 19530, 9091    | `milvus/data`, `etcd/data` and MinIO. Milvus has a 2 GiB memory limit                  |
| messaging       | kafka                            | 9092           | `kafka/data`, `kafka/config`, `kafka/secrets`. Use kafka:19092 inside Compose          |
| monitoring      | prometheus, grafana              | 9090, 3000     | `prometheus/data`, `grafana/data`. Grafana admin user is root                          |
| tools           | ubuntu22, ubuntu24, nix          | None           | Each mounts its own `<service>/workspace` at /workspace                                |

`mc`, `check-tracing` and `milvus-volume-init` should exit with code zero. Run one-off tasks with `docker compose run --rm <job>`. Using `up --wait` on a job alone can report a failure even after a successful exit.

## Initialization

Default services work without an environment file. For Langfuse, generate credentials before first use.

```sh
pnpm env:init
pnpm dc run --rm --no-deps check-tracing
pnpm dc:up langfuse-web langfuse-worker
```

- The generator copies [.env.example](../.env.example), replaces placeholders independently and creates .env with mode 0600. Compare existing files with the template for missing settings. Keep .env and expanded Compose output private.
- PostgreSQL and MinIO credentials appear in connection URLs. Use URL-safe letters, digits, hyphens and underscores. Back up the 64-character hexadecimal encryption key and salt alongside the data. Changing them can prevent access to existing records.
- Open [Langfuse](http://localhost:3100) with `LANGFUSE_USER_EMAIL` and `LANGFUSE_USER_PASSWORD`. The first boot runs migrations and initializes a local organization and project. SDK clients use the base URL and project keys. The environment and flush settings in the template are for client SDKs.
- MySQL runs files from `sql/` only when initializing empty storage. Editing .env does not change existing database credentials or migrate old data directories. Back up data and check storage layouts before major upgrades.
- Grafana provisions Prometheus at `http://prometheus:9090`. The [scrape configuration](prometheus/prometheus.yml) also targets /metrics on host ports 8091, 19101 and 19102. These targets show DOWN when the corresponding host applications are absent.

## Tool containers

```sh
pnpm dc:up ubuntu22
pnpm dc exec ubuntu22 bash
pnpm dc:up ubuntu24
pnpm dc exec ubuntu24 bash
pnpm dc run --rm --no-deps nix
```

Both Ubuntu images require existing `~/github` and `~/Downloads` directories. These are read-only under /root. Write to /workspace. The containers have no explicit proxy configuration. For a host TUN setup, check the host route and Docker Desktop proxy settings if name resolution fails. Test connectivity inside Ubuntu with `bash -c 'exec 3<>/dev/tcp/www.google.com/443'`.

Nix enables flakes and nix-command, deduplicates store files and skips build logs. During builds it attempts to reclaim space below 4 GiB free until 8 GiB is free or eligible paths run out. Use `pnpm dc exec nix nix store gc` to reclaim unreferenced paths. Packages and profiles in the writable layer disappear when the container is removed.

## Disk budgets and troubleshooting

| Component            | Policy                                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker logs          | Compressed local driver, two 256 KiB files per container. Native database entrypoints preserve startup diagnostics                                                          |
| MySQL and MongoDB    | Binary logs disabled and 32 MiB redo capacity for MySQL. MongoDB uses zstd for new collections and disables diagnostic collection                                           |
| PostgreSQL and Redis | Compressed WAL with a 32–64 MiB target. Redis syncs AOF every second, allows automatic rewrites from 4 MiB, skips scheduled snapshots and uses noeviction                   |
| Kafka                | Four hours or 16 MiB per partition. Segments roll at 4 MiB or 15 minutes. Retention checks run every five minutes. New offset and transaction topics use one partition each |
| Prometheus           | One-minute scrapes, six hours or 32 MiB of stored blocks and compressed WAL                                                                                                 |
| ClickHouse           | Two-hour query_log retention, reduced system logging and a 16 MiB tmpfs log directory                                                                                       |
| etcd                 | 128 MiB backend quota, 500 revisions, two snapshots and two WAL files. After compaction, run `pnpm dc exec etcd etcdctl defrag` during maintenance if needed                |

Retention targets do not cap total disk usage. Active segments, preallocation, WAL, indexes and compaction need extra room. User tables, objects and trace records can keep growing. Shorter retention can delete older metrics and messages after recreation. Check etcd usage before reaching its quota.

Run `du -sh volumes/*` for host data and `docker system df -v` for images, containers, Docker volumes and build cache. Bind mounts survive down. Back up data before deleting files or replacing containers. Pull only the services you need. After changing image tags or digests, run `pnpm docker:check` and start affected services individually. For Linux permission failures, compare bind-mount ownership with the image's runtime user.
