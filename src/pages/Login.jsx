import React, { useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { LogIn, Mail, Lock, AlertCircle, CheckCircle, KeyRound } from 'lucide-react';

const traduzirErro = (codigo) => {
  const erros = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/user-disabled': 'Esta conta foi desativada.',
    'auth/user-not-found': 'E-mail não encontrado.',
    'auth/wrong-password': 'Senha incorreta.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
    'auth/network-request-failed': 'Falha de conexão. Verifique sua internet.',
    'auth/missing-password': 'Informe a senha.'
  };
  return erros[codigo] || 'Não foi possível entrar. Tente novamente.';
};

function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [modo, setModo] = useState('login');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(false);

  const handleEntrar = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), senha);
    } catch (err) {
      setErro(traduzirErro(err.code));
    } finally {
      setCarregando(false);
    }
  };

  const handleRecuperar = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    if (!email.trim()) {
      setErro('Informe o e-mail para recuperar a senha.');
      return;
    }
    setCarregando(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSucesso('E-mail de recuperação enviado! Verifique sua caixa de entrada e o spam.');
    } catch (err) {
      setErro(traduzirErro(err.code));
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #1d4ed8 100%)',
      padding: '1.5rem'
    }}>
      <div className="fade-in" style={{ width: '100%', maxWidth: '410px' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <img src="/logo.png" alt="Translima" style={{
            width: '175px', maxWidth: '80%', backgroundColor: 'white',
            padding: '14px', borderRadius: '14px', marginBottom: '1rem',
            boxShadow: '0 10px 25px rgba(0,0,0,0.25)'
          }} />
          <h1 style={{ color: '#ffffff', fontSize: '1.45rem', fontWeight: 800 }}>RH Translima</h1>
          <p style={{ color: '#cbd5e1', fontSize: '0.88rem', marginTop: '0.3rem' }}>
            {modo === 'login' ? 'Acesse sua conta para gerenciar agendas e exames' : 'Enviaremos um link para redefinir sua senha'}
          </p>
        </div>

        <form onSubmit={modo === 'login' ? handleEntrar : handleRecuperar}
          style={{ background: '#ffffff', borderRadius: '18px', padding: '1.85rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)' }}>

          <div className="form-group">
            <label className="form-label" htmlFor="email">E-mail</label>
            <div style={{ position: 'relative' }}>
              <Mail size={17} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input id="email" type="email" className="form-control" style={{ paddingLeft: '40px' }}
                placeholder="seu@email.com" value={email}
                onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
          </div>

          {modo === 'login' && (
            <div className="form-group">
              <label className="form-label" htmlFor="senha">Senha</label>
              <div style={{ position: 'relative' }}>
                <Lock size={17} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input id="senha" type="password" className="form-control" style={{ paddingLeft: '40px' }}
                  placeholder="••••••••" value={senha}
                  onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
              </div>
            </div>
          )}

          {erro && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', background: '#fef2f2', border: '1px solid #fecaca', color: 'var(--danger)', borderRadius: '10px', padding: '0.75rem 0.9rem', fontSize: '0.85rem', marginBottom: '1.1rem' }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{erro}</span>
            </div>
          )}

          {sucesso && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', background: '#ecfdf5', border: '1px solid #a7f3d0', color: 'var(--success-hover)', borderRadius: '10px', padding: '0.75rem 0.9rem', fontSize: '0.85rem', marginBottom: '1.1rem' }}>
              <CheckCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{sucesso}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={carregando}>
            {carregando ? 'Aguarde...' : modo === 'login'
              ? <><LogIn size={17} /> Entrar</>
              : <><Mail size={17} /> Enviar link de recuperação</>}
          </button>

          <div style={{ marginTop: '1.1rem', textAlign: 'center' }}>
            {modo === 'login' ? (
              <button type="button" onClick={() => { setModo('recuperar'); setErro(''); setSucesso(''); }}
                style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.86rem', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}>
                <KeyRound size={14} /> Esqueci minha senha
              </button>
            ) : (
              <button type="button" onClick={() => { setModo('login'); setErro(''); setSucesso(''); }}
                style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.86rem', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>
                Voltar para o login
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default Login;
