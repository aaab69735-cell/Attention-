import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckSquare,
  FileText,
  Headphones,
  Home,
  Layers,
  Menu,
  MessageSquare,
  Mic,
  TrendingUp,
  X,
} from 'lucide-react';
import type { NavSection, ProgressSummary } from '../types/learning';

export interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { id: 'home', label: 'سەرەکی', icon: Home },
  { id: 'sentences', label: 'فێربوونی ڕستەکان', icon: MessageSquare },
  { id: 'words', label: 'فێربوونی وشەکان', icon: Layers },
  { id: 'stories', label: 'چیرۆکەکان', icon: BookOpen },
  { id: 'listening', label: 'گوێگرتن', icon: Headphones },
  { id: 'speaking', label: 'قسەکردن', icon: Mic },
  { id: 'quiz', label: 'تاقیکردنەوە', icon: CheckSquare },
  { id: 'flashcards', label: 'کارتی بیرخستنەوە', icon: Award },
  { id: 'progress', label: 'پێشکەوتنی خوێندن', icon: TrendingUp },
  { id: 'pdfs', label: 'بەشی PDF و کتێبەکان', icon: FileText },
];

interface LayoutShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  progress: ProgressSummary;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeSection,
  onNavigate,
  progress,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];
  const completionPct =
    progress.totalItems > 0 ? Math.round((progress.completedItems / progress.totalItems) * 100) : 0;

  const handleNavClick = (section: NavSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Desktop RTL Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col bg-white border-l border-slate-200 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="text-right w-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A5F] rounded-lg"
          >
            <span className="text-xl font-bold tracking-tight text-slate-900 block font-display">
              فێرگەی عەرەبی
            </span>
          </button>
        </div>

        <nav aria-label="بەشەکانی ماڵپەڕ" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-right whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0D7A5F] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
            <span>پێشکەوتنی گشتی</span>
            <span className="font-mono-num font-semibold text-slate-900">{completionPct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0D7A5F] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">{progress.completedItems} / {progress.totalItems} تەواوکراو</span>
            <span className="font-mono-num font-semibold text-[#0D7A5F]">{progress.xp} XP</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="کردنەوەی مێنۆ"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A5F]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate whitespace-nowrap font-display">
              {currentNav.label}
            </h1>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => handleNavClick('sentences')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'sentences' ? 'text-[#0D7A5F] font-semibold' : ''
              }`}
            >
              ڕستەکان
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('stories')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'stories' ? 'text-[#0D7A5F] font-semibold' : ''
              }`}
            >
              چیرۆکەکان
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('quiz')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'quiz' ? 'text-[#0D7A5F] font-semibold' : ''
              }`}
            >
              تاقیکردنەوە
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('progress')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                activeSection === 'progress' ? 'text-[#0D7A5F] font-semibold' : ''
              }`}
            >
              پێشکەوتن
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('pdfs')}
              className="px-4 py-2 rounded-lg bg-[#0D7A5F] hover:bg-[#095D48] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>بارکردنی PDF</span>
            </button>
          </div>
        </header>

        {/* Mobile RTL Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl flex flex-col z-10 border-l border-slate-200">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <span className="text-lg font-bold text-slate-900 font-display">فێرگەی عەرەبی</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="داخستنی مێنۆ"
                  className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav aria-label="مێنۆی مۆبایل" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-right whitespace-nowrap ${
                        isActive
                          ? 'bg-[#0D7A5F] text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
};
