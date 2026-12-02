import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { differenceInDays, parseISO, addMonths } from 'date-fns';
import { Activity, Calendar, CheckCircle2, Search, Trash2 } from 'lucide-react';
import { getValidadeMesesExame } from '../utils/data';
import {
  agruparProcessos,
  atualizarExamesProcesso,
  excluirProcessoCompleto,
  formatarDataBR,
  hojeISO
} from '../utils/examesFlow';
import Toast from '../components/Toast';

const JANELA_ALERTA_DIAS = 30;

const STATUS_STYLE = {
  Pendente: { bg: '#fef2f2', color: '#b91c1c', label: 'Pendente' },
  Agendado: { bg: '#eff6ff', color: '#1d4ed8', label: 'Agendado' },
  'Em Andamento': { bg: '#fef3c7', color: '#92400e', label: 'Em Andamento' },
  Finalizado: { bg: '#ecfdf5', color: '#047857', label: 'Concluído' }
};

export default function Controle() {
  const navigate = useNavigate();
  const [agendamentos, setAgendamentos] = useState([]);
  const [funcionarios, setFuncionarios] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    setAgendamentos(JSON.parse(localStorage.getItem('agendamentos_rh') || '[]'));
    setFuncionarios(JSON.parse(localStorage.getItem('funcionarios_rh') || '[]'));
  }, []);

  const processos = useMemo(
    () => agruparProcessos(agendamentos, funcionarios),
    [agendamentos, funcionarios]
  );

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return processos.filter((p) => {
      if (filtroStatus === 'abertos' && p.statusGeral === 'Finalizado') return false;
      if (filtroStatus === 'concluidos' && p.statusGeral !== 'Finalizado') return false;
      if (!q) return true;
      return (
        (p.nome || '').toLowerCase().includes(q) ||
        (p.funcao || '').toLowerCase().includes(q) ||
        (p.tipoNome || '').toLowerCase().includes(q)
      );
    });
  }, [processos, busca, filtroStatus]);

  const handleTudoConcluido = (proc) => {
    if (proc.pendentesGeral.length === 0) return;
    const updated = atualizarExamesProcesso(agendamentos, proc, {
      concluir: proc.pendentesGeral,
      dataReal: hojeISO()
    });
    setAgendamentos(updated);
    setToast({ texto: `Exames de ${proc.nome} marcados como concluídos!`, tipo: 'ok' });
  };

  const handleExcluir = (proc) => {
    if (!window.confirm(`Excluir os registros de "${proc.tipoNome}" de ${proc.nome}?`)) return;
    const updated = excluirProcessoCompleto(agendamentos, proc);
    setAgendamentos(updated);
    setToast({ texto: 'Registro removido.', tipo: 'info' });
  };

  const getAlertasValidade = (proc) => {
    if (proc.todosConcluidos.length === 0) return <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>—</span>;
    const hoje = new Date();
    const alertas = [];

    proc.todosConcluidos.forEach((exame) => {
      const dataStr = proc.todasDatas[exame];
      if (!dataStr) return;
      try {
        const vencimento = addMonths(parseISO(dataStr), getValidadeMesesExame(exame));
        const dias = differenceInDays(vencimento, hoje);
        if (dias < 0) {
          alertas.push({ texto: `${exame} vencido (${formatarDataBR(dataStr)})`, cor: '#dc2626' });
        } else if (dias <= JANELA_ALERTA_DIAS) {
          alertas.push({ texto: `${exame} vence em ${dias}d`, cor: '#d97706' });
        }
      } catch {
        // ignora data inválida
      }
    });

    if (alertas.length === 0) {
      return <span className="badge" style={{ background: '#ecfdf5', color: '#047857' }}>Validade OK</span>;
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        {alertas.map((al, idx) => (
          <span key={idx} style={{ color: al.cor, fontSize: '0.75rem', fontWeight: 700 }}>
            ⚠ {al.texto}
          </span>
        ))}
      </div>
    );
  };

  const totalAbertos = processos.filter((p) => p.statusGeral !== 'Finalizado').length;
  const totalConcluidos = processos.filter((p) => p.statusGeral === 'Finalizado').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={26} style={{ color: 'var(--primary)' }} />
            Controle Geral de Exames
          </h1>
          <p className="page-subtitle">
            Visão completa do histórico, etapas concluídas, exames dispensados e validades.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          <Calendar size={16} /> Ir para Agenda
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card clickable" onClick={() => setFiltroStatus('todos')}>
          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total de Processos</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem' }}>{processos.length}</div>
        </div>
        <div className="kpi-card clickable" onClick={() => setFiltroStatus('abertos')} style={{ borderLeft: '4px solid var(--warning)' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Em Aberto</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--warning)', marginTop: '0.2rem' }}>{totalAbertos}</div>
        </div>
        <div className="kpi-card clickable" onClick={() => setFiltroStatus('concluidos')} style={{ borderLeft: '4px solid var(--success)' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Concluídos</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--success)', marginTop: '0.2rem' }}>{totalConcluidos}</div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
          <div className="pill-tabs">
            <button className={`pill-tab ${filtroStatus === 'todos' ? 'active' : ''}`} onClick={() => setFiltroStatus('todos')}>
              Todos ({processos.length})
            </button>
            <button className={`pill-tab ${filtroStatus === 'abertos' ? 'active' : ''}`} onClick={() => setFiltroStatus('abertos')}>
              Em Aberto ({totalAbertos})
            </button>
            <button className={`pill-tab ${filtroStatus === 'concluidos' ? 'active' : ''}`} onClick={() => setFiltroStatus('concluidos')}>
              Concluídos ({totalConcluidos})
            </button>
          </div>

          <div style={{ position: 'relative', minWidth: '240px', flex: '0 1 320px' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '2.2rem', paddingTop: '0.45rem', paddingBottom: '0.45rem' }}
              placeholder="Buscar colaborador ou tipo..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ minWidth: '880px' }}>
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Tipo</th>
                <th>Etapas (Lab → Áudio/Outros → Clínico)</th>
                <th>Status</th>
                <th>Validade</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((proc) => {
                const st = STATUS_STYLE[proc.statusGeral] || STATUS_STYLE.Pendente;
                return (
                  <tr key={proc.chave}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--dark)' }}>{proc.nome}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{proc.funcao}</div>
                    </td>
                    <td>
                      <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>{proc.tipoNome}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        {proc.etapas.filter((et) => et.itens.length > 0).map((et) => (
                          <div key={et.id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: et.cor, minWidth: '125px' }}>
                              {et.titulo}:
                            </span>
                            {et.itens.map((item) => {
                              const bg =
                                item.estado === 'concluido'
                                  ? '#dcfce7'
                                  : item.estado === 'dispensado'
                                    ? '#f1f5f9'
                                    : item.estado === 'agendado'
                                      ? '#dbeafe'
                                      : '#fef3c7';
                              const col =
                                item.estado === 'concluido'
                                  ? '#166534'
                                  : item.estado === 'dispensado'
                                    ? '#64748b'
                                    : item.estado === 'agendado'
                                      ? '#1e40af'
                                      : '#92400e';
                              const icon =
                                item.estado === 'concluido'
                                  ? '✓'
                                  : item.estado === 'dispensado'
                                    ? '—'
                                    : item.estado === 'agendado'
                                      ? '📅'
                                      : '⏳';
                              return (
                                <span
                                  key={item.nome}
                                  style={{
                                    padding: '0.12rem 0.45rem',
                                    borderRadius: '6px',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    background: bg,
                                    color: col,
                                    textDecoration: item.estado === 'dispensado' ? 'line-through' : 'none'
                                  }}
                                >
                                  {icon} {item.nome}
                                </span>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span className="badge" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {proc.totalConcluidos}/{proc.totalAtivos} feito(s)
                      </div>
                    </td>
                    <td>{getAlertasValidade(proc)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        <button
                          className="btn btn-xs btn-soft-primary"
                          onClick={() => navigate('/', { state: { funcionarioId: proc.funcionarioId } })}
                          title="Abrir na Agenda"
                        >
                          <Calendar size={12} /> Agenda
                        </button>
                        {proc.statusGeral !== 'Finalizado' && (
                          <button
                            className="btn btn-xs btn-soft-success"
                            onClick={() => handleTudoConcluido(proc)}
                            title="Marcar todos como feitos"
                          >
                            <CheckCircle2 size={12} /> Concluir
                          </button>
                        )}
                        <button
                          className="btn btn-xs btn-soft-danger"
                          onClick={() => handleExcluir(proc)}
                          title="Excluir"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtrados.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    Nenhum registro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
