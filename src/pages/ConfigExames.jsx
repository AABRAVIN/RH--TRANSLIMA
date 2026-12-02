import React, { useState, useEffect } from 'react';
import { Plus, Settings, Trash2 } from 'lucide-react';
import { ETAPAS_EXAME, FUNCOES, TIPOS_EXAME, getEtapaExame } from '../utils/data';
import { salvarDado } from '../lib/sync';
import Toast from '../components/Toast';

export default function ConfigExames() {
  const [config, setConfig] = useState({});
  const [selectedFuncao, setSelectedFuncao] = useState(FUNCOES[0] || '');
  const [newExame, setNewExame] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem('config_exames');
    if (saved) {
      setConfig(JSON.parse(saved));
    } else {
      const defaultConfig = {};
      FUNCOES.forEach(f => {
        if (f.toUpperCase().includes('MOTORISTA')) {
          defaultConfig[f] = {
            'Avaliação Clínica Ocupacional': ['Adm', 'Dem', 'Per', 'Rett', 'Mud'],
            'Audiometria Tonal Ocupacional': ['Adm', 'Dem', 'Per', 'Rett', 'Mud'],
            'ECG convencional': ['Adm', 'Per', 'Rett', 'Mud'],
            'Glicose': ['Adm', 'Per', 'Mud'],
            'Hemograma': ['Adm', 'Dem', 'Per', 'Rett', 'Mud'],
            'Acuidade Visual': ['Adm', 'Per', 'Rett', 'Mud'],
            'Toxicológico': ['Adm', 'Dem', 'Per']
          };
        } else {
          defaultConfig[f] = {
            'Avaliação Clínica Ocupacional': ['Adm', 'Dem', 'Per', 'Rett', 'Mud'],
            'Hemograma': ['Adm', 'Dem', 'Per', 'Rett', 'Mud']
          };
        }
      });
      setConfig(defaultConfig);
      salvarDado('config_exames', defaultConfig);
    }
  }, []);

  const handleToggle = (exame, tipoId) => {
    if (!selectedFuncao) return;

    setConfig(prev => {
      const currentFunc = { ...prev[selectedFuncao] };
      const tiposAtuais = [...(currentFunc[exame] || [])];

      if (tiposAtuais.includes(tipoId)) {
        currentFunc[exame] = tiposAtuais.filter(t => t !== tipoId);
      } else {
        currentFunc[exame] = [...tiposAtuais, tipoId];
      }

      const newConfig = { ...prev, [selectedFuncao]: currentFunc };
      salvarDado('config_exames', newConfig);
      return newConfig;
    });
  };

  const handleAddExame = (e) => {
    e.preventDefault();
    const nome = newExame.trim();
    if (!nome || !selectedFuncao) return;

    setConfig(prev => {
      const currentFunc = { ...prev[selectedFuncao] };
      if (!currentFunc[nome]) {
        currentFunc[nome] = TIPOS_EXAME.map(t => t.id);
      }

      const newConfig = { ...prev, [selectedFuncao]: currentFunc };
      salvarDado('config_exames', newConfig);
      return newConfig;
    });
    setNewExame('');
    setToast({ texto: `Exame "${nome}" adicionado em ${selectedFuncao}.`, tipo: 'ok' });
  };

  const handleRemoveExame = (exame) => {
    if (window.confirm(`Tem certeza que deseja remover o exame "${exame}" desta função?`)) {
      setConfig(prev => {
        const currentFunc = { ...prev[selectedFuncao] };
        delete currentFunc[exame];

        const newConfig = { ...prev, [selectedFuncao]: currentFunc };
        salvarDado('config_exames', newConfig);
        return newConfig;
      });
      setToast({ texto: `Exame "${exame}" removido.`, tipo: 'info' });
    }
  };

  const currentExames = config[selectedFuncao] || {};

  // Ordena visualmente pela ordem das 3 etapas: Lab -> Audiometria/Clínica -> Médico
  const examesOrdenados = Object.entries(currentExames).sort(([a], [b]) => {
    const oa = ETAPAS_EXAME.find(et => et.id === getEtapaExame(a))?.ordem || 9;
    const ob = ETAPAS_EXAME.find(et => et.id === getEtapaExame(b))?.ordem || 9;
    return oa - ob;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Settings size={26} style={{ color: 'var(--primary)' }} />
            Regras de Exames por Função
          </h1>
          <p className="page-subtitle">
            Configure os exames obrigatórios de cada cargo. Os exames são agrupados automaticamente nas 3 etapas da Agenda.
          </p>
        </div>
      </div>

      <div className="card">
        <div style={{ marginBottom: '1.25rem' }}>
          <label className="form-label">Selecione a Função:</label>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
            {FUNCOES.map(f => (
              <button
                key={f}
                type="button"
                className={`btn btn-sm ${selectedFuncao === f ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setSelectedFuncao(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {selectedFuncao && (
          <div className="fade-in">
            <h2 style={{ color: 'var(--dark)', marginBottom: '1rem' }}>
              Exames exigidos para: <span style={{ color: 'var(--primary)' }}>{selectedFuncao}</span>
            </h2>

            <div style={{ overflowX: 'auto', marginBottom: '1.5rem' }}>
              <table className="table" style={{ minWidth: '720px' }}>
                <thead>
                  <tr>
                    <th>Exame</th>
                    <th>Etapa na Agenda</th>
                    {TIPOS_EXAME.map(t => (
                      <th key={t.id} style={{ textAlign: 'center' }}>{t.label}</th>
                    ))}
                    <th style={{ textAlign: 'center' }}>Remover</th>
                  </tr>
                </thead>
                <tbody>
                  {examesOrdenados.map(([exameNome, tipos]) => {
                    const etapa = ETAPAS_EXAME.find(et => et.id === getEtapaExame(exameNome)) || ETAPAS_EXAME[1];
                    return (
                      <tr key={exameNome}>
                        <td style={{ fontWeight: 600 }}>{exameNome}</td>
                        <td>
                          <span className="badge" style={{ background: etapa.bg, color: etapa.cor }}>
                            {etapa.titulo}
                          </span>
                        </td>
                        {TIPOS_EXAME.map(t => (
                          <td key={t.id} style={{ textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={tipos.includes(t.id)}
                              onChange={() => handleToggle(exameNome, t.id)}
                              style={{ width: '1.15rem', height: '1.15rem', accentColor: 'var(--primary)', cursor: 'pointer' }}
                            />
                          </td>
                        ))}
                        <td style={{ textAlign: 'center' }}>
                          <button className="btn btn-xs btn-soft-danger" onClick={() => handleRemoveExame(exameNome)} title="Excluir exame">
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {examesOrdenados.length === 0 && (
                    <tr>
                      <td colSpan={TIPOS_EXAME.length + 3} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                        Nenhum exame configurado para esta função.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div style={{ background: '#f8fafc', padding: '1.15rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
              <h3 style={{ fontSize: '0.98rem', marginBottom: '0.75rem' }}>Adicionar Novo Exame à Função</h3>
              <form onSubmit={handleAddExame} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Nome do Exame (ex: Raio-X do Tórax)"
                  value={newExame}
                  onChange={(e) => setNewExame(e.target.value)}
                  style={{ maxWidth: '380px' }}
                />
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Adicionar Exame
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
