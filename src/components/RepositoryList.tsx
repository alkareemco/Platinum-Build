import React, { useState } from 'react';
import {
  Smartphone,
  Play,
  Clock,
  Search,
  Github,
  RefreshCw,
  Plus,
  FolderGit2,
  Shield,
  Key
} from 'lucide-react';
import { AppConfig, GitHubUser } from '../types';

interface RepositoryListProps {
  apps: AppConfig[];
  user: GitHubUser | null;
  hasToken: boolean;
  isSyncingRepos?: boolean;
  onSyncGitHub?: () => void;
  onOpenNewProject: () => void;
  onOpenExplorer?: () => void;
  onOpenTokenModal: () => void;
  onSelectAppForLogs: (app: AppConfig) => void;
  onQuickRebuild: (app: AppConfig) => void;
}

export const RepositoryList: React.FC<RepositoryListProps> = ({
  apps,
  user,
  hasToken,
  isSyncingRepos,
  onSyncGitHub,
  onOpenNewProject,
  onOpenExplorer,
  onOpenTokenModal,
  onSelectAppForLogs,
  onQuickRebuild,
}) => {
  const [search, setSearch] = useState('');
  const isLoggedIn = Boolean(user && hasToken);

  const filteredApps = isLoggedIn
    ? apps.filter(
        (app) =>
          app.appName.toLowerCase().includes(search.toLowerCase()) ||
          app.repoName.toLowerCase().includes(search.toLowerCase()) ||
          app.appId.toLowerCase().includes(search.toLowerCase())
      )
    : [];

  return (
    <div className="space-y-7 max-w-full overflow-x-hidden">
      
      {/* Platinum Banking Card Hero - Centered & Symmetrical */}
      <div className="relative mx-auto max-w-3xl rounded-3xl bg-gradient-to-br from-zinc-900 via-slate-800 to-zinc-950 p-7 sm:p-10 text-white shadow-2xl border border-slate-700/70 overflow-hidden">
        {/* Metallic Platinum Sheen */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.14),_transparent_65%)] pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Platinum Card Emblem */}
          <div className="flex items-center space-x-2 text-slate-300 mb-3">
            <Shield className="w-3.5 h-3.5 text-slate-300" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-300">
              Platinum Build
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Build Studio
          </h1>

          <div className="mt-1.5 text-xs font-mono text-slate-400">
            {isLoggedIn ? `@${user!.login}` : 'Unknown'}
          </div>

          {/* Symmetrical Centered Actions */}
          <div className="mt-7 flex flex-row items-center justify-center gap-3 w-full max-w-xs sm:max-w-sm">
            <button
              onClick={onOpenNewProject}
              className="flex-1 py-2.5 px-5 rounded-xl bg-gradient-to-b from-white to-slate-200 hover:from-white hover:to-white text-slate-950 font-semibold text-xs sm:text-sm shadow-lg transition flex items-center justify-center space-x-2 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 text-slate-900 shrink-0" />
              <span>Generate</span>
            </button>

            {onOpenExplorer && (
              <button
                onClick={onOpenExplorer}
                className="flex-1 py-2.5 px-5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-medium text-xs sm:text-sm transition flex items-center justify-center space-x-2 active:scale-[0.98]"
              >
                <FolderGit2 className="w-4 h-4 text-slate-200 shrink-0" />
                <span>Repositori</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {!isLoggedIn ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4 shadow-2xs">
          <Key className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <h3 className="font-semibold text-sm text-slate-900">Belum Login</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Kamu belum login ke akun Anda. Silakan login dulu dengan mengisi username dan key GitHub.
            </p>
          </div>
          <button
            onClick={onOpenTokenModal}
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
          >
            <Key className="w-3.5 h-3.5" />
            <span>Isi Key dan Username</span>
          </button>
        </div>
      ) : (
        <>
          {/* Filter & Search Section */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari repositori..."
                  className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-slate-900 shadow-2xs"
                />
              </div>

              {onSyncGitHub && (
                <button
                  onClick={onSyncGitHub}
                  disabled={isSyncingRepos}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-slate-950 hover:border-slate-300 transition flex items-center space-x-2 text-xs font-medium shadow-2xs self-start sm:self-auto shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingRepos ? 'animate-spin text-slate-900' : 'text-slate-500'}`} />
                  <span>{isSyncingRepos ? 'Menyinkronkan...' : 'Sync'}</span>
                </button>
              )}
            </div>

            <div className="text-xs text-slate-500 font-medium pl-0.5">
              {filteredApps.length} repositori
            </div>
          </div>

          {/* Repository Cards Grid */}
          {filteredApps.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4 shadow-2xs">
              <Smartphone className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h3 className="font-semibold text-sm text-slate-900">Belum ada repositori</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Klik Generate untuk memulai proyek baru atau Sync untuk memuat ulang.
                </p>
              </div>
              <button
                onClick={onOpenNewProject}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
          ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredApps.map((app) => {
            const repoOwner = user?.login || app.ownerLogin || 'user';
            const repoFull = `${repoOwner}/${app.repoName}`;

            return (
              <div
                key={app.id}
                className="bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 shadow-2xs hover:shadow-sm flex flex-col justify-between space-y-4 transition-all duration-150"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 text-sm truncate">{app.appName}</h3>
                        <a
                          href={`https://github.com/${repoFull}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-mono text-slate-500 hover:text-slate-900 hover:underline flex items-center space-x-1 truncate"
                        >
                          <Github className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{repoFull}</span>
                        </a>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-medium uppercase tracking-wide shrink-0 ${
                        app.lastBuildStatus === 'in_progress'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : app.lastBuildStatus === 'success'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {app.lastBuildStatus === 'in_progress' ? 'Building' : 'Ready'}
                    </span>
                  </div>

                  <div className="bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-100 text-[11px] font-mono flex items-center justify-between gap-2">
                    <span className="text-slate-500 shrink-0">Package</span>
                    <span className="text-slate-800 font-medium truncate">{app.appId}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  {onOpenExplorer && (
                    <button
                      onClick={onOpenExplorer}
                      className="py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[11px] transition flex items-center space-x-1"
                    >
                      <Github className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  )}

                  <button
                    onClick={() => onSelectAppForLogs(app)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[11px] transition flex items-center justify-center space-x-1"
                  >
                    <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                    <span className="truncate">Riwayat</span>
                  </button>

                  <button
                    onClick={() => onQuickRebuild(app)}
                    className="py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-[11px] transition flex items-center space-x-1 shrink-0"
                  >
                    <Play className="w-3 h-3 fill-white shrink-0" />
                    <span>Rebuild</span>
                  </button>
                </div>

              </div>
            );
          })}
        </div>
      )}
        </>
      )}

    </div>
  );
};
