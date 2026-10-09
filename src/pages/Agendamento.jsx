import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell } from 'lucide-react';
import { addMonths, parseISO } from 'date-fns';
import { FUNCOES, TIPOS_EXAME, getExamesNecessarios, getTipoLocal, getValidadeMesesExame } from '../utils/data';
import { getAlertasPendentes } from '../utils/alertas';
import { salvarDado } from '../lib/sync';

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

  const [examesSelecionados, setExamesSelecionados] = useState([]);
  const [examesJaFeitos, setExamesJaFeitos] = useState({}); // exame -> { vencimento }

  // Exames já concluídos (e ainda dentro da validade) para esse funcionário + tipo
  const getExamesJaFeitos = (funcionarioId, tipo) => {
    const resultado = {};
    if (!funcionarioId || !tipo) return resultado;
    const tipoNome = TIPOS_EXAME.find(t => t.id === tipo)?.label || '';
    const agendamentos = JSON.parse(localStorage.getItem('agendamentos_rh') || '[]');
    const hoje = new Date();

    agendamentos
      .filter(a => String(a.funcionarioId) === String(funcionarioId) && a.tipoNome === tipoNome)
      .forEach(a => {
        const datas = a.examesConcluidosDatas || {};
        const integrais = a.status === 'Finalizado' && (a.examesConcluidos || []).length === 0;
        const concluidos = integrais ? (a.exames || []) : (a.examesConcluidos || []);
        const dataBase = a.dataRealizacao || a.data;

        concluidos.forEach(exame => {
          const dataReal = datas[exame] || dataBase;
          if (!dataReal) return;
          const vencimento = addMonths(parseISO(dataReal), getValidadeMesesExame(exame));
          if (vencimento <= hoje) return; // já vencido, precisa refazer
          if (!resultado[exame] || vencimento > resultado[exame].vencimento) {
            resultado[exame] = { vencimento, dataReal };
          }
        });
      });

    return resultado;
  };

  // Ao mudar funcionário, função ou tipo: calcula o que já está OK e marca só o que falta
  useEffect(() => {
    const jaFeitos = getExamesJaFeitos(formData.funcionarioId, formData.tipo);
    setExamesJaFeitos(jaFeitos);
    const necessarios = getExamesNecessarios(formData.funcao, formData.tipo);
    setExamesSelecionados(necessarios.filter(e => !jaFeitos[e]));
  }, [formData.funcionarioId, formData.funcao, formData.tipo]);

  const alternarExame = (exame) => {
    setExamesSelecionados(prev =>
      prev.includes(exame) ? prev.filter(e => e !== exame) : [...prev, exame]
    );
  };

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
    const exames = examesSelecionados;
    const medico = medicos.find(m => m.id.toString() === agendamentoData.medicoId);
    
    if (!medico) {
      alert("Selecione um médico, clínica ou laboratório.");
      return;
    }

    if (exames.length === 0) {
      alert("Marque pelo menos um exame para a mensagem.");
      return;
    }

    const formatData = (d) => {
      if(!d) return '';
      const [year, month, day] = d.split('-');
      return `${day}/${month}/${year}`;
    };

    const tipoLocal = getTipoLocal(medico.tipo);
    const tituloLocal = medico.tipo === 'laboratorio' ? 'LABORATORIAL'
      : medico.tipo === 'clinica' ? 'DE EXAMES' : 'MÉDICO';

    let msg = `*AGENDAMENTO ${tituloLocal}*
Colaborador: *${formData.nome.toUpperCase()}*
Tipo: ${tipoNome.toLowerCase()}
Local: ${tipoLocal.label} - ${medico.local}
Data/Hora: ${formatData(agendamentoData.data || formData.dataDesejada)} às ${agendamentoData.hora}
Endereço: ${medico.endereco}

*Exames Agendados:*
${exames.map(e => `🔹 ${e}`).join('\n')}

Localização Maps: ${medico.maps}
*Favor levar documento com foto*${medico.tipo === 'medico' ? ' e cartão vacina.' : '.'}`;

    setAgendamentoMsg(msg);
    salvarNoControle(true);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert('Copiado para a área de transferência!');
  };

  const salvarNoControle = (silencioso = false) => {
    if(!formData.nome || !formData.tipo) {
      if (!silencioso) alert("Selecione um funcionário e o tipo de exame.");
      return;
    }
    const saved = localStorage.getItem('agendamentos_rh');
    const agendamentos = saved ? JSON.parse(saved) : [];
    
    const tipoNome = TIPOS_EXAME.find(t => t.id === formData.tipo)?.label || '';
    const exames = examesSelecionados;
    const medico = medicos.find(m => m.id.toString() === agendamentoData.medicoId);

    // Se já existe agendamento em aberto do mesmo funcionário, tipo E mesmo local, atualiza em vez de duplicar.
    // Locais diferentes criam registros separados (serão agrupados no Controle).
    const medicoIdAtual = agendamentoData.medicoId || '';
    const idxAberto = agendamentos.findIndex(a =>
      String(a.funcionarioId) === String(formData.funcionarioId) &&
      a.tipoNome === tipoNome &&
      a.status !== 'Finalizado' &&
      (medicoIdAtual === '' || String(a.medicoId || '') === String(medicoIdAtual) || a.medicoNome === (medico ? medico.nome : ''))
    );

    const existente = idxAberto >= 0 ? agendamentos[idxAberto] : null;
    // Mantém os exames já concluídos (mesmo os de outro local, ainda válidos) para não perder o histórico
    const concluidosPreservados = [];
    const datasConcluidos = {};
    if (existente) {
      const integrais = existente.status === 'Finalizado' && (existente.examesConcluidos || []).length === 0;
      const concluidosAntigos = integrais ? (existente.exames || []) : (existente.examesConcluidos || []);
      concluidosAntigos.forEach(e => {
        if (exames.includes(e) || examesJaFeitos[e]) {
          concluidosPreservados.push(e);
          const d = (existente.examesConcluidosDatas || {})[e] || existente.dataRealizacao || examesJaFeitos[e]?.dataReal;
          if (d) datasConcluidos[e] = d;
        }
      });
    }
    // Exames já feitos fora deste registro também entram como concluídos
    Object.keys(examesJaFeitos).forEach(e => {
      if (!concluidosPreservados.includes(e) && exames.includes(e)) {
        concluidosPreservados.push(e);
        datasConcluidos[e] = examesJaFeitos[e].dataReal;
      }
    });

    const statusFinal = concluidosPreservados.length > 0
      ? 'Em Andamento'
      : (agendamentoData.data && medico ? 'Agendado' : 'Pendente');

    const dados = {
      funcionarioId: formData.funcionarioId,
      nome: formData.nome,
      funcao: formData.funcao,
      tipoNome,
      // Lista completa: o que será agendado + o que já foi concluído (aparece tudo no Controle)
      exames: [...new Set([...exames, ...concluidosPreservados])],
      examesConcluidos: concluidosPreservados,
      examesConcluidosDatas: datasConcluidos,
      medicoId: medico ? medico.id : '',
      medicoNome: medico ? medico.nome : '',
      medicoTipo: medico ? (medico.tipo || 'medico') : '',
      data: agendamentoData.data || formData.dataDesejada,
      hora: agendamentoData.hora,
      status: statusFinal,
      atualizadoEm: new Date().toISOString()
    };

    let updated;
    if (idxAberto >= 0) {
      updated = agendamentos.map((a, i) =>
        i === idxAberto ? { ...a, ...dados } : a
      );
    } else {
      updated = [...agendamentos, { id: Date.now(), dataCriacao: new Date().toISOString(), ...dados }];
    }

    salvarDado('agendamentos_rh', updated);
    if (!silencioso) alert("Agendamento salvo no Controle de Exames com sucesso!");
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
            <label className="form-label">Local do Agendamento</label>
            <select className="form-control" name="medicoId" value={agendamentoData.medicoId} onChange={handleAgendamentoChange}>
              <option value="">Selecione o local...</option>
              {medicos.map(m => {
                const t = getTipoLocal(m.tipo);
                return <option key={m.id} value={m.id}>[{t.label}] {m.nome}</option>;
              })}
            </select>
            {(() => {
              const m = medicos.find(x => x.id.toString() === agendamentoData.medicoId);
              if (!m) return null;
              const t = getTipoLocal(m.tipo);
              return (
                <div style={{ marginTop: '0.4rem', fontSize: '0.8rem', color: t.texto, background: t.cor, padding: '0.4rem 0.7rem', borderRadius: '8px', fontWeight: 600 }}>
                  {t.label}: {t.descricao}
                </div>
              );
            })()}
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
            <label className="form-label">Exames Calculados <span style={{ fontWeight: 400, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>(desmarque os que NÃO serão feitos neste local)</span></label>
            <div className="exam-list">
              {getExamesNecessarios(formData.funcao, formData.tipo).map((exame, idx) => {
                const jaFeito = examesJaFeitos[exame];
                if (jaFeito) {
                  return (
                    <div
                      key={idx}
                      className="exam-item"
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.5rem',
                        padding: '0.5rem 0.75rem', background: '#ecfdf5',
                        borderRadius: '8px', color: '#065f46', fontWeight: 600
                      }}
                    >
                      ✅ {exame}
                      <span style={{ fontWeight: 400, fontSize: '0.75rem', marginLeft: 'auto' }}>
                        já realizado
                      </span>
                    </div>
                  );
                }
                return (
                  <label
                    key={idx}
                    className="exam-item"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.5rem 0.75rem' }}
                  >
                    <input
                      type="checkbox"
                      checked={examesSelecionados.includes(exame)}
                      onChange={() => alternarExame(exame)}
                    />
                    {exame}
                  </label>
                );
              })}
              {getExamesNecessarios(formData.funcao, formData.tipo).length === 0 && (
                <span style={{color: 'var(--text-secondary)'}}>Preencha função e tipo de exame.</span>
              )}
            </div>
            {(() => {
              const total = getExamesNecessarios(formData.funcao, formData.tipo).length;
              const feitos = Object.keys(examesJaFeitos).length;
              if (total === 0) return null;
              return (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>
                  {examesSelecionados.length} de {total} exame(s) na mensagem
                  {feitos > 0 && (
                    <span style={{ color: '#065f46', fontWeight: 600 }}> · ✅ {feitos} já realizado(s), não precisa repetir</span>
                  )}
                </div>
              );
            })()}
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
              <div style={{ marginTop: '0.75rem', background: '#d1fae5', color: '#065f46', padding: '0.5rem 0.9rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600 }}>
                ✓ Agendamento salvo automaticamente no Controle de Exames — acompanhe por lá o status até o finalizado.
              </div>
            </div>
          )}

          <div style={{marginTop: '2rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem'}}>
            <button className="btn btn-primary" onClick={() => salvarNoControle(false)} style={{width: '100%', backgroundColor: 'var(--secondary-color)'}}>
              Salvar sem Gerar Mensagem
            </button>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.5rem', textAlign: 'center' }}>
              (ao gerar a mensagem de confirmação, o agendamento já é salvo automaticamente)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
