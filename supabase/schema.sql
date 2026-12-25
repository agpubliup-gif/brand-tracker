-- ============================================================
-- Brand Tracker — Schema Multi-Cliente
-- Baseado no método Dev de Tráfego
-- ============================================================

-- Extensão para gerar UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. CLIENTS — cada cliente do Marcelo
-- ============================================================
CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL, -- usado em URLs e scripts
  domain TEXT, -- domínio principal do cliente

  -- Meta Ads
  meta_pixel_id TEXT,
  meta_dataset_id TEXT,
  meta_access_token_encrypted TEXT, -- token ads_management, criptografado
  meta_ads_read_token_encrypted TEXT, -- token ads_read, criptografado

  -- GA4
  ga4_measurement_id TEXT, -- G-XXXXXXX
  ga4_api_secret_encrypted TEXT, -- secret do Measurement Protocol

  -- TikTok (futuro)
  tiktok_pixel_id TEXT,
  tiktok_access_token_encrypted TEXT,

  -- Config
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 2. USERS — login do painel (Supabase Auth)
-- ============================================================
CREATE TABLE user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'viewer', -- admin | manager | viewer
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL, -- NULL = acesso a todos (admin)
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 3. VISITORS — vinculador único
-- ============================================================
CREATE TABLE visitors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,

  -- IDs de plataforma
  user_id TEXT NOT NULL, -- vinculador único gerado no primeiro visit
  fbp TEXT, -- _fbp cookie
  fbc TEXT, -- _fbc (click ID do Meta)
  ga_client_id TEXT, -- _ga cookie
  gclid TEXT, -- Google click ID
  ttclid TEXT, -- TikTok click ID

  -- UTMs da primeira visita
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  utm_term TEXT,
  referrer TEXT,

  -- Dados do navegador
  ip_address INET,
  user_agent TEXT,

  -- LGPD
  consent_given BOOLEAN DEFAULT NULL,
  consent_date TIMESTAMPTZ,

  -- Dados pessoais (para CAPI — armazenados com hash)
  email_hash TEXT,
  phone_hash TEXT,
  first_name_hash TEXT,
  last_name_hash TEXT,
  city_hash TEXT,
  state_hash TEXT,
  country_hash TEXT,
  zip_hash TEXT,

  -- Dados originais criptografados (para CRM)
  email_encrypted TEXT,
  phone_encrypted TEXT,
  first_name TEXT,
  last_name TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Vinculador único: um user_id por client
ALTER TABLE visitors ADD CONSTRAINT uq_visitors_client_user UNIQUE (client_id, user_id);

CREATE INDEX idx_visitors_email ON visitors(email_hash);

-- ============================================================
-- 4. EVENTS — todos os eventos rastreados
-- ============================================================
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  visitor_id UUID REFERENCES visitors(id) ON DELETE SET NULL,

  -- Identificação do evento
  event_id TEXT NOT NULL, -- ID único para deduplicação Meta
  event_name TEXT NOT NULL, -- PageView, Contact, Lead, InitiateCheckout, Purchase
  event_time TIMESTAMPTZ DEFAULT NOW(),

  -- Dados do evento
  event_source TEXT DEFAULT 'website', -- website, webhook, crm
  value DECIMAL(10,2),
  currency TEXT DEFAULT 'BRL',

  -- UTMs no momento do evento
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  utm_term TEXT,

  -- URL onde ocorreu
  page_url TEXT,
  page_title TEXT,

  -- Status de envio para plataformas
  meta_sent BOOLEAN DEFAULT false,
  meta_sent_at TIMESTAMPTZ,
  meta_response JSONB,
  ga4_sent BOOLEAN DEFAULT false,
  ga4_sent_at TIMESTAMPTZ,
  ga4_response JSONB,

  -- Metadados extras
  metadata JSONB DEFAULT '{}',

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_events_client_name ON events(client_id, event_name);
CREATE INDEX idx_events_event_id ON events(event_id);
CREATE INDEX idx_events_created ON events(created_at DESC);

-- ============================================================
-- 5. PIPELINE STAGES — estágios do CRM
-- ============================================================
CREATE TYPE pipeline_stage AS ENUM (
  'contact',
  'lead',
  'initiate_checkout',
  'purchase'
);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  visitor_id UUID REFERENCES visitors(id) ON DELETE SET NULL,

  -- Dados do lead
  name TEXT,
  email TEXT,
  phone TEXT,

  -- Pipeline
  stage pipeline_stage NOT NULL DEFAULT 'contact',
  stage_changed_at TIMESTAMPTZ DEFAULT NOW(),

  -- Valor
  deal_value DECIMAL(10,2),

  -- Origem
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,

  -- Notas
  notes TEXT,
  metadata JSONB DEFAULT '{}',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_leads_client_stage ON leads(client_id, stage);

-- ============================================================
-- 6. UTM SOURCES — agregação para dashboard
-- ============================================================
CREATE TABLE utm_aggregates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,

  date DATE NOT NULL DEFAULT CURRENT_DATE,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,

  -- Contadores
  page_views INTEGER DEFAULT 0,
  contacts INTEGER DEFAULT 0,
  leads INTEGER DEFAULT 0,
  checkouts INTEGER DEFAULT 0,
  purchases INTEGER DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(client_id, date, utm_source, utm_medium, utm_campaign, utm_content)
);

CREATE INDEX idx_utm_agg_client_date ON utm_aggregates(client_id, date DESC);

-- ============================================================
-- 7. WEBHOOK LOGS — log de webhooks recebidos
-- ============================================================
CREATE TABLE webhook_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,

  source TEXT NOT NULL, -- hotmart, kiwify, etc.
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT false,
  error TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 8. ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Habilitar RLS em TODAS as tabelas
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE utm_aggregates ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

-- Função helper: pega o client_id do usuário logado
CREATE OR REPLACE FUNCTION get_user_client_id()
RETURNS UUID AS $$
  SELECT client_id FROM user_profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Função helper: verifica se é admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_profiles
    WHERE id = auth.uid() AND (role = 'admin' OR client_id IS NULL)
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- CLIENTS: admin vê todos, outros veem só o seu
CREATE POLICY "Admin vê todos os clientes" ON clients
  FOR SELECT USING (is_admin());
CREATE POLICY "Usuário vê seu cliente" ON clients
  FOR SELECT USING (id = get_user_client_id());
CREATE POLICY "Admin gerencia clientes" ON clients
  FOR ALL USING (is_admin());

-- USER_PROFILES: cada um vê o seu, admin vê todos
CREATE POLICY "Usuário vê seu perfil" ON user_profiles
  FOR SELECT USING (id = auth.uid());
CREATE POLICY "Admin vê todos os perfis" ON user_profiles
  FOR SELECT USING (is_admin());
CREATE POLICY "Admin gerencia perfis" ON user_profiles
  FOR ALL USING (is_admin());

-- VISITORS: filtrado por client_id
CREATE POLICY "Acesso por cliente" ON visitors
  FOR SELECT USING (
    is_admin() OR client_id = get_user_client_id()
  );
CREATE POLICY "Server insere visitors" ON visitors
  FOR INSERT WITH CHECK (true); -- service_role only (via API route)

-- EVENTS: filtrado por client_id
CREATE POLICY "Acesso eventos por cliente" ON events
  FOR SELECT USING (
    is_admin() OR client_id = get_user_client_id()
  );
CREATE POLICY "Server insere eventos" ON events
  FOR INSERT WITH CHECK (true);

-- LEADS: filtrado por client_id
CREATE POLICY "Acesso leads por cliente" ON leads
  FOR ALL USING (
    is_admin() OR client_id = get_user_client_id()
  );

-- UTM_AGGREGATES: filtrado por client_id
CREATE POLICY "Acesso UTM por cliente" ON utm_aggregates
  FOR SELECT USING (
    is_admin() OR client_id = get_user_client_id()
  );
CREATE POLICY "Server insere UTM" ON utm_aggregates
  FOR INSERT WITH CHECK (true);
CREATE POLICY "Server atualiza UTM" ON utm_aggregates
  FOR UPDATE USING (true);

-- WEBHOOK_LOGS: admin only
CREATE POLICY "Admin vê webhook logs" ON webhook_logs
  FOR SELECT USING (is_admin());
CREATE POLICY "Server insere webhook logs" ON webhook_logs
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- 9. TRIGGERS para updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON visitors
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER set_updated_at BEFORE UPDATE ON utm_aggregates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- 10. RPC: incrementar contadores UTM (chamada pelo tracking API)
-- ============================================================
CREATE OR REPLACE FUNCTION increment_utm_aggregate(
  p_client_id UUID,
  p_date DATE,
  p_utm_source TEXT,
  p_utm_medium TEXT,
  p_utm_campaign TEXT,
  p_utm_content TEXT,
  p_event_name TEXT,
  p_value DECIMAL DEFAULT 0
)
RETURNS void AS $$
BEGIN
  INSERT INTO utm_aggregates (
    client_id, date, utm_source, utm_medium, utm_campaign, utm_content
  ) VALUES (
    p_client_id, p_date, p_utm_source, p_utm_medium, p_utm_campaign, p_utm_content
  )
  ON CONFLICT (client_id, date, utm_source, utm_medium, utm_campaign, utm_content)
  DO NOTHING;

  UPDATE utm_aggregates SET
    page_views = CASE WHEN p_event_name = 'PageView' THEN page_views + 1 ELSE page_views END,
    contacts = CASE WHEN p_event_name = 'Contact' THEN contacts + 1 ELSE contacts END,
    leads = CASE WHEN p_event_name = 'Lead' THEN leads + 1 ELSE leads END,
    checkouts = CASE WHEN p_event_name = 'InitiateCheckout' THEN checkouts + 1 ELSE checkouts END,
    purchases = CASE WHEN p_event_name = 'Purchase' THEN purchases + 1 ELSE purchases END,
    revenue = CASE WHEN p_event_name = 'Purchase' THEN revenue + p_value ELSE revenue END
  WHERE client_id = p_client_id
    AND date = p_date
    AND utm_source IS NOT DISTINCT FROM p_utm_source
    AND utm_medium IS NOT DISTINCT FROM p_utm_medium
    AND utm_campaign IS NOT DISTINCT FROM p_utm_campaign
    AND utm_content IS NOT DISTINCT FROM p_utm_content;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policy para server atualizar webhook_logs
CREATE POLICY "Server atualiza webhook logs" ON webhook_logs
  FOR UPDATE USING (true);

-- ============================================================
-- LGPD — Retenção de dados (cleanup automático)
-- Anonimiza visitors sem atividade há 12 meses
-- Agendar no Supabase com pg_cron: SELECT cleanup_old_data();
-- ============================================================
CREATE OR REPLACE FUNCTION cleanup_old_data()
RETURNS void AS $$
BEGIN
  -- Anonimiza dados pessoais de visitors inativos há 12+ meses
  UPDATE visitors SET
    email_hash = NULL,
    email_encrypted = NULL,
    phone_hash = NULL,
    phone_encrypted = NULL,
    first_name_hash = NULL,
    last_name_hash = NULL,
    city_hash = NULL,
    state_hash = NULL,
    country_hash = NULL,
    ip_address = NULL,
    user_agent = NULL,
    fbp = NULL,
    fbc = NULL
  WHERE updated_at < NOW() - INTERVAL '12 months'
    AND email_hash IS NOT NULL;

  -- Remove webhook_logs com mais de 6 meses
  DELETE FROM webhook_logs
  WHERE created_at < NOW() - INTERVAL '6 months';

  -- Remove eventos com mais de 18 meses
  DELETE FROM events
  WHERE created_at < NOW() - INTERVAL '18 months';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
