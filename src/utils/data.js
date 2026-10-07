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
