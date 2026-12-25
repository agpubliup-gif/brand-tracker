'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import type { Client } from '@/types/database';

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const supabase = createSupabaseBrowser();

  useEffect(() => {
    loadClients();
  }, []);

  async function loadClients() {
    const { data } = await supabase
      .from('clients')
      .select('*')
      .order('created_at', { ascending: false });
    setClients(data || []);
    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    const clientData = {
      name: formData.get('name') as string,
      slug: formData.get('slug') as string,
      domain: formData.get('domain') as string || null,
      meta_pixel_id: formData.get('meta_pixel_id') as string || null,
      ga4_measurement_id: formData.get('ga4_measurement_id') as string || null,
    };

    if (editingClient) {
      await supabase
        .from('clients')
        .update(clientData)
        .eq('id', editingClient.id);
    } else {
      await supabase.from('clients').insert(clientData);
    }

    setShowForm(false);
    setEditingClient(null);
    loadClients();
  }

  function handleEdit(client: Client) {
    setEditingClient(client);
    setShowForm(true);
  }

  async function handleToggleActive(client: Client) {
    await supabase
      .from('clients')
      .update({ active: !client.active })
      .eq('id', client.id);
    loadClients();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400">Carregando...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Clientes</h2>
        <button
          onClick={() => {
            setEditingClient(null);
            setShowForm(!showForm);
          }}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {showForm ? 'Cancelar' : '+ Novo Cliente'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Nome do cliente
              </label>
              <input
                name="name"
                defaultValue={editingClient?.name || ''}
                required
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: Loja ABC"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Slug (URL)
              </label>
              <input
                name="slug"
                defaultValue={editingClient?.slug || ''}
                required
                pattern="[a-z0-9-]+"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="ex: loja-abc"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Dominio
              </label>
              <input
                name="domain"
                defaultValue={editingClient?.domain || ''}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="ex: lojaabc.com.br"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Meta Pixel ID
              </label>
              <input
                name="meta_pixel_id"
                defaultValue={editingClient?.meta_pixel_id || ''}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: 123456789012345"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                GA4 Measurement ID
              </label>
              <input
                name="ga4_measurement_id"
                defaultValue={editingClient?.ga4_measurement_id || ''}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: G-XXXXXXXXXX"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {editingClient ? 'Atualizar' : 'Criar Cliente'}
          </button>
        </form>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Nome
              </th>
              <th className="text-left text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Slug
              </th>
              <th className="text-left text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Pixel
              </th>
              <th className="text-left text-xs font-medium text-gray-400 uppercase px-4 py-3">
                GA4
              </th>
              <th className="text-left text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Status
              </th>
              <th className="text-right text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Ações
              </th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client) => (
              <tr key={client.id} className="border-b border-gray-800/50 last:border-0">
                <td className="px-4 py-3 text-sm text-white font-medium">
                  {client.name}
                </td>
                <td className="px-4 py-3 text-sm text-gray-400 font-mono">
                  {client.slug}
                </td>
                <td className="px-4 py-3 text-sm text-gray-400">
                  {client.meta_pixel_id ? '✓' : '—'}
                </td>
                <td className="px-4 py-3 text-sm text-gray-400">
                  {client.ga4_measurement_id ? '✓' : '—'}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      client.active
                        ? 'bg-green-900/50 text-green-400'
                        : 'bg-gray-800 text-gray-500'
                    }`}
                  >
                    {client.active ? 'Ativo' : 'Inativo'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    onClick={() => handleEdit(client)}
                    className="text-xs text-blue-400 hover:text-blue-300"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleToggleActive(client)}
                    className="text-xs text-gray-400 hover:text-white"
                  >
                    {client.active ? 'Desativar' : 'Ativar'}
                  </button>
                </td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  Nenhum cliente cadastrado
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Script de integração */}
      {clients.length > 0 && (
        <div className="mt-6 bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h3 className="text-sm font-medium text-white mb-3">
            Script de integração
          </h3>
          <p className="text-xs text-gray-400 mb-2">
            Cole este script na página do cliente para ativar o tracking:
          </p>
          <pre className="bg-gray-800 rounded-lg p-3 text-xs text-green-400 overflow-x-auto">
            {`<script src="${process.env.NEXT_PUBLIC_APP_URL || 'https://brand-tracker.vercel.app'}/api/script?client=SLUG_DO_CLIENTE"></script>`}
          </pre>
        </div>
      )}
    </div>
  );
}
