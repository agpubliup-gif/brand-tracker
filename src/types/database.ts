// Types gerados a partir do schema SQL do Brand Tracker

export type PipelineStage = 'contact' | 'lead' | 'initiate_checkout' | 'purchase';

export interface Client {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  meta_pixel_id: string | null;
  meta_dataset_id: string | null;
  meta_access_token_encrypted: string | null;
  meta_ads_read_token_encrypted: string | null;
  ga4_measurement_id: string | null;
  ga4_api_secret_encrypted: string | null;
  tiktok_pixel_id: string | null;
  tiktok_access_token_encrypted: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'manager' | 'viewer';
  client_id: string | null;
  created_at: string;
}

export interface Visitor {
  id: string;
  client_id: string;
  user_id: string;
  fbp: string | null;
  fbc: string | null;
  ga_client_id: string | null;
  gclid: string | null;
  ttclid: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
  ip_address: string | null;
  user_agent: string | null;
  consent_given: boolean | null;
  consent_date: string | null;
  email_hash: string | null;
  phone_hash: string | null;
  first_name_hash: string | null;
  last_name_hash: string | null;
  city_hash: string | null;
  state_hash: string | null;
  country_hash: string | null;
  zip_hash: string | null;
  email_encrypted: string | null;
  phone_encrypted: string | null;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrackingEvent {
  id: string;
  client_id: string;
  visitor_id: string | null;
  event_id: string;
  event_name: string;
  event_time: string;
  event_source: 'website' | 'webhook' | 'crm';
  value: number | null;
  currency: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  page_url: string | null;
  page_title: string | null;
  meta_sent: boolean;
  meta_sent_at: string | null;
  meta_response: Record<string, unknown> | null;
  ga4_sent: boolean;
  ga4_sent_at: string | null;
  ga4_response: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Lead {
  id: string;
  client_id: string;
  visitor_id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  stage: PipelineStage;
  stage_changed_at: string;
  deal_value: number | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface UtmAggregate {
  id: string;
  client_id: string;
  date: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  page_views: number;
  contacts: number;
  leads: number;
  checkouts: number;
  purchases: number;
  revenue: number;
  created_at: string;
  updated_at: string;
}

export interface WebhookLog {
  id: string;
  client_id: string | null;
  source: string;
  payload: Record<string, unknown>;
  processed: boolean;
  error: string | null;
  created_at: string;
}

// Payload que chega na API de tracking
export interface TrackPayload {
  client_slug: string;
  event_name: string;
  user_id: string;

  // Cookies/IDs de plataforma
  fbp?: string;
  fbc?: string;
  ga_client_id?: string;
  gclid?: string;
  ttclid?: string;

  // UTMs
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;

  // Dados pessoais (texto plano — hasheados no server)
  email?: string;
  phone?: string;
  first_name?: string;
  last_name?: string;
  city?: string;
  state?: string;
  country?: string;
  zip?: string;

  // Dados do evento
  value?: number;
  currency?: string;
  page_url?: string;
  page_title?: string;
  referrer?: string;

  // Extras
  metadata?: Record<string, unknown>;
}
