import { getFirestoreApi } from './firebase';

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

// Tempo máximo que esperamos a nuvem responder antes de seguir offline
const TIMEOUT_MS = 8000;

const comTimeout = (promise, ms = TIMEOUT_MS) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('timeout: nuvem não respondeu')), ms)
    )
  ]);

/* ===== Status visível da conexão com a nuvem ===== */
let ouvinteStatus = null;

/**
 * Observa o estado da nuvem: 'conectando' | 'ok' | 'erro'.
 * Retorna a função para parar de observar.
 */
export function observarStatusNuvem(aoMudar) {
  ouvinteStatus = aoMudar;
  return () => {
    if (ouvinteStatus === aoMudar) ouvinteStatus = null;
  };
}

const mudarStatus = (status) => {
  if (ouvinteStatus) {
    try { ouvinteStatus(status); } catch { /* ignora */ }
  }
};

/**
 * Salva nos dois lugares: localStorage (rápido, offline, como sempre)
 * e Firestore (para aparecer em qualquer aparelho).
 */
export async function salvarDado(chave, valor) {
  const json = JSON.stringify(valor);
  localStorage.setItem(chave, json);
  try {
    const { db, doc, setDoc } = await getFirestoreApi();
    await comTimeout(setDoc(doc(db, COLECAO, chave), {
      valor: json,
      atualizadoEm: new Date().toISOString()
    }));
    mudarStatus('ok');
    return true;
  } catch (erro) {
    mudarStatus('erro');
    console.warn(`Falha ao sincronizar "${chave}" com a nuvem:`, erro);
    return false;
  }
}

/**
 * Na entrada: baixa os dados da nuvem para o aparelho.
 * Se a nuvem ainda não tem dados mas o aparelho tem, sobe os dados (migração automática).
 * Nunca trava: após o timeout segue com os dados locais.
 */
export async function sincronizarNaEntrada() {
  let alterou = false;
  let sucessos = 0;
  let falhas = 0;

  const { db, doc, getDoc, setDoc } = await getFirestoreApi();

  await Promise.all(CHAVES_DADOS.map(async (chave) => {
    try {
      const ref = doc(db, COLECAO, chave);
      const snap = await comTimeout(getDoc(ref));
      const local = localStorage.getItem(chave);

      if (snap.exists()) {
        const remoto = snap.data()?.valor;
        if (typeof remoto === 'string' && remoto !== local) {
          localStorage.setItem(chave, remoto);
          alterou = true;
        }
      } else if (local) {
        await comTimeout(setDoc(ref, { valor: local, atualizadoEm: new Date().toISOString() }));
      }
      sucessos++;
    } catch (erro) {
      falhas++;
      console.warn(`Falha ao sincronizar "${chave}":`, erro);
    }
  }));

  mudarStatus(falhas > 0 && sucessos === 0 ? 'erro' : 'ok');
  return alterou;
}

let pararObservacao = null;

/**
 * Observa a nuvem em tempo real. Quando outro aparelho altera um dado,
 * atualiza o localStorage e chama `aoAtualizar`.
 * Retorna a função para parar de observar.
 */
export async function observarDados(aoAtualizar) {
  if (pararObservacao) pararObservacao();

  let primeiroSnapshot = true;
  let { db, collection, onSnapshot } = await getFirestoreApi();

  try {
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
          mudarStatus('ok');
          return;
        }
        if (mudou && aoAtualizar) aoAtualizar();
      },
      (erro) => {
        mudarStatus('erro');
        console.warn('Falha ao observar a nuvem:', erro);
      }
    );
  } catch (erro) {
    console.warn('Falha ao iniciar observação da nuvem:', erro);
    return () => {};
  }

  return () => {
    if (pararObservacao) {
      pararObservacao();
      pararObservacao = null;
    }
  };
}
