'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';

interface ClientBasic {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  meta_pixel_id: string | null;
  ga4_measurement_id: string | null;
}

export default function IntegrationPage() {
  const [clients, setClients] = useState<ClientBasic[]>([]);
  const [selectedClient, setSelectedClient] = useState<ClientBasic | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  const supabase = createSupabaseBrowser();
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    loadClients();
  }, []);

  async function loadClients() {
    const { data } = await supabase
      .from('clients')
      .select('id, name, slug, active, meta_pixel_id, ga4_measurement_id')
      .eq('active', true)
      .order('name');

    if (data) {
      setClients(data);
      if (data.length > 0) setSelectedClient(data[0]);
    }
    setLoading(false);
  }

  function getScriptTag(slug: string) {
    return `<script src="${baseUrl}/api/script?client=${slug}" defer></script>`;
  }

  function getConsentBannerNote() {
    return `<!-- O script já inclui o banner de consentimento LGPD automaticamente -->`;
  }

  async function handleCopy() {
    if (!selectedClient) return;
    const script = getScriptTag(selectedClient.slug);
    await navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Integração</h2>
        <p className="text-gray-400 mt-1">
          Copie o script de tracking e instale no site do cliente
        </p>
      </div>

      {clients.length === 0 ? (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-8 text-center">
          <p className="text-gray-400 text-lg">Nenhum cliente cadastrado</p>
          <p className="text-gray-500 mt-2">
            Cadastre um cliente na aba &quot;Clientes&quot; para gerar o script de integração.
          </p>
        </div>
      ) : (
        <>
          {/* Seletor de cliente */}
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Selecione o cliente
            </label>
            <select
              value={selectedClient?.id || ''}
              onChange={(e) => {
                const client = clients.find((c) => c.id === e.target.value);
                setSelectedClient(client || null);
              }}
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name} ({client.slug})
                </option>
              ))}
            </select>
          </div>

          {selectedClient && (
            <>
              {/* Status do tracking */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-3">
                  Status do Tracking
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-3 h-3 rounded-full ${
                        selectedClient.meta_pixel_id
                          ? 'bg-green-500'
                          : 'bg-gray-600'
                      }`}
                    />
                    <span className="text-gray-300">
                      Meta Pixel:{' '}
                      {selectedClient.meta_pixel_id
                        ? selectedClient.meta_pixel_id
                        : 'Não configurado'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-3 h-3 rounded-full ${
                        selectedClient.ga4_measurement_id
                          ? 'bg-green-500'
                          : 'bg-gray-600'
                      }`}
                    />
                    <span className="text-gray-300">
                      GA4:{' '}
                      {selectedClient.ga4_measurement_id
                        ? selectedClient.ga4_measurement_id
                        : 'Não configurado'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Script de integração */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold text-white">
                    Script de Integração
                  </h3>
                  <button
                    onClick={handleCopy}
                    className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                      copied
                        ? 'bg-green-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {copied ? '✓ Copiado!' : 'Copiar Script'}
                  </button>
                </div>

                <div className="bg-gray-950 rounded p-4 font-mono text-sm overflow-x-auto">
                  <code className="text-green-400">
                    {getConsentBannerNote()}
                  </code>
                  <br />
                  <code className="text-blue-400">
                    {getScriptTag(selectedClient.slug)}
                  </code>
                </div>

                <p className="text-gray-500 text-sm mt-3">
                  Cole este script antes do fechamento da tag{' '}
                  <code className="text-gray-400">&lt;/body&gt;</code> no site
                  do cliente.
                </p>
              </div>

              {/* Instruções */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-3">
                  O que o script faz
                </h3>
                <ul className="space-y-2 text-gray-300 text-sm">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    Instala o Pixel da Meta (se configurado no cliente)
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    Instala o gtag do GA4 (se configurado no cliente)
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    Gera e mantém o vinculador único (user_id) via cookie
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    Captura UTMs, fbp, fbc e ga_client_id automaticamente
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    Dispara PageView automaticamente no carregamento
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    Expõe a função <code className="text-gray-400">BT.track()</code> para disparar Contact no submit de formulário
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-400 mt-0.5">•</span>
                    Exibe banner de consentimento LGPD automaticamente
                  </li>
                </ul>
              </div>

              {/* Exemplo de uso do BT.track */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-3">
                  Exemplo: disparar Contact no formulário
                </h3>
                <div className="bg-gray-950 rounded p-4 font-mono text-sm overflow-x-auto">
                  <pre className="text-gray-300">{`<form onsubmit="BT.track('Contact', {
  email: this.email.value,
  phone: this.phone.value,
  name: this.name.value
}); return true;">
  <input type="text" name="name" placeholder="Nome" />
  <input type="email" name="email" placeholder="Email" />
  <input type="tel" name="phone" placeholder="Telefone" />
  <button type="submit">Enviar</button>
</form>`}</pre>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
