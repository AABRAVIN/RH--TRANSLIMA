import React, { useState, useEffect } from 'react';
import { FUNCOES } from '../utils/data';

export default function Funcionarios() {
  const [funcionarios, setFuncionarios] = useState([]);
  const [formData, setFormData] = useState({ id: null, nome: '', cpf: '', nascimento: '', funcao: '' });
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('funcionarios_rh');
    if (saved) setFuncionarios(JSON.parse(saved));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nome || !formData.cpf || !formData.funcao) {
      alert("Preencha Nome, CPF e Função.");
      return;
    }

    let updated;
    if (isEditing) {
      updated = funcionarios.map(f => f.id === formData.id ? { ...formData } : f);
    } else {
      updated = [...funcionarios, { ...formData, id: Date.now() }];
    }

    setFuncionarios(updated);
    localStorage.setItem('funcionarios_rh', JSON.stringify(updated));
    setFormData({ id: null, nome: '', cpf: '', nascimento: '', funcao: '' });
    setIsEditing(false);
  };

  const handleEdit = (func) => {
    setFormData(func);
    setIsEditing(true);
  };

  const handleDelete = (id) => {
    if (window.confirm("Deseja realmente excluir este funcionário?")) {
      const updated = funcionarios.filter(f => f.id !== id);
      setFuncionarios(updated);
      localStorage.setItem('funcionarios_rh', JSON.stringify(updated));
    }
  };

  const cancelEdit = () => {
    setFormData({ id: null, nome: '', cpf: '', nascimento: '', funcao: '' });
    setIsEditing(false);
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Cadastro de Funcionários</h1>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginBottom: '1.5rem', color: 'var(--primary-color)' }}>
            {isEditing ? 'Editar Funcionário' : 'Novo Funcionário'}
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Nome Completo</label>
              <input type="text" className="form-control" name="nome" value={formData.nome} onChange={handleChange} required />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">CPF</label>
                <input type="text" className="form-control" name="cpf" value={formData.cpf} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label className="form-label">Data de Nascimento</label>
                <input type="date" className="form-control" name="nascimento" value={formData.nascimento} onChange={handleChange} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Função</label>
              <select className="form-control" name="funcao" value={formData.funcao} onChange={handleChange} required>
                <option value="">Selecione...</option>
                {FUNCOES.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                {isEditing ? 'Salvar Alterações' : 'Cadastrar'}
              </button>
              {isEditing && (
                <button type="button" className="btn" style={{ backgroundColor: '#e5e7eb' }} onClick={cancelEdit}>
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <h2 style={{ marginBottom: '1.5rem', color: 'var(--primary-color)' }}>Lista de Funcionários</h2>
          <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
            {funcionarios.map(f => (
              <div key={f.id} className="doctor-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div className="doctor-name">{f.nome}</div>
                  <div className="doctor-details"><strong>CPF:</strong> {f.cpf} | <strong>Nascimento:</strong> {f.nascimento ? f.nascimento.split('-').reverse().join('/') : '-'}</div>
                  <div className="doctor-details"><strong>Função:</strong> {f.funcao}</div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.85rem' }} onClick={() => handleEdit(f)}>Editar</button>
                  <button className="btn btn-danger" style={{ padding: '0.35rem 0.75rem', fontSize: '0.85rem' }} onClick={() => handleDelete(f.id)}>Excluir</button>
                </div>
              </div>
            ))}
            {funcionarios.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>Nenhum funcionário cadastrado.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
