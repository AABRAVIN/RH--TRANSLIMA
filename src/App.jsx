import React, { useState, useEffect } from 'react';
import { Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { Calendar, Users, FileText } from 'lucide-react';
import Agendamento from './pages/Agendamento';
import Medicos from './pages/Medicos';
import Documentos from './pages/Documentos';
import Controle from './pages/Controle';
import Funcionarios from './pages/Funcionarios';
import ConfigExames from './pages/ConfigExames';
import Login from './pages/Login';
import { useAuth } from './lib/useAuth.js';
import { UserCheck, Activity, Settings, LogOut } from 'lucide-react';

function App() {
  const navigate = useNavigate();
  const { usuario, carregando, sair } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);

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

  const goToFuncionario = () => {
    setSearchTerm('');
    navigate('/funcionarios');
  };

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
      <div className="sidebar">
        <div className="sidebar-title" style={{ padding: '1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
          <img src="/logo.png" alt="Translima" style={{ width: '100%', maxWidth: '180px', objectFit: 'contain', backgroundColor: 'white', padding: '15px', borderRadius: '12px' }} />
          <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#ffffff', letterSpacing: '2px', textTransform: 'uppercase' }}>Recursos Humanos</span>
        </div>
        
        <NavLink to="/funcionarios" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <UserCheck size={20} />
          Funcionários
        </NavLink>

        <NavLink to="/" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <Calendar size={20} />
          Agendamentos
        </NavLink>
        
        <NavLink to="/controle" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <Activity size={20} />
          Controle de Exames
        </NavLink>

        <NavLink to="/config-exames" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <Settings size={20} />
          Regras de Exames
        </NavLink>
        
        <NavLink to="/medicos" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <Users size={20} />
          Médicos / Clínicas / Labs
        </NavLink>
        
        <NavLink to="/documentos" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <FileText size={20} />
          Documentos
        </NavLink>
      </div>

      <div className="main-content">
        <header className="top-header">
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
                   <div key={r.id} onClick={goToFuncionario} style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }} className="search-result-item">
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

        <div className="page-wrapper fade-in">
          <Routes>
          <Route path="/" element={<Agendamento />} />
          <Route path="/funcionarios" element={<Funcionarios />} />
          <Route path="/controle" element={<Controle />} />
          <Route path="/config-exames" element={<ConfigExames />} />
          <Route path="/medicos" element={<Medicos />} />
          <Route path="/documentos" element={<Documentos />} />
        </Routes>
        </div>
      </div>
    </div>
  );
}

export default App;
