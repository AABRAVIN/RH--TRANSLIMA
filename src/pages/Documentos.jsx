import React, { useState, useEffect, useMemo } from 'react';
import { Copy, FileText, Search, Trash2 } from 'lucide-react';
import { CHECKLIST_DOCUMENTOS } from '../utils/data';
import { salvarDado } from '../lib/sync';
import Toast from '../components/Toast';

export default function Documentos() {
  const [funcionarios, setFuncionarios] = useState([]);
  const [historico, setHistorico] = useState([]);
  const [funcionarioId, setFuncionarioId] = useState('');
  const [buscaHist, setBuscaHist] = useState('');
  const [toast, setToast] = useState(null);

  const [checked, setChecked] = useState(
    CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {})
  );

  useEffect(() => {
    const savedFuncs = localStorage.getItem('funcionarios_rh');
    if (savedFuncs) setFuncionarios(JSON.parse(savedFuncs));

    const savedDocs = localStorage.getItem('documentos_rh');
    if (savedDocs) setHistorico(JSON.parse(savedDocs));
  }, []);

  const handleFuncionarioChange = (e) => {
    const id = e.target.value;
    setFuncionarioId(id);

    if (id) {
      const existe = historico.find(h => String(h.funcionarioId) === String(id));
      if (existe) {
        setChecked(existe.checkedState);
      } else {
        setChecked(CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {}));
      }
    } else {
      setChecked(CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {}));
    }
  };

  const toggleCheck = (item) => {
    if (!funcionarioId) {
      setToast({ texto: 'Selecione um funcionário primeiro!', tipo: 'erro' });
      return;
    }
    setChecked(prev => ({ ...prev, [item]: !prev[item] }));
  };

  const salvarECopiar = () => {
    if (!funcionarioId) {
      setToast({ texto: 'Selecione um funcionário!', tipo: 'erro' });
      return;
    }

    const func = funcionarios.find(f => f.id.toString() === funcionarioId);
    if (!func) return;

    const pendingItems = CHECKLIST_DOCUMENTOS.filter(item => !checked[item]);

    const novoRegistro = {
      funcionarioId,
      nome: func.nome,
      funcao: func.funcao,
      pendentes: pendingItems.length,
      total: CHECKLIST_DOCUMENTOS.length,
      checkedState: checked,
      dataEnvio: new Date().toISOString()
    };

    const historicoAtualizado = historico.filter(h => String(h.funcionarioId) !== String(funcionarioId));
    historicoAtualizado.push(novoRegistro);
    setHistorico(historicoAtualizado);
    salvarDado('documentos_rh', historicoAtualizado);

    if (pendingItems.length === 0) {
      setToast({ texto: 'Registro salvo! Todos os documentos foram recebidos.', tipo: 'ok' });
      return;
    }

    const list = pendingItems.map(item => `🔹 ${item}`).join('\n');
    const msg = `*Documentos Pendentes para Admissão*\nColaborador: ${func.nome}\n\n${list}\n\nFavor providenciar os documentos acima o mais breve possível.`;
    navigator.clipboard?.writeText(msg);
    setToast({ texto: 'Lista de pendências copiada e histórico salvo!', tipo: 'ok' });
  };

  const carregarRegistro = (id) => {
    setFuncionarioId(id.toString());
    const existe = historico.find(h => h.funcionarioId.toString() === id.toString());
    if (existe) setChecked(existe.checkedState);
    const main = document.querySelector('.main-content');
    if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deletarHistorico = (id) => {
    if (window.confirm('Deseja realmente remover este registro do histórico?')) {
      const historicoAtualizado = historico.filter(h => h.funcionarioId !== id);
      setHistorico(historicoAtualizado);
      salvarDado('documentos_rh', historicoAtualizado);

      if (funcionarioId === id) {
        setFuncionarioId('');
        setChecked(CHECKLIST_DOCUMENTOS.reduce((acc, item) => ({ ...acc, [item]: false }), {}));
      }
      setToast({ texto: 'Registro removido.', tipo: 'info' });
    }
  };

  const recebidosCount = CHECKLIST_DOCUMENTOS.filter(i => checked[i]).length;

  const historicoOrdenado = useMemo(() => {
    const q = buscaHist.trim().toLowerCase();
    return [...historico]
      .filter(h => !q || (h.nome || '').toLowerCase().includes(q) || (h.funcao || '').toLowerCase().includes(q))
      .sort((a, b) => new Date(b.dataEnvio) - new Date(a.dataEnvio));
  }, [historico, buscaHist]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileText size={26} style={{ color: 'var(--primary)' }} />
            Documentos de Admissão
          </h1>
          <p className="page-subtitle">
            Marque os documentos entregues e gere a mensagem do que ainda falta para o colaborador.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ marginBottom: 0 }}>Checklist de Documentos</h2>
            {funcionarioId && (
              <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                {recebidosCount} / {CHECKLIST_DOCUMENTOS.length} recebidos
              </span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Selecionar Funcionário</label>
            <select className="form-control" value={funcionarioId} onChange={handleFuncionarioChange}>
              <option value="">Selecione para preencher/atualizar...</option>
              {funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome} ({f.funcao})</option>)}
            </select>
          </div>

          <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
            {CHECKLIST_DOCUMENTOS.map((item, idx) => (
              <div
                key={idx}
                className="checklist-item"
                onClick={() => toggleCheck(item)}
                style={{ cursor: 'pointer', opacity: funcionarioId ? 1 : 0.55 }}
              >
                <input type="checkbox" checked={checked[item]} readOnly />
                <span style={{ textDecoration: checked[item] ? 'line-through' : 'none', color: checked[item] ? 'var(--text-muted)' : 'inherit' }}>
                  {item}
                </span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '1.15rem' }}>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={salvarECopiar} disabled={!funcionarioId}>
              <Copy size={15} /> Salvar Histórico e Copiar Pendências
            </button>
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginBottom: '0.85rem' }}>Histórico de Envios ({historicoOrdenado.length})</h2>

          <div style={{ position: 'relative', marginBottom: '1rem' }}>
            <Search size={14} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '2rem', paddingTop: '0.45rem', paddingBottom: '0.45rem' }}
              placeholder="Buscar no histórico..."
              value={buscaHist}
              onChange={(e) => setBuscaHist(e.target.value)}
            />
          </div>

          <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
            {historicoOrdenado.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
                Nenhum checklist enviado ainda.
              </p>
            ) : (
              historicoOrdenado.map(h => (
                <div key={h.funcionarioId} className="doctor-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <div className="doctor-name">{h.nome}</div>
                      <div className="doctor-details"><strong>Função:</strong> {h.funcao}</div>
                      <div className="doctor-details">
                        {h.pendentes === 0 ? (
                          <span className="badge" style={{ background: '#ecfdf5', color: '#047857' }}>Tudo Recebido ✓</span>
                        ) : (
                          <span className="badge" style={{ background: '#fef2f2', color: '#b91c1c' }}>{h.pendentes} pendente(s)</span>
                        )}
                      </div>
                      <div className="doctor-details" style={{ fontSize: '0.76rem', marginTop: '0.35rem' }}>
                        Atualizado: {new Date(h.dataEnvio).toLocaleString('pt-BR')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button className="btn btn-xs btn-soft-primary" onClick={() => carregarRegistro(h.funcionarioId)}>
                        Atualizar
                      </button>
                      <button className="btn btn-xs btn-soft-danger" onClick={() => deletarHistorico(h.funcionarioId)} title="Excluir">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
