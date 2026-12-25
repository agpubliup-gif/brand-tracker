'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';

interface UtmRow {
  date: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  pageviews: number;
  contacts: number;
  leads: number;
  purchases: number;
  revenue: number;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<UtmRow[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [selectedClient, setSelectedClient] = useState<string>('all');
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d');
  const [loading, setLoading] = useState(true);

  const supabase = createSupabaseBrowser();

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    loadData();
  }, [selectedClient, period]);

  async function loadClients() {
    const { data } = await supabase
      .from('clients')
      .select('id, name')
      .eq('active', true)
      .order('name');
    setClients(data || []);
  }

  async function loadData() {
    setLoading(true);
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const since = new Date();
    since.setDate(since.getDate() - days);

    let query = supabase
      .from('utm_aggregates')
      .select('*')
      .gte('date', since.toISOString().split('T')[0])
      .order('date', { ascending: false });

    if (selectedClient !== 'all') {
      query = query.eq('client_id', selectedClient);
    }

    const { data } = await query;
    setData((data as UtmRow[]) || []);
    setLoading(false);
  }

  // Totais
  const totals = data.reduce(
    (acc, row) => ({
      pageviews: acc.pageviews + (row.pageviews || 0),
      contacts: acc.contacts + (row.contacts || 0),
      leads: acc.leads + (row.leads || 0),
      purchases: acc.purchases + (row.purchases || 0),
      revenue: acc.revenue + Number(row.revenue || 0),
    }),
    { pageviews: 0, contacts: 0, leads: 0, purchases: 0, revenue: 0 }
  );

  // Agrupar por source
  const bySource = data.reduce<Record<string, typeof totals>>((acc, row) => {
    const src = row.utm_source || '(direto)';
    if (!acc[src]) acc[src] = { pageviews: 0, contacts: 0, leads: 0, purchases: 0, revenue: 0 };
    acc[src].pageviews += row.pageviews || 0;
    acc[src].contacts += row.contacts || 0;
    acc[src].leads += row.leads || 0;
    acc[src].purchases += row.purchases || 0;
    acc[src].revenue += Number(row.revenue || 0);
    return acc;
  }, {});

  // Agrupar por campanha
  const byCampaign = data.reduce<Record<string, typeof totals>>((acc, row) => {
    const camp = row.utm_campaign || '(sem campanha)';
    if (!acc[camp]) acc[camp] = { pageviews: 0, contacts: 0, leads: 0, purchases: 0, revenue: 0 };
    acc[camp].pageviews += row.pageviews || 0;
    acc[camp].contacts += row.contacts || 0;
    acc[camp].leads += row.leads || 0;
    acc[camp].purchases += row.purchases || 0;
    acc[camp].revenue += Number(row.revenue || 0);
    return acc;
  }, {});

  const statCards = [
    { label: 'Pageviews', value: totals.pageviews.toLocaleString('pt-BR') },
    { label: 'Contatos', value: totals.contacts.toLocaleString('pt-BR') },
    { label: 'Leads', value: totals.leads.toLocaleString('pt-BR') },
    { label: 'Compras', value: totals.purchases.toLocaleString('pt-BR') },
    {
      label: 'Receita',
      value: `R$ ${totals.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
    },
  ];

  function renderTable(grouped: Record<string, typeof totals>, label: string) {
    const entries = Object.entries(grouped).sort((a, b) => b[1].revenue - a[1].revenue);
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-xs font-medium text-gray-400 uppercase px-4 py-3">
                {label}
              </th>
              <th className="text-right text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Views
              </th>
              <th className="text-right text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Contatos
              </th>
              <th className="text-right text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Leads
              </th>
              <th className="text-right text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Compras
              </th>
              <th className="text-right text-xs font-medium text-gray-400 uppercase px-4 py-3">
                Receita
              </th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([key, vals]) => (
              <tr key={key} className="border-b border-gray-800/50 last:border-0">
                <td className="px-4 py-3 text-sm text-white font-medium">{key}</td>
                <td className="px-4 py-3 text-sm text-gray-300 text-right">{vals.pageviews}</td>
                <td className="px-4 py-3 text-sm text-gray-300 text-right">{vals.contacts}</td>
                <td className="px-4 py-3 text-sm text-gray-300 text-right">{vals.leads}</td>
                <td className="px-4 py-3 text-sm text-gray-300 text-right">{vals.purchases}</td>
                <td className="px-4 py-3 text-sm text-green-400 text-right font-medium">
                  R$ {vals.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  Sem dados no período
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Analytics</h2>
        <div className="flex gap-3">
          <select
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todos os clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
            {(['7d', '30d', '90d'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-2 text-sm ${
                  period === p
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {p === '7d' ? '7 dias' : p === '30d' ? '30 dias' : '90 dias'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-gray-400">Carregando...</p>
      ) : (
        <>
          {/* Cards de totais */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            {statCards.map((card) => (
              <div
                key={card.label}
                className="bg-gray-900 border border-gray-800 rounded-xl p-4"
              >
                <p className="text-xs text-gray-400 uppercase">{card.label}</p>
                <p className="text-xl font-bold text-white mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          {/* Tabela por Source */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-300 mb-3">Por Fonte (utm_source)</h3>
            {renderTable(bySource, 'Fonte')}
          </div>

          {/* Tabela por Campanha */}
          <div>
            <h3 className="text-sm font-medium text-gray-300 mb-3">Por Campanha (utm_campaign)</h3>
            {renderTable(byCampaign, 'Campanha')}
          </div>
        </>
      )}
    </div>
  );
}
