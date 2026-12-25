import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase-server';

/**
 * Gera o script de tracking para instalar na página do cliente
 * URL: /api/script?client=SLUG
 *
 * O script:
 * 1. Instala Pixel da Meta (se configurado)
 * 2. Instala gtag do GA4 (se configurado)
 * 3. Gera/recupera o vinculador único (user_id)
 * 4. Captura UTMs, fbp, fbc, ga_client_id
 * 5. Dispara PageView automaticamente
 * 6. Expõe função BT.track() para disparar Contact no submit
 */
export async function GET(request: NextRequest) {
  const clientSlug = request.nextUrl.searchParams.get('client');

  if (!clientSlug) {
    return new NextResponse('// client parameter required', {
      status: 400,
      headers: { 'Content-Type': 'application/javascript' },
    });
  }

  const supabase = createSupabaseAdmin();

  const { data: client } = await supabase
    .from('clients')
    .select('slug, meta_pixel_id, ga4_measurement_id')
    .eq('slug', clientSlug)
    .eq('active', true)
    .single();

  if (!client) {
    return new NextResponse('// client not found', {
      status: 404,
      headers: { 'Content-Type': 'application/javascript' },
    });
  }

  const apiUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://brand-tracker.vercel.app';

  const script = generateTrackingScript({
    clientSlug: client.slug,
    pixelId: client.meta_pixel_id || '',
    ga4Id: client.ga4_measurement_id || '',
    apiUrl,
  });

  return new NextResponse(script, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript',
      'Cache-Control': 'public, max-age=3600', // cache 1h
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function generateTrackingScript({
  clientSlug,
  pixelId,
  ga4Id,
  apiUrl,
}: {
  clientSlug: string;
  pixelId: string;
  ga4Id: string;
  apiUrl: string;
}): string {
  return `
(function() {
  'use strict';

  // ============ CONFIG ============
  var CLIENT = '${clientSlug}';
  var API = '${apiUrl}/api/track';
  var PIXEL_ID = '${pixelId}';
  var GA4_ID = '${ga4Id}';

  // ============ HELPERS ============
  function getCookie(name) {
    var match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  function setCookie(name, value, days) {
    var d = new Date();
    d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = name + '=' + encodeURIComponent(value) + ';expires=' + d.toUTCString() + ';path=/;SameSite=Lax';
  }

  function getParam(name) {
    var url = new URL(window.location.href);
    return url.searchParams.get(name) || '';
  }

  function genId() {
    return 'btu_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 10);
  }

  function genEventId() {
    return 'bt_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 8);
  }

  // ============ VINCULADOR ÚNICO ============
  var userId = getParam('bt_uid') || getCookie('bt_uid') || genId();
  setCookie('bt_uid', userId, 365);

  // ============ CAPTURA DE DADOS ============
  var data = {
    client_slug: CLIENT,
    user_id: userId,
    fbp: getCookie('_fbp'),
    fbc: getCookie('_fbc') || getParam('fbclid'),
    ga_client_id: '',
    gclid: getParam('gclid'),
    ttclid: getParam('ttclid'),
    utm_source: getParam('utm_source'),
    utm_medium: getParam('utm_medium'),
    utm_campaign: getParam('utm_campaign'),
    utm_content: getParam('utm_content'),
    utm_term: getParam('utm_term'),
    referrer: document.referrer,
    page_url: window.location.href,
    page_title: document.title
  };

  // Capturar ga_client_id do _ga cookie
  var gaCookie = getCookie('_ga');
  if (gaCookie) {
    // _ga=GA1.1.123456789.1234567890 → pega os 2 últimos segmentos
    var parts = gaCookie.split('.');
    if (parts.length >= 4) {
      data.ga_client_id = parts.slice(2).join('.');
    }
  }

  // Gerar fbc se tiver fbclid mas não tiver _fbc cookie
  if (!data.fbc && getParam('fbclid')) {
    data.fbc = 'fb.1.' + Date.now() + '.' + getParam('fbclid');
  }

  // ============ INSTALAR PIXEL META ============
  if (PIXEL_ID) {
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window,document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PIXEL_ID, { external_id: userId });
  }

  // ============ INSTALAR GA4 ============
  if (GA4_ID) {
    var gs = document.createElement('script');
    gs.async = true;
    gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID;
    document.head.appendChild(gs);
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    window.gtag = gtag;
    gtag('js', new Date());
    gtag('config', GA4_ID, { user_id: userId });
  }

  // ============ ENVIAR EVENTO ============
  function sendEvent(eventName, extraData) {
    // LGPD: bloqueia tracking se consentimento foi negado
    if (hasConsent === '0') return { event_id: null, user_id: userId };

    var eventId = genEventId();
    var payload = Object.assign({}, data, extraData || {}, {
      event_name: eventName,
      event_id: eventId
    });

    // Enviar para nosso server (Meta CAPI + GA4 MP)
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(function() {});

    // Enviar pelo Pixel (browser) com mesmo event_id para deduplicação
    if (hasConsent === '1' && PIXEL_ID && window.fbq) {
      var fbParams = { eventID: eventId };
      if (extraData && extraData.value) {
        fbParams.value = extraData.value;
        fbParams.currency = extraData.currency || 'BRL';
      }
      fbq('track', eventName, fbParams);
    }

    // Enviar pelo gtag (browser)
    if (hasConsent === '1' && GA4_ID && window.gtag) {
      var gaParams = { event_id: eventId };
      if (extraData && extraData.value) {
        gaParams.value = extraData.value;
        gaParams.currency = extraData.currency || 'BRL';
      }
      gtag('event', eventName.toLowerCase(), gaParams);
    }

    return { event_id: eventId, user_id: userId };
  }

  // ============ LGPD CONSENT BANNER ============
  var consentKey = 'bt_consent_' + CLIENT;
  var hasConsent = localStorage.getItem(consentKey);

  function showConsentBanner() {
    if (hasConsent !== null) return;
    var banner = document.createElement('div');
    banner.id = 'bt-consent';
    banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#1a1a2e;color:#fff;padding:16px 20px;font-size:14px;z-index:999999;display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:sans-serif;box-shadow:0 -2px 10px rgba(0,0,0,.3)';
    banner.innerHTML = '<span>Usamos cookies para medir o desempenho dos anúncios e melhorar sua experiência. <a href="${apiUrl}/privacidade" style="color:#60a5fa;text-decoration:underline" target="_blank">Política de Privacidade</a></span><span style="display:flex;gap:8px"><button id="bt-accept" style="background:#3b82f6;color:#fff;border:none;padding:8px 20px;border-radius:6px;cursor:pointer;font-size:13px">Aceitar</button><button id="bt-reject" style="background:transparent;color:#9ca3af;border:1px solid #374151;padding:8px 16px;border-radius:6px;cursor:pointer;font-size:13px">Recusar</button></span>';
    document.body.appendChild(banner);
    document.getElementById('bt-accept').onclick = function() {
      localStorage.setItem(consentKey, '1');
      hasConsent = '1';
      banner.remove();
      fetch('${apiUrl}/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_slug: CLIENT, user_id: userId, consent_given: true })
      }).catch(function(){});
    };
    document.getElementById('bt-reject').onclick = function() {
      localStorage.setItem(consentKey, '0');
      hasConsent = '0';
      banner.remove();
      fetch('${apiUrl}/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_slug: CLIENT, user_id: userId, consent_given: false })
      }).catch(function(){});
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showConsentBanner);
  } else {
    showConsentBanner();
  }

  // ============ AUTO: PAGEVIEW ============
  sendEvent('PageView');

  // ============ API PÚBLICA ============
  window.BT = {
    track: sendEvent,
    getUserId: function() { return userId; },
    getData: function() { return Object.assign({}, data); }
  };

  // Helper: adicionar user_id em links que cruzam domínios
  window.BT.appendToUrl = function(url) {
    var u = new URL(url, window.location.origin);
    u.searchParams.set('bt_uid', userId);
    if (data.fbp) u.searchParams.set('fbp', data.fbp);
    if (data.fbc) u.searchParams.set('fbc', data.fbc);
    if (data.ga_client_id) u.searchParams.set('ga_cid', data.ga_client_id);
    return u.toString();
  };

})();
`.trim();
}
