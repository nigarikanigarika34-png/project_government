import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Info, Target, Zap, Shield, HelpCircle, ArrowRight, Sparkles, Globe, Search, BarChart3, Edit3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import translations from '../data/translations.json';

const About: React.FC = () => {
  const [lang, setLang] = useState('en');

  useEffect(() => {
    const savedLang = localStorage.getItem('appLang') || 'en';
    setLang(savedLang);
    
    const handleLangChange = () => {
      setLang(localStorage.getItem('appLang') || 'en');
    };
    window.addEventListener('languageChange', handleLangChange);
    return () => window.removeEventListener('languageChange', handleLangChange);
  }, []);

  const t = (translations as any)[lang].about;

  const steps = [
    {
      title: t.step1_title,
      desc: t.step1_desc,
      icon: Search,
      color: "text-blue-400",
      bg: "bg-blue-400/10"
    },
    {
      title: t.step2_title,
      desc: t.step2_desc,
      icon: Zap,
      color: "text-amber-400",
      bg: "bg-amber-400/10"
    },
    {
      title: t.step3_title,
      desc: t.step3_desc,
      icon: BarChart3,
      color: "text-emerald-400",
      bg: "bg-emerald-400/10"
    },
    {
      title: t.step4_title,
      desc: t.step4_desc,
      icon: Edit3,
      color: "text-purple-400",
      bg: "bg-purple-400/10"
    }
  ];

  return (
    <div className="pt-20 min-h-screen">
      {/* Hero Section */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-cyan-500/10 blur-[120px] rounded-full -z-10"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-foreground/5 border border-foreground/10 mb-8">
              <Info className="w-4 h-4 text-cyan-500" />
              <span className="text-xs font-medium text-foreground/60">Our Identity & Mission</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold text-foreground mb-8 tracking-tight">
              {t.title}
            </h1>
            <p className="text-xl text-foreground/60 max-w-3xl mx-auto mb-12 leading-relaxed">
              {t.subtitle}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="py-20 border-y border-foreground/5 bg-foreground/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="space-y-6"
            >
              <h2 className="text-3xl font-bold text-foreground">{t.mission_title}</h2>
              <p className="text-lg text-foreground/70 leading-relaxed">
                {t.mission_desc}
              </p>
              <div className="space-y-4">
                {[
                  { icon: Target, text: "Unbiased AI matching" },
                  { icon: Shield, text: "Full privacy and data security" },
                  { icon: Globe, text: "Accessibility in local languages" }
                ].map((item, i) => (
                  <div key={i} className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-cyan-500/10 flex items-center justify-center">
                      <item.icon className="w-5 h-5 text-cyan-500" />
                    </div>
                    <span className="text-foreground/80 font-medium">{item.text}</span>
                  </div>
                ))}
              </div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="relative aspect-video rounded-3xl overflow-hidden shadow-2xl shadow-cyan-500/10 border border-foreground/10"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 flex items-center justify-center">
                <Sparkles className="w-20 h-20 text-cyan-500 opacity-50" />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">{t.how_it_works_title}</h2>
            <p className="text-foreground/60 max-w-2xl mx-auto text-lg">
              We've simplified the process into four easy steps to help you find and apply for the right benefits.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="group relative p-8 rounded-2xl bg-card border border-foreground/5 hover:border-cyan-500/30 transition-all"
              >
                <div className={`w-14 h-14 rounded-xl ${step.bg} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <step.icon className={`w-7 h-7 ${step.color}`} />
                </div>
                <div className="absolute top-8 right-8 text-4xl font-black text-foreground/5">{i + 1}</div>
                <h3 className="text-xl font-bold text-foreground mb-4">{step.title}</h3>
                <p className="text-foreground/60 leading-relaxed text-sm">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 -z-10"></div>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-card border border-foreground/10 rounded-3xl p-12 text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 blur-[80px] -z-10"></div>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">{t.cta_title}</h2>
            <p className="text-foreground/60 mb-10 max-w-xl mx-auto">
              {t.cta_desc}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-6">
              <Link
                to="/signup"
                className="w-full sm:w-auto px-8 py-4 rounded-full bg-cyan-500 text-white font-bold hover:bg-cyan-400 transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center space-x-2"
              >
                <span>Get Started Now</span>
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/schemes"
                className="w-full sm:w-auto border border-foreground/10 bg-foreground/5 px-8 py-4 rounded-full font-bold hover:bg-foreground/10 transition-all"
              >
                Browse Schemes
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;
