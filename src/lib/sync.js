import { collection, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';

// Coleção no Firestore (plano Spark/gratuito) — um documento por chave de dados
const COLECAO = 'dados_sistema';

export const CHAVES_DADOS = [
  'funcionarios_rh',
  'agendamentos_rh',
  'medicos_rh',
  'config_exames',
  'documentos_rh',
  'contato_exames_rh'
];

/**
 * Salva nos dois lugares: localStorage (rápido, offline, como sempre)
 * e Firestore (para aparecer em qualquer aparelho).
 */
export async function salvarDado(chave, valor) {
  const json = JSON.stringify(valor);
  localStorage.setItem(chave, json);
  try {
    await setDoc(doc(db, COLECAO, chave), {
      valor: json,
      atualizadoEm: new Date().toISOString()
    });
  } catch (erro) {
    console.warn(`Falha ao sincronizar "${chave}" com a nuvem:`, erro);
  }
}

/**
 * Na entrada: baixa os dados da nuvem para o aparelho.
 * Se a nuvem ainda não tem dados mas o aparelho tem, sobe os dados (migração automática).
 * Retorna true se algum dado local foi alterado.
 */
export async function sincronizarNaEntrada() {
  let alterou = false;

  await Promise.all(CHAVES_DADOS.map(async (chave) => {
    try {
      const ref = doc(db, COLECAO, chave);
      const snap = await getDoc(ref);
      const local = localStorage.getItem(chave);

      if (snap.exists()) {
        const remoto = snap.data()?.valor;
        if (typeof remoto === 'string' && remoto !== local) {
          localStorage.setItem(chave, remoto);
          alterou = true;
        }
      } else if (local) {
        await setDoc(ref, { valor: local, atualizadoEm: new Date().toISOString() });
      }
    } catch (erro) {
      console.warn(`Falha ao sincronizar "${chave}":`, erro);
    }
  }));

  return alterou;
}

let pararObservacao = null;

/**
 * Observa a nuvem em tempo real. Quando outro aparelho altera um dado,
 * atualiza o localStorage e chama `aoAtualizar`.
 * Retorna a função para parar de observar.
 */
export function observarDados(aoAtualizar) {
  if (pararObservacao) pararObservacao();

  let primeiroSnapshot = true;

  pararObservacao = onSnapshot(
    collection(db, COLECAO),
    (snapshot) => {
      let mudou = false;

      snapshot.docs.forEach((d) => {
        const chave = d.id;
        if (!CHAVES_DADOS.includes(chave)) return;
        const remoto = d.data()?.valor;
        const local = localStorage.getItem(chave);
        if (typeof remoto === 'string' && remoto !== local) {
          localStorage.setItem(chave, remoto);
          mudou = true;
        }
      });

      // O primeiro snapshot é o carregamento inicial (feito por sincronizarNaEntrada)
      if (primeiroSnapshot) {
        primeiroSnapshot = false;
        return;
      }
      if (mudou && aoAtualizar) aoAtualizar();
    },
    (erro) => {
      console.warn('Falha ao observar a nuvem:', erro);
    }
  );

  return () => {
    if (pararObservacao) {
      pararObservacao();
      pararObservacao = null;
    }
  };
}
