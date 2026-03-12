import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Command, LayoutDashboard, FileCheck, Moon, Sun, Globe, User, GraduationCap, Briefcase } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../contexts/ThemeContext';

const CommandPalette: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'k') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const commands = [
    { id: 'search', title: 'Search Schemes', icon: Search, action: () => navigate('/schemes') },
    { id: 'eligibility', title: 'Check Eligibility', icon: FileCheck, action: () => navigate('/assistant') },
    { id: 'dashboard', title: 'Open Dashboard', icon: LayoutDashboard, action: () => navigate('/dashboard') },
    { id: 'theme', title: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`, icon: theme === 'dark' ? Sun : Moon, action: toggleTheme },
    { id: 'lang', title: 'Change Language', icon: Globe, action: () => {} },
    { id: 'student', title: 'Find schemes for students', icon: GraduationCap, action: () => navigate('/schemes') },
    { id: 'farmer', title: 'Find schemes for farmers', icon: Briefcase, action: () => navigate('/schemes') },
  ];

  const filteredCommands = commands.filter(cmd => 
    cmd.title.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-background/60 backdrop-blur-sm"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className="relative w-full max-w-xl bg-card border border-border rounded-xl shadow-2xl overflow-hidden transition-colors duration-300"
          >
            <div className="flex items-center px-4 border-b border-border">
              <Search className="w-5 h-5 text-foreground/40" />
              <input
                autoFocus
                type="text"
                placeholder="Type a command or search..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent border-none focus:ring-0 text-foreground py-4 px-3 text-sm placeholder-foreground/20"
              />
              <div className="flex items-center space-x-1 bg-foreground/5 px-2 py-1 rounded border border-border">
                <span className="text-[10px] text-foreground/40 font-mono">ESC</span>
              </div>
            </div>

            <div className="max-h-[350px] overflow-y-auto p-2">
              {filteredCommands.length > 0 ? (
                <div className="space-y-1">
                  {filteredCommands.map((cmd) => (
                    <button
                      key={cmd.id}
                      onClick={() => {
                        cmd.action();
                        setIsOpen(false);
                      }}
                      className="w-full flex items-center space-x-3 px-3 py-3 rounded-lg hover:bg-foreground/5 text-foreground/70 hover:text-foreground transition-all group"
                    >
                      <div className="w-8 h-8 rounded bg-foreground/5 flex items-center justify-center group-hover:bg-cyan-500 group-hover:text-white transition-colors">
                        <cmd.icon className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium">{cmd.title}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="text-foreground/40 text-sm">No commands found for "{query}"</p>
                </div>
              )}
            </div>

            <div className="bg-foreground/[0.02] px-4 py-3 border-t border-border flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-1">
                  <kbd className="bg-foreground/10 px-1.5 py-0.5 rounded text-[10px] text-foreground/60 font-mono">↵</kbd>
                  <span className="text-[10px] text-foreground/40 uppercase tracking-wider">Select</span>
                </div>
                <div className="flex items-center space-x-1">
                  <kbd className="bg-foreground/10 px-1.5 py-0.5 rounded text-[10px] text-foreground/60 font-mono">↑↓</kbd>
                  <span className="text-[10px] text-foreground/40 uppercase tracking-wider">Navigate</span>
                </div>
              </div>
              <div className="flex items-center space-x-1">
                <Command className="w-3 h-3 text-foreground/20" />
                <span className="text-[10px] text-foreground/20 uppercase tracking-wider">Command Palette</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CommandPalette;
