import { parseISO, addMonths, differenceInDays } from 'date-fns';
import { getExamesNecessarios, getValidadeMesesExame } from './data';
import { salvarDado } from '../lib/sync';

export const JANELA_ALERTA_DIAS = 30;

const isMotorista = (funcao) => (funcao || '').toUpperCase().includes('MOTORISTA');

const pertenceAoFuncionario = (agendamento, funcionario) => {
  if (agendamento.funcionarioId !== undefined && agendamento.funcionarioId !== null && agendamento.funcionarioId !== '') {
    return String(agendamento.funcionarioId) === String(funcionario.id);
  }
  return agendamento.nome === funcionario.nome;
};

/* Data em que o exame foi realizado (por exame, respeitando conclusões parciais) */
const getDataRealizacaoExame = (registros, exame) => {
  for (const a of registros) {
    if (!(a.exames || []).includes(exame)) continue;
    if ((a.examesConcluidos || []).includes(exame) && a.examesConcluidosDatas?.[exame]) {
      return a.examesConcluidosDatas[exame];
    }
    if (a.status === 'Finalizado' && a.dataRealizacao) {
      return a.dataRealizacao;
    }
    if ((a.examesConcluidos || []).includes(exame)) {
      return a.dataRealizacao || null;
    }
  }
  return null;
};

export const getAlertasExames = () => {
  const funcs = JSON.parse(localStorage.getItem('funcionarios_rh') || '[]');
  const agendamentos = JSON.parse(localStorage.getItem('agendamentos_rh') || '[]');

  const hoje = new Date();
  const alertas = [];

  funcs.forEach(f => {
    const examesPeriodicos = getExamesNecessarios(f.funcao, 'Per');
    if (examesPeriodicos.length === 0) return;

    const doFuncionario = agendamentos.filter(a => pertenceAoFuncionario(a, f));
    const periodicos = doFuncionario.filter(a => a.tipoNome === 'Periódico');

    // Registros ordenados do mais recente; inclui concluídos parciais (Em Andamento)
    const registros = [...periodicos].sort((a, b) =>
      ((b.dataRealizacao || b.data || '') < (a.dataRealizacao || a.data || '') ? -1 : 1)
    );
    const finalizados = periodicos
      .filter(a => a.status === 'Finalizado' && a.dataRealizacao)
      .sort((a, b) => (a.dataRealizacao < b.dataRealizacao ? 1 : -1));

    const ultimo = finalizados[0] || null;
    const emAberto = periodicos.find(a => a.status !== 'Finalizado') || null;

    let status = 'OK';
    let proximaData = null;
    let diasRestantes = null;
    let vencidos = [];
    let vencendoAgora = [];
    let naoRealizados = [];

    if (!ultimo && registros.every(a => (a.examesConcluidos || []).length === 0)) {
      status = emAberto ? 'EM_ABERTO' : 'SEM_REGISTRO';
    } else {
      let menorVencimento = null;

      examesPeriodicos.forEach(exame => {
        const dataRealizacao = getDataRealizacaoExame(registros, exame);
        if (!dataRealizacao) {
          naoRealizados.push(exame);
          return;
        }
        const vencimento = addMonths(parseISO(dataRealizacao), getValidadeMesesExame(exame));
        if (!menorVencimento || vencimento < menorVencimento) {
          menorVencimento = vencimento;
        }
        const dias = differenceInDays(vencimento, hoje);
        if (dias < 0) {
          vencidos.push(exame);
        } else if (dias <= JANELA_ALERTA_DIAS) {
          vencendoAgora.push({ exame, dias });
        }
      });

      proximaData = menorVencimento;
      diasRestantes = menorVencimento ? differenceInDays(menorVencimento, hoje) : null;

      if (vencidos.length > 0) {
        status = 'VENCIDO';
      } else if (vencendoAgora.length > 0) {
        status = 'VENCENDO';
      } else if (emAberto || naoRealizados.length > 0) {
        status = 'EM_ABERTO';
      } else {
        status = 'OK';
      }
    }

    alertas.push({
      funcionario: f,
      exames: examesPeriodicos,
      ultimoExame: ultimo ? ultimo.dataRealizacao : null,
      proximaData,
      diasRestantes,
      status,
      vencidos,
      vencendoAgora,
      naoRealizados,
      emAberto: !!emAberto,
      motorista: isMotorista(f.funcao)
    });
  });

  return alertas;
};

export const getAlertasPendentes = () => {
  return getAlertasExames().filter(a => a.status !== 'OK');
};

export const montarAvisoMotorista = (alerta) => {
  const nome = alerta.funcionario.nome;

  let situacao;
  if (alerta.status === 'SEM_REGISTRO') {
    situacao = 'não temos registro do seu exame periódico realizado';
  } else if (alerta.status === 'VENCIDO') {
    const lista = (alerta.vencidos || []).join(', ');
    situacao = `seu exame periódico está *VENCIDO* desde ${formatarData(alerta.proximaData)}` +
      (lista ? ` (exames: ${lista})` : '');
  } else if (alerta.status === 'VENCENDO') {
    const lista = (alerta.vencendoAgora || []).map(v => `${v.exame} (vence em ${v.dias} dia(s))`).join('; ');
    situacao = `seu exame periódico vence em *${alerta.diasRestantes} dia(s)* (${formatarData(alerta.proximaData)})` +
      (lista ? ` — ${lista}` : '');
  } else {
    const lista = (alerta.naoRealizados || []).join(', ');
    situacao = 'é necessário agendar seu exame periódico' + (lista ? ` (falta: ${lista})` : '');
  }

  return `*AVISO DE EXAME MÉDICO - RH*

Olá, ${nome}! Tudo bem?

Aqui é do Departamento Pessoal. Informamos que ${situacao}.

Favor entrar em contato com o RH para agendar a realização do exame o quanto antes.

Obrigado(a)!`;
};

export const formatarData = (data) => {
  if (!data) return '-';
  if (data instanceof Date) {
    return `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
  }
  const [year, month, day] = data.split('-');
  return `${day}/${month}/${year}`;
};

export const getStatusLabel = (status) => {
  const labels = {
    'VENCIDO': 'VENCIDO',
    'VENCENDO': 'VENCENDO EM ATÉ 30 DIAS',
    'SEM_REGISTRO': 'SEM REGISTRO',
    'EM_ABERTO': 'AGENDAMENTO EM ABERTO',
    'OK': 'EM DIA'
  };
  return labels[status] || status;
};

export const getStatusStyle = (status) => {
  const styles = {
    'VENCIDO': { bg: '#fee2e2', color: '#991b1b' },
    'VENCENDO': { bg: '#ffedd5', color: '#9a3412' },
    'SEM_REGISTRO': { bg: '#fef08a', color: '#854d0e' },
    'EM_ABERTO': { bg: '#dbeafe', color: '#1e40af' },
    'OK': { bg: '#d1fae5', color: '#065f46' }
  };
  return styles[status] || { bg: '#f3f4f6', color: '#374151' };
};

/* ===== Contato do colaborador (pedido de disponibilidade) ===== */
const CONTATOS_KEY = 'contato_exames_rh';

export const getContatos = () => {
  try {
    return JSON.parse(localStorage.getItem(CONTATOS_KEY) || '{}');
  } catch {
    return {};
  }
};

export const getContatoStatus = (funcionarioId) => {
  return getContatos()[funcionarioId] || 'nao_contactado';
};

export const setContatoStatus = (funcionarioId, status) => {
  const contatos = getContatos();
  if (status === 'nao_contactado') {
    delete contatos[funcionarioId];
  } else {
    contatos[funcionarioId] = status;
  }
  salvarDado(CONTATOS_KEY, contatos);
  return contatos;
};

export const getContatoLabel = (status) => {
  const labels = {
    'nao_contactado': 'NÃO CONTACTADO',
    'enviado': 'MENSAGEM ENVIADA',
    'confirmado': 'DIA CONFIRMADO'
  };
  return labels[status] || 'NÃO CONTACTADO';
};

export const getContatoStyle = (status) => {
  const styles = {
    'nao_contactado': { bg: '#f3f4f6', color: '#374151' },
    'enviado': { bg: '#dbeafe', color: '#1e40af' },
    'confirmado': { bg: '#d1fae5', color: '#065f46' }
  };
  return styles[status] || { bg: '#f3f4f6', color: '#374151' };
};

export const TIPOS_EXAME_MENSAGEM = [
  'Periódico',
  'Admissional',
  'Retorno ao trabalho',
  'Mudança de função',
  'Demissional',
  'Exames laboratoriais'
];

export const montarPedidoDisponibilidade = (alerta, tipoExame = 'Periódico') => {
  const nome = alerta.funcionario.nome;
  const tipo = (tipoExame || 'Periódico').toLowerCase();

  if (tipoExame === 'Exames laboratoriais') {
    const lista = (alerta.exames || []).map(e => `🔹 ${e}`).join('\n');
    return `*SOLICITAÇÃO DE EXAMES - RH*

Olá, ${nome}! Tudo bem?

Aqui é do Departamento Pessoal. Solicitamos a realização dos seguintes exames:

${lista || '🔹 Exames periódicos'}

Qual dia estará disponível aqui na empresa para realizá-los?

Favor entrar em contato com o RH para confirmar. Obrigado(a)!`;
  }

  return `*PEDIDO DE DISPONIBILIDADE - RH*

Olá, ${nome}! Tudo bem?

Aqui é do Departamento Pessoal. Você está com o exame médico ${tipo} pendente.

Qual dia estará disponível aqui na empresa para realizá-lo?

Favor entrar em contato com o RH para confirmar. Obrigado(a)!`;
};
