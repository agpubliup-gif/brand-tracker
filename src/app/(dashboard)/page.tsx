'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';

interface Stats {
  totalClients: number;
  totalEvents: number;
  totalLeads: number;
  totalRevenue: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats>({
    totalClients: 0,
    totalEvents: 0,
    totalLeads: 0,
    totalRevenue: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      const supabase = createSupabaseBrowser();

      const [clientsRes, eventsRes, leadsRes, revenueRes] = await Promise.all([
        supabase.from('clients').select('id', { count: 'exact', head: true }),
        supabase.from('events').select('id', { count: 'exact', head: true }),
        supabase.from('leads').select('id', { count: 'exact', head: true }),
        supabase
          .from('utm_aggregates')
          .select('revenue')
          .gte('date', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]),
      ]);

      const totalRevenue = revenueRes.data?.reduce(
        (sum, row) => sum + (Number(row.revenue) || 0),
        0
      ) || 0;

      setStats({
        totalClients: clientsRes.count || 0,
        totalEvents: eventsRes.count || 0,
        totalLeads: leadsRes.count || 0,
        totalRevenue,
      });
      setLoading(false);
    }

    loadStats();
  }, []);

  const cards = [
    { label: 'Clientes Ativos', value: stats.totalClients, color: 'blue' },
    { label: 'Eventos (total)', value: stats.totalEvents.toLocaleString('pt-BR'), color: 'green' },
    { label: 'Leads', value: stats.totalLeads, color: 'purple' },
    {
      label: 'Receita (mês)',
      value: stats.totalRevenue.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
      }),
      color: 'emerald',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-400">Carregando...</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-bold text-white mb-6">Dashboard</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5"
          >
            <p className="text-sm text-gray-400">{card.label}</p>
            <p className="text-2xl font-bold text-white mt-1">{card.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
