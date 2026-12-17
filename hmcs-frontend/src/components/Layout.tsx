import React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { LogOut, LayoutDashboard, Users, CreditCard, FileText, Settings } from 'lucide-react';
import * as AuthService from '../services/auth.service';
import { useLanguage } from '../context/LanguageContext';
import logo from '../assets/logo.jpg';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { t, language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const user = AuthService.getCurrentUser();

  const handleLogout = () => {
    AuthService.logout();
    navigate('/login');
  };

  if (!user) {
    navigate('/login');
    return null;
  }

  const isSystemAdmin = user.role === 'ROLE_ORGANIZATION_ADMIN';

  const NavItem = ({ to, icon: Icon, label }: { to: string; icon: any; label: string }) => {
    const isActive = location.pathname === to;
    return (
      <Link
        to={to}
        className={`flex items-center px-3.5 py-2.5 rounded-xl font-medium group transition-all ${
          isActive
            ? 'bg-white text-[#780B46] shadow-sm font-semibold'
            : 'text-white/85 hover:bg-white/10 hover:text-white'
        }`}
      >
        <Icon size={20} className={`mr-3 ${isActive ? 'text-[#880E4F]' : 'text-white/70 group-hover:text-white'}`} />
        {t(label)}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8F7FA] flex">
      {/* Sidebar */}
      <aside className="w-64 coop-gradient-sidebar border-r border-[#5A0734] flex flex-col hidden md:flex fixed h-full z-10 text-white shadow-xl">
        <div className="h-16 flex items-center px-6 border-b border-white/10">
          <img src={logo} alt="HMCS Logo" className="w-9 h-9 rounded-full object-cover mr-3 border border-white/25 bg-white p-0.5 shadow-sm" />
          <span className="font-bold text-white text-base tracking-tight truncate">{user.organizationName ? t(user.organizationName) : 'HMCS Bank'}</span>
        </div>
        
        <div className="flex-1 overflow-y-auto py-4">
          <nav className="space-y-1.5 px-3">
            <NavItem to="/dashboard" icon={LayoutDashboard} label="Dashboard" />
            <NavItem to="/members" icon={Users} label="Users & Members" />
            
            <NavItem to="/accounts" icon={CreditCard} label="Accounts" />
            <NavItem to="/loans" icon={FileText} label="Loans" />
            {isSystemAdmin && (
              <NavItem to="/settings" icon={Settings} label="Global Settings" />
            )}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-4 px-2">
            <div className="w-10 h-10 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white font-bold shrink-0">
              { (user.fullName || user.username)?.charAt(0).toUpperCase() }
            </div>
            <div className="ml-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.fullName || user.username}</p>
              <p className="text-xs text-white/70 truncate">{user.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center justify-center w-full px-3 py-2 text-sm font-medium text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors"
          >
            <LogOut size={16} className="mr-2" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:ml-64 relative min-h-screen">
        <header className="h-16 coop-header-bar border-b flex items-center justify-between px-8 sticky top-0 z-10">
          <h1 className="text-xl font-semibold text-slate-800">Welcome back, {user.fullName || user.username}!</h1>
          <div className="flex items-center gap-4">
            <div className="text-sm font-medium text-[#880E4F] bg-[#FDF2F8] border border-[#EBDCE5] px-3 py-1.5 rounded-full flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
              Branch ID: {user.branchId}
            </div>
            <div className="flex items-center bg-white/80 border border-[#EBDCE5] rounded-lg p-1 shadow-sm">
              <button onClick={() => setLanguage('en')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'en' ? 'text-[#880E4F] bg-[#FCE7F3]/70 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>EN</button>
              <div className="w-px h-3.5 bg-slate-300 mx-0.5"></div>
              <button onClick={() => setLanguage('si')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'si' ? 'text-[#880E4F] bg-[#FCE7F3]/70 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{t(`සිංහල`)}</button>
              <div className="w-px h-3.5 bg-slate-300 mx-0.5"></div>
              <button onClick={() => setLanguage('ta')} className={`px-2.5 py-1 text-xs font-bold rounded-md transition ${language === 'ta' ? 'text-[#880E4F] bg-[#FCE7F3]/70 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>தமிழ்</button>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-slate-500 hover:text-[#880E4F] rounded-lg hover:bg-[#FDF2F8] transition-colors flex items-center justify-center gap-1.5"
              title={t('Sign Out')}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        
        <div className="p-8 pb-12 flex-1">
          {children}
        </div>
      </main>
    </div>
  );
}
