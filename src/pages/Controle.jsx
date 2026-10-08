import React, { useState, useEffect } from 'react';
import { differenceInDays, parseISO, addMonths } from 'date-fns';
import { salvarDado } from '../lib/sync';
import { getValidadeMesesExame } from '../utils/data';

export default function Controle() {
  const [agendamentos, setAgendamentos] = useState([]);
  const [popupExames, setPopupExames] = useState(null); // { id, marcados: [], data }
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

      // Grava a data de realização de cada exame concluído (mantém a anterior se já tiver)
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

  const examesPendentesDe = (a) => {
    const concluidos = a.examesConcluidos || [];
    return (a.exames || []).filter(e => !concluidos.includes(e));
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
        backgroundColor: style.bg, 
        color: style.color, 
        padding: '0.25rem 0.5rem', 
        borderRadius: '9999px', 
        fontSize: '0.75rem', 
        fontWeight: '600'
      }}>
        {status}
      </span>
    );
  };

  // Validade por exame: laboratório 3 meses, toxicológico 12 meses, demais 12 meses
  const JANELA_ALERTA_DIAS = 30;
  const getAlertasValidade = (agendamento) => {
    const concluidos = agendamento.examesConcluidos || [];
    if (concluidos.length === 0) return null;

    const hoje = new Date();
    const datas = agendamento.examesConcluidosDatas || {};
    const alertas = [];

    concluidos.forEach(exame => {
      const dataStr = datas[exame] || agendamento.dataRealizacao;
      if (!dataStr) return;
      const vencimento = addMonths(parseISO(dataStr), getValidadeMesesExame(exame));
      const dias = differenceInDays(vencimento, hoje);

      if (dias < 0) {
        alertas.push({ texto: `${exame} VENCIDO!`, cor: 'var(--danger-color)' });
      } else if (dias <= JANELA_ALERTA_DIAS) {
        alertas.push({ texto: `${exame} vence em ${dias} dia(s).`, cor: '#9a3412' });
      }
    });

    if (alertas.length === 0) return <span style={{color: 'var(--secondary-color)', fontSize: '0.8rem'}}>Tudo OK</span>;

    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: '0.25rem'}}>
        {alertas.map((al, idx) => (
          <span key={idx} style={{color: al.cor, fontSize: '0.8rem', fontWeight: 'bold'}}>
            ⚠️ {al.texto}
          </span>
        ))}
      </div>
    );
  };

  const checkPendencias = (agendamento) => {
    const pendentes = examesPendentesDe(agendamento);
    const concluidos = (agendamento.examesConcluidos || []).length;

    if (agendamento.status === 'Finalizado') return "Concluído.";
    if (concluidos > 0 && pendentes.length > 0) {
      return (
        <span>
          ✅ {concluidos} feito(s) · ⏳ falta: <strong>{pendentes.join(', ')}</strong>
        </span>
      );
    }
    if (agendamento.status === 'Pendente') return "Falta definir clínica e horário.";
    if (agendamento.status === 'Aguardando Clínica') return "Falta retorno da clínica para confirmação.";
    if (agendamento.status === 'Agendado') return "Falta colaborador realizar os exames.";
    if (agendamento.status === 'Aguardando Resultado') return "Falta clínica enviar os ASOs e laudos.";
    return "Nenhuma pendência.";
  };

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
                <th style={{padding: '1rem'}}>Colaborador</th>
                <th style={{padding: '1rem'}}>Tipo</th>
                <th style={{padding: '1rem'}}>Exames</th>
                <th style={{padding: '1rem'}}>Data / Local</th>
                <th style={{padding: '1rem'}}>Status</th>
                <th style={{padding: '1rem'}}>Pendências</th>
                <th style={{padding: '1rem'}}>Validade (Alertas)</th>
                <th style={{padding: '1rem'}}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {agendamentos.map(a => (
                <tr key={a.id} style={{borderBottom: '1px solid var(--border-color)'}}>
                  <td style={{padding: '1rem'}}>
                    <strong>{a.nome}</strong><br/>
                    <span style={{fontSize: '0.8rem', color: 'var(--text-secondary)'}}>{a.funcao}</span>
                  </td>
                  <td style={{padding: '1rem'}}>{a.tipoNome}</td>
                  <td style={{padding: '1rem', fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '220px' }}>
                    {(a.exames || []).length === 0 && '-'}
                    {(a.exames || []).map(exame => {
                      const feito = (a.examesConcluidos || []).includes(exame);
                      return (
                        <div key={exame} style={{ color: feito ? '#065f46' : undefined, fontWeight: feito ? 600 : 400, lineHeight: 1.6 }}>
                          {feito ? '✅' : '⏳'} {exame}
                        </div>
                      );
                    })}
                  </td>
                  <td style={{padding: '1rem'}}>
                    {a.data ? `${a.data.split('-').reverse().join('/')} às ${a.hora}` : 'Não definido'}<br/>
                    <span style={{fontSize: '0.8rem', color: 'var(--text-secondary)'}}>{a.medicoNome || 'Sem clínica vinculada'}</span>
                  </td>
                  <td style={{padding: '1rem'}}>
                    <select 
                      className="form-control" 
                      style={{padding: '0.25rem', fontSize: '0.85rem', marginBottom: '0.5rem'}}
                      value={a.status} 
                      onChange={(e) => handleStatusChange(a.id, e.target.value)}
                    >
                      <option value="Pendente">Pendente</option>
                      <option value="Aguardando Clínica">Aguardando Clínica</option>
                      <option value="Agendado">Agendado</option>
                      <option value="Em Andamento">Em Andamento</option>
                      <option value="Aguardando Resultado">Aguardando Resultado</option>
                      <option value="Finalizado">Finalizado</option>
                    </select>
                    {getStatusBadge(a.status)}
                  </td>
                  <td style={{padding: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)'}}>
                    {checkPendencias(a)}
                  </td>
                  <td style={{padding: '1rem'}}>
                    {getAlertasValidade(a)}
                  </td>
                  <td style={{padding: '1rem', whiteSpace: 'nowrap'}}>
                    {a.status !== 'Finalizado' && (
                      <button className="btn btn-success" style={{padding: '0.25rem 0.5rem', fontSize: '0.8rem', marginBottom: '0.4rem'}} onClick={() => abrirPopupExames(a)}>
                        {(a.examesConcluidos || []).length > 0 ? 'Continuar' : 'Concluir'}
                      </button>
                    )}
                    {a.status === 'Finalizado' && (
                      <button className="btn" style={{padding: '0.25rem 0.5rem', fontSize: '0.8rem', marginBottom: '0.4rem', background: '#e0e7ff', color: '#3730a3'}} onClick={() => abrirPopupExames(a)}>
                        Revisar exames
                      </button>
                    )}
                    <br/>
                    <button className="btn btn-danger" style={{padding: '0.25rem 0.5rem', fontSize: '0.8rem'}} onClick={() => handleExcluir(a.id)}>Excluir</button>
                  </td>
                </tr>
              ))}
              {agendamentos.length === 0 && (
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
