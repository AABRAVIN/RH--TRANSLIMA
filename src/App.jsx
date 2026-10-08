import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Routes, Route, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Calendar, Users, FileText } from 'lucide-react';
import Login from './pages/Login';
import { useAuth } from './lib/useAuth.js';
import { getAlertasPendentes } from './utils/alertas.js';
import { sincronizarNaEntrada, observarDados, observarStatusNuvem } from './lib/sync.js';
import { UserCheck, Activity, Settings, LogOut, Bell, Menu, X } from 'lucide-react';

// Carrega cada página sob demanda (deixa o início muito mais rápido)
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
  const location = useLocation();

  // Ao logar: baixa os dados da nuvem em segundo plano (não trava a tela)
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

  // Sessão automática: desloga após 40 minutos sem uso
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

  // Mostra na tela se a nuvem está conectada ou falhando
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
    if (searchTerm.length > 1) {
      const savedFuncs = localStorage.getItem('funcionarios_rh');
      const funcs = savedFuncs ? JSON.parse(savedFuncs) : [];
      
      const filtered = funcs.filter(f => 
        f.nome.toLowerCase().includes(searchTerm.toLowerCase()) || 
        f.cpf.includes(searchTerm)
      );
      setResults(filtered);
    } else {
      setResults([]);
    }
  }, [searchTerm]);

  const goToFuncionario = (funcionario) => {
    setSearchTerm('');
    setMenuAberto(false);
    navigate('/funcionarios', { state: { editarId: funcionario.id } });
  };

  const fecharMenu = () => setMenuAberto(false);

  if (carregando) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-app)', color: 'var(--text-muted)', fontWeight: 500 }}>
        Carregando...
      </div>
    );
  }

  if (!usuario) {
    return <Login />;
  }

  return (
    <div className="app-container">
      {menuAberto && <div className="sidebar-overlay" onClick={fecharMenu} />}
      <div className={`sidebar ${menuAberto ? 'sidebar-open' : ''}`}>
        <div className="sidebar-title" style={{ padding: '1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          <img src="/logo.png" alt="Translima" style={{ width: '100%', maxWidth: '180px', objectFit: 'contain', backgroundColor: 'white', padding: '15px', borderRadius: '12px' }} />
          <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#ffffff', letterSpacing: '2px', textTransform: 'uppercase' }}>Recursos Humanos</span>
        </div>
        
        <NavLink to="/funcionarios" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <UserCheck size={20} />
          Funcionários
        </NavLink>

        <NavLink to="/" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <Calendar size={20} />
          Agendamentos
        </NavLink>

        <NavLink to="/alertas" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <Bell size={20} />
          Alertas de Exames
          {totalPendentes > 0 && (
            <span style={{
              marginLeft: 'auto',
              background: '#ef4444',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.1rem 0.5rem',
              borderRadius: '9999px',
              minWidth: '22px',
              textAlign: 'center',
              lineHeight: '1.4'
            }}>
              {totalPendentes}
            </span>
          )}
        </NavLink>
        
        <NavLink to="/controle" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <Activity size={20} />
          Controle de Exames
        </NavLink>

        <NavLink to="/config-exames" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <Settings size={20} />
          Regras de Exames
        </NavLink>
        
        <NavLink to="/medicos" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <Users size={20} />
          Médicos / Clínicas / Labs
        </NavLink>
        
        <NavLink to="/documentos" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} onClick={fecharMenu}>
          <FileText size={20} />
          Documentos
        </NavLink>
      </div>

      <div className="main-content">
        <header className="top-header">
          <button
            className="menu-toggle"
            onClick={() => setMenuAberto(v => !v)}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
          >
            {menuAberto ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="search-bar" style={{ position: 'relative' }}>
             <input 
                type="text" 
                placeholder="Buscar funcionário por nome ou CPF..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
             />
             {results.length > 0 && (
               <div style={{ position: 'absolute', top: '110%', left: 0, right: 0, background: 'white', borderRadius: '10px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', zIndex: 50, overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                 {results.map(r => (
                   <div key={r.id} onClick={() => goToFuncionario(r)} style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }} className="search-result-item">
                     <div style={{ fontWeight: 600, color: 'var(--text-dark)' }}>{r.nome}</div>
                     <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>CPF: {r.cpf} - {r.funcao}</div>
                   </div>
                 ))}
               </div>
             )}
          </div>
          <div className="user-profile">
            <div className="avatar">RH</div>
            <div className="user-info">
              <span className="name">Departamento Pessoal</span>
              <span className="role">{usuario.email}</span>
            </div>
            <button onClick={sair} title="Sair" aria-label="Sair"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--danger)', transition: 'all 0.2s ease' }}>
              <LogOut size={18} />
            </button>
          </div>
        </header>

        {statusNuvem === 'conectando' && (
          <div style={{ background: '#eff6ff', borderBottom: '1px solid #bfdbfe', color: '#1e40af', padding: '0.4rem 1rem', fontSize: '0.8rem', fontWeight: 600 }}>
            Sincronizando dados com a nuvem...
          </div>
        )}

        {statusNuvem === 'erro' && (
          <div style={{ background: '#fef2f2', borderBottom: '1px solid #fecaca', color: '#991b1b', padding: '0.5rem 1rem', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span>⚠ A nuvem não está sincronizando — os dados salvos aqui não aparecem no outro aparelho.</span>
            <button
              onClick={() => window.location.reload()}
              style={{ background: '#991b1b', color: '#fff', border: 'none', borderRadius: '6px', padding: '0.25rem 0.75rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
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
    </div>
  );
}

export default App;
