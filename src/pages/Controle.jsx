import React, { useState, useEffect } from 'react';
import { differenceInDays, parseISO, addMonths } from 'date-fns';
import { salvarDado } from '../lib/sync';
import { getValidadeMesesExame } from '../utils/data';

/**
 * Agrupa agendamentos pelo mesmo funcionário + tipo de exame (Admissional, Periódico, etc.)
 */
function agruparAgendamentos(agendamentos) {
  const grupos = {};

  agendamentos.forEach(a => {
    const chave = `${a.funcionarioId || a.nome}__${a.tipoNome}`;
    if (!grupos[chave]) {
      grupos[chave] = {
        chave,
        funcionarioId: a.funcionarioId,
        nome: a.nome,
        funcao: a.funcao,
        tipoNome: a.tipoNome,
        registros: [],
        todosExames: [],
        todosConcluidos: [],
        todasDatas: {},
      };
    }
    grupos[chave].registros.push(a);
  });

  Object.values(grupos).forEach(g => {
    const examesSet = new Set();
    const concluidosSet = new Set();
    const datas = {};

    g.registros.forEach(a => {
      (a.exames || []).forEach(e => examesSet.add(e));
      (a.examesConcluidos || []).forEach(e => {
        concluidosSet.add(e);
        if ((a.examesConcluidosDatas || {})[e]) {
          datas[e] = a.examesConcluidosDatas[e];
        }
      });
      if (a.status === 'Finalizado' && (a.examesConcluidos || []).length === 0) {
        (a.exames || []).forEach(e => {
          concluidosSet.add(e);
          if (!datas[e]) datas[e] = a.dataRealizacao || a.data;
        });
      }
    });

    g.todosExames = [...examesSet];
    g.todosConcluidos = [...concluidosSet];
    g.todasDatas = datas;
  });

  return Object.values(grupos);
}

function getStatusGrupo(grupo) {
  const todosFinalizados = grupo.registros.every(r => r.status === 'Finalizado');
  if (todosFinalizados && grupo.registros.length > 0) return 'Finalizado';

  const examesPendentes = grupo.todosExames.filter(e => !grupo.todosConcluidos.includes(e));
  if (examesPendentes.length === 0 && grupo.todosExames.length > 0) return 'Finalizado';

  const algumConcluido = grupo.todosConcluidos.length > 0;
  if (algumConcluido) return 'Em Andamento';

  const algumAgendado = grupo.registros.some(r => r.status === 'Agendado');
  if (algumAgendado) return 'Agendado';

  return 'Pendente';
}

export default function Controle() {
  const [agendamentos, setAgendamentos] = useState([]);
  const [popupExames, setPopupExames] = useState(null);
  const [marcados, setMarcados] = useState([]);
  const [dataConclusao, setDataConclusao] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('agendamentos_rh');
    if (saved) {
      setAgendamentos(JSON.parse(saved));
    }
  }, []);

  const handleStatusChange = (id, newStatus) => {
    const updated = agendamentos.map(a => a.id === id ? { ...a, status: newStatus } : a);
    setAgendamentos(updated);
    salvarDado('agendamentos_rh', updated);
  };

  const handleExcluir = (id) => {
    if (!window.confirm('Deseja realmente excluir este agendamento?')) return;
    const updated = agendamentos.filter(a => a.id !== id);
    setAgendamentos(updated);
    salvarDado('agendamentos_rh', updated);
  };

  // BOTÃO "TUDO CONCLUÍDO" — Marca todos os registros do grupo como Finalizado
  const handleTudoConcluido = (grupo) => {
    const hoje = new Date().toISOString().split('T')[0];
    const ids = grupo.registros.map(r => r.id);

    const updated = agendamentos.map(ag => {
      if (!ids.includes(ag.id)) return ag;
      const exames = ag.exames || [];
      const datas = {};
      exames.forEach(e => {
        datas[e] = (ag.examesConcluidosDatas || {})[e] || ag.dataRealizacao || hoje;
      });
      return {
        ...ag,
        status: 'Finalizado',
        examesConcluidos: exames,
        examesConcluidosDatas: { ...(ag.examesConcluidosDatas || {}), ...datas },
        dataRealizacao: ag.dataRealizacao || hoje
      };
    });

    setAgendamentos(updated);
    salvarDado('agendamentos_rh', updated);
  };

  const abrirPopupExames = (a) => {
    setPopupExames(a);
    setMarcados(a.examesConcluidos || []);
    setDataConclusao(a.dataRealizacao || new Date().toISOString().split('T')[0]);
  };

  const alternarExame = (exame) => {
    setMarcados(prev =>
      prev.includes(exame) ? prev.filter(e => e !== exame) : [...prev, exame]
    );
  };

  const salvarConclusao = () => {
    if (!popupExames) return;
    const todos = popupExames.exames || [];
    const concluidos = todos.filter(e => marcados.includes(e));
    const completo = todos.length > 0 && concluidos.length === todos.length;
    const hoje = new Date().toISOString().split('T')[0];

    const updated = agendamentos.map(ag => {
      if (ag.id !== popupExames.id) return ag;

      const datasAnteriores = ag.examesConcluidosDatas || {};
      const datas = {};
      concluidos.forEach(e => {
        datas[e] = datasAnteriores[e] || dataConclusao || hoje;
      });

      return {
        ...ag,
        examesConcluidos: concluidos,
        examesConcluidosDatas: datas,
        status: completo ? 'Finalizado' : (concluidos.length > 0 ? 'Em Andamento' : ag.status === 'Finalizado' ? 'Agendado' : ag.status),
        dataRealizacao: completo ? (dataConclusao || hoje) : ag.dataRealizacao
      };
    });

    setAgendamentos(updated);
    salvarDado('agendamentos_rh', updated);
    setPopupExames(null);
  };

  const getStatusBadge = (status) => {
    const colors = {
      'Pendente': { bg: '#fee2e2', color: '#991b1b' },
      'Aguardando Clínica': { bg: '#ffedd5', color: '#9a3412' },
      'Agendado': { bg: '#dbeafe', color: '#1e40af' },
      'Em Andamento': { bg: '#e0e7ff', color: '#3730a3' },
      'Aguardando Resultado': { bg: '#fef08a', color: '#854d0e' },
      'Finalizado': { bg: '#d1fae5', color: '#065f46' }
    };
    const style = colors[status] || { bg: '#f3f4f6', color: '#374151' };
    return (
      <span style={{
        backgroundColor: style.bg, color: style.color,
        padding: '0.2rem 0.5rem', borderRadius: '9999px',
        fontSize: '0.7rem', fontWeight: '600'
      }}>
        {status}
      </span>
    );
  };

  const JANELA_ALERTA_DIAS = 30;
  const getAlertasValidadeGrupo = (grupo) => {
    if (grupo.todosConcluidos.length === 0) return null;
    const hoje = new Date();
    const alertas = [];

    grupo.todosConcluidos.forEach(exame => {
      const dataStr = grupo.todasDatas[exame];
      if (!dataStr) return;
      const vencimento = addMonths(parseISO(dataStr), getValidadeMesesExame(exame));
      const dias = differenceInDays(vencimento, hoje);
      if (dias < 0) {
        alertas.push({ texto: `${exame} VENCIDO!`, cor: 'var(--danger-color)' });
      } else if (dias <= JANELA_ALERTA_DIAS) {
        alertas.push({ texto: `${exame} vence em ${dias}d`, cor: '#9a3412' });
      }
    });

    if (alertas.length === 0) return <span style={{color: 'var(--secondary-color)', fontSize: '0.75rem'}}>Tudo OK</span>;
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: '0.15rem'}}>
        {alertas.map((al, idx) => (
          <span key={idx} style={{color: al.cor, fontSize: '0.7rem', fontWeight: 'bold'}}>⚠️ {al.texto}</span>
        ))}
      </div>
    );
  };

  const checkPendenciasGrupo = (grupo) => {
    const statusGlobal = getStatusGrupo(grupo);
    const pendentes = grupo.todosExames.filter(e => !grupo.todosConcluidos.includes(e));
    const concluidos = grupo.todosConcluidos.length;

    if (statusGlobal === 'Finalizado') return "Concluído.";
    if (concluidos > 0 && pendentes.length > 0) {
      return (
        <span>✅ {concluidos} feito(s) · ⏳ falta: <strong>{pendentes.join(', ')}</strong></span>
      );
    }
    if (statusGlobal === 'Pendente') return "Falta definir clínica e horário.";
    if (statusGlobal === 'Agendado') return "Falta realizar os exames.";
    return "";
  };

  const grupos = agruparAgendamentos(agendamentos);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Controle de Exames</h1>
      </div>

      <div className="card">
        <h2 style={{marginBottom: '1.5rem', color: 'var(--primary-color)'}}>Histórico e Acompanhamento</h2>

        <div style={{overflowX: 'auto'}}>
          <table className="table" style={{width: '100%', borderCollapse: 'collapse'}}>
            <thead>
              <tr style={{borderBottom: '2px solid var(--border-color)', textAlign: 'left'}}>
                <th style={{padding: '0.75rem'}}>Colaborador</th>
                <th style={{padding: '0.75rem'}}>Tipo</th>
                <th style={{padding: '0.75rem'}}>Exames</th>
                <th style={{padding: '0.75rem'}}>Etapas</th>
                <th style={{padding: '0.75rem'}}>Status</th>
                <th style={{padding: '0.75rem'}}>Pendências</th>
                <th style={{padding: '0.75rem'}}>Validade</th>
                <th style={{padding: '0.75rem'}}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {grupos.map(grupo => {
                const statusGlobal = getStatusGrupo(grupo);
                const etapas = [...grupo.registros].sort((a, b) => {
                  const da = a.data || a.dataCriacao || '';
                  const db = b.data || b.dataCriacao || '';
                  return da < db ? -1 : da > db ? 1 : 0;
                });

                return (
                  <tr key={grupo.chave} style={{borderBottom: '1px solid var(--border-color)'}}>
                    <td style={{padding: '0.75rem'}}>
                      <strong style={{fontSize: '0.85rem'}}>{grupo.nome}</strong><br/>
                      <span style={{fontSize: '0.7rem', color: 'var(--text-secondary)'}}>{grupo.funcao}</span>
                    </td>
                    <td style={{padding: '0.75rem', fontSize: '0.8rem'}}>{grupo.tipoNome}</td>
                    <td style={{padding: '0.75rem', fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '200px'}}>
                      {grupo.todosExames.map(exame => {
                        const feito = grupo.todosConcluidos.includes(exame);
                        return (
                          <span key={exame} style={{
                            display: 'inline-block', marginRight: '0.3rem', marginBottom: '0.15rem',
                            padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.7rem',
                            background: feito ? '#d1fae5' : '#fef3c7',
                            color: feito ? '#065f46' : '#92400e',
                            fontWeight: 600
                          }}>
                            {feito ? '✅' : '⏳'} {exame}
                          </span>
                        );
                      })}
                    </td>
                    <td style={{padding: '0.75rem', fontSize: '0.7rem', maxWidth: '220px'}}>
                      {etapas.map((reg, idx) => {
                        const tipoIcon = reg.medicoTipo === 'laboratorio' ? '🧪' : reg.medicoTipo === 'clinica' ? '🩺' : '👨‍⚕️';
                        const regFinalizado = reg.status === 'Finalizado';
                        return (
                          <span key={reg.id} style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.2rem',
                            marginRight: '0.4rem', marginBottom: '0.15rem',
                            padding: '0.15rem 0.4rem', borderRadius: '6px', fontSize: '0.68rem',
                            background: regFinalizado ? '#d1fae5' : '#f3f4f6',
                            color: regFinalizado ? '#065f46' : '#374151',
                            fontWeight: 500, whiteSpace: 'nowrap',
                            cursor: 'pointer', border: '1px solid ' + (regFinalizado ? '#a7f3d0' : '#e5e7eb')
                          }}
                            onClick={() => abrirPopupExames(reg)}
                            title={`${reg.medicoNome || 'Sem local'} — ${reg.data ? reg.data.split('-').reverse().join('/') : 'Sem data'} — Clique para revisar`}
                          >
                            {tipoIcon} {reg.medicoNome || 'Local'} {regFinalizado ? '✓' : '⏳'}
                          </span>
                        );
                      })}
                    </td>
                    <td style={{padding: '0.75rem'}}>
                      {getStatusBadge(statusGlobal)}
                    </td>
                    <td style={{padding: '0.75rem', fontSize: '0.75rem', color: 'var(--text-secondary)'}}>
                      {checkPendenciasGrupo(grupo)}
                    </td>
                    <td style={{padding: '0.75rem'}}>
                      {getAlertasValidadeGrupo(grupo)}
                    </td>
                    <td style={{padding: '0.75rem', whiteSpace: 'nowrap'}}>
                      <div style={{display: 'flex', flexDirection: 'column', gap: '0.3rem'}}>
                        {statusGlobal !== 'Finalizado' && (
                          <button
                            className="btn btn-success"
                            style={{padding: '0.2rem 0.5rem', fontSize: '0.7rem'}}
                            onClick={() => handleTudoConcluido(grupo)}
                          >
                            ✅ Tudo Concluído
                          </button>
                        )}
                        {statusGlobal === 'Finalizado' && (
                          <span style={{fontSize: '0.7rem', color: '#065f46', fontWeight: 600}}>✅ Concluído</span>
                        )}
                        <button
                          className="btn btn-danger"
                          style={{padding: '0.2rem 0.5rem', fontSize: '0.7rem'}}
                          onClick={() => {
                            const ids = grupo.registros.map(r => r.id);
                            if (!window.confirm(`Excluir todos os ${ids.length} registro(s) de ${grupo.nome}?`)) return;
                            const updated = agendamentos.filter(a => !ids.includes(a.id));
                            setAgendamentos(updated);
                            salvarDado('agendamentos_rh', updated);
                          }}
                        >
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {grupos.length === 0 && (
                <tr>
                  <td colSpan="8" style={{padding: '1rem', textAlign: 'center', color: 'var(--text-secondary)'}}>
                    Nenhum agendamento registrado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {popupExames && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 200, padding: '1rem'
          }}
          onClick={() => setPopupExames(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '440px', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginBottom: '0.35rem', fontSize: '1.1rem' }}>
              Quais exames já foram realizados?
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              Colaborador: <strong>{popupExames.nome}</strong> — {popupExames.tipoNome}
              <br/>
              <span style={{fontSize: '0.8rem'}}>Local: {popupExames.medicoNome || 'Não definido'}</span>
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.25rem' }}>
              {(popupExames.exames || []).map(exame => {
                const marcado = marcados.includes(exame);
                return (
                  <label
                    key={exame}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.6rem',
                      padding: '0.7rem 0.9rem', borderRadius: '10px', cursor: 'pointer',
                      border: '2px solid ' + (marcado ? '#065f46' : 'var(--border-color)'),
                      background: marcado ? '#ecfdf5' : 'transparent',
                      fontWeight: marcado ? 700 : 500, fontSize: '0.95rem',
                      color: marcado ? '#065f46' : 'var(--text-dark)'
                    }}
                  >
                    <input type="checkbox" checked={marcado} onChange={() => alternarExame(exame)} />
                    {marcado ? '✅' : '⏳'} {exame}
                  </label>
                );
              })}
            </div>

            <label style={{ display: 'block', marginBottom: '1.25rem' }}>
              <span style={{ display: 'block', marginBottom: '0.35rem', fontSize: '0.85rem', fontWeight: 600 }}>
                Data de realização:
              </span>
              <input
                type="date"
                className="form-control"
                value={dataConclusao}
                onChange={(e) => setDataConclusao(e.target.value)}
              />
            </label>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              {marcados.length} de {(popupExames.exames || []).length} exames marcados como feitos.
              {marcados.length === (popupExames.exames || []).length && marcados.length > 0
                ? ' Todos marcados → será Finalizado.'
                : ' Ficará "Em Andamento" até marcar todos.'}
            </p>

            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                className="btn"
                style={{ background: '#e5e7eb', color: '#374151' }}
                onClick={() => setPopupExames(null)}
              >
                Cancelar
              </button>
              <button className="btn btn-success" onClick={salvarConclusao}>
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
