import React, { useState, useEffect } from 'react';
import { differenceInDays, parseISO, addMonths } from 'date-fns';
import { salvarDado } from '../lib/sync';

export default function Controle() {
  const [agendamentos, setAgendamentos] = useState([]);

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

  // Funcao para checar validade dos exames (Exemplo basico baseado em admissional/periodico anterior)
  const getAlertasValidade = (agendamento) => {
    if (agendamento.status !== 'Finalizado') return null;
    if (!agendamento.dataRealizacao) return null;

    const dataExame = parseISO(agendamento.dataRealizacao);
    
    // Toxicologico vale 30 meses, os outros 12 meses (via de regra)
    const validadeToxicologico = addMonths(dataExame, 30);
    const validadeGeral = addMonths(dataExame, 12);
    
    const diasParaVencerGeral = differenceInDays(validadeGeral, new Date());
    const diasParaVencerTox = differenceInDays(validadeToxicologico, new Date());

    let alertas = [];
    if (diasParaVencerGeral <= 30 && diasParaVencerGeral >= 0) {
      alertas.push(`Exames gerais vencem em ${diasParaVencerGeral} dias.`);
    } else if (diasParaVencerGeral < 0) {
      alertas.push(`Exames gerais VENCIDOS!`);
    }

    if (agendamento.exames.includes("Toxicológico")) {
      if (diasParaVencerTox <= 30 && diasParaVencerTox >= 0) {
        alertas.push(`Toxicológico vence em ${diasParaVencerTox} dias.`);
      } else if (diasParaVencerTox < 0) {
        alertas.push(`Toxicológico VENCIDO!`);
      }
    }

    if (alertas.length === 0) return <span style={{color: 'var(--secondary-color)', fontSize: '0.8rem'}}>Tudo OK</span>;

    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: '0.25rem'}}>
        {alertas.map((al, idx) => (
          <span key={idx} style={{color: 'var(--danger-color)', fontSize: '0.8rem', fontWeight: 'bold'}}>
            ⚠️ {al}
          </span>
        ))}
      </div>
    );
  };

  const checkPendencias = (agendamento) => {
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
                    {(a.exames || []).join(', ') || '-'}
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
                      <button className="btn btn-success" style={{padding: '0.25rem 0.5rem', fontSize: '0.8rem', marginBottom: '0.4rem'}} onClick={() => {
                        const d = prompt("Qual a data de realização dos exames? (YYYY-MM-DD)", new Date().toISOString().split('T')[0]);
                        if(d) {
                          const updated = agendamentos.map(ag => ag.id === a.id ? { ...ag, status: 'Finalizado', dataRealizacao: d } : ag);
                          setAgendamentos(updated);
                          salvarDado('agendamentos_rh', updated);
                        }
                      }}>Concluir</button>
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
    </div>
  );
}
