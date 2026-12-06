import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { TokenModal } from './components/TokenModal';
import { NewProjectWizard } from './components/NewProjectWizard';
import { GitHubExplorerModal } from './components/GitHubExplorerModal';
import { RepositoryList } from './components/RepositoryList';
import { BuildLogsModal } from './components/BuildLogsModal';
import { ProfileDrawer } from './components/ProfileDrawer';
import { OnboardingTutorialModal } from './components/OnboardingTutorialModal';
import { AppConfig, GitHubUser } from './types';
import { validateToken, getUserRepositories, getWorkflowRuns } from './utils/githubApi';

const LEGACY_SAMPLE_IDS = new Set([
  'shift-tracker',
  'absensi-karyawan',
  'quran-game',
  'kasir',
  'inventory',
]);

export default function App() {
  const [token, setToken] = useState<string>(() => {
    return localStorage.getItem('github_pat') || '';
  });
  const [customUsername, setCustomUsername] = useState<string>(() => {
    return localStorage.getItem('github_username') || '';
  });
  const [user, setUser] = useState<GitHubUser | null>(() => {
    const savedToken = localStorage.getItem('github_pat');
    const savedUser = localStorage.getItem('github_username');
    if (savedToken && savedUser) {
      return {
        login: savedUser,
        name: savedUser,
        avatar_url: `https://github.com/${savedUser}.png`,
        html_url: `https://github.com/${savedUser}`,
        public_repos: 0,
      };
    }
    return null;
  });
  const [isSyncingRepos, setIsSyncingRepos] = useState(false);

  const [apps, setApps] = useState<AppConfig[]>(() => {
    if (!localStorage.getItem('github_pat')) {
      return [];
    }
    const saved = localStorage.getItem('apk_gen_apps');
    if (saved) {
      try {
        const parsed: AppConfig[] = JSON.parse(saved);
        // Strip legacy personal sample entries if cached from older builds
        return parsed.filter(
          (a) => !(a.id.startsWith('init-') && LEGACY_SAMPLE_IDS.has(a.repoName))
        );
      } catch {
        return [];
      }
    }
    return [];
  });

  const [isTutorialOpen, setIsTutorialOpen] = useState(() => {
    return !localStorage.getItem('tutorial_completed') && !localStorage.getItem('github_pat');
  });
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(() => {
    const tutorialDone = Boolean(localStorage.getItem('tutorial_completed'));
    return tutorialDone && !localStorage.getItem('setup_completed');
  });
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [rebuildTargetApp, setRebuildTargetApp] = useState<AppConfig | null>(null);
  const [isExplorerOpen, setIsExplorerOpen] = useState(false);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const [selectedAppLogs, setSelectedAppLogs] = useState<AppConfig | null>(null);

  const syncWithGitHub = async (authToken: string) => {
    setIsSyncingRepos(true);
    try {
      const userData = await validateToken(authToken);
      setUser(userData);

      const realRepos = await getUserRepositories(authToken);
      if (realRepos && realRepos.length > 0) {
        const fetchedApps: AppConfig[] = await Promise.all(
          realRepos.map(async (repo: any) => {
            let status: 'queued' | 'in_progress' | 'completed' | 'success' | 'failure' | 'cancelled' = 'success';
            try {
              const runs = await getWorkflowRuns(authToken, repo.owner?.login || userData.login, repo.name);
              if (runs.length > 0) {
                const latestRun = runs[0];
                if (latestRun.status === 'in_progress' || latestRun.status === 'queued') {
                  status = 'in_progress';
                } else if (latestRun.conclusion === 'success') {
                  status = 'success';
                } else if (latestRun.conclusion === 'failure') {
                  status = 'failure';
                }
              }
            } catch {
              // ignore repos without workflow runs
            }

            const ownerLogin = repo.owner?.login || userData.login;
            const cleanOwner = ownerLogin.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app';
            const cleanSlug = repo.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app';

            return {
              id: repo.id.toString(),
              appName: repo.name.replace(/[-_]/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
              appId: `com.${cleanOwner}.${cleanSlug}`,
              repoName: repo.name,
              ownerLogin,
              isPrivate: repo.private,
              zipFileName: `${repo.name}.zip`,
              unzipFolder: 'app',
              nodeVersion: '22',
              javaVersion: '21',
              buildType: 'debug',
              enableGeminiKey: false,
              outputType: 'both',
              workflowName: 'Build Mobile App',
              branch: repo.default_branch || 'main',
              createdAt: repo.created_at || new Date().toISOString(),
              githubRepoUrl: repo.html_url,
              lastBuildStatus: status,
            };
          })
        );

        setApps(fetchedApps);
      } else {
        setApps([]);
      }
    } catch (e) {
      console.error('Failed to sync with GitHub:', e);
    } finally {
      setIsSyncingRepos(false);
    }
  };

  useEffect(() => {
    if (token) {
      syncWithGitHub(token);
    }
  }, [token]);

  useEffect(() => {
    localStorage.setItem('apk_gen_apps', JSON.stringify(apps));
  }, [apps]);

  const handleSaveToken = (newToken: string, newUsername: string, newUser: GitHubUser | null) => {
    setToken(newToken);
    setCustomUsername(newUsername);
    setUser(newUser);
    if (newUsername) {
      localStorage.setItem('github_username', newUsername);
    } else {
      localStorage.removeItem('github_username');
    }
    if (newToken) {
      localStorage.setItem('github_pat', newToken);
      syncWithGitHub(newToken);
    } else {
      localStorage.removeItem('github_pat');
      if (!newUsername && !newUser) {
        setApps([]);
        localStorage.removeItem('apk_gen_apps');
      }
    }
    localStorage.setItem('setup_completed', 'true');
    setIsTokenModalOpen(false);
  };

  const handleAppCreated = (newApp: AppConfig) => {
    setApps((prev) => [newApp, ...prev.filter((a) => a.repoName !== newApp.repoName)]);
    if (token) {
      setTimeout(() => syncWithGitHub(token), 3000);
    }
  };

  const handleOpenRebuildWizard = (app: AppConfig) => {
    setRebuildTargetApp(app);
    setIsNewProjectOpen(true);
  };

  return (
    <div className="min-h-screen max-w-full overflow-x-hidden bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-slate-200 selection:text-slate-950">
      
      <Navbar
        user={user}
        hasToken={Boolean(token)}
        onOpenProfileDrawer={() => setIsProfileDrawerOpen(true)}
        onOpenTokenModal={() => setIsTokenModalOpen(true)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <RepositoryList
          apps={apps}
          user={user}
          hasToken={Boolean(token)}
          isSyncingRepos={isSyncingRepos}
          onSyncGitHub={user && token ? () => syncWithGitHub(token) : undefined}
          onOpenNewProject={() => {
            setRebuildTargetApp(null);
            setIsNewProjectOpen(true);
          }}
          onOpenExplorer={() => setIsExplorerOpen(true)}
          onOpenTokenModal={() => setIsTokenModalOpen(true)}
          onSelectAppForLogs={(app) => {
            setSelectedAppLogs(app);
            setApps((prev) => {
              const target = prev.find((a) => a.id === app.id);
              if (!target) return prev;
              const others = prev.filter((a) => a.id !== app.id);
              return [target, ...others];
            });
          }}
          onQuickRebuild={handleOpenRebuildWizard}
        />
      </main>

      <GitHubExplorerModal
        isOpen={isExplorerOpen}
        onClose={() => setIsExplorerOpen(false)}
        token={token}
        username={customUsername || user?.login}
        onOpenTokenModal={() => {
          setIsExplorerOpen(false);
          setIsTokenModalOpen(true);
        }}
      />

      <TokenModal
        isOpen={isTokenModalOpen}
        onClose={() => setIsTokenModalOpen(false)}
        token={token}
        username={customUsername}
        onSaveToken={handleSaveToken}
        currentUser={user}
      />

      <NewProjectWizard
        isOpen={isNewProjectOpen}
        onClose={() => {
          setIsNewProjectOpen(false);
          setRebuildTargetApp(null);
        }}
        user={user}
        token={token}
        onOpenTokenModal={() => setIsTokenModalOpen(true)}
        onAppCreated={handleAppCreated}
        recentApps={user && token ? apps : []}
        rebuildApp={rebuildTargetApp}
        onOpenBuildLogs={(app) => {
          setIsNewProjectOpen(false);
          setRebuildTargetApp(null);
          setSelectedAppLogs(app);
        }}
      />

      <BuildLogsModal
        app={selectedAppLogs}
        token={token}
        userLogin={user?.login || 'User'}
        onClose={() => setSelectedAppLogs(null)}
      />

      <ProfileDrawer
        isOpen={isProfileDrawerOpen}
        onClose={() => setIsProfileDrawerOpen(false)}
        user={user}
        hasToken={Boolean(token)}
        apps={apps}
        isSyncingRepos={isSyncingRepos}
        onSyncGitHub={user && token ? () => syncWithGitHub(token) : undefined}
        onOpenNewProject={() => {
          setRebuildTargetApp(null);
          setIsNewProjectOpen(true);
        }}
        onOpenExplorer={() => setIsExplorerOpen(true)}
        onOpenTokenModal={() => setIsTokenModalOpen(true)}
        onSelectAppForLogs={(app) => setSelectedAppLogs(app)}
        onQuickRebuild={handleOpenRebuildWizard}
        onLogout={() => handleSaveToken('', '', null)}
        onOpenTutorial={() => setIsTutorialOpen(true)}
      />

      <OnboardingTutorialModal
        isOpen={isTutorialOpen}
        onSkipToAccount={() => {
          localStorage.setItem('tutorial_completed', 'true');
          setIsTutorialOpen(false);
          setIsTokenModalOpen(true);
        }}
        onCompleteToAccount={() => {
          localStorage.setItem('tutorial_completed', 'true');
          setIsTutorialOpen(false);
          setIsTokenModalOpen(true);
        }}
      />

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-400">
        Build Studio
      </footer>

    </div>
  );
}
