import React from 'react';
import { Key, CheckCircle2, Menu, User } from 'lucide-react';
import { GitHubUser } from '../types';

interface NavbarProps {
  user: GitHubUser | null;
  hasToken: boolean;
  onOpenProfileDrawer: () => void;
  onOpenTokenModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  hasToken,
  onOpenProfileDrawer,
  onOpenTokenModal,
}) => {
  const isLoggedIn = Boolean(user && hasToken);

  return (
    <header className="bg-white/95 border-b border-slate-200 text-slate-900 sticky top-0 z-40 backdrop-blur-md w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        
        <button
          onClick={onOpenProfileDrawer}
          className="flex items-center space-x-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 hover:text-slate-950 transition min-w-0"
          title="Buka menu profil"
        >
          <Menu className="w-4 h-4 text-slate-600 shrink-0" />
          {isLoggedIn && user?.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.login}
              className="w-6 h-6 rounded-full border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
              <User className="w-3.5 h-3.5" />
            </div>
          )}
          <span className="text-xs font-medium text-slate-500 hidden sm:inline">Profil</span>
          <span className="font-mono text-xs font-semibold text-slate-900 truncate max-w-[130px] sm:max-w-none">
            {isLoggedIn ? `@${user!.login}` : 'Unknown'}
          </span>
        </button>

        <button
          onClick={onOpenTokenModal}
          className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg border text-xs font-medium transition shrink-0 ${
            isLoggedIn
              ? 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200/70'
              : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          {isLoggedIn ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Akun</span>
            </>
          ) : (
            <>
              <Key className="w-3.5 h-3.5 text-slate-200 shrink-0" />
              <span>Isi Key dan Username</span>
            </>
          )}
        </button>

      </div>
    </header>
  );
};
