-- ============================================================================
-- NetShadow — Self-Healing Network Security Mesh
-- Production Supabase PostgreSQL Schema & Realtime Setup (SIH 2026)
-- ============================================================================

-- 0. Users & Identity Table (Role-Based Access Control)
CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user', -- 'admin', 'user'
    status TEXT NOT NULL DEFAULT 'active', -- 'active', 'suspended'
    department TEXT DEFAULT 'Cybersecurity Operations',
    clearance_level TEXT DEFAULT 'L1 Analyst',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login TIMESTAMPTZ
);

-- User Activity & Audit Stream Table
CREATE TABLE IF NOT EXISTS public.user_activity (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    user_email TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT,
    ip_address INET DEFAULT '127.0.0.1',
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. Devices Table
CREATE TABLE IF NOT EXISTS public.devices (
    id TEXT PRIMARY KEY,
    hostname TEXT NOT NULL,
    ip INET NOT NULL,
    role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'healthy', -- 'healthy', 'warning', 'isolated', 'compromised'
    os TEXT,
    health INTEGER NOT NULL DEFAULT 100,
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Threat Events Table (Dashboard Stream)
CREATE TABLE IF NOT EXISTS public.threat_events (
    id TEXT PRIMARY KEY,
    time TEXT NOT NULL,
    event TEXT NOT NULL,
    source INET NOT NULL,
    type TEXT NOT NULL, -- 'Anomaly', 'Network scan', 'Signature', 'Brute force', 'Intrusion'
    severity TEXT NOT NULL, -- 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'
    status TEXT NOT NULL DEFAULT 'Investigating', -- 'Investigating', 'Contained', 'Blocked', 'Resolved'
    anomaly_score NUMERIC(4, 2) DEFAULT 0.0,
    sensor_id TEXT DEFAULT 'sensor-01',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Normalized Ingested Network Events (Suricata / Zeek / Sensor)
CREATE TABLE IF NOT EXISTS public.network_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id TEXT UNIQUE NOT NULL,
    sensor_id TEXT NOT NULL DEFAULT 'sensor-01',
    source TEXT NOT NULL, -- 'suricata', 'zeek', 'sensor', 'demo'
    event_type TEXT NOT NULL, -- 'alert', 'flow', 'dns', 'conn', 'http'
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source_ip INET NOT NULL,
    source_port INTEGER,
    destination_ip INET,
    destination_port INTEGER,
    protocol TEXT DEFAULT 'TCP',
    severity TEXT DEFAULT 'medium',
    signature TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Active Sensors Tracking Table
CREATE TABLE IF NOT EXISTS public.sensors (
    id TEXT PRIMARY KEY,
    sensor_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'online', -- 'online', 'offline', 'degraded'
    source TEXT NOT NULL DEFAULT 'suricata+zeek',
    version TEXT DEFAULT '1.0.0',
    events_count BIGINT DEFAULT 0,
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Self-Healing Actions Audit Table
CREATE TABLE IF NOT EXISTS public.healing_actions (
    id TEXT PRIMARY KEY,
    timestamp TEXT NOT NULL,
    action_type TEXT NOT NULL, -- 'ISOLATE', 'BLOCK_IP', 'DNS_FLUSH', 'ROLLBACK'
    target TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'SUCCESS',
    executed_by TEXT NOT NULL DEFAULT 'Autonomous Self-Healing Mesh Agent',
    details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Security Incidents Table
CREATE TABLE IF NOT EXISTS public.incidents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    severity TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Investigating',
    stage TEXT NOT NULL DEFAULT 'ANALYZING', -- 'DETECTED', 'ANALYZING', 'DECIDING', 'CONTAINING', 'VERIFYING', 'RESOLVED'
    target_ip INET,
    source_ip INET,
    action_taken TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Network Bandwidth & Health Metric Snapshots
CREATE TABLE IF NOT EXISTS public.network_metrics (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    health_score INTEGER NOT NULL,
    bandwidth_in_mbps NUMERIC(8, 2) DEFAULT 0.0,
    bandwidth_out_mbps NUMERIC(8, 2) DEFAULT 0.0,
    packet_rate INTEGER DEFAULT 0,
    active_connections INTEGER DEFAULT 0
);

-- ─── Row Level Security (RLS) Configuration ──────────────────────────────────
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threat_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sensors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.healing_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.network_metrics ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (for Dashboard display via Anon key)
CREATE POLICY "Public read devices" ON public.devices FOR SELECT USING (true);
CREATE POLICY "Public read threat_events" ON public.threat_events FOR SELECT USING (true);
CREATE POLICY "Public read network_events" ON public.network_events FOR SELECT USING (true);
CREATE POLICY "Public read sensors" ON public.sensors FOR SELECT USING (true);
CREATE POLICY "Public read healing_actions" ON public.healing_actions FOR SELECT USING (true);
CREATE POLICY "Public read incidents" ON public.incidents FOR SELECT USING (true);
CREATE POLICY "Public read network_metrics" ON public.network_metrics FOR SELECT USING (true);

-- Insert/Update Policies (Backend service or authorized client)
CREATE POLICY "Service write devices" ON public.devices FOR ALL USING (true);
CREATE POLICY "Service write threat_events" ON public.threat_events FOR ALL USING (true);
CREATE POLICY "Service write network_events" ON public.network_events FOR ALL USING (true);
CREATE POLICY "Service write sensors" ON public.sensors FOR ALL USING (true);
CREATE POLICY "Service write healing_actions" ON public.healing_actions FOR ALL USING (true);
CREATE POLICY "Service write incidents" ON public.incidents FOR ALL USING (true);
CREATE POLICY "Service write network_metrics" ON public.network_metrics FOR ALL USING (true);

-- ─── Realtime Publication Setup ─────────────────────────────────────────────
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime;
COMMIT;

ALTER PUBLICATION supabase_realtime ADD TABLE public.devices;
ALTER PUBLICATION supabase_realtime ADD TABLE public.threat_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.network_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.healing_actions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sensors;
ALTER PUBLICATION supabase_realtime ADD TABLE public.incidents;

-- ─── Seed Initial Baseline Mesh Data ─────────────────────────────────────────
INSERT INTO public.devices (id, hostname, ip, role, status, os, health) VALUES
('dev-01', 'WORKSTATION-24', '192.168.1.24', 'Finance Workstation', 'healthy', 'Windows 11 Pro', 92),
('dev-02', 'WORKSTATION-99', '192.168.1.99', 'Engineering Laptop', 'isolated', 'Ubuntu 24.04', 35),
('dev-03', 'GW-CORE-01', '10.0.1.1', 'Core Edge Gateway', 'healthy', 'NetBSD MeshOS', 99),
('dev-04', 'DB-PRIMARY-PG', '10.0.2.10', 'Production Database', 'healthy', 'RHEL 9', 97),
('dev-05', 'API-SVC-MESH', '10.0.2.25', 'Kubernetes Cluster Node', 'healthy', 'Debian 12', 95)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sensors (id, sensor_name, status, source, version, events_count) VALUES
('sensor-01', 'SIH-Perimeter-Sensor', 'online', 'suricata+zeek', '1.0.0', 1420)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.threat_events (id, time, event, source, type, severity, status, anomaly_score) VALUES
('ev-101', '19:42:31', 'Suspicious DNS tunneling', '192.168.1.24', 'Anomaly', 'HIGH', 'Investigating', 0.94),
('ev-102', '19:41:18', 'Port scan against DMZ', '192.168.1.51', 'Network scan', 'MEDIUM', 'Contained', 0.62),
('ev-103', '19:40:02', 'Malicious payload signature', '192.168.1.73', 'Signature', 'CRITICAL', 'Blocked', 0.99),
('ev-104', '19:38:47', 'SSH brute-force attempt', '10.24.18.7', 'Brute force', 'HIGH', 'Contained', 0.81)
ON CONFLICT (id) DO NOTHING;
