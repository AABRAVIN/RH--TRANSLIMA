import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Car,
  CalendarPlus,
  Copy,
  CheckCircle2,
  MessageCircle,
  CheckCheck,
  Search
} from 'lucide-react';
import {
  getAlertasExames,
  montarAvisoMotorista,
  montarPedidoDisponibilidade,
  formatarData,
  getStatusLabel,
  getStatusStyle,
  getContatos,
  setContatoStatus,
  getContatoLabel,
  getContatoStyle,
  TIPOS_EXAME_MENSAGEM
} from '../utils/alertas';
import Toast from '../components/Toast';

function StatusBadge({ status }) {
  const s = getStatusStyle(status);
  return (
    <span className="badge" style={{ backgroundColor: s.bg, color: s.color }}>
      {getStatusLabel(status)}
    </span>
  );
}

function ContatoBadge({ status }) {
  const s = getContatoStyle(status);
  return (
    <span className="badge" style={{ backgroundColor: s.bg, color: s.color }}>
      {getContatoLabel(status)}
    </span>
  );
}

export default function Alertas() {
  const navigate = useNavigate();
  const [aba, setAba] = useState('exames');
  const [busca, setBusca] = useState('');
  const [, setAtualizar] = useState(0);
  const [copiado, setCopiado] = useState(null);
  const [contatos, setContatos] = useState({});
  const [popupPedido, setPopupPedido] = useState(null);
  const [tipoExame, setTipoExame] = useState('Periódico');
  const [popupCard, setPopupCard] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    setContatos(getContatos());
    const onFocus = () => setAtualizar(v => v + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const alertas = getAlertasExames();
  const pendentes = alertas.filter(a => a.status !== 'OK');
  const vencidos = alertas.filter(a => a.status === 'VENCIDO');
  const vencendo = alertas.filter(a => a.status === 'VENCENDO');
  const semRegistro = alertas.filter(a => a.status === 'SEM_REGISTRO');

  const pendentesFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return pendentes;
    return pendentes.filter(a =>
      (a.funcionario.nome || '').toLowerCase().includes(q) ||
      (a.funcionario.funcao || '').toLowerCase().includes(q)
    );
  }, [pendentes, busca]);

  const motoristasPendentes = pendentesFiltrados.filter(a => a.motorista);

  const contatoDe = (a) => contatos[a.funcionario.id] || 'nao_contactado';

  const naoContactados = pendentes.filter(a => contatoDe(a) === 'nao_contactado').length;
  const enviados = pendentes.filter(a => contatoDe(a) === 'enviado').length;
  const confirmados = pendentes.filter(a => contatoDe(a) === 'confirmado').length;

  const irParaAgendamento = (alerta) => {
    navigate('/', { state: { funcionarioId: alerta.funcionario.id } });
  };

  const copiarTexto = async (id, msg) => {
    try {
      await navigator.clipboard.writeText(msg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = msg;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiado(id);
    setToast({ texto: 'Mensagem copiada!', tipo: 'ok' });
    setTimeout(() => setCopiado(null), 2500);
  };

  const abrirPopupPedido = (alerta) => {
    setTipoExame('Periódico');
    setPopupPedido(alerta);
  };

  const confirmarPopupPedido = () => {
    if (!popupPedido) return;
    copiarTexto(
      popupPedido.funcionario.id,
      montarPedidoDisponibilidade(popupPedido, tipoExame)
    );
    mudarContato(popupPedido, 'enviado');
    setPopupPedido(null);
  };

  const copiarAviso = (alerta) => {
    copiarTexto(alerta.funcionario.id, montarAvisoMotorista(alerta));
    mudarContato(alerta, 'enviado');
  };

  const mudarContato = (alerta, novoStatus) => {
    setContatoStatus(alerta.funcionario.id, novoStatus);
    setContatos(prev => ({ ...prev, [alerta.funcionario.id]: novoStatus }));
    setAtualizar(v => v + 1);
  };

  const resumoCards = [
    { titulo: 'Vencidos', valor: vencidos.length, cor: '#dc2626', lista: vencidos },
    { titulo: 'Vencendo (30d)', valor: vencendo.length, cor: '#d97706', lista: vencendo },
    { titulo: 'Sem registro', valor: semRegistro.length, cor: '#ca8a04', lista: semRegistro },
    { titulo: 'Total a fazer', valor: pendentes.length, cor: '#2563eb', lista: pendentes },
    { titulo: 'Não contactados', valor: naoContactados, cor: '#475569', lista: pendentes.filter(a => contatoDe(a) === 'nao_contactado') },
    { titulo: 'Msg enviada', valor: enviados, cor: '#0284c7', lista: pendentes.filter(a => contatoDe(a) === 'enviado') },
    { titulo: 'Dia confirmado', valor: confirmados, cor: '#059669', lista: pendentes.filter(a => contatoDe(a) === 'confirmado') }
  ];

  const botoesContato = (a) => {
    const status = contatoDe(a);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
        <ContatoBadge status={status} />
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          <button
            className="btn btn-xs btn-soft-success"
            title="Copiar mensagem perguntando o dia disponível"
            onClick={() => abrirPopupPedido(a)}
          >
            {copiado === a.funcionario.id ? <><CheckCircle2 size={12} /> Copiado!</> : <><Copy size={12} /> Copiar msg</>}
          </button>
          {status === 'enviado' && (
            <button
              className="btn btn-xs btn-soft-primary"
              title="Marcar que o colaborador confirmou o dia"
              onClick={() => mudarContato(a, 'confirmado')}
            >
              <CheckCheck size={12} /> Confirmou
            </button>
          )}
          {status === 'confirmado' && (
            <button
              className="btn btn-xs btn-outline"
              onClick={() => mudarContato(a, 'enviado')}
            >
              Desfazer
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bell size={26} style={{ color: 'var(--primary)' }} />
            Alertas e Avisos de Exames
          </h1>
          <p className="page-subtitle">
            Acompanhe exames vencidos, a vencer e o contato via WhatsApp antes de agendar.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
        <div className="pill-tabs">
          <button className={`pill-tab ${aba === 'exames' ? 'active' : ''}`} onClick={() => setAba('exames')}>
            <AlertTriangle size={15} />
            Exames a Fazer ({pendentes.length})
          </button>
          <button className={`pill-tab ${aba === 'motoristas' ? 'active' : ''}`} onClick={() => setAba('motoristas')}>
            <Car size={15} />
            Avisos Motoristas ({pendentes.filter(a => a.motorista).length})
          </button>
        </div>

        <div style={{ position: 'relative', minWidth: '240px', flex: '0 1 320px' }}>
          <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="form-control"
            style={{ paddingLeft: '2.2rem', paddingTop: '0.45rem', paddingBottom: '0.45rem' }}
            placeholder="Filtrar colaborador ou função..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      </div>

      {aba === 'exames' && (
        <div>
          <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            {resumoCards.map(c => (
              <div
                key={c.titulo}
                className={`kpi-card ${c.valor > 0 ? 'clickable' : ''}`}
                style={{ borderLeft: `4px solid ${c.cor}` }}
                onClick={() => c.valor > 0 && setPopupCard(c)}
              >
                <div style={{ fontSize: '0.71rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{c.titulo}</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: c.cor, marginTop: '0.2rem' }}>{c.valor}</div>
                {c.valor > 0 && (
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>clique p/ listar</div>
                )}
              </div>
            ))}
          </div>

          <div className="card">
            <h2 style={{ marginBottom: '0.35rem' }}>
              <AlertTriangle size={18} style={{ color: 'var(--warning)' }} />
              Colaboradores com exames pendentes
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '1.25rem' }}>
              Envie a mensagem perguntando o dia disponível, marque quando confirmar e clique em Agendar para abrir as 3 etapas na Agenda.
            </p>

            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ minWidth: '880px' }}>
                <thead>
                  <tr>
                    <th>Colaborador</th>
                    <th>Situação</th>
                    <th>Último exame</th>
                    <th>Próximo vencimento</th>
                    <th>Exames do periódico</th>
                    <th>Contato</th>
                    <th style={{ textAlign: 'right' }}>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {pendentesFiltrados.map(a => (
                    <tr key={a.funcionario.id}>
                      <td>
                        <strong>{a.funcionario.nome}</strong><br />
                        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{a.funcionario.funcao}</span>
                      </td>
                      <td>
                        <StatusBadge status={a.status} />
                        {a.status === 'VENCIDO' && a.vencidos.length > 0 && (
                          <div style={{ fontSize: '0.74rem', color: '#991b1b', marginTop: '0.3rem', fontWeight: 600 }}>
                            {a.vencidos.join(', ')}
                          </div>
                        )}
                        {a.status === 'VENCENDO' && a.vencendoAgora?.length > 0 && (
                          <div style={{ fontSize: '0.74rem', color: '#9a3412', marginTop: '0.3rem', fontWeight: 600 }}>
                            {a.vencendoAgora.map(v => `${v.exame} (${v.dias}d)`).join(', ')}
                          </div>
                        )}
                        {a.status === 'EM_ABERTO' && a.naoRealizados?.length > 0 && (
                          <div style={{ fontSize: '0.74rem', color: '#1e40af', marginTop: '0.3rem', fontWeight: 600 }}>
                            falta: {a.naoRealizados.join(', ')}
                          </div>
                        )}
                      </td>
                      <td>{formatarData(a.ultimoExame)}</td>
                      <td>
                        {formatarData(a.proximaData)}
                        {a.status === 'VENCENDO' && (
                          <div style={{ fontSize: '0.74rem', color: '#9a3412', marginTop: '0.2rem', fontWeight: 600 }}>
                            falta(m) {a.diasRestantes} dia(s)
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)', maxWidth: '240px' }}>
                        {a.exames.filter(e => !(a.dispensados || []).includes(e)).join(', ')}
                        {(a.dispensados || []).length > 0 && (
                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem' }}>
                            Dispensados: {a.dispensados.join(', ')}
                          </div>
                        )}
                      </td>
                      <td>{botoesContato(a)}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button className="btn btn-sm btn-primary" onClick={() => irParaAgendamento(a)}>
                          <CalendarPlus size={14} /> Agendar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {pendentesFiltrados.length === 0 && (
                    <tr>
                      <td colSpan="7" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                        Nenhum colaborador pendente. Tudo em dia!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {aba === 'motoristas' && (
        <div className="card">
          <h2 style={{ marginBottom: '0.35rem' }}>
            <Car size={19} style={{ color: 'var(--primary)' }} />
            Motoristas que precisam agendar
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '1.25rem' }}>
            Copie o aviso pronto para o WhatsApp e clique em Agendar para abrir as etapas do motorista.
          </p>

          {motoristasPendentes.length === 0 && (
            <p style={{ color: 'var(--text-muted)' }}>Nenhum motorista com exame pendente. Tudo em dia!</p>
          )}

          {motoristasPendentes.map(a => (
            <div key={a.funcionario.id} className="doctor-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div className="doctor-name" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Car size={17} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    {a.funcionario.nome}
                    <StatusBadge status={a.status} />
                    <ContatoBadge status={contatoDe(a)} />
                  </div>
                  <div className="doctor-details"><strong>Função:</strong> {a.funcionario.funcao}</div>
                  <div className="doctor-details"><strong>Último exame:</strong> {formatarData(a.ultimoExame)} · <strong>Próximo:</strong> {formatarData(a.proximaData)}</div>
                  <div className="doctor-details"><strong>Exames:</strong> {a.exames.join(', ')}</div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button className="btn btn-sm btn-success" onClick={() => copiarAviso(a)}>
                    {copiado === a.funcionario.id ? <><CheckCircle2 size={14} /> Copiado!</> : <><MessageCircle size={14} /> Copiar aviso</>}
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => irParaAgendamento(a)}>
                    <CalendarPlus size={14} /> Agendar
                  </button>
                </div>
              </div>
              <div style={{ marginTop: '0.65rem', display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                {contatoDe(a) !== 'confirmado' ? (
                  <button
                    className="btn btn-xs btn-outline"
                    onClick={() => mudarContato(a, contatoDe(a) === 'nao_contactado' ? 'enviado' : 'confirmado')}
                  >
                    <CheckCheck size={13} />
                    {contatoDe(a) === 'nao_contactado' ? 'Marcar: mensagem enviada' : 'Marcar: confirmou o dia'}
                  </button>
                ) : (
                  <button className="btn btn-xs btn-outline" onClick={() => mudarContato(a, 'enviado')}>
                    Desfazer confirmação
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {popupPedido && (
        <div className="modal-backdrop" onClick={() => setPopupPedido(null)}>
          <div className="modal-dialog" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '0.25rem' }}>
              <MessageCircle size={18} style={{ color: 'var(--primary)' }} />
              Qual exame será realizado?
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
              Colaborador: <strong style={{ color: 'var(--dark)' }}>{popupPedido.funcionario.nome}</strong>
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1.25rem' }}>
              {TIPOS_EXAME_MENSAGEM.map(tipo => (
                <label
                  key={tipo}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.6rem',
                    padding: '0.6rem 0.85rem', borderRadius: '10px', cursor: 'pointer',
                    border: '1.5px solid ' + (tipoExame === tipo ? 'var(--primary)' : 'var(--border-color)'),
                    background: tipoExame === tipo ? 'var(--primary-soft)' : '#fff',
                    fontWeight: tipoExame === tipo ? 700 : 500,
                    fontSize: '0.9rem'
                  }}
                >
                  <input
                    type="radio"
                    name="tipoExame"
                    value={tipo}
                    checked={tipoExame === tipo}
                    onChange={() => setTipoExame(tipo)}
                  />
                  {tipo}
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button className="btn btn-outline" onClick={() => setPopupPedido(null)}>Cancelar</button>
              <button className="btn btn-success" onClick={confirmarPopupPedido}>
                <Copy size={14} /> Copiar mensagem
              </button>
            </div>
          </div>
        </div>
      )}

      {popupCard && (
        <div className="modal-backdrop" onClick={() => setPopupCard(null)}>
          <div className="modal-dialog" style={{ maxWidth: '500px', borderTop: `4px solid ${popupCard.cor}` }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h2 style={{ marginBottom: 0, color: popupCard.cor }}>{popupCard.titulo} ({popupCard.valor})</h2>
              <button className="btn btn-xs btn-outline" onClick={() => setPopupCard(null)}>✕</button>
            </div>

            {popupCard.lista.map(a => (
              <div
                key={a.funcionario.id}
                style={{
                  padding: '0.7rem 0.25rem',
                  borderBottom: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{a.funcionario.nome}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{a.funcionario.funcao}</div>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <StatusBadge status={a.status} />
                  <button
                    className="btn btn-xs btn-primary"
                    onClick={() => { setPopupCard(null); irParaAgendamento(a); }}
                  >
                    <CalendarPlus size={12} /> Agendar
                  </button>
                </div>
              </div>
            ))}

            <div style={{ marginTop: '1rem', textAlign: 'right' }}>
              <button className="btn btn-outline" onClick={() => setPopupCard(null)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
