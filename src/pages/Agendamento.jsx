import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FlaskConical,
  Headphones,
  MapPin,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  Send,
  Stethoscope,
  Trash2,
  UserPlus,
  Ban
} from 'lucide-react';
import { FUNCOES, TIPOS_EXAME, getTipoLocal } from '../utils/data';
import { getAlertasPendentes } from '../utils/alertas';
import { salvarDado } from '../lib/sync';
import {
  EMPRESA_PADRAO,
  agruparProcessos,
  atualizarExamesProcesso,
  criarOuAbrirProcesso,
  excluirProcessoCompleto,
  formatarDataBR,
  hojeISO,
  montarMsgAgendamento,
  montarMsgSolicitacao,
  salvarAgendamentoProcesso
} from '../utils/examesFlow';
import Toast from '../components/Toast';

const ICONES_ETAPA = {
  laboratorio: FlaskConical,
  clinica: Headphones,
  medico: Stethoscope
};

const DEFAULT_MEDICOS = [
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

const STATUS_BADGE = {
  Pendente: { bg: '#fef2f2', color: '#b91c1c', label: 'Pendente' },
  Agendado: { bg: '#eff6ff', color: '#1d4ed8', label: 'Agendado' },
  'Em Andamento': { bg: '#fef3c7', color: '#92400e', label: 'Em Andamento' },
  Finalizado: { bg: '#ecfdf5', color: '#047857', label: 'Concluído' }
};

export default function Agendamento() {
  const location = useLocation();
  const navigate = useNavigate();

  const [funcionarios, setFuncionarios] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [agendamentos, setAgendamentos] = useState([]);
  const [pendentesAlerta, setPendentesAlerta] = useState([]);

  const [filtroAba, setFiltroAba] = useState('abertos'); // 'abertos' | 'concluidos' | 'todos'
  const [busca, setBusca] = useState('');
  const [chaveExpandida, setChaveExpandida] = useState(null);
  const [mostrarNovo, setMostrarNovo] = useState(false);
  const [toast, setToast] = useState(null);

  // Novo processo / início rápido
  const [novoForm, setNovoForm] = useState({
    funcionarioId: '',
    nome: '',
    cpf: '',
    nascimento: '',
    funcao: '',
    tipo: 'Per'
  });

  // Modal de Agendamento / WhatsApp da Etapa
  const [modalAgenda, setModalAgenda] = useState(null); // { proc, etapa }
  const [agendaForm, setAgendaForm] = useState({
    medicoId: '',
    data: '',
    hora: '',
    exames: [],
    mostrarOutrosExames: false
  });
  const [msgGerada, setMsgGerada] = useState('');

  // Modal de Solicitação (para clínica / empresa)
  const [modalSolicitacao, setModalSolicitacao] = useState(null); // proc
  const [solicForm, setSolicForm] = useState({
    empresa: EMPRESA_PADRAO.empresa,
    cnpj: EMPRESA_PADRAO.cnpj,
    dataDesejada: hojeISO()
  });

  // Modal de data ao concluir etapa/exame manualmente
  const [dataConclusaoPadrao, setDataConclusaoPadrao] = useState(hojeISO());

  const mostrarToast = (texto, tipo = 'ok') => setToast({ texto, tipo });

  const carregarDados = () => {
    const funcs = JSON.parse(localStorage.getItem('funcionarios_rh') || '[]');
    setFuncionarios(funcs);

    const savedMedicos = localStorage.getItem('medicos_rh');
    if (savedMedicos) {
      setMedicos(JSON.parse(savedMedicos));
    } else {
      setMedicos(DEFAULT_MEDICOS);
      salvarDado('medicos_rh', DEFAULT_MEDICOS);
    }

    const ags = JSON.parse(localStorage.getItem('agendamentos_rh') || '[]');
    setAgendamentos(ags);

    try {
      setPendentesAlerta(getAlertasPendentes());
    } catch {
      setPendentesAlerta([]);
    }
  };

  useEffect(() => {
    carregarDados();
  }, [location.key]);

  // Quando vem de Alertas / Funcionários / Busca global com `funcionarioId`
  useEffect(() => {
    const preId = location.state?.funcionarioId;
    if (preId === undefined || preId === null) return;

    const funcs = JSON.parse(localStorage.getItem('funcionarios_rh') || '[]');
    const ags = JSON.parse(localStorage.getItem('agendamentos_rh') || '[]');
    const func = funcs.find((f) => String(f.id) === String(preId));
    if (!func) return;

    const procs = agruparProcessos(ags, funcs);
    const aberto = procs.find(
      (p) => String(p.funcionarioId) === String(func.id) && p.statusGeral !== 'Finalizado'
    );

    if (aberto) {
      setFiltroAba('abertos');
      setChaveExpandida(aberto.chave);
      setMostrarNovo(false);
    } else {
      setNovoForm({
        funcionarioId: String(func.id),
        nome: func.nome,
        cpf: func.cpf,
        nascimento: func.nascimento || '',
        funcao: func.funcao,
        tipo: 'Per'
      });
      setMostrarNovo(true);
    }
  }, [location.state]);

  const processos = useMemo(
    () => agruparProcessos(agendamentos, funcionarios),
    [agendamentos, funcionarios]
  );

  // Abre automaticamente o primeiro processo pendente se nenhum estiver selecionado
  useEffect(() => {
    if (chaveExpandida) return;
    const primeiroAberto = processos.find((p) => p.statusGeral !== 'Finalizado');
    if (primeiroAberto) setChaveExpandida(primeiroAberto.chave);
  }, [processos, chaveExpandida]);

  const processosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return processos.filter((p) => {
      if (filtroAba === 'abertos' && p.statusGeral === 'Finalizado') return false;
      if (filtroAba === 'concluidos' && p.statusGeral !== 'Finalizado') return false;
      if (!q) return true;
      return (
        (p.nome || '').toLowerCase().includes(q) ||
        (p.funcao || '').toLowerCase().includes(q) ||
        (p.tipoNome || '').toLowerCase().includes(q) ||
        (p.cpf || '').includes(q)
      );
    });
  }, [processos, filtroAba, busca]);

  const contadores = useMemo(() => {
    const abertos = processos.filter((p) => p.statusGeral !== 'Finalizado');
    const agendados = abertos.filter((p) => p.statusGeral === 'Agendado');
    const concluidos = processos.filter((p) => p.statusGeral === 'Finalizado');
    return {
      abertos: abertos.length,
      agendados: agendados.length,
      concluidos: concluidos.length,
      todos: processos.length
    };
  }, [processos]);

  // Alertas de colaboradores que ainda não têm um processo aberto na Agenda
  const alertasSemProcessoAberto = useMemo(() => {
    const idsAbertos = new Set(
      processos.filter((p) => p.statusGeral !== 'Finalizado').map((p) => String(p.funcionarioId))
    );
    return pendentesAlerta.filter((a) => !idsAbertos.has(String(a.funcionario.id)));
  }, [pendentesAlerta, processos]);

  const atualizarAlertas = () => {
    try {
      setPendentesAlerta(getAlertasPendentes());
    } catch {
      setPendentesAlerta([]);
    }
  };

  const handleSelectNovoFunc = (e) => {
    const id = e.target.value;
    const f = funcionarios.find((x) => String(x.id) === String(id));
    if (f) {
      setNovoForm((prev) => ({
        ...prev,
        funcionarioId: String(f.id),
        nome: f.nome,
        cpf: f.cpf,
        nascimento: f.nascimento || '',
        funcao: f.funcao
      }));
    } else {
      setNovoForm((prev) => ({
        ...prev,
        funcionarioId: '',
        nome: '',
        cpf: '',
        nascimento: '',
        funcao: ''
      }));
    }
  };

  const handleIniciarNovo = (e) => {
    e.preventDefault();
    if (!novoForm.nome.trim() || !novoForm.funcao || !novoForm.tipo) {
      mostrarToast('Preencha o colaborador, a função e o tipo de exame.', 'erro');
      return;
    }

    const res = criarOuAbrirProcesso(agendamentos, {
      funcionarioId: novoForm.funcionarioId,
      nome: novoForm.nome.trim(),
      cpf: novoForm.cpf.trim(),
      nascimento: novoForm.nascimento,
      funcao: novoForm.funcao,
      tipoId: novoForm.tipo
    });

    setAgendamentos(res.updated);
    atualizarAlertas();
    setFiltroAba('abertos');
    setChaveExpandida(res.chave);
    setMostrarNovo(false);
    mostrarToast(
      res.criado
        ? `Agenda iniciada para ${novoForm.nome}!`
        : `${novoForm.nome} já possui processo aberto — exibindo abaixo.`,
      res.criado ? 'ok' : 'info'
    );
  };

  const handleIniciarDoAlerta = (alerta) => {
    const f = alerta.funcionario;
    const res = criarOuAbrirProcesso(agendamentos, {
      funcionarioId: String(f.id),
      nome: f.nome,
      cpf: f.cpf,
      nascimento: f.nascimento || '',
      funcao: f.funcao,
      tipoId: 'Per',
      forcarNovoCiclo: alerta.status === 'VENCIDO' || alerta.status === 'VENCENDO'
    });
    setAgendamentos(res.updated);
    atualizarAlertas();
    setFiltroAba('abertos');
    setChaveExpandida(res.chave);
    mostrarToast(`Processo aberto para ${f.nome}. Escolha a etapa que deseja fazer!`);
  };

  const handleNovoCiclo = (proc) => {
    const res = criarOuAbrirProcesso(agendamentos, {
      funcionarioId: proc.funcionarioId,
      nome: proc.nome,
      cpf: proc.cpf,
      nascimento: proc.nascimento,
      funcao: proc.funcao,
      tipoId: proc.tipoId || 'Per',
      forcarNovoCiclo: true
    });
    setAgendamentos(res.updated);
    atualizarAlertas();
    setFiltroAba('abertos');
    setChaveExpandida(res.chave);
    mostrarToast(`Novo ciclo iniciado para ${proc.nome}!`);
  };

  const toggleExameConcluido = (proc, item) => {
    const opts =
      item.estado === 'concluido'
        ? { reabrir: [item.nome] }
        : { concluir: [item.nome], dataReal: dataConclusaoPadrao || hojeISO() };
    const updated = atualizarExamesProcesso(agendamentos, proc, opts);
    setAgendamentos(updated);
    atualizarAlertas();
    mostrarToast(
      item.estado === 'concluido'
        ? `${item.nome} voltou para pendente.`
        : `${item.nome} marcado como feito!`
    );
  };

  const toggleExameDispensado = (proc, item) => {
    const opts =
      item.estado === 'dispensado'
        ? { restaurar: [item.nome] }
        : { dispensar: [item.nome] };
    const updated = atualizarExamesProcesso(agendamentos, proc, opts);
    setAgendamentos(updated);
    atualizarAlertas();
    mostrarToast(
      item.estado === 'dispensado'
        ? `${item.nome} reativado como necessário.`
        : `${item.nome} marcado como "Não precisa".`,
      'info'
    );
  };

  const concluirEtapaInteira = (proc, etapa) => {
    const alvo = etapa.itens.filter((i) => i.estado !== 'concluido' && i.estado !== 'dispensado').map((i) => i.nome);
    if (alvo.length === 0) return;
    const updated = atualizarExamesProcesso(agendamentos, proc, {
      concluir: alvo,
      dataReal: dataConclusaoPadrao || hojeISO()
    });
    setAgendamentos(updated);
    atualizarAlertas();
    mostrarToast(`Etapa "${etapa.curto}" marcada como feita!`);
  };

  const dispensarEtapaInteira = (proc, etapa) => {
    const alvo = etapa.itens.filter((i) => i.estado !== 'concluido' && i.estado !== 'dispensado').map((i) => i.nome);
    if (alvo.length === 0) return;
    const updated = atualizarExamesProcesso(agendamentos, proc, { dispensar: alvo });
    setAgendamentos(updated);
    atualizarAlertas();
    mostrarToast(`Etapa "${etapa.curto}" marcada como dispensada.`, 'info');
  };

  const concluirProcessoTodo = (proc) => {
    if (proc.pendentesGeral.length === 0) return;
    const updated = atualizarExamesProcesso(agendamentos, proc, {
      concluir: proc.pendentesGeral,
      dataReal: dataConclusaoPadrao || hojeISO()
    });
    setAgendamentos(updated);
    atualizarAlertas();
    mostrarToast(`Todos os exames de ${proc.nome} foram concluídos!`);
  };

  const handleExcluirProcesso = (proc) => {
    if (!window.confirm(`Deseja excluir toda a agenda "${proc.tipoNome}" de ${proc.nome}?`)) return;
    const updated = excluirProcessoCompleto(agendamentos, proc);
    setAgendamentos(updated);
    atualizarAlertas();
    if (chaveExpandida === proc.chave) setChaveExpandida(null);
    mostrarToast('Processo removido da agenda.', 'info');
  };

  // Abrir Modal de Agendamento para uma Etapa específica
  const abrirModalAgendarEtapa = (proc, etapa) => {
    const pendentesEtapa = etapa.itens
      .filter((i) => i.estado !== 'concluido' && i.estado !== 'dispensado')
      .map((i) => i.nome);
    const iniciais =
      pendentesEtapa.length > 0 ? pendentesEtapa : etapa.itens.map((i) => i.nome);

    const regExistente = etapa.proximoAgendamento;
    const primeiroLocalDaEtapa = medicos.find((m) => m.tipo === etapa.id);

    setAgendaForm({
      medicoId: regExistente?.medicoId
        ? String(regExistente.medicoId)
        : primeiroLocalDaEtapa
          ? String(primeiroLocalDaEtapa.id)
          : '',
      data: regExistente?.data || '',
      hora: regExistente?.hora || '',
      exames: iniciais,
      mostrarOutrosExames: false
    });
    setMsgGerada('');
    setModalAgenda({ proc, etapa });
  };

  const alternarExameModal = (nome) => {
    setAgendaForm((prev) => ({
      ...prev,
      exames: prev.exames.includes(nome)
        ? prev.exames.filter((x) => x !== nome)
        : [...prev.exames, nome]
    }));
  };

  const salvarAgendaModal = (gerarWhatsapp = true) => {
    if (!modalAgenda) return;
    const { proc, etapa } = modalAgenda;
    const medico = medicos.find((m) => String(m.id) === String(agendaForm.medicoId));

    if (gerarWhatsapp && !medico) {
      mostrarToast('Selecione um médico, clínica ou laboratório.', 'erro');
      return;
    }
    if (agendaForm.exames.length === 0) {
      mostrarToast('Selecione pelo menos um exame.', 'erro');
      return;
    }

    const updated = salvarAgendamentoProcesso(agendamentos, proc, {
      medico,
      exames: agendaForm.exames,
      data: agendaForm.data,
      hora: agendaForm.hora,
      etapaId: etapa.id
    });
    setAgendamentos(updated);
    atualizarAlertas();

    if (gerarWhatsapp) {
      const msg = montarMsgAgendamento({
        nome: proc.nome,
        tipoNome: proc.tipoNome,
        medico,
        data: agendaForm.data,
        hora: agendaForm.hora,
        exames: agendaForm.exames
      });
      setMsgGerada(msg);
      copiarParaClipboard(msg, 'Agendamento salvo e mensagem pronta!');
    } else {
      setModalAgenda(null);
      mostrarToast('Agendamento salvo na agenda!');
    }
  };

  const copiarParaClipboard = async (texto, msgToast = 'Copiado para a área de transferência!') => {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    mostrarToast(msgToast);
  };

  const abrirModalSolicitacao = (proc) => {
    const examesBase = (proc.exames || []).map(e => typeof e === 'string' ? e : e.nome).filter(Boolean);
    setSolicForm({
      empresa: EMPRESA_PADRAO.empresa,
      cnpj: EMPRESA_PADRAO.cnpj,
      dataDesejada: hojeISO(),
      destino: 'clinica', // 'clinica' | 'laboratorio' | 'fono' | 'outra'
      examesSelecionados: examesBase,
      outraEspecialidade: ''
    });
    setModalSolicitacao(proc);
  };

  const toggleExameSolicitacao = (exame) => {
    setSolicForm((p) => {
      const atual = p.examesSelecionados || [];
      const existe = atual.includes(exame);
      return {
        ...p,
        examesSelecionados: existe ? atual.filter((x) => x !== exame) : [...atual, exame]
      };
    });
  };

  const textoSolicitacaoAtual = (() => {
    if (!modalSolicitacao) return '';
    const base = montarMsgSolicitacao({
      empresa: solicForm.empresa,
      cnpj: solicForm.cnpj,
      cpf: modalSolicitacao.cpf,
      nome: modalSolicitacao.nome,
      nascimento: modalSolicitacao.nascimento,
      funcao: modalSolicitacao.funcao,
      tipoNome: modalSolicitacao.tipoNome,
      dataDesejada: solicForm.dataDesejada
    });

    if (solicForm.destino === 'laboratorio') {
      const lista = (solicForm.examesSelecionados || []).map((e) => `🔹 ${e}`).join('\n');
      return base.replace('*Solicitação de Agendamento*', '*Solicitação de Exame Laboratorial*') +
        (lista ? `\n\n*Exames a Realizar:*\n${lista}` : '');
    }

    if (solicForm.destino === 'fono') {
      const lista = (solicForm.examesSelecionados || ['Audiometria']).map((e) => `🔹 ${e}`).join('\n');
      return base.replace('*Solicitação de Agendamento*', '*Solicitação - Fonoaudiologia*') +
        (lista ? `\n\n*Exames a Realizar:*\n${lista}` : '');
    }

    if (solicForm.destino === 'outra') {
      const esp = (solicForm.outraEspecialidade || '').trim();
      return base.replace('*Solicitação de Agendamento*', esp ? `*Solicitação - ${esp}*` : '*Solicitação de Agendamento*') +
        (esp ? `\nEspecialidade / Exame: ${esp}` : '');
    }

    return base;
  })();

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Agenda de Exames</h1>
          <p className="page-subtitle">
            Fluxo simples: <strong>1. Laboratoriais</strong> → <strong>2. Audiometria e Outros</strong> → <strong>3. Clínico</strong> · Faça em qualquer ordem ou dispense o que não precisar.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', color: 'var(--text-muted)', background: '#fff', padding: '0.42rem 0.7rem', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
            <span>Data ao concluir:</span>
            <input
              type="date"
              value={dataConclusaoPadrao}
              onChange={(e) => setDataConclusaoPadrao(e.target.value)}
              style={{ border: 'none', fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-dark)', background: 'transparent' }}
            />
          </label>
          <button
            className="btn btn-primary"
            onClick={() => setMostrarNovo((v) => !v)}
          >
            <Plus size={17} />
            Novo Agendamento
          </button>
        </div>
      </div>

      {/* KPIs rápidos */}
      <div className="kpi-grid">
        <div className="kpi-card clickable" onClick={() => setFiltroAba('abertos')} style={{ borderLeft: '4px solid var(--primary)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Em Aberto</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--dark)', marginTop: '0.2rem' }}>{contadores.abertos}</div>
        </div>
        <div className="kpi-card clickable" onClick={() => setFiltroAba('abertos')} style={{ borderLeft: '4px solid #0284c7' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Com Data Marcada</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0284c7', marginTop: '0.2rem' }}>{contadores.agendados}</div>
        </div>
        <div className="kpi-card clickable" onClick={() => setFiltroAba('concluidos')} style={{ borderLeft: '4px solid var(--success)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Concluídos</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--success)', marginTop: '0.2rem' }}>{contadores.concluidos}</div>
        </div>
        <div className="kpi-card clickable" onClick={() => navigate('/alertas')} style={{ borderLeft: '4px solid var(--warning)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>Alertas Pendentes</span>
            <Bell size={14} style={{ color: 'var(--warning)' }} />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: pendentesAlerta.length > 0 ? 'var(--warning)' : 'var(--success)', marginTop: '0.2rem' }}>
            {pendentesAlerta.length}
          </div>
        </div>
      </div>

      {/* Painel de Novo Agendamento */}
      {mostrarNovo && (
        <div className="card fade-in" style={{ borderColor: 'var(--primary-light)', background: '#ffffff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ marginBottom: 0 }}>
              <UserPlus size={19} style={{ color: 'var(--primary)' }} />
              Iniciar Nova Agenda de Exames
            </h2>
            <button className="btn btn-xs btn-outline" onClick={() => setMostrarNovo(false)}>Fechar</button>
          </div>

          <form onSubmit={handleIniciarNovo}>
            <div className="grid-2" style={{ gap: '1rem' }}>
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label className="form-label">Selecionar Funcionário Cadastrado</label>
                <select className="form-control" value={novoForm.funcionarioId} onChange={handleSelectNovoFunc}>
                  <option value="">-- Ou digite manualmente ao lado --</option>
                  {funcionarios.map((f) => (
                    <option key={f.id} value={f.id}>{f.nome} · {f.funcao}</option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label className="form-label">Tipo de Exame *</label>
                <select
                  className="form-control"
                  value={novoForm.tipo}
                  onChange={(e) => setNovoForm((prev) => ({ ...prev, tipo: e.target.value }))}
                  required
                >
                  {TIPOS_EXAME.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Nome Completo *</label>
                <input
                  type="text"
                  className="form-control"
                  value={novoForm.nome}
                  onChange={(e) => setNovoForm((p) => ({ ...p, nome: e.target.value }))}
                  disabled={!!novoForm.funcionarioId}
                  placeholder="Nome do colaborador"
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">CPF</label>
                <input
                  type="text"
                  className="form-control"
                  value={novoForm.cpf}
                  onChange={(e) => setNovoForm((p) => ({ ...p, cpf: e.target.value }))}
                  disabled={!!novoForm.funcionarioId}
                  placeholder="000.000.000-00"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Nascimento</label>
                <input
                  type="date"
                  className="form-control"
                  value={novoForm.nascimento}
                  onChange={(e) => setNovoForm((p) => ({ ...p, nascimento: e.target.value }))}
                  disabled={!!novoForm.funcionarioId}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Função *</label>
                <select
                  className="form-control"
                  value={novoForm.funcao}
                  onChange={(e) => setNovoForm((p) => ({ ...p, funcao: e.target.value }))}
                  disabled={!!novoForm.funcionarioId}
                  required
                >
                  <option value="">Selecione...</option>
                  {FUNCOES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ marginTop: '1.1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary">
                <CalendarPlus size={16} /> Abrir na Agenda (3 Etapas)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Faixa rápida de Alertas sem processo aberto */}
      {alertasSemProcessoAberto.length > 0 && (
        <div
          className="card"
          style={{
            padding: '1rem 1.25rem',
            background: 'linear-gradient(90deg, #fffbeb 0%, #ffffff 100%)',
            borderColor: '#fde68a'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.7rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: '#92400e', fontSize: '0.92rem' }}>
              <AlertTriangle size={18} style={{ color: '#d97706' }} />
              {alertasSemProcessoAberto.length} colaborador(es) precisam iniciar exame periódico:
            </div>
            <button className="btn btn-xs btn-outline" onClick={() => navigate('/alertas')}>
              Ver painel de alertas →
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            {alertasSemProcessoAberto.slice(0, 8).map((a) => {
              const cor = a.status === 'VENCIDO' ? '#dc2626' : a.status === 'VENCENDO' ? '#d97706' : '#854d0e';
              return (
                <button
                  key={a.funcionario.id}
                  onClick={() => handleIniciarDoAlerta(a)}
                  className="btn btn-sm btn-outline"
                  style={{ borderColor: '#fcd34d', background: '#fff' }}
                  title="Clique para abrir na Agenda"
                >
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: cor }} />
                  <span style={{ fontWeight: 700 }}>{a.funcionario.nome}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem' }}>({a.funcionario.funcao})</span>
                  <span style={{ color: 'var(--primary)', fontWeight: 700 }}>+ Abrir</span>
                </button>
              );
            })}
            {alertasSemProcessoAberto.length > 8 && (
              <button className="btn btn-sm btn-outline" onClick={() => navigate('/alertas')}>
                +{alertasSemProcessoAberto.length - 8} mais...
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra de Filtros da Agenda */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        <div className="pill-tabs">
          <button className={`pill-tab ${filtroAba === 'abertos' ? 'active' : ''}`} onClick={() => setFiltroAba('abertos')}>
            Em Aberto ({contadores.abertos})
          </button>
          <button className={`pill-tab ${filtroAba === 'concluidos' ? 'active' : ''}`} onClick={() => setFiltroAba('concluidos')}>
            Concluídos ({contadores.concluidos})
          </button>
          <button className={`pill-tab ${filtroAba === 'todos' ? 'active' : ''}`} onClick={() => setFiltroAba('todos')}>
            Todos ({contadores.todos})
          </button>
        </div>

        <div style={{ position: 'relative', minWidth: '250px', flex: '0 1 340px' }}>
          <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-control"
            style={{ paddingLeft: '2.2rem', paddingTop: '0.5rem', paddingBottom: '0.5rem' }}
            placeholder="Filtrar agenda por nome, função..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      </div>

      {/* Lista de Processos (Cards com as 3 Etapas) */}
      {processosFiltrados.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <Calendar size={40} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem', opacity: 0.6 }} />
          <h3 style={{ marginBottom: '0.4rem' }}>Nenhum agendamento nesta lista</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Clique em <strong>Novo Agendamento</strong> acima ou escolha um colaborador dos alertas para começar.
          </p>
          <button className="btn btn-primary" onClick={() => setMostrarNovo(true)}>
            <Plus size={16} /> Novo Agendamento
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {processosFiltrados.map((proc) => {
            const aberto = chaveExpandida === proc.chave;
            const st = STATUS_BADGE[proc.statusGeral] || STATUS_BADGE.Pendente;
            const pct = proc.totalAtivos > 0 ? Math.round((proc.totalConcluidos / proc.totalAtivos) * 100) : 100;

            return (
              <div
                key={proc.chave}
                className="card"
                style={{
                  marginBottom: 0,
                  padding: '1.15rem 1.35rem',
                  borderColor: aberto ? '#93c5fd' : 'var(--border-color)',
                  boxShadow: aberto ? '0 10px 25px -8px rgba(37, 99, 235, 0.14)' : 'var(--shadow-xs)'
                }}
              >
                {/* Cabeçalho do Processo */}
                <div
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', cursor: 'pointer' }}
                  onClick={() => setChaveExpandida(aberto ? null : proc.chave)}
                >
                  <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: '1.06rem', color: 'var(--dark)' }}>{proc.nome}</span>
                      <span className="badge" style={{ background: '#f1f5f9', color: '#334155' }}>{proc.funcao}</span>
                      <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>{proc.tipoNome}</span>
                      <span className="badge" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                    </div>

                    {/* Resumo instantâneo do que fez e o que falta */}
                    <div style={{ marginTop: '0.45rem', fontSize: '0.84rem', color: 'var(--text-muted)', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      {proc.statusGeral === 'Finalizado' ? (
                        <span style={{ color: '#047857', fontWeight: 600 }}>
                          ✅ Tudo concluído!
                          {proc.totalDispensados > 0 && ` (${proc.totalDispensados} dispensado${proc.totalDispensados > 1 ? 's' : ''})`}
                        </span>
                      ) : (
                        <>
                          {proc.resumoFeito.length > 0 && (
                            <span style={{ color: '#047857', fontWeight: 600 }}>
                              ✅ Feito: {proc.resumoFeito.join(', ')}
                            </span>
                          )}
                          {proc.resumoFalta.length > 0 && (
                            <span style={{ color: '#b45309', fontWeight: 600 }}>
                              ⏳ Falta: {proc.resumoFalta.join(', ')}
                            </span>
                          )}
                          {proc.resumoDispensado.length > 0 && (
                            <span style={{ color: '#64748b' }}>
                              🚫 Dispensado: {proc.resumoDispensado.join(', ')}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Mini barra de etapas (1 -> 2 -> 3) quando recolhido ou para leitura rápida */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                      {proc.etapas.filter((et) => et.itens.length > 0).map((et, i) => {
                        const chipCor =
                          et.statusEtapa === 'concluida'
                            ? { bg: '#dcfce7', color: '#166534', mark: '✓' }
                            : et.statusEtapa === 'dispensada'
                              ? { bg: '#f1f5f9', color: '#64748b', mark: '—' }
                              : et.statusEtapa === 'agendada'
                                ? { bg: '#dbeafe', color: '#1e40af', mark: '📅' }
                                : et.statusEtapa === 'parcial'
                                  ? { bg: '#fef3c7', color: '#92400e', mark: '◐' }
                                  : { bg: '#f8fafc', color: '#475569', mark: '○' };

                        return (
                          <React.Fragment key={et.id}>
                            {i > 0 && <span style={{ color: '#cbd5e1', fontWeight: 700 }}>→</span>}
                            <span
                              style={{
                                fontSize: '0.73rem',
                                fontWeight: 600,
                                padding: '0.2rem 0.55rem',
                                borderRadius: '8px',
                                background: chipCor.bg,
                                color: chipCor.color,
                                border: '1px solid rgba(15,23,42,0.06)'
                              }}
                            >
                              {chipCor.mark} {et.ordem}. {et.curto}
                            </span>
                          </React.Fragment>
                        );
                      })}
                      <span style={{ marginLeft: '0.4rem', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        {proc.totalConcluidos}/{proc.totalAtivos} ({pct}%)
                      </span>
                    </div>
                  </div>

                  {/* Ações do processo */}
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => abrirModalSolicitacao(proc)}
                      title="Gerar mensagem de solicitação para clínica/RH"
                    >
                      <Send size={13} /> Solicitação
                    </button>

                    {proc.statusGeral !== 'Finalizado' ? (
                      <button
                        className="btn btn-sm btn-soft-success"
                        onClick={() => concluirProcessoTodo(proc)}
                        title="Marcar todos os exames pendentes como realizados"
                      >
                        <CheckCircle2 size={14} /> Tudo Feito
                      </button>
                    ) : (
                      <button
                        className="btn btn-sm btn-soft-primary"
                        onClick={() => handleNovoCiclo(proc)}
                        title="Iniciar novo ciclo de exames para este colaborador"
                      >
                        <RotateCcw size={13} /> Novo Ciclo
                      </button>
                    )}

                    <button
                      className="btn btn-sm btn-soft-danger"
                      onClick={() => handleExcluirProcesso(proc)}
                      title="Excluir processo"
                      style={{ padding: '0.4rem 0.55rem' }}
                    >
                      <Trash2 size={14} />
                    </button>

                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => setChaveExpandida(aberto ? null : proc.chave)}
                      style={{ padding: '0.4rem 0.55rem' }}
                      aria-label={aberto ? 'Recolher' : 'Expandir'}
                    >
                      {aberto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>
                </div>

                {/* Corpo Expandido: As 3 Etapas em Ordem Flexível */}
                {aberto && (
                  <div style={{ marginTop: '1.15rem', paddingTop: '1.15rem', borderTop: '1px solid var(--border-color)' }}>
                    <div className="stage-grid">
                      {proc.etapas.map((etapa) => {
                        const Icone = ICONES_ETAPA[etapa.id] || Stethoscope;
                        const temItens = etapa.itens.length > 0;
                        const temPendentes = etapa.faltando.length > 0;
                        const statusTexto =
                          !temItens
                            ? 'Não exigido nesta função'
                            : etapa.statusEtapa === 'concluida'
                              ? 'Concluída'
                              : etapa.statusEtapa === 'dispensada'
                                ? 'Dispensada'
                                : etapa.statusEtapa === 'agendada'
                                  ? 'Agendada'
                                  : etapa.statusEtapa === 'parcial'
                                    ? 'Parcial'
                                    : 'Pendente';

                        return (
                          <div
                            key={etapa.id}
                            style={{
                              border: `1px solid ${etapa.statusEtapa === 'concluida' ? '#a7f3d0' : 'var(--border-color)'}`,
                              borderTop: `4px solid ${etapa.cor}`,
                              borderRadius: '14px',
                              padding: '1rem',
                              background: etapa.statusEtapa === 'concluida' ? '#f0fdf4' : '#ffffff',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '0.75rem',
                              opacity: !temItens ? 0.65 : 1
                            }}
                          >
                            <div>
                              {/* Topo da Etapa */}
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <div
                                    style={{
                                      width: '32px',
                                      height: '32px',
                                      borderRadius: '9px',
                                      background: etapa.bg,
                                      color: etapa.cor,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      flexShrink: 0
                                    }}
                                  >
                                    <Icone size={17} />
                                  </div>
                                  <div>
                                    <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--dark)' }}>{etapa.titulo}</div>
                                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{etapa.subtitulo}</div>
                                  </div>
                                </div>
                                <span
                                  className="badge"
                                  style={{
                                    background: etapa.statusEtapa === 'concluida' ? '#dcfce7' : etapa.statusEtapa === 'dispensada' ? '#e2e8f0' : etapa.bg,
                                    color: etapa.statusEtapa === 'concluida' ? '#166534' : etapa.statusEtapa === 'dispensada' ? '#475569' : etapa.cor
                                  }}
                                >
                                  {statusTexto}
                                </span>
                              </div>

                              {/* Agendamento marcado para esta etapa */}
                              {etapa.proximoAgendamento && temPendentes && (
                                <div
                                  style={{
                                    background: '#eff6ff',
                                    border: '1px solid #bfdbfe',
                                    borderRadius: '9px',
                                    padding: '0.45rem 0.65rem',
                                    marginBottom: '0.65rem',
                                    fontSize: '0.76rem',
                                    color: '#1e40af',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.15rem'
                                  }}
                                >
                                  <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                    <MapPin size={12} /> {etapa.proximoAgendamento.medicoNome || 'Local a definir'}
                                  </span>
                                  {etapa.proximoAgendamento.data && (
                                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                      <Clock size={12} /> {formatarDataBR(etapa.proximoAgendamento.data)}
                                      {etapa.proximoAgendamento.hora ? ` às ${etapa.proximoAgendamento.hora}` : ''}
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Lista de Exames da Etapa */}
                              {!temItens ? (
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '0.5rem 0' }}>
                                  Nenhum exame desta etapa exigido para {proc.funcao}.
                                </p>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                                  {etapa.itens.map((item) => {
                                    const feito = item.estado === 'concluido';
                                    const disp = item.estado === 'dispensado';
                                    const agend = item.estado === 'agendado';

                                    return (
                                      <div
                                        key={item.nome}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          gap: '0.4rem',
                                          padding: '0.45rem 0.6rem',
                                          borderRadius: '9px',
                                          border: `1px solid ${feito ? '#a7f3d0' : disp ? '#e2e8f0' : agend ? '#bfdbfe' : '#e2e8f0'}`,
                                          background: feito ? '#ffffff' : disp ? '#f8fafc' : agend ? '#f8fafc' : '#ffffff'
                                        }}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => toggleExameConcluido(proc, item)}
                                          style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '0.5rem',
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            flex: 1,
                                            minWidth: 0,
                                            fontFamily: 'inherit',
                                            padding: 0
                                          }}
                                          title={feito ? 'Clique para reabrir' : 'Clique para marcar como feito'}
                                        >
                                          <span
                                            style={{
                                              width: '20px',
                                              height: '20px',
                                              borderRadius: '6px',
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              flexShrink: 0,
                                              background: feito ? '#059669' : disp ? '#cbd5e1' : '#fff',
                                              border: feito ? 'none' : '2px solid #cbd5e1',
                                              color: '#fff'
                                            }}
                                          >
                                            {feito && <Check size={13} strokeWidth={3} />}
                                          </span>

                                          <div style={{ minWidth: 0 }}>
                                            <div
                                              style={{
                                                fontSize: '0.83rem',
                                                fontWeight: 600,
                                                color: disp ? 'var(--text-muted)' : 'var(--text-dark)',
                                                textDecoration: disp ? 'line-through' : 'none',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                              }}
                                            >
                                              {item.nome}
                                            </div>
                                            {feito && item.dataReal && (
                                              <div style={{ fontSize: '0.7rem', color: item.vencido ? '#dc2626' : '#059669', fontWeight: 600 }}>
                                                {item.vencido ? 'Vencido · ' : 'Feito em '}
                                                {formatarDataBR(item.dataReal)}
                                              </div>
                                            )}
                                            {agend && item.agendamento?.data && (
                                              <div style={{ fontSize: '0.7rem', color: '#1d4ed8', fontWeight: 600 }}>
                                                Agendado {formatarDataBR(item.agendamento.data)}
                                              </div>
                                            )}
                                            {disp && (
                                              <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Não precisa fazer</div>
                                            )}
                                          </div>
                                        </button>

                                        {!feito && (
                                          <button
                                            type="button"
                                            className="btn btn-xs btn-outline"
                                            onClick={() => toggleExameDispensado(proc, item)}
                                            title={disp ? 'Voltar para pendente' : 'Dispensar este exame (não precisa fazer)'}
                                            style={{
                                              color: disp ? 'var(--primary)' : '#64748b',
                                              borderColor: disp ? 'var(--primary-light)' : '#e2e8f0',
                                              padding: '0.2rem 0.45rem'
                                            }}
                                          >
                                            {disp ? 'Reativar' : <><Ban size={11} /> Não precisa</>}
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Rodapé de Ações da Etapa */}
                            {temItens && (
                              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', paddingTop: '0.5rem', borderTop: '1px dashed var(--border-color)' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  style={{ flex: 1 }}
                                  onClick={() => abrirModalAgendarEtapa(proc, etapa)}
                                >
                                  <MessageCircle size={14} /> Agendar / WhatsApp
                                </button>
                                {temPendentes && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-soft-success"
                                      onClick={() => concluirEtapaInteira(proc, etapa)}
                                      title="Marcar toda esta etapa como realizada"
                                    >
                                      <Check size={14} /> Feito
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      onClick={() => dispensarEtapaInteira(proc, etapa)}
                                      title="Marcar toda esta etapa como não necessária"
                                    >
                                      Dispensar
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL: Agendar Etapa + Gerar Mensagem WhatsApp */}
      {modalAgenda && (
        <div className="modal-backdrop" onClick={() => setModalAgenda(null)}>
          <div className="modal-dialog" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem', gap: '0.5rem' }}>
              <div>
                <h2 style={{ marginBottom: '0.2rem' }}>Agendar {modalAgenda.etapa.titulo}</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  <strong>{modalAgenda.proc.nome}</strong> · {modalAgenda.proc.funcao} · {modalAgenda.proc.tipoNome}
                </p>
              </div>
              <button className="btn btn-xs btn-outline" onClick={() => setModalAgenda(null)}>✕</button>
            </div>

            <div className="form-group">
              <label className="form-label">Local (Médico, Clínica ou Laboratório)</label>
              <select
                className="form-control"
                value={agendaForm.medicoId}
                onChange={(e) => setAgendaForm((p) => ({ ...p, medicoId: e.target.value }))}
              >
                <option value="">Selecione o local...</option>
                {(() => {
                  const recomendados = medicos.filter((m) => m.tipo === modalAgenda.etapa.id);
                  const outros = medicos.filter((m) => m.tipo !== modalAgenda.etapa.id);
                  return (
                    <>
                      {recomendados.length > 0 && (
                        <optgroup label={`Recomendados (${getTipoLocal(modalAgenda.etapa.id).label})`}>
                          {recomendados.map((m) => (
                            <option key={m.id} value={m.id}>{m.nome} — {m.local}</option>
                          ))}
                        </optgroup>
                      )}
                      {outros.length > 0 && (
                        <optgroup label="Outros Locais Cadastrados">
                          {outros.map((m) => (
                            <option key={m.id} value={m.id}>[{getTipoLocal(m.tipo).label}] {m.nome}</option>
                          ))}
                        </optgroup>
                      )}
                    </>
                  );
                })()}
              </select>
            </div>

            <div className="grid-2" style={{ gap: '0.85rem', gridTemplateColumns: '1fr 1fr' }}>
              <div className="form-group">
                <label className="form-label">Data Confirmada</label>
                <input
                  type="date"
                  className="form-control"
                  value={agendaForm.data}
                  onChange={(e) => setAgendaForm((p) => ({ ...p, data: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Horário</label>
                <input
                  type="time"
                  className="form-control"
                  value={agendaForm.hora}
                  onChange={(e) => setAgendaForm((p) => ({ ...p, hora: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Exames neste agendamento</label>
                <button
                  type="button"
                  className="btn btn-xs btn-outline"
                  onClick={() => setAgendaForm((p) => ({ ...p, mostrarOutrosExames: !p.mostrarOutrosExames }))}
                >
                  {agendaForm.mostrarOutrosExames ? 'Ocultar outras etapas' : '+ Incluir de outra etapa'}
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', maxHeight: '190px', overflowY: 'auto', padding: '0.5rem', background: '#f8fafc', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                {(agendaForm.mostrarOutrosExames
                  ? modalAgenda.proc.todosExames
                  : modalAgenda.etapa.itens.map((i) => i.nome)
                ).map((ex) => {
                  const marcado = agendaForm.exames.includes(ex);
                  const jaFeito = modalAgenda.proc.todosConcluidos.includes(ex);
                  return (
                    <label key={ex} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem', cursor: 'pointer', padding: '0.2rem 0.35rem' }}>
                      <input type="checkbox" checked={marcado} onChange={() => alternarExameModal(ex)} />
                      <span style={{ fontWeight: marcado ? 600 : 400 }}>{ex}</span>
                      {jaFeito && <span className="badge" style={{ marginLeft: 'auto', background: '#dcfce7', color: '#166534' }}>já feito</span>}
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={() => salvarAgendaModal(true)}>
                <MessageCircle size={16} /> Salvar e Gerar WhatsApp
              </button>
              <button type="button" className="btn btn-outline" onClick={() => salvarAgendaModal(false)}>
                Salvar sem Mensagem
              </button>
            </div>

            {msgGerada && (
              <div style={{ marginTop: '1.15rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.88rem' }}>Mensagem Pronta para o Colaborador:</strong>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="btn btn-sm btn-success" onClick={() => copiarParaClipboard(msgGerada)}>
                      <Copy size={13} /> Copiar
                    </button>
                    <a
                      className="btn btn-sm btn-soft-success"
                      href={`https://wa.me/?text=${encodeURIComponent(msgGerada)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle size={13} /> Abrir WhatsApp
                    </a>
                  </div>
                </div>
                <pre className="message-box">{msgGerada}</pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Mensagem de Solicitação para Clínica / RH */}
      {modalSolicitacao && (
        <div className="modal-backdrop" onClick={() => setModalSolicitacao(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ marginBottom: 0 }}>Mensagem de Solicitação</h2>
              <button className="btn btn-xs btn-outline" onClick={() => setModalSolicitacao(null)}>✕</button>
            </div>

            <div className="form-group">
              <label className="form-label">Empresa</label>
              <input
                type="text"
                className="form-control"
                value={solicForm.empresa}
                onChange={(e) => setSolicForm((p) => ({ ...p, empresa: e.target.value }))}
              />
            </div>

            <div className="grid-2" style={{ gap: '0.85rem', gridTemplateColumns: '1fr 1fr' }}>
              <div className="form-group">
                <label className="form-label">CNPJ</label>
                <input
                  type="text"
                  className="form-control"
                  value={solicForm.cnpj}
                  onChange={(e) => setSolicForm((p) => ({ ...p, cnpj: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Data Desejada</label>
                <input
                  type="date"
                  className="form-control"
                  value={solicForm.dataDesejada}
                  onChange={(e) => setSolicForm((p) => ({ ...p, dataDesejada: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Destino da Solicitação</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
                {[
                  { id: 'clinica', label: 'Clínica' },
                  { id: 'laboratorio', label: 'Laboratório' },
                  { id: 'fono', label: 'Fonoaudióloga' },
                  { id: 'outra', label: 'Outra' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`btn btn-xs ${solicForm.destino === opt.id ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => {
                      const examesBase = (modalSolicitacao.exames || []).map(e => typeof e === 'string' ? e : e.nome).filter(Boolean);
                      setSolicForm((p) => ({
                        ...p,
                        destino: opt.id,
                        examesSelecionados: opt.id === 'fono' ? ['Audiometria'] : examesBase
                      }));
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {(solicForm.destino === 'laboratorio' || solicForm.destino === 'fono') && (
              <div className="form-group">
                <label className="form-label">
                  {solicForm.destino === 'fono' ? 'Exame Fonoaudiológico' : 'Exames para o Laboratório'}
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {(() => {
                    const examesProc = (modalSolicitacao.exames || []).map(e => typeof e === 'string' ? e : e.nome).filter(Boolean);
                    const opcoes = solicForm.destino === 'fono'
                      ? ['Audiometria']
                      : Array.from(new Set([...examesProc, 'Glicose', 'Hemograma', 'Toxicológico', 'ECG 12 derivações']));
                    return opcoes.map((exame) => {
                      const marcado = (solicForm.examesSelecionados || []).includes(exame);
                      return (
                        <label
                          key={exame}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '8px',
                            border: `1px solid ${marcado ? 'var(--primary)' : 'var(--border-color)'}`,
                            background: marcado ? 'var(--primary-light)' : '#fff',
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            fontWeight: marcado ? 600 : 400
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => toggleExameSolicitacao(exame)}
                          />
                          {exame}
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>
            )}

            {solicForm.destino === 'outra' && (
              <div className="form-group">
                <label className="form-label">Qual especialidade ou exame?</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: Oftalmologista, Cardiologista, Eletrocardiograma..."
                  value={solicForm.outraEspecialidade || ''}
                  onChange={(e) => setSolicForm((p) => ({ ...p, outraEspecialidade: e.target.value }))}
                />
              </div>
            )}

            <pre className="message-box">{textoSolicitacaoAtual}</pre>

            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem', flexWrap: 'wrap' }}>
              <button className="btn btn-outline" onClick={() => setModalSolicitacao(null)}>Fechar</button>
              <button
                className="btn"
                style={{ background: '#25D366', color: '#fff' }}
                onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(textoSolicitacaoAtual)}`, '_blank', 'noopener,noreferrer')}
              >
                <MessageCircle size={15} /> WhatsApp
              </button>
              <button
                className="btn btn-success"
                onClick={() => copiarParaClipboard(textoSolicitacaoAtual, 'Solicitação copiada!')}
              >
                <Copy size={15} /> Copiar Mensagem
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
