# Brand Tracker — CLAUDE.md

## O que é
Sistema multi-cliente de tracking server-side + CRM, baseado no método Dev de Tráfego.
Permite cadastrar vários clientes, cada um com seus pixels e tokens, e acompanhar funil completo.

## Stack (não trocar sem aprovação)
- **Next.js** (App Router) — frontend + API routes
- **Supabase** — Postgres + Auth + RLS
- **GitHub** — versionamento
- **Vercel** — deploy

## Regras de Segurança
- Segredos APENAS em variáveis de ambiente (.env.local, Environment Variables na Vercel)
- Nenhuma variável sensível com prefixo NEXT_PUBLIC_
- Tokens de clientes salvos no banco, criptografados, lidos server-side only
- RLS habilitado em TODAS as tabelas
- service_role NUNCA no client-side
- Endpoints públicos validados com token + rate limiting

## Arquitetura Multi-Cliente
- Tabela `clients` com dados de cada cliente (nome, pixel_id, ga4_id, tokens)
- Todas as tabelas têm `client_id` como foreign key
- RLS filtra por client_id do usuário autenticado
- Painel admin onde Marcelo gerencia todos os clientes
- Cada cliente pode ter seu próprio login limitado ao seu dashboard

## Funcionalidades Principais
1. **Tracking Server-Side**
   - Recebe eventos via API route
   - Envia para Meta CAPI (dados pessoais com SHA-256: email, phone, name, city, state, country)
   - Envia para GA4 Measurement Protocol (purchase via webhook externo)
   - Vinculador único (user_id) que acompanha visitante pelo funil via URL params
   - Deduplicação via event_id (mesmo ID no Pixel + API = Meta conta 1x)

2. **CRM com Pipeline**
   - Estágios: Contact → Lead → InitiateCheckout → Purchase
   - Mudança de estágio dispara eventos para Meta/GA4
   - Gestão de leads por cliente

3. **Dashboard**
   - Métricas por cliente: eventos, conversões, funil
   - Painel de UTMs e origens (source → campaign → medium → content)
   - Filtros por data (default: hoje)

4. **Captura de Leads**
   - Script gerado por cliente para instalar na página de captura
   - Instala Pixel + GA4 (IDs do sistema, não hardcoded)
   - Dispara PageView + Contact no submit do form

5. **Integrações**
   - Webhook genérico para receber compras (Hotmart, Kiwify, etc.)
   - Template de prompt para conectar qualquer API

6. **LGPD**
   - Banner de consentimento no script gerado (aceitar/recusar cookies)
   - API /api/consent para registrar consentimento
   - API /api/privacy para direitos do titular (acesso e anonimização)
   - Retenção automática: cleanup_old_data() anonimiza inativos após 12 meses
   - Script respeita consentimento (bloqueia tracking se recusou)

## Status de Desenvolvimento
- [x] Fase 1 — Arquitetura e planejamento
- [x] Fase 2 — Projeto Next.js + Git + CLAUDE.md
- [ ] Fase 3 — Aplicar schema no Supabase (precisa das credenciais)
- [x] Fase 4 — Tracking server-side (Meta CAPI + GA4 MP)
- [x] Fase 5 — CRM + Dashboard
- [x] Fase 6 — LGPD + Segurança
- [ ] Fase 7 — Deploy na Vercel (precisa das credenciais)

## Como Trabalhar
- Mostrar PLANO antes de construir
- Git desde o começo com commits claros
- Explicar em português
- Design responsivo mobile-first
- Uma mudança por vez
- Trabalhar em fases, aprovar cada fase

## Tracking — Conceitos Chave
- **Tracking** = enviar eventos para plataformas de anúncio (otimização)
- **Rastreamento** = dashboard próprio (tomada de decisão)
- **Vinculador único** = user_id nascido na primeira visita, viaja via URL
- **Cross-domain** = dados cruzam domínios APENAS via parâmetros de URL
- **Captura no 1º visit**: user_id, fbp/fbc, ga_client_id/gclid/ttclid, UTMs, IP, user agent
- **Meta CAPI**: hashed (SHA-256) = email, phone, name, city, state, country; NÃO hashed = fbp, fbc, IP, user agent
- **GA4 dual**: gtag no site (browser) + Measurement Protocol para eventos externos (purchase webhook)
- **Dois tokens Meta**: ads_management (enviar conversões) vs ads_read (puxar métricas)
