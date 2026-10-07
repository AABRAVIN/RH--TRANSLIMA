import React, { useState, useEffect } from 'react';
import { FUNCOES, TIPOS_EXAME } from '../utils/data';

export default function ConfigExames() {
  const [config, setConfig] = useState({});
  const [selectedFuncao, setSelectedFuncao] = useState('');
  const [newExame, setNewExame] = useState('');

  // Load configuration
  useEffect(() => {
    const saved = localStorage.getItem('config_exames');
    if (saved) {
      setConfig(JSON.parse(saved));
    } else {
      // Create initial default config based on existing logic
      const defaultConfig = {};
      FUNCOES.forEach(f => {
        defaultConfig[f] = {};
        if (f.toUpperCase().includes('MOTORISTA')) {
          defaultConfig[f] = {
            "Avaliação Clínica Ocupacional": ["Adm", "Dem", "Per", "Rett", "Mud"],
            "Audiometria Tonal Ocupacional": ["Adm", "Dem", "Per", "Rett", "Mud"],
            "ECG convencional": ["Adm", "Per", "Rett", "Mud"],
            "Glicose": ["Adm", "Per", "Mud"],
            "Hemograma": ["Adm", "Dem", "Per", "Rett", "Mud"],
            "Acuidade Visual": ["Adm", "Per", "Rett", "Mud"],
            "Toxicológico": ["Adm", "Dem", "Per"]
          };
        } else {
          defaultConfig[f] = {
            "Avaliação Clínica Ocupacional": ["Adm", "Dem", "Per", "Rett", "Mud"],
            "Hemograma": ["Adm", "Dem", "Per", "Rett", "Mud"]
          };
        }
      });
      setConfig(defaultConfig);
      localStorage.setItem('config_exames', JSON.stringify(defaultConfig));
    }
  }, []);

  const handleToggle = (exame, tipoId) => {
    if (!selectedFuncao) return;

    setConfig(prev => {
      const currentFunc = { ...prev[selectedFuncao] };
      const tiposAtuais = [...(currentFunc[exame] || [])];
      
      if (tiposAtuais.includes(tipoId)) {
        // Remover
        currentFunc[exame] = tiposAtuais.filter(t => t !== tipoId);
      } else {
        // Adicionar
        currentFunc[exame] = [...tiposAtuais, tipoId];
      }

      const newConfig = { ...prev, [selectedFuncao]: currentFunc };
      localStorage.setItem('config_exames', JSON.stringify(newConfig));
      return newConfig;
    });
  };

  const handleAddExame = (e) => {
    e.preventDefault();
    if (!newExame || !selectedFuncao) return;

    setConfig(prev => {
      const currentFunc = { ...prev[selectedFuncao] };
      if (!currentFunc[newExame]) {
        // Initialize with all types checked by default
        currentFunc[newExame] = TIPOS_EXAME.map(t => t.id);
      }
      
      const newConfig = { ...prev, [selectedFuncao]: currentFunc };
      localStorage.setItem('config_exames', JSON.stringify(newConfig));
      return newConfig;
    });
    setNewExame('');
  };

  const handleRemoveExame = (exame) => {
    if (window.confirm(`Tem certeza que deseja remover o exame "${exame}" desta função?`)) {
      setConfig(prev => {
        const currentFunc = { ...prev[selectedFuncao] };
        delete currentFunc[exame];
        
        const newConfig = { ...prev, [selectedFuncao]: currentFunc };
        localStorage.setItem('config_exames', JSON.stringify(newConfig));
        return newConfig;
      });
    }
  };

  const currentExames = config[selectedFuncao] || {};

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Configurar Regras de Exames</h1>
      </div>

      <div className="card">
        <div style={{marginBottom: '2rem'}}>
          <label className="form-label">Selecione a Função para configurar os exames:</label>
          <select 
            className="form-control" 
            value={selectedFuncao} 
            onChange={(e) => setSelectedFuncao(e.target.value)}
            style={{maxWidth: '400px'}}
          >
            <option value="">Selecione...</option>
            {FUNCOES.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>

        {selectedFuncao && (
          <div className="fade-in">
            <h2 style={{color: 'var(--primary)', marginBottom: '1.5rem'}}>Exames exigidos para: {selectedFuncao}</h2>

            <div style={{overflowX: 'auto', marginBottom: '2rem'}}>
              <table className="table" style={{minWidth: '700px'}}>
                <thead>
                  <tr>
                    <th>Nome do Exame</th>
                    {TIPOS_EXAME.map(t => (
                      <th key={t.id} style={{textAlign: 'center'}}>{t.label}</th>
                    ))}
                    <th style={{textAlign: 'center'}}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(currentExames).map(([exameNome, tipos]) => (
                    <tr key={exameNome}>
                      <td style={{fontWeight: '500'}}>{exameNome}</td>
                      {TIPOS_EXAME.map(t => (
                        <td key={t.id} style={{textAlign: 'center'}}>
                          <input 
                            type="checkbox" 
                            checked={tipos.includes(t.id)}
                            onChange={() => handleToggle(exameNome, t.id)}
                            style={{width: '1.2rem', height: '1.2rem', accentColor: 'var(--primary)', cursor: 'pointer'}}
                          />
                        </td>
                      ))}
                      <td style={{textAlign: 'center'}}>
                        <button className="btn btn-danger" style={{padding: '0.25rem 0.5rem', fontSize: '0.75rem'}} onClick={() => handleRemoveExame(exameNome)}>
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                  {Object.keys(currentExames).length === 0 && (
                    <tr>
                      <td colSpan={TIPOS_EXAME.length + 2} style={{textAlign: 'center', color: 'var(--text-muted)'}}>
                        Nenhum exame configurado para esta função.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div style={{background: 'var(--bg-app)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border-color)'}}>
              <h3 style={{fontSize: '1.1rem', marginBottom: '1rem'}}>Adicionar Novo Exame à Função</h3>
              <form onSubmit={handleAddExame} style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Nome do Exame (ex: Raio-X do Tórax)" 
                  value={newExame} 
                  onChange={(e) => setNewExame(e.target.value)}
                  style={{maxWidth: '400px'}}
                />
                <button type="submit" className="btn btn-primary" style={{padding: '0.85rem 1.5rem'}}>Adicionar Exame</button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
