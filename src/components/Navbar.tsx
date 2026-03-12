import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, LogIn, LogOut, LayoutDashboard, Search, FileCheck, Home, Globe, Bot, Sun, Moon, User, Info } from 'lucide-react';
import translations from '../data/translations.json';
import { useTheme } from '../contexts/ThemeContext';

const Navbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [lang, setLang] = useState('en');
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const session = localStorage.getItem('userSession');
    setIsLoggedIn(!!session);
    const savedLang = localStorage.getItem('appLang') || 'en';
    setLang(savedLang);
  }, [location]);

  const handleLogout = () => {
    localStorage.removeItem('userSession');
    setIsLoggedIn(false);
    navigate('/');
  };

  const changeLang = (l: string) => {
    setLang(l);
    localStorage.setItem('appLang', l);
    window.dispatchEvent(new Event('languageChange'));
  };

  const t = (translations as any)[lang].nav;

  const navItems = [
    { name: t.home, path: '/', icon: Home },
    { name: t.assistant, path: '/assistant', icon: Bot },
    { name: t.schemes, path: '/schemes', icon: Search },
    { name: t.eligibility, path: '/eligibility', icon: FileCheck },
    { name: t.dashboard, path: '/dashboard', icon: LayoutDashboard },
    { name: t.about, path: '/about', icon: Info },
    { name: t.personal_details, path: '/personal-details', icon: User },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
                <Globe className="text-white w-5 h-5" />
              </div>
              <span className="text-xl font-bold text-white tracking-tight">GovAssist <span className="text-cyan-400">AI</span></span>
            </Link>
          </div>

          <div className="hidden md:block">
            <div className="ml-10 flex items-baseline space-x-4">
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    location.pathname === item.path ? 'text-cyan-500 bg-cyan-500/10' : 'text-foreground/70 hover:text-foreground hover:bg-foreground/5'
                  }`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="hidden md:flex items-center space-x-4">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full bg-foreground/5 text-foreground/60 hover:text-foreground hover:bg-foreground/10 transition-all border border-border"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="flex items-center space-x-2 mr-4">
              {['en', 'hi', 'ta'].map((l) => (
                <button
                  key={l}
                  onClick={() => changeLang(l)}
                  className={`px-2 py-1 text-xs rounded border transition-all ${
                    lang === l ? 'bg-cyan-500 border-cyan-500 text-white' : 'border-white/20 text-slate-400 hover:border-white/40'
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {isLoggedIn ? (
              <button
                onClick={handleLogout}
                className="flex items-center space-x-2 px-4 py-2 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.logout}</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="flex items-center space-x-2 px-4 py-2 rounded-full bg-cyan-500 text-white hover:bg-cyan-400 transition-all text-sm font-medium shadow-[0_0_15px_rgba(6,182,212,0.3)]"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.login}</span>
              </Link>
            )}
          </div>

          <div className="md:hidden flex items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-foreground/60 hover:text-foreground hover:bg-foreground/5 focus:outline-none"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {isOpen && (
        <div className="md:hidden bg-card border-b border-border">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            {navItems.map((item) => (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setIsOpen(false)}
                className="block px-3 py-2 rounded-md text-base font-medium text-foreground/70 hover:text-foreground hover:bg-foreground/5"
              >
                {item.name}
              </Link>
            ))}
            <div className="pt-4 pb-3 border-t border-border">
              <div className="flex items-center px-5 space-x-3 mb-4">
                {['en', 'hi', 'ta'].map((l) => (
                  <button
                    key={l}
                    onClick={() => changeLang(l)}
                    className={`px-3 py-1 rounded border ${
                      lang === l ? 'bg-cyan-500 border-cyan-500 text-white' : 'border-border text-foreground/60'
                    }`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              {isLoggedIn ? (
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-md text-base font-medium text-red-500/80 hover:bg-red-500/10"
                >
                  {t.logout}
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setIsOpen(false)}
                  className="block px-3 py-2 rounded-md text-base font-medium text-cyan-500 hover:bg-cyan-500/10"
                >
                  {t.login}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
