'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import type { Lead, PipelineStage } from '@/types/database';

const STAGES: { key: PipelineStage; label: string; color: string }[] = [
  { key: 'contact', label: 'Contato', color: 'border-blue-500' },
  { key: 'lead', label: 'Lead', color: 'border-yellow-500' },
  { key: 'initiate_checkout', label: 'Checkout', color: 'border-orange-500' },
  { key: 'purchase', label: 'Compra', color: 'border-green-500' },
];

export default function PipelinePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [selectedClient, setSelectedClient] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const supabase = createSupabaseBrowser();

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    loadLeads();
  }, [selectedClient]);

  async function loadClients() {
    const { data } = await supabase
      .from('clients')
      .select('id, name')
      .eq('active', true)
      .order('name');
    setClients(data || []);
  }

  async function loadLeads() {
    let query = supabase
      .from('leads')
      .select('*')
      .order('updated_at', { ascending: false });

    if (selectedClient !== 'all') {
      query = query.eq('client_id', selectedClient);
    }

    const { data } = await query;
    setLeads(data || []);
    setLoading(false);
  }

  async function moveStage(leadId: string, newStage: PipelineStage) {
    await supabase
      .from('leads')
      .update({ stage: newStage })
      .eq('id', leadId);
    loadLeads();
  }

  function getLeadsByStage(stage: PipelineStage) {
    return leads.filter((l) => l.stage === stage);
  }

  function getStageIndex(stage: PipelineStage) {
    return STAGES.findIndex((s) => s.key === stage);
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
        <h2 className="text-xl font-bold text-white">Pipeline</h2>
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
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {STAGES.map((stage) => {
          const stageLeads = getLeadsByStage(stage.key);
          return (
            <div key={stage.key} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-sm font-semibold text-white border-b-2 ${stage.color} pb-1`}>
                  {stage.label}
                </h3>
                <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">
                  {stageLeads.length}
                </span>
              </div>

              <div className="space-y-3">
                {stageLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="bg-gray-800 border border-gray-700 rounded-lg p-3"
                  >
                    <p className="text-sm text-white font-medium truncate">
                      {lead.email || lead.phone || lead.name || 'Anônimo'}
                    </p>
                    {lead.name && lead.email && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{lead.name}</p>
                    )}
                    {lead.deal_value && (
                      <p className="text-xs text-green-400 mt-1">
                        R$ {Number(lead.deal_value).toFixed(2)}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(lead.updated_at).toLocaleDateString('pt-BR')}
                    </p>

                    <div className="flex gap-1 mt-2">
                      {STAGES.map((s) => {
                        const currentIdx = getStageIndex(lead.stage);
                        const targetIdx = getStageIndex(s.key);
                        if (s.key === lead.stage) return null;

                        return (
                          <button
                            key={s.key}
                            onClick={() => moveStage(lead.id, s.key)}
                            className={`text-[10px] px-1.5 py-0.5 rounded ${
                              targetIdx > currentIdx
                                ? 'bg-blue-900/50 text-blue-400 hover:bg-blue-900'
                                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                            }`}
                            title={`Mover para ${s.label}`}
                          >
                            {targetIdx > currentIdx ? '→' : '←'} {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {stageLeads.length === 0 && (
                  <p className="text-xs text-gray-600 text-center py-4">
                    Nenhum lead
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 bg-gray-900 border border-gray-800 rounded-xl p-4">
        <div className="flex items-center gap-6 text-sm text-gray-400">
          <span>Total: <strong className="text-white">{leads.length}</strong></span>
          {STAGES.map((s) => (
            <span key={s.key}>
              {s.label}: <strong className="text-white">{getLeadsByStage(s.key).length}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
