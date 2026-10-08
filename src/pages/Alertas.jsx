import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, Car, CalendarPlus, Copy, CheckCircle2, MessageCircle, CheckCheck } from 'lucide-react';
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

function StatusBadge({ status }) {
  const s = getStatusStyle(status);
  return (
    <span style={{
      backgroundColor: s.bg,
      color: s.color,
      padding: '0.25rem 0.6rem',
      borderRadius: '9999px',
      fontSize: '0.72rem',
      fontWeight: '700',
      whiteSpace: 'nowrap',
      display: 'inline-block'
    }}>
      {getStatusLabel(status)}
    </span>
  );
}

function ContatoBadge({ status }) {
  const s = getContatoStyle(status);
  return (
    <span style={{
      backgroundColor: s.bg,
      color: s.color,
      padding: '0.25rem 0.6rem',
      borderRadius: '9999px',
      fontSize: '0.72rem',
      fontWeight: '700',
      whiteSpace: 'nowrap',
      display: 'inline-block'
    }}>
      {getContatoLabel(status)}
    </span>
  );
}

export default function Alertas() {
  const navigate = useNavigate();
  const [aba, setAba] = useState('exames');
  const [, setAtualizar] = useState(0);
  const [copiado, setCopiado] = useState(null);
  const [contatos, setContatos] = useState({});
  const [popupPedido, setPopupPedido] = useState(null);
  const [tipoExame, setTipoExame] = useState('Periódico');
  const [popupCard, setPopupCard] = useState(null);

  useEffect(() => {
    setContatos(getContatos());
    const onFocus = () => setAtualizar(v => v + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // `atualizar` força o re-render (e recálculo) quando a janela volta a ficar em foco
  const alertas = getAlertasExames();

  const pendentes = alertas.filter(a => a.status !== 'OK');
  const vencidos = alertas.filter(a => a.status === 'VENCIDO');
  const vencendo = alertas.filter(a => a.status === 'VENCENDO');
  const semRegistro = alertas.filter(a => a.status === 'SEM_REGISTRO');

  const motoristasPendentes = pendentes.filter(a => a.motorista);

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
    { titulo: 'Vencidos', valor: vencidos.length, cor: '#dc2626', bg: '#fee2e2', lista: vencidos },
    { titulo: 'Vencendo em 30 dias', valor: vencendo.length, cor: '#9a3412', bg: '#ffedd5', lista: vencendo },
    { titulo: 'Sem registro', valor: semRegistro.length, cor: '#854d0e', bg: '#fef08a', lista: semRegistro },
    { titulo: 'Total a fazer', valor: pendentes.length, cor: '#1e40af', bg: '#dbeafe', lista: pendentes },
    { titulo: 'Não contactados', valor: naoContactados, cor: '#374151', bg: '#f3f4f6', lista: pendentes.filter(a => contatoDe(a) === 'nao_contactado') },
    { titulo: 'Mensagem enviada', valor: enviados, cor: '#1e40af', bg: '#dbeafe', lista: pendentes.filter(a => contatoDe(a) === 'enviado') },
    { titulo: 'Dia confirmado', valor: confirmados, cor: '#065f46', bg: '#d1fae5', lista: pendentes.filter(a => contatoDe(a) === 'confirmado') }
  ];

  const botoesContato = (a) => {
    const status = contatoDe(a);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-start' }}>
        <ContatoBadge status={status} />
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            className="btn btn-success"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
            title="Copiar mensagem perguntando o dia disponível"
            onClick={() => abrirPopupPedido(a)}
          >
            {copiado === a.funcionario.id ? <><CheckCircle2 size={13} /> Copiado!</> : <><Copy size={13} /> Copiar msg</>}
          </button>
          {status === 'enviado' && (
            <button
              className="btn btn-primary"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
              title="Marcar que o colaborador confirmou o dia"
              onClick={() => mudarContato(a, 'confirmado')}
            >
              <CheckCheck size={13} /> Confirmou
            </button>
          )}
          {status === 'confirmado' && (
            <button
              className="btn"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', background: '#e5e7eb', color: '#374151' }}
              onClick={() => mudarContato(a, 'enviado')}
            >
              Desfazer
            </button>
          )}
        </div>
      </div>
    );
  };

  const tabelaExames = (lista) => (
    <div style={{ overflowX: 'auto' }}>
      <table className="table" style={{ minWidth: '900px' }}>
        <thead>
          <tr style={{ textAlign: 'left' }}>
            <th>Colaborador</th>
            <th>Status exame</th>
            <th>Último exame</th>
            <th>Próximo vencimento</th>
            <th>Exames do periódico</th>
            <th>Contato</th>
            <th style={{ textAlign: 'right' }}>Ações</th>
          </tr>
        </thead>
        <tbody>
          {lista.map(a => (
            <tr key={a.funcionario.id}>
              <td>
                <strong>{a.funcionario.nome}</strong><br />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.funcionario.funcao}</span>
              </td>
              <td>
                <StatusBadge status={a.status} />
                {a.status === 'VENCIDO' && a.vencidos.length > 0 && (
                  <div style={{ fontSize: '0.75rem', color: '#991b1b', marginTop: '0.35rem', fontWeight: 600 }}>
                    {a.vencidos.join(', ')}
                  </div>
                )}
                {a.status === 'VENCENDO' && a.vencendoAgora?.length > 0 && (
                  <div style={{ fontSize: '0.75rem', color: '#9a3412', marginTop: '0.35rem', fontWeight: 600 }}>
                    {a.vencendoAgora.map(v => `${v.exame} (${v.dias}d)`).join(', ')}
                  </div>
                )}
                {a.status === 'EM_ABERTO' && a.naoRealizados?.length > 0 && (
                  <div style={{ fontSize: '0.75rem', color: '#1e40af', marginTop: '0.35rem', fontWeight: 600 }}>
                    falta: {a.naoRealizados.join(', ')}
                  </div>
                )}
              </td>
              <td>{formatarData(a.ultimoExame)}</td>
              <td>
                {formatarData(a.proximaData)}
                {a.status === 'VENCENDO' && (
                  <div style={{ fontSize: '0.75rem', color: '#9a3412', marginTop: '0.25rem', fontWeight: 600 }}>
                    falta(m) {a.diasRestantes} dia(s)
                  </div>
                )}
              </td>
              <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                {a.exames.join(', ')}
              </td>
              <td>{botoesContato(a)}</td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                <button
                  className="btn btn-primary"
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                  onClick={() => irParaAgendamento(a)}
                >
                  <CalendarPlus size={14} />
                  Agendar
                </button>
              </td>
            </tr>
          ))}
          {lista.length === 0 && (
            <tr>
              <td colSpan="7" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                Nenhum colaborador pendente. Tudo em dia!
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const cartaoMotorista = (a) => (
    <div key={a.funcionario.id} className="doctor-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div className="doctor-name" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Car size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            {a.funcionario.nome}
            <StatusBadge status={a.status} />
            <ContatoBadge status={contatoDe(a)} />
          </div>
          <div className="doctor-details"><strong>Função:</strong> {a.funcionario.funcao}</div>
          <div className="doctor-details"><strong>Último exame:</strong> {formatarData(a.ultimoExame)} | <strong>Próximo:</strong> {formatarData(a.proximaData)}</div>
          <div className="doctor-details"><strong>Exames:</strong> {a.exames.join(', ')}</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="btn btn-success" style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }} onClick={() => copiarAviso(a)}>
            {copiado === a.funcionario.id ? <><CheckCircle2 size={15} /> Copiado!</> : <><MessageCircle size={15} /> Copiar aviso</>}
          </button>
          <button className="btn btn-primary" style={{ padding: '0.45rem 0.85rem', fontSize: '0.85rem' }} onClick={() => irParaAgendamento(a)}>
            <CalendarPlus size={15} /> Agendar
          </button>
        </div>
      </div>
      <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {contatoDe(a) !== 'confirmado' && (
          <button
            className="btn"
            style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem', background: '#e5e7eb', color: '#374151' }}
            onClick={() => mudarContato(a, contatoDe(a) === 'nao_contactado' ? 'enviado' : 'confirmado')}
          >
            <CheckCheck size={14} />
            {contatoDe(a) === 'nao_contactado' ? 'Marcar: mensagem enviada' : 'Marcar: confirmou o dia'}
          </button>
        )}
        {contatoDe(a) === 'confirmado' && (
          <button
            className="btn"
            style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem', background: '#e5e7eb', color: '#374151' }}
            onClick={() => mudarContato(a, 'enviado')}
          >
            Desfazer confirmação
          </button>
        )}
      </div>
    </div>
  );

  const tabStyle = (ativa) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.6rem 1.1rem',
    borderRadius: '10px',
    border: '1px solid ' + (ativa ? 'transparent' : 'var(--border-color)'),
    background: ativa ? 'var(--primary)' : 'var(--bg-card)',
    color: ativa ? '#fff' : 'var(--text-dark)',
    fontWeight: 600,
    fontSize: '0.9rem',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.2s ease'
  });

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Bell size={28} style={{ color: 'var(--primary)' }} />
          Alertas de Exames
        </h1>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
        <button style={tabStyle(aba === 'exames')} onClick={() => setAba('exames')}>
          <AlertTriangle size={17} />
          Exames a Fazer ({pendentes.length})
        </button>
        <button style={tabStyle(aba === 'motoristas')} onClick={() => setAba('motoristas')}>
          <Car size={17} />
          Avisos Motoristas ({motoristasPendentes.length})
        </button>
      </div>

      {aba === 'exames' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
            {resumoCards.map(c => (
              <div
                key={c.titulo}
                className="card"
                role="button"
                tabIndex={0}
                onClick={() => setPopupCard(c)}
                onKeyDown={(e) => { if (e.key === 'Enter') setPopupCard(c); }}
                style={{
                  padding: '1.25rem', marginBottom: 0, background: c.bg, border: 'none',
                  cursor: c.valor > 0 ? 'pointer' : 'default',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                }}
                onMouseEnter={(e) => { if (c.valor > 0) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.12)'; } }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: c.cor, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{c.titulo}</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: c.cor, marginTop: '0.35rem' }}>{c.valor}</div>
                {c.valor > 0 && (
                  <div style={{ fontSize: '0.7rem', color: c.cor, opacity: 0.7, marginTop: '0.35rem', fontWeight: 600 }}>
                    clique para ver quem
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="card">
            <h2 style={{ marginBottom: '0.5rem' }}>
              <AlertTriangle size={20} style={{ color: 'var(--warning)' }} />
              Colaboradores com exames pendentes
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Use "Copiar msg" para enviar a pergunta do dia disponível, marque "Confirmou" quando responder e clique em Agendar quando souber a data.
            </p>
            {tabelaExames(pendentes)}
          </div>
        </div>
      )}

      {aba === 'motoristas' && (
        <div className="card">
          <h2 style={{ marginBottom: '0.5rem' }}>
            <Car size={20} style={{ color: 'var(--primary)' }} />
            Motoristas que precisam agendar
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Copie o aviso pronto e envie ao motorista pelo WhatsApp, acompanhe o contato e clique em Agendar para abrir o formulário já preenchido.
          </p>
          {motoristasPendentes.length === 0 && (
            <p style={{ color: 'var(--text-muted)' }}>Nenhum motorista com exame pendente. Tudo em dia!</p>
          )}
          {motoristasPendentes.map(cartaoMotorista)}
        </div>
      )}

      {popupPedido && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 200, padding: '1rem'
          }}
          onClick={() => setPopupPedido(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: '420px', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginBottom: '0.35rem', fontSize: '1.1rem' }}>
              <MessageCircle size={19} style={{ color: 'var(--primary)' }} />
              Qual exame será realizado?
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              Colaborador: <strong style={{ color: 'var(--text-dark)' }}>{popupPedido.funcionario.nome}</strong>
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
              {TIPOS_EXAME_MENSAGEM.map(tipo => (
                <label
                  key={tipo}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.6rem',
                    padding: '0.7rem 0.9rem', borderRadius: '10px', cursor: 'pointer',
                    border: '2px solid ' + (tipoExame === tipo ? 'var(--primary)' : 'var(--border-color)'),
                    background: tipoExame === tipo ? 'rgba(0,0,0,0.03)' : 'transparent',
                    fontWeight: tipoExame === tipo ? 700 : 500,
                    fontSize: '0.92rem'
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

            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                className="btn"
                style={{ background: '#e5e7eb', color: '#374151' }}
                onClick={() => setPopupPedido(null)}
              >
                Cancelar
              </button>
              <button className="btn btn-success" onClick={confirmarPopupPedido}>
                <Copy size={15} /> Copiar mensagem
              </button>
            </div>
          </div>
        </div>
      )}

      {popupCard && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 200, padding: '1rem'
          }}
          onClick={() => setPopupCard(null)}
        >
          <div
            className="card"
            style={{
              width: '100%', maxWidth: '480px', margin: 0, maxHeight: '85vh', overflowY: 'auto',
              borderTop: `5px solid ${popupCard.cor}`
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.35rem', gap: '0.5rem' }}>
              <h2 style={{ fontSize: '1.1rem', color: popupCard.cor }}>
                {popupCard.titulo} ({popupCard.valor})
              </h2>
              <button
                onClick={() => setPopupCard(null)}
                aria-label="Fechar"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1.2rem', lineHeight: 1, padding: '0 0.25rem' }}
              >
                ✕
              </button>
            </div>

            {popupCard.lista.length === 0 && (
              <p style={{ color: 'var(--text-muted)', marginTop: '1rem' }}>Nenhum colaborador nesta categoria.</p>
            )}

            {popupCard.lista.map(a => (
              <div
                key={a.funcionario.id}
                style={{
                  padding: '0.8rem 0.9rem', borderBottom: '1px solid var(--border-color)',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  gap: '0.75rem', flexWrap: 'wrap'
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.92rem' }}>{a.funcionario.nome}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {a.funcionario.funcao}
                    {a.status === 'VENCIDO' && a.vencidos.length > 0 && (
                      <span style={{ color: '#991b1b', fontWeight: 600 }}> — {a.vencidos.join(', ')}</span>
                    )}
                    {a.status === 'VENCENDO' && (
                      <span style={{ color: '#9a3412', fontWeight: 600 }}> — vence em {a.diasRestantes} dia(s) ({formatarData(a.proximaData)})</span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                  <StatusBadge status={a.status} />
                  <button
                    className="btn btn-primary"
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                    onClick={() => { setPopupCard(null); irParaAgendamento(a); }}
                  >
                    <CalendarPlus size={13} /> Agendar
                  </button>
                </div>
              </div>
            ))}

            <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
              <button
                className="btn"
                style={{ background: '#e5e7eb', color: '#374151' }}
                onClick={() => setPopupCard(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
