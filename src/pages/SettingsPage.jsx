import { Sun, Moon, Shield, Cpu } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { isFirebaseConfigured } from '../services/firebase.js';

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const { aiConfigured } = useAppData();

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
          Settings
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
          Configure workspace appearance and review connected backend capabilities.
        </p>
      </div>

      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#17233D] dark:text-white">Appearance</h2>
            <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-0.5">
              Switch between light and dark themes across all views.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm font-medium hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>

        <div className="pt-5 border-t border-[#E1E7EF] dark:border-[#293953] space-y-3">
          <h2 className="text-base font-semibold text-[#17233D] dark:text-white">
            Connected services
          </h2>
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953]">
            <div className="flex items-center gap-2.5 text-sm">
              <Shield className="w-4 h-4 text-[#4D54D6]" />
              <span>Firebase Authentication & Cloud Firestore</span>
            </div>
            <span className={`text-xs font-semibold ${isFirebaseConfigured ? 'text-[#087F83]' : 'text-[#B45309]'}`}>
              {isFirebaseConfigured ? 'Configured' : 'Needs setup'}
            </span>
          </div>
          <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953]">
            <div className="flex items-center gap-2.5 text-sm">
              <Cpu className="w-4 h-4 text-[#087F83]" />
              <span>Server-side Gemini API (Resolve AI)</span>
            </div>
            <span className={`text-xs font-semibold ${aiConfigured ? 'text-[#087F83]' : 'text-[#B45309]'}`}>
              {aiConfigured ? 'Connected' : 'Set GEMINI_API_KEY'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
