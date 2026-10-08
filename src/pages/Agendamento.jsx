import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell } from 'lucide-react';
import { FUNCOES, TIPOS_EXAME, getExamesNecessarios } from '../utils/data';
import { getAlertasPendentes } from '../utils/alertas';
import { salvarDado } from '../lib/sync';
import { format } from 'date-fns';

export default function Agendamento() {
  const [funcionarios, setFuncionarios] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();
  const [pendentes, setPendentes] = useState([]);

  useEffect(() => {
    setPendentes(getAlertasPendentes());
  }, [location.key]);
  
  const [formData, setFormData] = useState({
    empresa: 'L P LIMA TRANSPORTE DE CARGAS E SERVIÇOS',
    cnpj: '04311096000160',
    funcionarioId: '',
    nome: '',
    cpf: '',
    nascimento: '',
    funcao: '',
    tipo: '',
    dataDesejada: ''
  });

  const [solicitacaoMsg, setSolicitacaoMsg] = useState('');
  const [agendamentoMsg, setAgendamentoMsg] = useState('');
  const [medicos, setMedicos] = useState([]);

  useEffect(() => {
    const savedFuncs = localStorage.getItem('funcionarios_rh');
    if (savedFuncs) setFuncionarios(JSON.parse(savedFuncs));

    const savedMedicos = localStorage.getItem('medicos_rh');
    if (savedMedicos) {
      setMedicos(JSON.parse(savedMedicos));
    } else {
      // Default dummy medico based on user prompt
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
          tipo: 'clinica' // Fono
        }
      ];
      setMedicos(defaultMedicos);
      salvarDado('medicos_rh', defaultMedicos);
    }
  }, []);

  const [agendamentoData, setAgendamentoData] = useState({
    medicoId: '',
    hora: '',
    data: ''
  });

  useEffect(() => {
    const preId = location.state?.funcionarioId;
    if (preId === undefined || preId === null) return;

    const saved = localStorage.getItem('funcionarios_rh');
    const lista = saved ? JSON.parse(saved) : [];
    const func = lista.find(f => String(f.id) === String(preId));
    if (func) {
      setFormData(prev => ({
        ...prev,
        funcionarioId: String(func.id),
        nome: func.nome,
        cpf: func.cpf,
        nascimento: func.nascimento,
        funcao: func.funcao,
        tipo: 'Per'
      }));
      const main = document.querySelector('.main-content');
      if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.state]);

  const handleFuncionarioSelect = (e) => {
    const id = e.target.value;
    const func = funcionarios.find(f => f.id.toString() === id);
    if (func) {
      setFormData(prev => ({ ...prev, funcionarioId: id, nome: func.nome, cpf: func.cpf, nascimento: func.nascimento, funcao: func.funcao }));
    } else {
      setFormData(prev => ({ ...prev, funcionarioId: '', nome: '', cpf: '', nascimento: '', funcao: '' }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAgendamentoChange = (e) => {
    const { name, value } = e.target;
    setAgendamentoData(prev => ({ ...prev, [name]: value }));
  };

  const gerarSolicitacao = () => {
    const tipoNome = TIPOS_EXAME.find(t => t.id === formData.tipo)?.label || '';
    
    // Format dates to DD/MM/YYYY if they are in YYYY-MM-DD
    const formatData = (d) => {
      if(!d) return '';
      const [year, month, day] = d.split('-');
      return `${day}/${month}/${year}`;
    };

    const msg = `*Solicitação de Agendamento*
Empresa: ${formData.empresa}
CNPJ: ${formData.cnpj}
CPF: ${formData.cpf}
Nome: ${formData.nome}
Nascimento: ${formatData(formData.nascimento)}
Função: ${formData.funcao}
Tipo: ${tipoNome}
Data desejada: ${formatData(formData.dataDesejada)}`;

    setSolicitacaoMsg(msg);
  };

  const gerarAgendamento = () => {
    const tipoNome = TIPOS_EXAME.find(t => t.id === formData.tipo)?.label || '';
    const exames = getExamesNecessarios(formData.funcao, formData.tipo);
    const medico = medicos.find(m => m.id.toString() === agendamentoData.medicoId);
    
    if (!medico) {
      alert("Selecione um médico ou clínica.");
      return;
    }

    const formatData = (d) => {
      if(!d) return '';
      const [year, month, day] = d.split('-');
      return `${day}/${month}/${year}`;
    };

    let msg = `*AGENDAMENTO ${medico.tipo === 'clinica' ? 'DE EXAMES' : 'MÉDICO'}*
Colaborador: *${formData.nome.toUpperCase()}*
Tipo: ${tipoNome.toLowerCase()}
Data/Hora: ${formatData(agendamentoData.data || formData.dataDesejada)} às ${agendamentoData.hora}
Local: ${medico.local}
Endereço: ${medico.endereco}

*Exames Agendados:*
${exames.map(e => `🔹 ${e}`).join('\n')}

Localização Maps: ${medico.maps}
*Favor levar documento com foto*${medico.tipo === 'medico' ? ' e cartão vacina.' : '.'}`;

    setAgendamentoMsg(msg);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Copiado para a área de transferência!');
  };

  const salvarNoControle = () => {
    if(!formData.nome || !formData.tipo) {
      alert("Selecione um funcionário e o tipo de exame.");
      return;
    }
    const saved = localStorage.getItem('agendamentos_rh');
    const agendamentos = saved ? JSON.parse(saved) : [];
    
    const tipoNome = TIPOS_EXAME.find(t => t.id === formData.tipo)?.label || '';
    const exames = getExamesNecessarios(formData.funcao, formData.tipo);
    const medico = medicos.find(m => m.id.toString() === agendamentoData.medicoId);

    const novoAgendamento = {
      id: Date.now(),
      funcionarioId: formData.funcionarioId,
      nome: formData.nome,
      funcao: formData.funcao,
      tipoNome,
      exames,
      medicoNome: medico ? medico.nome : '',
      data: agendamentoData.data || formData.dataDesejada,
      hora: agendamentoData.hora,
      status: agendamentoData.data && medico ? 'Agendado' : 'Pendente',
      dataCriacao: new Date().toISOString()
    };

    const updated = [...agendamentos, novoAgendamento];
    salvarDado('agendamentos_rh', updated);
    alert("Agendamento salvo no Controle de Exames com sucesso!");
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Agendamento de Exames</h1>
      </div>

      {pendentes.length > 0 && (
        <div
          onClick={() => navigate('/alertas')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
            background: '#fff7ed',
            border: '1px solid #fed7aa',
            borderLeft: '5px solid var(--warning)',
            borderRadius: '14px',
            padding: '1rem 1.25rem',
            marginBottom: '2rem',
            cursor: 'pointer'
          }}
        >
          <div style={{
            width: '46px',
            height: '46px',
            borderRadius: '12px',
            background: '#ffedd5',
            color: '#9a3412',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <AlertTriangle size={24} />
          </div>
          <div style={{ flex: '1 1 240px', minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: '#9a3412', fontSize: '1rem' }}>
              {pendentes.length} funcionário(s) precisam fazer exames
            </div>
            <div style={{ fontSize: '0.85rem', color: '#9a3412', opacity: 0.85 }}>
              {pendentes.filter(p => p.status === 'VENCIDO').length} vencido(s) ·{' '}
              {pendentes.filter(p => p.status === 'VENCENDO').length} vencendo em até 30 dias ·{' '}
              {pendentes.filter(p => p.status === 'SEM_REGISTRO').length} sem registro
            </div>
          </div>
          <button
            className="btn btn-primary"
            style={{ padding: '0.6rem 1.1rem', fontSize: '0.85rem' }}
            onClick={(e) => { e.stopPropagation(); navigate('/alertas'); }}
          >
            <Bell size={15} />
            Ver alertas
          </button>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <h2 style={{marginBottom: '1.5rem', color: 'var(--primary-color)'}}>1. Dados do Colaborador</h2>
          
          <div className="form-group">
            <label className="form-label">Selecionar Funcionário Cadastrado</label>
            <select className="form-control" value={formData.funcionarioId} onChange={handleFuncionarioSelect}>
              <option value="">Selecione um funcionário...</option>
              {funcionarios.map(f => <option key={f.id} value={f.id}>{f.nome} - {f.cpf}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Nome Completo</label>
            <input type="text" className="form-control" name="nome" value={formData.nome} onChange={handleChange} disabled={!!formData.funcionarioId} />
          </div>
          
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">CPF</label>
              <input type="text" className="form-control" name="cpf" value={formData.cpf} onChange={handleChange} disabled={!!formData.funcionarioId} />
            </div>
            <div className="form-group">
              <label className="form-label">Data de Nascimento</label>
              <input type="date" className="form-control" name="nascimento" value={formData.nascimento} onChange={handleChange} disabled={!!formData.funcionarioId} />
            </div>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Função</label>
              <select className="form-control" name="funcao" value={formData.funcao} onChange={handleChange} disabled={!!formData.funcionarioId}>
                <option value="">Selecione...</option>
                {FUNCOES.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tipo de Exame</label>
              <select className="form-control" name="tipo" value={formData.tipo} onChange={handleChange}>
                <option value="">Selecione...</option>
                {TIPOS_EXAME.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Data Desejada</label>
            <input type="date" className="form-control" name="dataDesejada" value={formData.dataDesejada} onChange={handleChange} />
          </div>

          <button className="btn btn-primary" onClick={gerarSolicitacao} style={{width: '100%'}}>
            Gerar Mensagem de Solicitação
          </button>

          {solicitacaoMsg && (
            <div style={{marginTop: '1.5rem'}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <strong>Mensagem de Solicitação:</strong>
                <button className="btn btn-success" style={{padding: '0.25rem 0.75rem', fontSize: '0.875rem'}} onClick={() => copyToClipboard(solicitacaoMsg)}>Copiar</button>
              </div>
              <pre className="message-box">{solicitacaoMsg}</pre>
            </div>
          )}
        </div>

        <div className="card">
          <h2 style={{marginBottom: '1.5rem', color: 'var(--primary-color)'}}>2. Confirmação de Agendamento</h2>
          
          <div className="form-group">
            <label className="form-label">Médico/Clínica/Laboratório</label>
            <select className="form-control" name="medicoId" value={agendamentoData.medicoId} onChange={handleAgendamentoChange}>
              <option value="">Selecione o local...</option>
              {medicos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Data Confirmada</label>
              <input type="date" className="form-control" name="data" value={agendamentoData.data} onChange={handleAgendamentoChange} />
            </div>
            <div className="form-group">
              <label className="form-label">Horário</label>
              <input type="time" className="form-control" name="hora" value={agendamentoData.hora} onChange={handleAgendamentoChange} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Exames Calculados</label>
            <div className="exam-list">
              {getExamesNecessarios(formData.funcao, formData.tipo).map((exame, idx) => (
                <div key={idx} className="exam-item">
                   ✅ {exame}
                </div>
              ))}
              {getExamesNecessarios(formData.funcao, formData.tipo).length === 0 && (
                <span style={{color: 'var(--text-secondary)'}}>Preencha função e tipo de exame.</span>
              )}
            </div>
          </div>

          <button className="btn btn-primary" onClick={gerarAgendamento} style={{width: '100%', marginTop: '1rem'}}>
            Gerar Mensagem de Confirmação
          </button>

          {agendamentoMsg && (
            <div style={{marginTop: '1.5rem'}}>
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <strong>Mensagem de Agendamento:</strong>
                <button className="btn btn-success" style={{padding: '0.25rem 0.75rem', fontSize: '0.875rem'}} onClick={() => copyToClipboard(agendamentoMsg)}>Copiar</button>
              </div>
              <pre className="message-box">{agendamentoMsg}</pre>
            </div>
          )}

          <div style={{marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem'}}>
            <button className="btn btn-primary" onClick={salvarNoControle} style={{width: '100%', backgroundColor: 'var(--secondary-color)'}}>
              Salvar Processo no Controle de Exames
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
