-- =============================================================================
-- Unified Data Platform — Multi-Tenant Schema
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Tenancy ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS organizations (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug        TEXT UNIQUE NOT NULL,
  name        TEXT NOT NULL,
  plan        TEXT NOT NULL DEFAULT 'free',   -- free | pro | enterprise
  settings    JSONB NOT NULL DEFAULT '{}',    -- feature flags, ai limits, etc.
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email          TEXT NOT NULL,
  password_hash  TEXT NOT NULL,
  display_name   TEXT,
  org_role       TEXT NOT NULL DEFAULT 'analyst',  -- admin | analyst | viewer
  is_active      BOOLEAN NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, email)
);
CREATE INDEX idx_users_org_id ON users(org_id);
CREATE INDEX idx_users_email   ON users(email);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT UNIQUE NOT NULL,       -- SHA-256 of raw token
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_hash    ON refresh_tokens(token_hash);

-- ── Projects ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS projects (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id       UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  description  TEXT,
  settings     JSONB NOT NULL DEFAULT '{}',
  archived_at  TIMESTAMPTZ,
  created_by   UUID NOT NULL REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, name)
);
CREATE INDEX idx_projects_org_id ON projects(org_id);

CREATE TABLE IF NOT EXISTS project_members (
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL DEFAULT 'analyst',  -- owner | analyst | viewer
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);
CREATE INDEX idx_project_members_user_id ON project_members(user_id);

-- ── Connectors ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS connectors (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id      UUID REFERENCES projects(id) ON DELETE SET NULL,
  name            TEXT NOT NULL,
  type            TEXT NOT NULL,       -- csv | json | postgresql | mysql | s3 | rest_api
  config_enc      TEXT NOT NULL,       -- AES-256-GCM encrypted JSON (base64)
  last_tested_at  TIMESTAMPTZ,
  test_status     TEXT DEFAULT 'untested',  -- ok | failed | untested
  created_by      UUID NOT NULL REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, name)
);
CREATE INDEX idx_connectors_org_id     ON connectors(org_id);
CREATE INDEX idx_connectors_project_id ON connectors(project_id);

-- ── Datasets ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS datasets (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id     UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  connector_id   UUID REFERENCES connectors(id) ON DELETE SET NULL,
  name           TEXT NOT NULL,
  lifecycle      TEXT NOT NULL DEFAULT 'registered',
  schema_json    JSONB NOT NULL DEFAULT '[]',    -- ColumnSchema[]
  storage_path   TEXT,
  storage_layer  TEXT NOT NULL DEFAULT 'bronze', -- bronze | silver | gold
  row_count      BIGINT,
  size_bytes     BIGINT,
  version        INT NOT NULL DEFAULT 1,
  parent_id      UUID REFERENCES datasets(id),   -- lineage shortcut
  created_by     UUID NOT NULL REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, name)
);
CREATE INDEX idx_datasets_org_id      ON datasets(org_id);
CREATE INDEX idx_datasets_project_id  ON datasets(project_id);
CREATE INDEX idx_datasets_lifecycle   ON datasets(lifecycle);
CREATE INDEX idx_datasets_layer       ON datasets(storage_layer);

-- ── Lineage ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS lineage_edges (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  source_id   UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  target_id   UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  edge_type   TEXT NOT NULL DEFAULT 'derived_from',  -- derived_from | joined_with | unioned_with
  recipe_id   UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_id, target_id, edge_type)
);
CREATE INDEX idx_lineage_source ON lineage_edges(source_id);
CREATE INDEX idx_lineage_target ON lineage_edges(target_id);

-- ── Catalog ───────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS catalog_tags (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  dataset_id      UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  tag             TEXT NOT NULL,
  classification  TEXT,   -- PII | SENSITIVE | PUBLIC | INTERNAL
  added_by        UUID REFERENCES users(id),
  added_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (dataset_id, tag)
);
CREATE INDEX idx_catalog_tags_dataset_id ON catalog_tags(dataset_id);
CREATE INDEX idx_catalog_tags_org_id     ON catalog_tags(org_id);

-- ── Governance ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS governance_policies (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id       UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  policy_type  TEXT NOT NULL,   -- access_control | retention | masking | classification
  rules_json   JSONB NOT NULL DEFAULT '{}',
  enabled      BOOLEAN NOT NULL DEFAULT true,
  created_by   UUID NOT NULL REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_governance_policies_org_id ON governance_policies(org_id);

-- ── Audit Log (append-only, no FK cascades — history survives deletions) ─────

CREATE TABLE IF NOT EXISTS audit_log (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id         UUID NOT NULL,
  user_id        UUID,
  action         TEXT NOT NULL,
  resource_type  TEXT NOT NULL,
  resource_id    UUID,
  details_json   JSONB NOT NULL DEFAULT '{}',
  ip_address     INET,
  occurred_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_log_org_id      ON audit_log(org_id);
CREATE INDEX idx_audit_log_user_id     ON audit_log(user_id);
CREATE INDEX idx_audit_log_occurred_at ON audit_log(occurred_at DESC);
CREATE INDEX idx_audit_log_action      ON audit_log(action);

-- ── Flows (orchestration) ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS flows (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  nodes_json  JSONB NOT NULL DEFAULT '[]',
  edges_json  JSONB NOT NULL DEFAULT '[]',
  created_by  UUID NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_flows_project_id ON flows(project_id);

CREATE TABLE IF NOT EXISTS flow_runs (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  flow_id       UUID NOT NULL REFERENCES flows(id) ON DELETE CASCADE,
  org_id        UUID NOT NULL,
  status        TEXT NOT NULL DEFAULT 'queued',  -- queued | running | succeeded | failed | cancelled
  triggered_by  UUID REFERENCES users(id),
  started_at    TIMESTAMPTZ,
  finished_at   TIMESTAMPTZ,
  log_json      JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_flow_runs_flow_id ON flow_runs(flow_id);
CREATE INDEX idx_flow_runs_status  ON flow_runs(status);
CREATE INDEX idx_flow_runs_org_id  ON flow_runs(org_id);

-- ── Notebooks ─────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS notebooks (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  cells_json  JSONB NOT NULL DEFAULT '[]',
  created_by  UUID REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, name)
);
CREATE INDEX idx_notebooks_org_id     ON notebooks(org_id);
CREATE INDEX idx_notebooks_project_id ON notebooks(project_id);
