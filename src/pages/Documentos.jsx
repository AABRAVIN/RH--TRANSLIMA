import React, { useState, useEffect } from 'react';
import { CHECKLIST_DOCUMENTOS } from '../utils/data';
import { salvarDado } from '../lib/sync';

export default function Documentos() {
  const [funcionarios, setFuncionarios] = useState([]);
  const [historico, setHistorico] = useState([]);
  const [funcionarioId, setFuncionarioId] = useState('');
  
  const [checked, setChecked] = useState(
    CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {})
  );

  // Load Data
  useEffect(() => {
    const savedFuncs = localStorage.getItem('funcionarios_rh');
    if (savedFuncs) setFuncionarios(JSON.parse(savedFuncs));

    const savedDocs = localStorage.getItem('documentos_rh');
    if (savedDocs) setHistorico(JSON.parse(savedDocs));
  }, []);

  // When changing employee
  const handleFuncionarioChange = (e) => {
    const id = e.target.value;
    setFuncionarioId(id);

    if (id) {
      // Check if this employee already has history
      const existe = historico.find(h => h.funcionarioId === id);
      if (existe) {
        setChecked(existe.checkedState);
      } else {
        // Reset checklist
        setChecked(CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {}));
      }
    } else {
      setChecked(CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {}));
    }
  };

  const toggleCheck = (item) => {
    if (!funcionarioId) {
      alert("Selecione um funcionário primeiro!");
      return;
    }
    setChecked(prev => ({ ...prev, [item]: !prev[item] }));
  };

  const salvarECopiar = () => {
    if (!funcionarioId) {
      alert("Selecione um funcionário!");
      return;
    }

    const func = funcionarios.find(f => f.id.toString() === funcionarioId);
    if (!func) return;

    const pendingItems = CHECKLIST_DOCUMENTOS.filter(item => !checked[item]);
    
    // Save to History
    const novoRegistro = {
      funcionarioId: funcionarioId,
      nome: func.nome,
      funcao: func.funcao,
      pendentes: pendingItems.length,
      total: CHECKLIST_DOCUMENTOS.length,
      checkedState: checked,
      dataEnvio: new Date().toISOString()
    };

    const historicoAtualizado = historico.filter(h => h.funcionarioId !== funcionarioId);
    historicoAtualizado.push(novoRegistro);
    setHistorico(historicoAtualizado);
    salvarDado('documentos_rh', historicoAtualizado);

    // Copy Message
    if (pendingItems.length === 0) {
      alert('Registro salvo! Todos os documentos já foram recebidos.');
      return;
    }

    const list = pendingItems.map(item => `🔹 ${item}`).join('\n');
    const msg = `*Documentos Pendentes para Admissão*\nColaborador: ${func.nome}\n\n${list}\n\nFavor providenciar os documentos acima o mais breve possível.`;
    navigator.clipboard.writeText(msg);
    alert('Lista de pendências copiada e histórico salvo com sucesso!');
  };

  const carregarRegistro = (id) => {
    setFuncionarioId(id.toString());
    const existe = historico.find(h => h.funcionarioId === id.toString());
    if (existe) {
      setChecked(existe.checkedState);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deletarHistorico = (id) => {
    if (window.confirm("Deseja realmente remover este registro do histórico?")) {
      const historicoAtualizado = historico.filter(h => h.funcionarioId !== id);
      setHistorico(historicoAtualizado);
      salvarDado('documentos_rh', historicoAtualizado);
      
      // Se estava com esse funcionario selecionado, limpa
      if (funcionarioId === id) {
        setFuncionarioId('');
        setChecked(CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {}));
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Documentos - Checklist</h1>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem'}}>
            <h2 style={{color: 'var(--primary-color)', margin: 0}}>Checklist de Admissão</h2>
          </div>
          
          <div className="form-group">
            <label className="form-label">Selecionar Funcionário</label>
            <select className="form-control" value={funcionarioId} onChange={handleFuncionarioChange}>
              <option value="">Selecione para preencher/atualizar...</option>
              {funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome} ({f.funcao})</option>)}
            </select>
          </div>

          <div style={{border: '1px solid var(--border-color)', borderRadius: '0.5rem', overflow: 'hidden'}}>
            {CHECKLIST_DOCUMENTOS.map((item, idx) => (
              <div key={idx} className="checklist-item" onClick={() => toggleCheck(item)} style={{cursor: 'pointer', opacity: funcionarioId ? 1 : 0.5}}>
                <input type="checkbox" checked={checked[item]} readOnly />
                <span style={{ textDecoration: checked[item] ? 'line-through' : 'none', color: checked[item] ? 'var(--text-muted)' : 'inherit' }}>
                  {item}
                </span>
              </div>
            ))}
          </div>
          
          <div style={{marginTop: '1.5rem'}}>
            <button className="btn btn-primary" style={{width: '100%'}} onClick={salvarECopiar} disabled={!funcionarioId}>
              Salvar Histórico e Copiar Pendências
            </button>
            <div style={{marginTop: '1rem', color: 'var(--text-secondary)', fontSize: '0.85rem', textAlign: 'center'}}>
              Dica: Marque os itens que você já recebeu. Clique no botão para salvar o acompanhamento e copiar a mensagem do que falta.
            </div>
          </div>
        </div>

        <div className="card">
          <h2 style={{marginBottom: '1.5rem', color: 'var(--primary-color)'}}>Histórico de Envios</h2>
          
          <div style={{maxHeight: '600px', overflowY: 'auto'}}>
            {historico.length === 0 ? (
              <p style={{color: 'var(--text-secondary)'}}>Nenhum checklist enviado ainda.</p>
            ) : (
              historico.sort((a,b) => new Date(b.dataEnvio) - new Date(a.dataEnvio)).map(h => (
                <div key={h.funcionarioId} className="doctor-card">
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem'}}>
                    <div style={{flex: '1 1 220px', minWidth: 0}}>
                      <div className="doctor-name">{h.nome}</div>
                      <div className="doctor-details"><strong>Função:</strong> {h.funcao}</div>
                      <div className="doctor-details">
                        <strong>Status:</strong> {h.pendentes === 0 ? 
                          <span style={{color: 'var(--success)', fontWeight: 'bold'}}>Tudo Recebido ✓</span> : 
                          <span style={{color: 'var(--danger)', fontWeight: 'bold'}}>{h.pendentes} documento(s) pendente(s)</span>
                        }
                      </div>
                      <div className="doctor-details" style={{fontSize: '0.8rem', marginTop: '0.5rem'}}>
                        Última att: {new Date(h.dataEnvio).toLocaleString('pt-BR')}
                      </div>
                    </div>
                    <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem'}}>
                      <button className="btn btn-success" style={{padding: '0.35rem 0.75rem', fontSize: '0.8rem'}} onClick={() => carregarRegistro(h.funcionarioId)}>
                        Ver / Atualizar
                      </button>
                      <button className="btn btn-danger" style={{padding: '0.35rem 0.75rem', fontSize: '0.8rem'}} onClick={() => deletarHistorico(h.funcionarioId)}>
                        Limpar / Excluir
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
