import React, { useState } from 'react';
import {
  X,
  User,
  ChevronDown,
  ChevronRight,
  FolderGit2,
  Plus,
  RefreshCw,
  ExternalLink,
  Clock,
  Play,
  Key,
  LogOut,
  Lock,
  Globe,
  Star,
  LayoutDashboard,
  Github,
  Search,
  BookOpen
} from 'lucide-react';
import { AppConfig, GitHubUser } from '../types';

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: GitHubUser | null;
  hasToken: boolean;
  apps: AppConfig[];
  isSyncingRepos?: boolean;
  onSyncGitHub?: () => void;
  onOpenNewProject: () => void;
  onOpenExplorer: () => void;
  onOpenTokenModal: () => void;
  onSelectAppForLogs: (app: AppConfig) => void;
  onQuickRebuild: (app: AppConfig) => void;
  onLogout: () => void;
  onOpenTutorial?: () => void;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  isOpen,
  onClose,
  user,
  hasToken,
  apps,
  isSyncingRepos,
  onSyncGitHub,
  onOpenNewProject,
  onOpenExplorer,
  onOpenTokenModal,
  onSelectAppForLogs,
  onQuickRebuild,
  onLogout,
  onOpenTutorial,
}) => {
  const isLoggedIn = Boolean(user && hasToken);

  const [openSections, setOpenSections] = useState<{
    workspace: boolean;
    repos: boolean;
    github: boolean;
    account: boolean;
  }>({
    workspace: true,
    repos: true,
    github: false,
    account: true,
  });

  const [expandedRepoId, setExpandedRepoId] = useState<string | null>(null);
  const [repoFilter, setRepoFilter] = useState('');

  if (!isOpen) return null;

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredRepos = isLoggedIn
    ? apps.filter(
        (a) =>
          a.repoName.toLowerCase().includes(repoFilter.toLowerCase()) ||
          a.appName.toLowerCase().includes(repoFilter.toLowerCase())
      )
    : [];

  return (
    <div className="fixed inset-0 z-[75] flex animate-in fade-in duration-150">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
      />

      {/* Slide-over Sidebar */}
      <aside className="relative z-10 w-80 max-w-[86vw] h-full bg-white border-r border-slate-200 shadow-2xl flex flex-col text-slate-800 animate-in slide-in-from-left duration-200">
        
        {/* Top Profile Header */}
        <div className="px-5 py-4 bg-gradient-to-br from-zinc-900 via-slate-900 to-zinc-950 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center space-x-3 min-w-0">
              {isLoggedIn && user?.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.login}
                  className="w-10 h-10 rounded-full border border-white/20 shrink-0 bg-slate-800"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                  <User className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-semibold text-sm text-white truncate">
                  {isLoggedIn ? (user?.name || user!.login) : 'Unknown'}
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate">
                  {isLoggedIn ? `@${user!.login}` : 'Belum masuk akun'}
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
              aria-label="Tutup menu profil"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!isLoggedIn ? (
            <button
              onClick={() => {
                onClose();
                onOpenTokenModal();
              }}
              className="mt-4 w-full py-2 px-3 rounded-xl bg-white text-slate-950 hover:bg-slate-100 font-semibold text-xs transition flex items-center justify-center space-x-1.5"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Isi Key dan Username</span>
            </button>
          ) : (
            <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
              <span>{apps.length} Repositori</span>
              <a
                href={user!.html_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1 text-slate-300 hover:text-white transition"
              >
                <span>GitHub</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Scrollable Dropdown Menu Body */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-2 text-xs">
          
          {/* Section 1: Workspace */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
            <button
              onClick={() => toggleSection('workspace')}
              className="w-full px-3.5 py-2.5 bg-slate-50/80 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-800 transition"
            >
              <span>Menu Utama</span>
              {openSections.workspace ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {openSections.workspace && (
              <div className="p-1.5 space-y-0.5">
                <button
                  onClick={onClose}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center space-x-2.5 transition text-left"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-slate-500" />
                  <span>Beranda</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onOpenNewProject();
                  }}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center space-x-2.5 transition text-left"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-500" />
                  <span>Generate</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onOpenExplorer();
                  }}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center space-x-2.5 transition text-left"
                >
                  <FolderGit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Repositori</span>
                </button>

                {isLoggedIn && onSyncGitHub && (
                  <button
                    onClick={onSyncGitHub}
                    disabled={isSyncingRepos}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center space-x-2.5 transition text-left disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isSyncingRepos ? 'animate-spin text-slate-900' : ''}`} />
                    <span>{isSyncingRepos ? 'Menyinkronkan...' : 'Sync GitHub'}</span>
                  </button>
                )}

                {onOpenTutorial && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenTutorial();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center space-x-2.5 transition text-left"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                    <span>Panduan Pengguna</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Repositories Dropdown */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
            <button
              onClick={() => toggleSection('repos')}
              className="w-full px-3.5 py-2.5 bg-slate-50/80 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-800 transition"
            >
              <div className="flex items-center space-x-2">
                <span>Daftar Repositori</span>
                {isLoggedIn && (
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-mono">
                    {apps.length}
                  </span>
                )}
              </div>
              {openSections.repos ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {openSections.repos && (
              <div className="p-2 space-y-2">
                {!isLoggedIn ? (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-2">
                    <p>Kamu belum login ke akun Anda. Silakan login dulu.</p>
                    <button
                      onClick={() => {
                        onClose();
                        onOpenTokenModal();
                      }}
                      className="text-slate-900 font-semibold underline"
                    >
                      Isi Key dan Username
                    </button>
                  </div>
                ) : apps.length === 0 ? (
                  <div className="p-3 text-center text-[11px] text-slate-500">
                    Belum ada repositori.
                  </div>
                ) : (
                  <>
                    {apps.length > 4 && (
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                        <input
                          type="text"
                          value={repoFilter}
                          onChange={(e) => setRepoFilter(e.target.value)}
                          placeholder="Cari repo..."
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-2.5 py-1.5 text-[11px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-slate-900"
                        />
                      </div>
                    )}

                    <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
                      {filteredRepos.map((app) => {
                        const isExpanded = expandedRepoId === app.id;
                        const owner = user?.login || app.ownerLogin || 'user';
                        return (
                          <div key={app.id} className="rounded-lg border border-slate-100 bg-slate-50/60 overflow-hidden">
                            <button
                              onClick={() => setExpandedRepoId(isExpanded ? null : app.id)}
                              className="w-full px-2.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-100 transition text-left"
                            >
                              <div className="flex items-center space-x-2 min-w-0">
                                {app.isPrivate ? (
                                  <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                                ) : (
                                  <Globe className="w-3 h-3 text-slate-500 shrink-0" />
                                )}
                                <span className="font-mono text-[11px] font-medium text-slate-800 truncate">
                                  {app.repoName}
                                </span>
                              </div>
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                            </button>

                            {isExpanded && (
                              <div className="px-2 pb-2 pt-1 bg-white border-t border-slate-100 grid grid-cols-3 gap-1">
                                <button
                                  onClick={() => {
                                    onClose();
                                    onSelectAppForLogs(app);
                                  }}
                                  className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[10px] flex items-center justify-center space-x-1 transition"
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>Riwayat</span>
                                </button>
                                <button
                                  onClick={() => {
                                    onClose();
                                    onQuickRebuild(app);
                                  }}
                                  className="px-2 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-[10px] flex items-center justify-center space-x-1 transition"
                                >
                                  <Play className="w-2.5 h-2.5 fill-white" />
                                  <span>Rebuild</span>
                                </button>
                                <a
                                  href={`https://github.com/${owner}/${app.repoName}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[10px] flex items-center justify-center space-x-1 transition"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>GitHub</span>
                                </a>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Section 3: GitHub Profile Links */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
            <button
              onClick={() => toggleSection('github')}
              className="w-full px-3.5 py-2.5 bg-slate-50/80 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-800 transition"
            >
              <span>Tautan GitHub</span>
              {openSections.github ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {openSections.github && (
              <div className="p-1.5 space-y-0.5">
                {!isLoggedIn ? (
                  <div className="p-2.5 text-[11px] text-slate-500">
                    Login terlebih dahulu untuk membuka tautan profil GitHub.
                  </div>
                ) : (
                  <>
                    <a
                      href={user!.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-between transition"
                    >
                      <span className="flex items-center space-x-2.5">
                        <Github className="w-3.5 h-3.5 text-slate-500" />
                        <span>Profil</span>
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                    <a
                      href={`${user!.html_url}?tab=repositories`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-between transition"
                    >
                      <span className="flex items-center space-x-2.5">
                        <FolderGit2 className="w-3.5 h-3.5 text-slate-500" />
                        <span>Repositories</span>
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                    <a
                      href={`${user!.html_url}?tab=stars`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center justify-between transition"
                    >
                      <span className="flex items-center space-x-2.5">
                        <Star className="w-3.5 h-3.5 text-slate-500" />
                        <span>Stars</span>
                      </span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Section 4: Account & Security */}
          <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
            <button
              onClick={() => toggleSection('account')}
              className="w-full px-3.5 py-2.5 bg-slate-50/80 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-800 transition"
            >
              <span>Akun</span>
              {openSections.account ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {openSections.account && (
              <div className="p-1.5 space-y-0.5">
                <button
                  onClick={() => {
                    onClose();
                    onOpenTokenModal();
                  }}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center space-x-2.5 transition text-left"
                >
                  <Key className="w-3.5 h-3.5 text-slate-500" />
                  <span>{isLoggedIn ? 'Kelola Token dan Username' : 'Isi Key dan Username'}</span>
                </button>

                {isLoggedIn && (
                  <button
                    onClick={() => {
                      onLogout();
                      onClose();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-red-50 text-red-600 font-medium flex items-center space-x-2.5 transition text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar</span>
                  </button>
                )}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 flex items-center justify-between shrink-0">
          <span>Build Studio</span>
          <span className="font-mono">{isLoggedIn ? `@${user!.login}` : 'Unknown'}</span>
        </div>

      </aside>
    </div>
  );
};
