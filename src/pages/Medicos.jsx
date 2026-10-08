import React, { useState, useEffect } from 'react';
import { salvarDado } from '../lib/sync';
import { TIPOS_LOCAL, getTipoLocal } from '../utils/data';

export default function Medicos() {
  const [medicos, setMedicos] = useState([]);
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nome || !formData.local || !formData.endereco) {
      alert("Preencha os campos obrigatórios.");
      return;
    }

    const newMedico = {
      ...formData,
      id: Date.now()
    };

    const updatedMedicos = [...medicos, newMedico];
    setMedicos(updatedMedicos);
    salvarDado('medicos_rh', updatedMedicos);
    
    setFormData({ nome: '', local: '', endereco: '', maps: '', tipo: 'medico' });
    alert("Médico/Clínica adicionado com sucesso!");
  };

  const handleDelete = (id) => {
    if(window.confirm("Deseja realmente remover?")) {
      const updated = medicos.filter(m => m.id !== id);
      setMedicos(updated);
      salvarDado('medicos_rh', updated);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Médicos, Clínicas e Laboratórios</h1>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{marginBottom: '1.5rem', color: 'var(--primary-color)'}}>Cadastrar Novo</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Tipo</label>
              <select className="form-control" name="tipo" value={formData.tipo} onChange={handleChange}>
                {TIPOS_LOCAL.map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
              {(() => {
                const t = getTipoLocal(formData.tipo);
                return (
                  <div style={{ marginTop: '0.4rem', fontSize: '0.8rem', color: t.texto, background: t.cor, padding: '0.4rem 0.7rem', borderRadius: '8px', fontWeight: 600 }}>
                    {t.descricao}
                  </div>
                );
              })()}
            </div>
            <div className="form-group">
              <label className="form-label">Nome do Médico/Clínica/Laboratório</label>
              <input type="text" className="form-control" name="nome" value={formData.nome} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Nome do Local (Referência)</label>
              <input type="text" className="form-control" name="local" value={formData.local} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Endereço Completo</label>
              <input type="text" className="form-control" name="endereco" value={formData.endereco} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Link Google Maps</label>
              <input type="text" className="form-control" name="maps" value={formData.maps} onChange={handleChange} />
            </div>
            <button type="submit" className="btn btn-primary" style={{width: '100%'}}>Salvar</button>
          </form>
        </div>

        <div className="card">
          <h2 style={{marginBottom: '1.5rem', color: 'var(--primary-color)'}}>Lista de Cadastrados</h2>
          <div style={{maxHeight: '500px', overflowY: 'auto'}}>
            {medicos.map(medico => {
              const t = getTipoLocal(medico.tipo);
              return (
                <div key={medico.id} className="doctor-card">
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem'}}>
                    <div style={{flex: '1 1 220px', minWidth: 0}}>
                      <div className="doctor-name" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {medico.nome}
                        <span style={{ fontSize: '0.72rem', backgroundColor: t.cor, color: t.texto, padding: '2px 8px', borderRadius: '9999px', fontWeight: 700 }}>{t.label}</span>
                      </div>
                      <div className="doctor-details" style={{ fontSize: '0.8rem', color: t.texto }}>{t.descricao}</div>
                      <div className="doctor-details"><strong>Local:</strong> {medico.local}</div>
                      <div className="doctor-details"><strong>Endereço:</strong> {medico.endereco}</div>
                      {medico.maps && <div className="doctor-details"><strong>Maps:</strong> <a href={medico.maps} target="_blank" rel="noreferrer">Abrir Link</a></div>}
                    </div>
                    <button onClick={() => handleDelete(medico.id)} className="btn btn-danger" style={{padding: '0.35rem 0.75rem', fontSize: '0.85rem'}}>Excluir</button>
                  </div>
                </div>
              );
            })}
            {medicos.length === 0 && <p style={{color: 'var(--text-secondary)'}}>Nenhum médico ou clínica cadastrado.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
