import { addMonths, parseISO } from 'date-fns';
import {
  ETAPAS_EXAME,
  TIPOS_EXAME,
  getEtapaExame,
  getExamesNecessarios,
  getTipoLocal,
  getValidadeMesesExame
} from './data';
import { salvarDado } from '../lib/sync';

export const EMPRESA_PADRAO = {
  empresa: 'L P LIMA TRANSPORTE DE CARGAS E SERVIÇOS',
  cnpj: '04311096000160'
};

export const hojeISO = () => new Date().toISOString().split('T')[0];

export const formatarDataBR = (d) => {
  if (!d) return '';
  const str = String(d).slice(0, 10);
  const parts = str.split('-');
  if (parts.length !== 3) return str;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

export const getTipoIdPorNome = (tipoNome) =>
  TIPOS_EXAME.find(t => t.label === tipoNome)?.id || '';

/**
 * Gera chave única para agrupar registros de um mesmo ciclo de exames.
 * Mantém compatibilidade com registros antigos sem `cicloId`.
 */
export const getChaveProcesso = (reg) => {
  const pessoa = reg.funcionarioId || reg.nome || 'sem-nome';
  const tipo = reg.tipoNome || 'Exame';
  return reg.cicloId ? `${pessoa}__${tipo}__${reg.cicloId}` : `${pessoa}__${tipo}`;
};

/**
 * Agrupa registros de `agendamentos_rh` em Processos Unificados (por Colaborador + Tipo + Ciclo)
 * e calcula as 3 etapas flexíveis:
 *   1. Laboratoriais -> 2. Audiometria e Outros -> 3. Clínico (Médico)
 */
export function agruparProcessos(agendamentos, funcionarios = []) {
  const mapa = {};

  agendamentos.forEach((a) => {
    const chave = getChaveProcesso(a);
    if (!mapa[chave]) {
      const func = funcionarios.find(
        (f) => String(f.id) === String(a.funcionarioId) || (f.nome && f.nome === a.nome)
      );
      mapa[chave] = {
        chave,
        cicloId: a.cicloId || null,
        funcionarioId: a.funcionarioId || (func ? String(func.id) : ''),
        nome: a.nome || (func ? func.nome : ''),
        cpf: a.cpf || (func ? func.cpf : ''),
        nascimento: a.nascimento || (func ? func.nascimento : ''),
        funcao: a.funcao || (func ? func.funcao : ''),
        tipoNome: a.tipoNome || 'Periódico',
        tipoId: getTipoIdPorNome(a.tipoNome || 'Periódico'),
        registros: [],
        todosExames: [],
        todosConcluidos: [],
        todosDispensados: [],
        todasDatas: {},
        agendadosPorExame: {},
        ultimaAtualizacao: a.atualizadoEm || a.dataCriacao || a.data || ''
      };
    }
    mapa[chave].registros.push(a);
    const att = a.atualizadoEm || a.dataCriacao || a.data || '';
    if (att > mapa[chave].ultimaAtualizacao) {
      mapa[chave].ultimaAtualizacao = att;
    }
  });

  const hoje = new Date();

  Object.values(mapa).forEach((proc) => {
    const examesSet = new Set();
    const concluidosSet = new Set();
    const dispensadosSet = new Set();
    const datas = {};
    const agendadosPorExame = {};

    // Inclui todos os exames configurados para a função + tipo (se houver) + exames salvos nos registros
    const necessariosRegra = getExamesNecessarios(proc.funcao, proc.tipoId);
    necessariosRegra.forEach((e) => examesSet.add(e));

    proc.registros.forEach((a) => {
      (a.exames || []).forEach((e) => examesSet.add(e));

      // Concluídos explícitos ou implícitos (registro Finalizado antigo)
      const integrais = a.status === 'Finalizado' && (a.examesConcluidos || []).length === 0;
      const listaConcluidos = integrais ? (a.exames || []) : (a.examesConcluidos || []);

      listaConcluidos.forEach((e) => {
        concluidosSet.add(e);
        const dt = (a.examesConcluidosDatas || {})[e] || a.dataRealizacao || a.data;
        if (dt && (!datas[e] || dt > datas[e])) {
          datas[e] = dt;
        }
      });

      (a.examesDispensados || []).forEach((e) => dispensadosSet.add(e));

      // Agendamento marcado para exames ainda não concluídos
      if (a.status !== 'Finalizado' && (a.data || a.medicoNome)) {
        (a.exames || []).forEach((e) => {
          if (!concluidosSet.has(e)) {
            agendadosPorExame[e] = {
              registroId: a.id,
              medicoId: a.medicoId,
              medicoNome: a.medicoNome,
              medicoTipo: a.medicoTipo,
              data: a.data,
              hora: a.hora
            };
          }
        });
      }
    });

    // Concluído prevalece sobre dispensado
    concluidosSet.forEach((e) => dispensadosSet.delete(e));

    // Garante que exames feitos fora deste ciclo (mas ainda válidos) também apareçam se estiverem no mesmo processo?
    // Não misturar com outros ciclos antigos a menos que seja o mesmo grupo.

    proc.todosExames = [...examesSet];
    proc.todosConcluidos = [...concluidosSet];
    proc.todosDispensados = [...dispensadosSet];
    proc.todasDatas = datas;
    proc.agendadosPorExame = agendadosPorExame;

    // Monta as 3 etapas na ordem desejada
    proc.etapas = ETAPAS_EXAME.map((etapaDef) => {
      const examesDaEtapa = proc.todosExames.filter((e) => getEtapaExame(e) === etapaDef.id);
      const itens = examesDaEtapa.map((exame) => {
        const concluido = concluidosSet.has(exame);
        const dispensado = !concluido && dispensadosSet.has(exame);
        const agendamento = !concluido && !dispensado ? agendadosPorExame[exame] || null : null;
        const dataReal = datas[exame] || null;

        let vencido = false;
        if (concluido && dataReal) {
          try {
            const venc = addMonths(parseISO(dataReal), getValidadeMesesExame(exame));
            vencido = venc < hoje;
          } catch {
            vencido = false;
          }
        }

        const estado = concluido
          ? 'concluido'
          : dispensado
            ? 'dispensado'
            : agendamento && agendamento.data
              ? 'agendado'
              : 'pendente';

        return {
          nome: exame,
          estado,
          dataReal,
          vencido,
          agendamento
        };
      });

      const concluidosCount = itens.filter((i) => i.estado === 'concluido').length;
      const dispensadosCount = itens.filter((i) => i.estado === 'dispensado').length;
      const agendadosCount = itens.filter((i) => i.estado === 'agendado').length;
      const pendentesCount = itens.filter((i) => i.estado === 'pendente').length;
      const faltando = itens.filter((i) => i.estado === 'pendente' || i.estado === 'agendado').map((i) => i.nome);

      let statusEtapa = 'vazia';
      if (itens.length > 0) {
        if (faltando.length === 0) {
          statusEtapa = dispensadosCount === itens.length ? 'dispensada' : 'concluida';
        } else if (agendadosCount > 0 && concluidosCount === 0) {
          statusEtapa = 'agendada';
        } else if (concluidosCount > 0 || agendadosCount > 0) {
          statusEtapa = 'parcial';
        } else {
          statusEtapa = 'pendente';
        }
      }

      // Registros de agendamento associados a essa etapa (para mostrar horário/local)
      const registrosEtapa = proc.registros.filter((r) => {
        if (r.etapa === etapaDef.id) return true;
        return (r.exames || []).some((e) => getEtapaExame(e) === etapaDef.id);
      });

      const proximoAgendamento = registrosEtapa
        .filter((r) => r.status !== 'Finalizado' && (r.data || r.medicoNome))
        .sort((a, b) => ((a.data || '') < (b.data || '') ? -1 : 1))[0] || null;

      return {
        ...etapaDef,
        itens,
        concluidosCount,
        dispensadosCount,
        agendadosCount,
        pendentesCount,
        faltando,
        statusEtapa,
        proximoAgendamento
      };
    });

    // Calcula resumo geral do processo
    const ativos = proc.todosExames.filter((e) => !dispensadosSet.has(e));
    const concluidosAtivos = ativos.filter((e) => concluidosSet.has(e));
    const pendentesGeral = ativos.filter((e) => !concluidosSet.has(e));
    const temAgendado = pendentesGeral.some((e) => agendadosPorExame[e]?.data);

    proc.totalAtivos = ativos.length;
    proc.totalConcluidos = concluidosAtivos.length;
    proc.totalDispensados = dispensadosSet.size;
    proc.pendentesGeral = pendentesGeral;

    if (proc.todosExames.length > 0 && pendentesGeral.length === 0) {
      proc.statusGeral = 'Finalizado';
    } else if (concluidosAtivos.length > 0 || dispensadosSet.size > 0) {
      proc.statusGeral = 'Em Andamento';
    } else if (temAgendado || proc.registros.some((r) => r.status === 'Agendado')) {
      proc.statusGeral = 'Agendado';
    } else {
      proc.statusGeral = 'Pendente';
    }

    // Texto simples e direto: o que já fez e o que ainda falta
    const etapasFeitas = proc.etapas.filter((et) => et.itens.length > 0 && et.statusEtapa === 'concluida').map((et) => et.curto);
    const etapasFaltando = proc.etapas.filter((et) => et.itens.length > 0 && et.faltando.length > 0).map((et) => et.curto);
    const etapasDispensadas = proc.etapas.filter((et) => et.itens.length > 0 && et.statusEtapa === 'dispensada').map((et) => et.curto);

    proc.resumoFeito = etapasFeitas;
    proc.resumoFalta = etapasFaltando;
    proc.resumoDispensado = etapasDispensadas;
  });

  // Mais recentes primeiro, com não-finalizados antes dos finalizados
  return Object.values(mapa).sort((a, b) => {
    const af = a.statusGeral === 'Finalizado' ? 1 : 0;
    const bf = b.statusGeral === 'Finalizado' ? 1 : 0;
    if (af !== bf) return af - bf;
    return (b.ultimaAtualizacao || '').localeCompare(a.ultimaAtualizacao || '');
  });
}

/**
 * Garante que o processo tenha pelo menos 1 registro em `agendamentos_rh`
 * onde possamos persistir conclusões/dispensas sem perder compatibilidade.
 */
function garantirRegistroBase(agendamentos, proc) {
  const ids = proc.registros.map((r) => r.id);
  const existente = agendamentos.find((a) => ids.includes(a.id));
  if (existente) return { lista: [...agendamentos], alvoId: existente.id };

  const novo = {
    id: Date.now(),
    cicloId: proc.cicloId || undefined,
    funcionarioId: proc.funcionarioId,
    nome: proc.nome,
    cpf: proc.cpf,
    nascimento: proc.nascimento,
    funcao: proc.funcao,
    tipoNome: proc.tipoNome,
    exames: [...proc.todosExames],
    examesConcluidos: [],
    examesConcluidosDatas: {},
    examesDispensados: [],
    medicoId: '',
    medicoNome: '',
    medicoTipo: '',
    data: '',
    hora: '',
    status: 'Pendente',
    dataCriacao: new Date().toISOString(),
    atualizadoEm: new Date().toISOString()
  };
  return { lista: [...agendamentos, novo], alvoId: novo.id };
}

/**
 * Recalcula o status de um registro individual após alterações em exames concluídos/dispensados.
 */
function recalcularStatusRegistro(reg) {
  const exames = reg.exames || [];
  const concluidos = reg.examesConcluidos || [];
  const dispensados = reg.examesDispensados || [];
  const resolvidos = new Set([...concluidos, ...dispensados]);

  if (exames.length > 0 && exames.every((e) => resolvidos.has(e))) {
    return 'Finalizado';
  }
  if (concluidos.length > 0 || dispensados.length > 0) {
    return 'Em Andamento';
  }
  if (reg.data && reg.medicoNome) {
    return 'Agendado';
  }
  return 'Pendente';
}

/**
 * Inicia um processo na agenda para um colaborador + tipo (ou retorna chave existente se em aberto).
 */
export function criarOuAbrirProcesso(agendamentos, { funcionarioId, nome, cpf, nascimento, funcao, tipoId, forcarNovoCiclo = false }) {
  const tipoNome = TIPOS_EXAME.find((t) => t.id === tipoId)?.label || 'Periódico';
  const exames = getExamesNecessarios(funcao, tipoId);

  const existentes = agendamentos.filter(
    (a) =>
      (funcionarioId ? String(a.funcionarioId) === String(funcionarioId) : a.nome === nome) &&
      a.tipoNome === tipoNome
  );

  const aberto = existentes.find((a) => a.status !== 'Finalizado');
  if (aberto && !forcarNovoCiclo) {
    return { updated: agendamentos, chave: getChaveProcesso(aberto), criado: false };
  }

  // Se todos anteriores estavam Finalizados ou é novo ciclo, cria um novo cicloId se já existiam registros
  const cicloId = existentes.length > 0 ? `c${Date.now()}` : undefined;
  const novo = {
    id: Date.now(),
    ...(cicloId ? { cicloId } : {}),
    funcionarioId: funcionarioId || '',
    nome,
    cpf: cpf || '',
    nascimento: nascimento || '',
    funcao,
    tipoNome,
    exames,
    examesConcluidos: [],
    examesConcluidosDatas: {},
    examesDispensados: [],
    medicoId: '',
    medicoNome: '',
    medicoTipo: '',
    data: '',
    hora: '',
    status: 'Pendente',
    dataCriacao: new Date().toISOString(),
    atualizadoEm: new Date().toISOString()
  };

  const updated = [...agendamentos, novo];
  salvarDado('agendamentos_rh', updated);
  return { updated, chave: getChaveProcesso(novo), criado: true };
}

/**
 * Marca ou desmarca um exame como concluído dentro de um processo.
 */
export function atualizarExamesProcesso(agendamentos, proc, { concluir = [], reabrir = [], dispensar = [], restaurar = [], dataReal = hojeISO() }) {
  const { lista, alvoId } = garantirRegistroBase(agendamentos, proc);
  const idsProcesso = new Set([...proc.registros.map((r) => r.id), alvoId]);

  let jaAdicionadoEmAlgumRegistro = false;

  const updated = lista.map((ag) => {
    if (!idsProcesso.has(ag.id)) return ag;

    const integrais = ag.status === 'Finalizado' && (ag.examesConcluidos || []).length === 0;
    let exames = [...(ag.exames || [])];
    let concluidos = new Set(integrais ? exames : (ag.examesConcluidos || []));
    let dispensados = new Set(ag.examesDispensados || []);
    const datas = { ...(ag.examesConcluidosDatas || {}) };

    // Garante que todos os exames alvo estejam registrados pelo menos no registro principal
    const ehAlvoPrincipal = ag.id === alvoId || (!jaAdicionadoEmAlgumRegistro && proc.registros.length > 0 && ag.id === proc.registros[0].id);

    concluir.forEach((ex) => {
      if (exames.includes(ex) || ehAlvoPrincipal) {
        if (!exames.includes(ex)) exames.push(ex);
        concluidos.add(ex);
        dispensados.delete(ex);
        datas[ex] = dataReal;
      }
    });

    reabrir.forEach((ex) => {
      concluidos.delete(ex);
      delete datas[ex];
    });

    dispensar.forEach((ex) => {
      if (exames.includes(ex) || ehAlvoPrincipal) {
        if (!exames.includes(ex)) exames.push(ex);
        dispensados.add(ex);
        concluidos.delete(ex);
        delete datas[ex];
      }
    });

    restaurar.forEach((ex) => {
      dispensados.delete(ex);
    });

    if (ehAlvoPrincipal) jaAdicionadoEmAlgumRegistro = true;

    const novoReg = {
      ...ag,
      exames,
      examesConcluidos: [...concluidos],
      examesConcluidosDatas: datas,
      examesDispensados: [...dispensados],
      atualizadoEm: new Date().toISOString()
    };

    const novoStatus = recalcularStatusRegistro(novoReg);
    if (novoStatus === 'Finalizado' && !novoReg.dataRealizacao) {
      novoReg.dataRealizacao = dataReal;
    }
    novoReg.status = novoStatus;
    return novoReg;
  });

  salvarDado('agendamentos_rh', updated);
  return updated;
}

/**
 * Salva um agendamento de etapa (ou exames selecionados) para um processo.
 */
export function salvarAgendamentoProcesso(agendamentos, proc, { medico, exames, data, hora, etapaId }) {
  const agora = new Date().toISOString();
  const idsProcesso = proc.registros.map((r) => r.id);

  // Procura registro em aberto do mesmo processo e mesmo local/etapa para atualizar sem duplicar
  const idxAberto = agendamentos.findIndex(
    (a) =>
      idsProcesso.includes(a.id) &&
      a.status !== 'Finalizado' &&
      (
        (medico && String(a.medicoId || '') === String(medico.id)) ||
        (etapaId && a.etapa === etapaId) ||
        (!a.medicoId && !a.data)
      )
  );

  const concluidosSet = new Set(proc.todosConcluidos);
  const dispensadosSet = new Set(proc.todosDispensados);

  const examesFinal = [...new Set(exames)];
  const concluidosPreservados = examesFinal.filter((e) => concluidosSet.has(e));
  const dispensadosPreservados = examesFinal.filter((e) => dispensadosSet.has(e));
  const datasPreservadas = {};
  concluidosPreservados.forEach((e) => {
    if (proc.todasDatas[e]) datasPreservadas[e] = proc.todasDatas[e];
  });

  const baseDados = {
    ...(proc.cicloId ? { cicloId: proc.cicloId } : {}),
    funcionarioId: proc.funcionarioId,
    nome: proc.nome,
    cpf: proc.cpf,
    nascimento: proc.nascimento,
    funcao: proc.funcao,
    tipoNome: proc.tipoNome,
    etapa: etapaId || undefined,
    exames: examesFinal,
    examesConcluidos: concluidosPreservados,
    examesConcluidosDatas: datasPreservadas,
    examesDispensados: dispensadosPreservados,
    medicoId: medico ? medico.id : '',
    medicoNome: medico ? medico.nome : '',
    medicoTipo: medico ? medico.tipo || 'medico' : '',
    data: data || '',
    hora: hora || '',
    atualizadoEm: agora
  };

  baseDados.status = recalcularStatusRegistro(baseDados);

  let updated;
  if (idxAberto >= 0) {
    updated = agendamentos.map((a, i) => (i === idxAberto ? { ...a, ...baseDados } : a));
  } else {
    updated = [
      ...agendamentos,
      {
        id: Date.now(),
        dataCriacao: agora,
        ...baseDados
      }
    ];
  }

  salvarDado('agendamentos_rh', updated);
  return updated;
}

export function excluirProcessoCompleto(agendamentos, proc) {
  const ids = new Set(proc.registros.map((r) => r.id));
  const updated = agendamentos.filter((a) => !ids.has(a.id));
  salvarDado('agendamentos_rh', updated);
  return updated;
}

export function montarMsgSolicitacao({ empresa, cnpj, cpf, nome, nascimento, funcao, tipoNome, dataDesejada }) {
  return `*Solicitação de Agendamento*
Empresa: ${empresa || EMPRESA_PADRAO.empresa}
CNPJ: ${cnpj || EMPRESA_PADRAO.cnpj}
CPF: ${cpf || ''}
Nome: ${nome || ''}
Nascimento: ${formatarDataBR(nascimento)}
Função: ${funcao || ''}
Tipo: ${tipoNome || ''}
Data desejada: ${formatarDataBR(dataDesejada)}`;
}

export function montarMsgAgendamento({ nome, tipoNome, medico, data, hora, exames }) {
  const tipoLocal = getTipoLocal(medico?.tipo);
  const tituloLocal =
    medico?.tipo === 'laboratorio'
      ? 'LABORATORIAL'
      : medico?.tipo === 'clinica'
        ? 'DE EXAMES'
        : 'MÉDICO';

  return `*AGENDAMENTO ${tituloLocal}*
Colaborador: *${(nome || '').toUpperCase()}*
Tipo: ${(tipoNome || '').toLowerCase()}
Local: ${tipoLocal.label} - ${medico?.local || medico?.nome || ''}
Data/Hora: ${formatarDataBR(data)}${hora ? ` às ${hora}` : ''}
Endereço: ${medico?.endereco || ''}

*Exames Agendados:*
${(exames || []).map((e) => `🔹 ${e}`).join('\n')}

Localização Maps: ${medico?.maps || ''}
*Favor levar documento com foto*${medico?.tipo === 'medico' ? ' e cartão vacina.' : '.'}`;
}
