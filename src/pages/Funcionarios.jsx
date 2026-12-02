import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Calendar, Edit3, Search, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { FUNCOES } from '../utils/data';
import { salvarDado } from '../lib/sync';
import Toast from '../components/Toast';

export default function Funcionarios() {
  const [funcionarios, setFuncionarios] = useState([]);
  const [formData, setFormData] = useState({ id: null, nome: '', cpf: '', nascimento: '', funcao: '' });
  const [isEditing, setIsEditing] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroFuncao, setFiltroFuncao] = useState('');
  const [toast, setToast] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const saved = localStorage.getItem('funcionarios_rh');
    if (saved) setFuncionarios(JSON.parse(saved));
  }, []);

  useEffect(() => {
    const editarId = location.state?.editarId;
    if (editarId === undefined || editarId === null) return;

    const saved = localStorage.getItem('funcionarios_rh');
    const lista = saved ? JSON.parse(saved) : [];
    const func = lista.find(f => String(f.id) === String(editarId));
    if (func) {
      setFormData(func);
      setIsEditing(true);
      const main = document.querySelector('.main-content');
      if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.state]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return funcionarios.filter(f => {
      if (filtroFuncao && f.funcao !== filtroFuncao) return false;
      if (!q) return true;
      return (
        (f.nome || '').toLowerCase().includes(q) ||
        (f.cpf || '').includes(q) ||
        (f.funcao || '').toLowerCase().includes(q)
      );
    });
  }, [funcionarios, busca, filtroFuncao]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nome || !formData.cpf || !formData.funcao) {
      setToast({ texto: 'Preencha Nome, CPF e Função.', tipo: 'erro' });
      return;
    }

    let updated;
    if (isEditing) {
      updated = funcionarios.map(f => f.id === formData.id ? { ...formData } : f);
      setToast({ texto: 'Dados do funcionário atualizados!', tipo: 'ok' });
    } else {
      updated = [...funcionarios, { ...formData, id: Date.now() }];
      setToast({ texto: 'Funcionário cadastrado com sucesso!', tipo: 'ok' });
    }

    setFuncionarios(updated);
    salvarDado('funcionarios_rh', updated);
    setFormData({ id: null, nome: '', cpf: '', nascimento: '', funcao: '' });
    setIsEditing(false);
  };

  const handleEdit = (func) => {
    setFormData(func);
    setIsEditing(true);
  };

  const handleDelete = (id) => {
    if (window.confirm('Deseja realmente excluir este funcionário?')) {
      const updated = funcionarios.filter(f => f.id !== id);
      setFuncionarios(updated);
      salvarDado('funcionarios_rh', updated);
      setToast({ texto: 'Funcionário excluído.', tipo: 'info' });
    }
  };

  const cancelEdit = () => {
    setFormData({ id: null, nome: '', cpf: '', nascimento: '', funcao: '' });
    setIsEditing(false);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <UserCheck size={26} style={{ color: 'var(--primary)' }} />
            Cadastro de Funcionários
          </h1>
          <p className="page-subtitle">
            {funcionarios.length} colaborador(es) cadastrado(s). Suas funções e exames continuam vinculados automaticamente.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>
            <UserPlus size={18} style={{ color: 'var(--primary)' }} />
            {isEditing ? 'Editar Funcionário' : 'Novo Funcionário'}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Nome Completo *</label>
              <input type="text" className="form-control" name="nome" value={formData.nome} onChange={handleChange} required />
            </div>
            <div className="grid-2" style={{ gap: '0.85rem', gridTemplateColumns: '1fr 1fr' }}>
              <div className="form-group">
                <label className="form-label">CPF *</label>
                <input type="text" className="form-control" name="cpf" value={formData.cpf} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label className="form-label">Data de Nascimento</label>
                <input type="date" className="form-control" name="nascimento" value={formData.nascimento} onChange={handleChange} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Função *</label>
              <select className="form-control" name="funcao" value={formData.funcao} onChange={handleChange} required>
                <option value="">Selecione...</option>
                {FUNCOES.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                {isEditing ? 'Salvar Alterações' : 'Cadastrar Funcionário'}
              </button>
              {isEditing && (
                <button type="button" className="btn btn-outline" onClick={cancelEdit}>
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <h2 style={{ marginBottom: 0 }}>Colaboradores ({filtrados.length})</h2>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <div style={{ position: 'relative', flex: '1 1 180px' }}>
              <Search size={14} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '2rem', paddingTop: '0.45rem', paddingBottom: '0.45rem' }}
                placeholder="Buscar nome ou CPF..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </div>
            <select
              className="form-control"
              style={{ flex: '0 1 190px', paddingTop: '0.45rem', paddingBottom: '0.45rem' }}
              value={filtroFuncao}
              onChange={(e) => setFiltroFuncao(e.target.value)}
            >
              <option value="">Todas as funções</option>
              {FUNCOES.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>

          <div style={{ maxHeight: '520px', overflowY: 'auto' }}>
            {filtrados.map(f => (
              <div key={f.id} className="doctor-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div className="doctor-name" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {f.nome}
                    <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>{f.funcao}</span>
                  </div>
                  <div className="doctor-details">
                    <strong>CPF:</strong> {f.cpf} · <strong>Nascimento:</strong> {f.nascimento ? f.nascimento.split('-').reverse().join('/') : '-'}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-xs btn-soft-primary"
                    onClick={() => navigate('/', { state: { funcionarioId: f.id } })}
                    title="Abrir na Agenda de Exames"
                  >
                    <Calendar size={12} /> Agenda
                  </button>
                  <button className="btn btn-xs btn-outline" onClick={() => handleEdit(f)} title="Editar">
                    <Edit3 size={12} /> Editar
                  </button>
                  <button className="btn btn-xs btn-soft-danger" onClick={() => handleDelete(f.id)} title="Excluir">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
            {filtrados.length === 0 && (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
                Nenhum funcionário encontrado.
              </p>
            )}
          </div>
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
