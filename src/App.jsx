import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Routes, Route, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Calendar,
  Users,
  FileText,
  UserCheck,
  Activity,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
  Search
} from 'lucide-react';
import Login from './pages/Login';
import { useAuth } from './lib/useAuth.js';
import { getAlertasPendentes } from './utils/alertas.js';
import { sincronizarNaEntrada, observarDados, observarStatusNuvem } from './lib/sync.js';

const Agendamento = lazy(() => import('./pages/Agendamento'));
const Medicos = lazy(() => import('./pages/Medicos'));
const Documentos = lazy(() => import('./pages/Documentos'));
const Controle = lazy(() => import('./pages/Controle'));
const Funcionarios = lazy(() => import('./pages/Funcionarios'));
const ConfigExames = lazy(() => import('./pages/ConfigExames'));
const Alertas = lazy(() => import('./pages/Alertas'));

function App() {
  const navigate = useNavigate();
  const { usuario, carregando, sair } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);
  const [menuAberto, setMenuAberto] = useState(false);
  const [totalPendentes, setTotalPendentes] = useState(0);
  const [statusNuvem, setStatusNuvem] = useState('conectando');
  const [versaoDados, setVersaoDados] = useState(0);
  const [cliquesLogo, setCliquesLogo] = useState(0);
  const [mostrarEasterEgg, setMostrarEasterEgg] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!usuario) return;
    let ativo = true;
    let pararObservacao = null;

    (async () => {
      try {
        await sincronizarNaEntrada();
      } catch (erro) {
        console.warn('Sincronização inicial falhou (app segue offline):', erro);
      }
      if (!ativo) return;
      setVersaoDados(v => v + 1);
      try {
        pararObservacao = await observarDados(() => setVersaoDados(v => v + 1));
      } catch (erro) {
        console.warn('Falha ao observar a nuvem:', erro);
      }
    })();

    return () => {
      ativo = false;
      if (pararObservacao) pararObservacao();
    };
  }, [usuario]);

  useEffect(() => {
    if (!usuario) return;

    const TEMPO_INATIVIDADE_MS = 40 * 60 * 1000;
    let temporizador = null;

    const reiniciar = () => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = setTimeout(() => sair(), TEMPO_INATIVIDADE_MS);
    };

    const eventos = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    eventos.forEach(e => window.addEventListener(e, reiniciar, { passive: true }));
    reiniciar();

    return () => {
      if (temporizador) clearTimeout(temporizador);
      eventos.forEach(e => window.removeEventListener(e, reiniciar));
    };
  }, [usuario, sair]);

  useEffect(() => {
    if (!usuario) return;
    return observarStatusNuvem(setStatusNuvem);
  }, [usuario]);

  useEffect(() => {
    if (usuario) {
      try {
        setTotalPendentes(getAlertasPendentes().length);
      } catch {
        setTotalPendentes(0);
      }
    }
  }, [usuario, location, versaoDados]);

  useEffect(() => {
    if (searchTerm.trim().length > 1) {
      const savedFuncs = localStorage.getItem('funcionarios_rh');
      const funcs = savedFuncs ? JSON.parse(savedFuncs) : [];
      const termo = searchTerm.toLowerCase();
      const filtered = funcs.filter(f =>
        (f.nome || '').toLowerCase().includes(termo) ||
        (f.cpf || '').includes(searchTerm) ||
        (f.funcao || '').toLowerCase().includes(termo)
      );
      setResults(filtered);
    } else {
      setResults([]);
    }
  }, [searchTerm]);

  const goToAgenda = (funcionario) => {
    setSearchTerm('');
    setMenuAberto(false);
    navigate('/', { state: { funcionarioId: funcionario.id } });
  };

  const goToFuncionario = (funcionario) => {
    setSearchTerm('');
    setMenuAberto(false);
    navigate('/funcionarios', { state: { editarId: funcionario.id } });
  };

  const fecharMenu = () => setMenuAberto(false);

  if (carregando) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-app)', color: 'var(--text-muted)', fontWeight: 600 }}>
        Carregando sistema...
      </div>
    );
  }

  if (!usuario) {
    return <Login />;
  }

  const cloudInfo = statusNuvem === 'ok'
    ? { cor: '#10b981', texto: 'Nuvem sincronizada' }
    : statusNuvem === 'erro'
      ? { cor: '#ef4444', texto: 'Offline / erro nuvem' }
      : { cor: '#3b82f6', texto: 'Sincronizando...' };

  return (
    <div className="app-container">
      {menuAberto && <div className="sidebar-overlay" onClick={fecharMenu} />}
      <aside className={`sidebar ${menuAberto ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo-wrap">
            <img
              src="/logo.png"
              alt="Translima"
              onClick={() => {
                const next = cliquesLogo + 1;
                if (next >= 7) {
                  setMostrarEasterEgg(true);
                  setCliquesLogo(0);
                } else {
                  setCliquesLogo(next);
                }
              }}
              style={{ cursor: 'default', userSelect: 'none' }}
            />
          </div>
          <span className="sidebar-subtitle">Recursos Humanos</span>
        </div>

        <div className="sidebar-section-label">Rotina de Exames</div>

        <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <Calendar size={18} />
          Agenda de Exames
        </NavLink>

        <NavLink to="/alertas" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <Bell size={18} />
          Alertas e Avisos
          {totalPendentes > 0 && (
            <span style={{
              marginLeft: 'auto',
              background: '#ef4444',
              color: '#fff',
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '0.1rem 0.45rem',
              borderRadius: '9999px',
              minWidth: '20px',
              textAlign: 'center',
              lineHeight: '1.4'
            }}>
              {totalPendentes}
            </span>
          )}
        </NavLink>

        <NavLink to="/controle" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <Activity size={18} />
          Controle Geral
        </NavLink>

        <div className="sidebar-section-label">Cadastros e Regras</div>

        <NavLink to="/funcionarios" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <UserCheck size={18} />
          Funcionários
        </NavLink>

        <NavLink to="/medicos" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <Users size={18} />
          Médicos, Clínicas e Labs
        </NavLink>

        <NavLink to="/config-exames" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <Settings size={18} />
          Regras de Exames
        </NavLink>

        <NavLink to="/documentos" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'} onClick={fecharMenu}>
          <FileText size={18} />
          Documentos Admissão
        </NavLink>
      </aside>

      <div className="main-content">
        <header className="top-header">
          <button
            className="menu-toggle"
            onClick={() => setMenuAberto(v => !v)}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
          >
            {menuAberto ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="search-bar">
            <Search size={16} className="search-bar-icon" />
            <input
              type="text"
              placeholder="Buscar colaborador por nome, CPF ou função..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {results.length > 0 && (
              <div className="search-dropdown">
                {results.map(r => (
                  <div key={r.id} className="search-result-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <div onClick={() => goToAgenda(r)} style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-dark)' }}>{r.nome}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>CPF: {r.cpf} · {r.funcao}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button className="btn btn-xs btn-soft-primary" onClick={() => goToAgenda(r)}>Agenda</button>
                      <button className="btn btn-xs btn-outline" onClick={() => goToFuncionario(r)}>Cadastro</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="header-actions">
            <div className="cloud-pill" title={cloudInfo.texto}>
              <span className="cloud-dot" style={{ background: cloudInfo.cor }} />
              <span className="cloud-pill-text">{cloudInfo.texto}</span>
            </div>

            <div className="user-profile">
              <div className="avatar">RH</div>
              <div className="user-info">
                <span className="name">Depto. Pessoal</span>
                <span className="role">{usuario.email}</span>
              </div>
              <button
                onClick={sair}
                title="Sair"
                aria-label="Sair"
                className="btn btn-outline btn-sm"
                style={{ padding: '0.45rem', color: 'var(--danger)' }}
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
        </header>

        {statusNuvem === 'erro' && (
          <div style={{ background: '#fef2f2', borderBottom: '1px solid #fecaca', color: '#991b1b', padding: '0.5rem 1.5rem', fontSize: '0.84rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span>A nuvem não está sincronizando — os dados salvos aqui podem não aparecer em outro aparelho.</span>
            <button
              onClick={() => window.location.reload()}
              className="btn btn-xs btn-danger"
            >
              Tentar de novo
            </button>
          </div>
        )}

        <div className="page-wrapper fade-in" key={versaoDados}>
          <Suspense fallback={
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 500 }}>
              Carregando...
            </div>
          }>
            <Routes>
              <Route path="/" element={<Agendamento />} />
              <Route path="/funcionarios" element={<Funcionarios />} />
              <Route path="/alertas" element={<Alertas />} />
              <Route path="/controle" element={<Controle />} />
              <Route path="/config-exames" element={<ConfigExames />} />
              <Route path="/medicos" element={<Medicos />} />
              <Route path="/documentos" element={<Documentos />} />
            </Routes>
          </Suspense>
        </div>
      </div>
      {mostrarEasterEgg && (
        <div
          onClick={() => setMostrarEasterEgg(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(9, 13, 22, 0.55)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              borderRadius: '24px',
              padding: '2.25rem 3rem',
              backdropFilter: 'blur(16px)',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1rem'
            }}
          >
            <div
              style={{
                fontSize: '4.5rem',
                fontWeight: 900,
                letterSpacing: '-4px',
                lineHeight: 1,
                background: 'linear-gradient(135deg, #93c5fd 0%, #3b82f6 45%, #1e3a8a 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 6px 18px rgba(59, 130, 246, 0.45))',
                fontFamily: 'Outfit, Inter, sans-serif'
              }}
            >
              aab
            </div>
            <div
              style={{
                color: '#f8fafc',
                fontWeight: 800,
                fontSize: '1rem',
                letterSpacing: '1.8px',
                textAlign: 'center',
                textShadow: '0 2px 10px rgba(0,0,0,0.5)'
              }}
            >
              CRIADO POR AABRAVIN EM 07/10/2026
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
