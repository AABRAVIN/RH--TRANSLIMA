import React, { useState, useEffect, useMemo } from 'react';
import { Edit3, ExternalLink, MapPin, Plus, Trash2, Users } from 'lucide-react';
import { salvarDado } from '../lib/sync';
import { TIPOS_LOCAL, getTipoLocal } from '../utils/data';
import Toast from '../components/Toast';

export default function Medicos() {
  const [medicos, setMedicos] = useState([]);
  const [editId, setEditId] = useState(null);
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [toast, setToast] = useState(null);
  const [formData, setFormData] = useState({
    nome: '',
    local: '',
    endereco: '',
    maps: '',
    tipo: 'medico'
  });

  useEffect(() => {
    const savedMedicos = localStorage.getItem('medicos_rh');
    if (savedMedicos) {
      setMedicos(JSON.parse(savedMedicos));
    } else {
      const defaultMedicos = [
        {
          id: 1,
          nome: 'DRº JOÃO CARLOS J. SASSO',
          local: 'DRº JOÃO CARLOS J. SASSO',
          endereco: 'Av. Nossa Sra. da Penha, 144 - Niterói, Castelo - ES, 29360-000',
          maps: 'https://share.google/cUHyM9xicY3z3JoTp',
          tipo: 'medico'
        },
        {
          id: 2,
          nome: 'MARCIA',
          local: 'MARCIA',
          endereco: 'Av. Nossa Sra. da Penha, 197-27 - Santo Andrezinho, Castelo - ES, 29360-000',
          maps: 'https://maps.app.goo.gl/BabRmxnMMABgjY4N8',
          tipo: 'clinica'
        }
      ];
      setMedicos(defaultMedicos);
      salvarDado('medicos_rh', defaultMedicos);
    }
  }, []);

  const filtrados = useMemo(() => {
    if (filtroTipo === 'todos') return medicos;
    return medicos.filter(m => (m.tipo || 'medico') === filtroTipo);
  }, [medicos, filtroTipo]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nome || !formData.local || !formData.endereco) {
      setToast({ texto: 'Preencha Nome, Local e Endereço.', tipo: 'erro' });
      return;
    }

    let updatedMedicos;
    if (editId !== null) {
      updatedMedicos = medicos.map(m => (m.id === editId ? { ...formData, id: editId } : m));
      setToast({ texto: 'Local atualizado com sucesso!', tipo: 'ok' });
    } else {
      updatedMedicos = [...medicos, { ...formData, id: Date.now() }];
      setToast({ texto: 'Médico / Clínica / Laboratório cadastrado!', tipo: 'ok' });
    }

    setMedicos(updatedMedicos);
    salvarDado('medicos_rh', updatedMedicos);
    setFormData({ nome: '', local: '', endereco: '', maps: '', tipo: 'medico' });
    setEditId(null);
  };

  const handleEdit = (medico) => {
    setEditId(medico.id);
    setFormData({
      nome: medico.nome || '',
      local: medico.local || '',
      endereco: medico.endereco || '',
      maps: medico.maps || '',
      tipo: medico.tipo || 'medico'
    });
  };

  const handleCancelEdit = () => {
    setEditId(null);
    setFormData({ nome: '', local: '', endereco: '', maps: '', tipo: 'medico' });
  };

  const handleDelete = (id) => {
    if (window.confirm('Deseja realmente remover este local?')) {
      const updated = medicos.filter(m => m.id !== id);
      setMedicos(updated);
      salvarDado('medicos_rh', updated);
      if (editId === id) handleCancelEdit();
      setToast({ texto: 'Local removido.', tipo: 'info' });
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Users size={26} style={{ color: 'var(--primary)' }} />
            Médicos, Clínicas e Laboratórios
          </h1>
          <p className="page-subtitle">
            Gerencie todos os locais parceiros usados nas 3 etapas da Agenda de Exames.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>
            <Plus size={18} style={{ color: 'var(--primary)' }} />
            {editId !== null ? 'Editar Local Cadastrado' : 'Cadastrar Novo Local'}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Tipo de Local</label>
              <select className="form-control" name="tipo" value={formData.tipo} onChange={handleChange}>
                {TIPOS_LOCAL.map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
              {(() => {
                const t = getTipoLocal(formData.tipo);
                return (
                  <div style={{ marginTop: '0.45rem', fontSize: '0.79rem', color: t.texto, background: t.cor, padding: '0.45rem 0.7rem', borderRadius: '8px', fontWeight: 600 }}>
                    {t.descricao}
                  </div>
                );
              })()}
            </div>

            <div className="form-group">
              <label className="form-label">Nome do Médico / Clínica / Laboratório *</label>
              <input type="text" className="form-control" name="nome" value={formData.nome} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label className="form-label">Nome do Local (Referência na mensagem) *</label>
              <input type="text" className="form-control" name="local" value={formData.local} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label className="form-label">Endereço Completo *</label>
              <input type="text" className="form-control" name="endereco" value={formData.endereco} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label className="form-label">Link Google Maps</label>
              <input type="text" className="form-control" name="maps" value={formData.maps} onChange={handleChange} placeholder="https://maps.app.goo.gl/..." />
            </div>

            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                {editId !== null ? 'Salvar Alterações' : 'Salvar Local'}
              </button>
              {editId !== null && (
                <button type="button" className="btn btn-outline" onClick={handleCancelEdit}>
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
            <h2 style={{ marginBottom: 0 }}>Locais Cadastrados ({filtrados.length})</h2>
          </div>

          <div className="pill-tabs" style={{ marginBottom: '1rem' }}>
            <button className={`pill-tab ${filtroTipo === 'todos' ? 'active' : ''}`} onClick={() => setFiltroTipo('todos')}>
              Todos ({medicos.length})
            </button>
            {TIPOS_LOCAL.map(t => (
              <button
                key={t.id}
                className={`pill-tab ${filtroTipo === t.id ? 'active' : ''}`}
                onClick={() => setFiltroTipo(t.id)}
              >
                {t.label} ({medicos.filter(m => (m.tipo || 'medico') === t.id).length})
              </button>
            ))}
          </div>

          <div style={{ maxHeight: '520px', overflowY: 'auto' }}>
            {filtrados.map(medico => {
              const t = getTipoLocal(medico.tipo);
              return (
                <div key={medico.id} className="doctor-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <div className="doctor-name" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {medico.nome}
                        <span className="badge" style={{ backgroundColor: t.cor, color: t.texto }}>{t.label}</span>
                      </div>
                      <div className="doctor-details"><strong>Local:</strong> {medico.local}</div>
                      <div className="doctor-details" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.3rem' }}>
                        <MapPin size={14} style={{ marginTop: '2px', flexShrink: 0, color: 'var(--text-muted)' }} />
                        <span>{medico.endereco}</span>
                      </div>
                      {medico.maps && (
                        <div className="doctor-details" style={{ marginTop: '0.35rem' }}>
                          <a href={medico.maps} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', textDecoration: 'none' }}>
                            <ExternalLink size={13} /> Abrir no Google Maps
                          </a>
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button onClick={() => handleEdit(medico)} className="btn btn-xs btn-outline" title="Editar">
                        <Edit3 size={12} /> Editar
                      </button>
                      <button onClick={() => handleDelete(medico.id)} className="btn btn-xs btn-soft-danger" title="Excluir">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {filtrados.length === 0 && (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
                Nenhum médico, clínica ou laboratório nesta categoria.
              </p>
            )}
          </div>
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
