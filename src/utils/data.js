export const FUNCOES = [
  "MOTORISTA 2",
  "MOTORISTA 3",
  "MOTORISTA 4",
  "Assistente Administrativo",
  "Assistente Financeiro",
  "Auxiliar Financeiro",
  "Auxiliar de Escritório",
  "Auxiliar de Logística",
  "Conferente de Mercadoria"
];

export const TIPOS_EXAME = [
  { id: "Adm", label: "Admissional" },
  { id: "Dem", label: "Demissional" },
  { id: "Per", label: "Periódico" },
  { id: "Rett", label: "Retorno ao Trabalho" },
  { id: "Mud", label: "Mudança de Função" }
];

/* Tipos de local onde os exames são realizados */
export const TIPOS_LOCAL = [
  {
    id: 'medico',
    label: 'Médico',
    descricao: 'Consulta clínica, avaliação clínica ocupacional, acuidade visual',
    cor: '#dbeafe',
    texto: '#1e40af'
  },
  {
    id: 'clinica',
    label: 'Clínica',
    descricao: 'Fonoaudiologia (audiometria), exames de imagem (RX, ecografia) e outros exames específicos',
    cor: '#f3e8ff',
    texto: '#6b21a8'
  },
  {
    id: 'laboratorio',
    label: 'Laboratório',
    descricao: 'Exames de sangue, urina, fezes, toxicológico e demais exames laboratoriais',
    cor: '#dcfce7',
    texto: '#166534'
  }
];

export const getTipoLocal = (id) =>
  TIPOS_LOCAL.find(t => t.id === id) || TIPOS_LOCAL[0];

/* Validade de cada exame para uso (meses):
   - Laboratório (sangue, urina etc.): 3 meses
   - Toxicológico: 12 meses (1 ano)
   - Demais (médico, clínica, audiometria...): 12 meses */
const EXAMES_LABORATORIO = [
  'hemograma', 'glicose', 'glicemia', 'urina', 'fezes', 'copro', 'colesterol',
  'triglic', 'ureia', 'creatini', 'tgo', 'tgp', 'ferritina', 'hemoglobina',
  'hematocrito', 'plaqueta', 'ferro', 'vitamina', 'albumina', 'bilirrubina',
  'urato', 'ácido úrico', 'acido urico', 'protein', 'soro', 'eletroforese'
];

export const getValidadeMesesExame = (exame) => {
  const e = (exame || '').toLowerCase();
  if (e.includes('toxicol')) return 12;
  if (EXAMES_LABORATORIO.some(p => e.includes(p))) return 3;
  return 12;
};

export const isExameLaboratorio = (exame) => {
  const e = (exame || '').toLowerCase();
  if (e.includes('toxicol')) return false;
  return EXAMES_LABORATORIO.some(p => e.includes(p));
};

/* Ordem recomendada das 3 etapas do processo de exames (flexível: pode ser feita em qualquer ordem) */
export const ETAPAS_EXAME = [
  {
    id: 'laboratorio',
    ordem: 1,
    titulo: '1. Laboratoriais',
    subtitulo: 'Sangue, urina, fezes e toxicológico',
    curto: 'Laboratoriais',
    cor: '#059669',
    bg: '#ecfdf5',
    borda: '#a7f3d0'
  },
  {
    id: 'clinica',
    ordem: 2,
    titulo: '2. Audiometria e Outros',
    subtitulo: 'Audiometria, ECG, imagem e complementares',
    curto: 'Audiometria / Outros',
    cor: '#7c3aed',
    bg: '#f5f3ff',
    borda: '#ddd6fe'
  },
  {
    id: 'medico',
    ordem: 3,
    titulo: '3. Clínico (Médico)',
    subtitulo: 'Avaliação clínica ocupacional e acuidade visual',
    curto: 'Clínico',
    cor: '#2563eb',
    bg: '#eff6ff',
    borda: '#bfdbfe'
  }
];

const PALAVRAS_MEDICO = [
  'avaliação clínica', 'avaliacao clinica', 'clínico', 'clinico',
  'acuidade', 'aso', 'médic', 'medic', 'anamnese', 'psicossoc', 'psicol'
];
const PALAVRAS_LAB_EXTRA = ['toxicol', 'sangue', 'vhs', 'tsh', 'psa', 'beta', 'lipid', 'gama'];

export const getEtapaExame = (exame) => {
  const e = (exame || '').toLowerCase();
  if (PALAVRAS_MEDICO.some(p => e.includes(p))) return 'medico';
  if (PALAVRAS_LAB_EXTRA.some(p => e.includes(p)) || EXAMES_LABORATORIO.some(p => e.includes(p))) {
    return 'laboratorio';
  }
  return 'clinica';
};

export const CHECKLIST_DOCUMENTOS = [
  "CPF",
  "Foto 3X4",
  "Título de Eleitor",
  "Cópia da Carteira de Trabalho (página da foto e página dos dados pessoais)",
  "Certificado de Alistamento Militar (para homens)",
  "Cópia do cartão do PIS/PASEP/Inscrição INSS",
  "Carteira de Identidade",
  "Carteira de Habilitação",
  "Comprovante de Residência",
  "Cópia do CPF, Identidade e Certidão de Nascimento dos dependentes",
  "Carteira de Vacinação e Comprovante de Frequência escolar dos dependentes (até 14 anos)",
  "E-mail",
  "Telefone"
];

export const getExamesNecessarios = (funcao, tipoExameId) => {
  if (!funcao || !tipoExameId) return [];

  // Puxar as regras do localStorage ou usar padrão
  const saved = localStorage.getItem('config_exames');
  let configRules = null;
  
  if (saved) {
    configRules = JSON.parse(saved);
  } else {
    // Default fallback (criado no primeiro acesso ao ConfigExames)
    configRules = {};
  }

  // Se a regra específica da função existir, usa ela
  if (configRules[funcao]) {
    const exames = [];
    for (const [exame, tipos] of Object.entries(configRules[funcao])) {
      if (tipos.includes(tipoExameId)) {
        exames.push(exame);
      }
    }
    // Avaliação clinica é padrão e obrigatório na maioria dos casos, mas se o usuário deletou na config, a config manda.
    // Vamos garantir que retorne a lista exata da config.
    return exames;
  }

  // Fallback legad (caso a pessoa ainda não tenha salvo a config)
  const isMotorista = funcao.toUpperCase().includes("MOTORISTA");
  let exames = ["Avaliação Clínica Ocupacional"];

  if (isMotorista) {
    const regrasMotorista = {
      "Audiometria Tonal Ocupacional": ["Adm", "Dem", "Per", "Rett", "Mud"],
      "ECG convencional": ["Adm", "Per", "Rett", "Mud"],
      "Glicose": ["Adm", "Per", "Mud"],
      "Hemograma": ["Adm", "Dem", "Per", "Rett", "Mud"],
      "Acuidade Visual": ["Adm", "Per", "Rett", "Mud"],
      "Toxicológico": ["Adm", "Dem", "Per"]
    };

    for (const [exame, tiposValidos] of Object.entries(regrasMotorista)) {
      if (tiposValidos.includes(tipoExameId)) {
        exames.push(exame);
      }
    }
  } else {
    exames.push("Hemograma");
  }

  return exames;
};
