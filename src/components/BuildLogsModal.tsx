import React, { useEffect, useState } from 'react';
import { RefreshCw, Download, ExternalLink, X, Play, Package, Tag } from 'lucide-react';
import { AppConfig, WorkflowRun, Artifact, ReleaseInfo } from '../types';
import {
  getWorkflowRuns,
  getRunArtifacts,
  getLatestRelease,
  listReleases,
  ensureWorkflowAndTrigger,
} from '../utils/githubApi';

interface BuildLogsModalProps {
  app: AppConfig | null;
  token: string;
  userLogin: string;
  onClose: () => void;
}

export const BuildLogsModal: React.FC<BuildLogsModalProps> = ({
  app,
  token,
  userLogin,
  onClose,
}) => {
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedRun, setSelectedRun] = useState<WorkflowRun | null>(null);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [releases, setReleases] = useState<ReleaseInfo[]>([]);
  const [latestRelease, setLatestRelease] = useState<ReleaseInfo | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [downloadingArtifactId, setDownloadingArtifactId] = useState<number | null>(null);
  const [triggerError, setTriggerError] = useState<string | null>(null);

  useEffect(() => {
    if (app && token && userLogin) {
      fetchLogs();
    }
  }, [app, token, userLogin]);

  const fetchLogs = async () => {
    if (!app) return;
    setLoading(true);
    setTriggerError(null);
    const targetOwner = app.ownerLogin || userLogin;
    try {
      const [runList, releaseList, latestRel] = await Promise.all([
        getWorkflowRuns(token, targetOwner, app.repoName),
        listReleases(token, targetOwner, app.repoName),
        getLatestRelease(token, targetOwner, app.repoName),
      ]);
      setRuns(runList);
      setReleases(releaseList);
      setLatestRelease(latestRel);
      if (runList.length > 0) {
        setSelectedRun(runList[0]);
        const arts = await getRunArtifacts(token, targetOwner, app.repoName, runList[0].id);
        setArtifacts(arts);
      } else {
        setSelectedRun(null);
        setArtifacts([]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectRun = async (run: WorkflowRun) => {
    setSelectedRun(run);
    if (app) {
      const targetOwner = app.ownerLogin || userLogin;
      const arts = await getRunArtifacts(token, targetOwner, app.repoName, run.id);
      setArtifacts(arts);
    }
  };

  const handleTriggerRebuild = async () => {
    if (!app) return;
    setDispatching(true);
    setTriggerError(null);
    const targetOwner = app.ownerLogin || userLogin;
    try {
      await ensureWorkflowAndTrigger(token, targetOwner, app.repoName, app);
      setTimeout(() => {
        fetchLogs();
        setDispatching(false);
      }, 3000);
    } catch (e: any) {
      setTriggerError(`Gagal memicu build: ${e?.message || 'Periksa izin token GitHub.'}`);
      setDispatching(false);
    }
  };

  const handleAuthenticatedArtifactDownload = async (art: Artifact) => {
    if (!token) return;
    setDownloadingArtifactId(art.id);
    setTriggerError(null);
    try {
      const res = await fetch(art.archive_download_url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${art.name}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
    } catch (e: any) {
      setTriggerError(`Gagal mengunduh artifact: ${e?.message || 'Periksa akses token.'}`);
    } finally {
      setDownloadingArtifactId(null);
    }
  };

  if (!app) return null;

  const targetOwner = app.ownerLogin || userLogin;
  const apkSlug =
    (app.appName || app.repoName).toLowerCase().replace(/[^a-z0-9]/g, '') || 'app';
  const buildMode = app.buildType || 'debug';
  const expectedApkName = `${apkSlug}-${buildMode}.apk`;

  const matchedRelease: ReleaseInfo | null = selectedRun
    ? releases.find(
        (r) =>
          r.tag_name === `v${selectedRun.run_number}` ||
          r.tag_name === `v${selectedRun.run_number}-ios`
      ) || latestRelease
    : latestRelease;

  const getDirectDownloadUrlForArtifact = (art: Artifact): string | null => {
    if (!selectedRun) return null;
    if (matchedRelease && matchedRelease.assets.length > 0) {
      const preferred =
        matchedRelease.assets.find((a) => a.name.endsWith('.apk') || a.name.endsWith('.ipa')) ||
        matchedRelease.assets[0];
      if (preferred?.browser_download_url) {
        return preferred.browser_download_url;
      }
    }
    if (!app.isPrivate && selectedRun.conclusion === 'success' && app.outputType !== 'artifact') {
      const isIos = art.name.toLowerCase().includes('ipa');
      const fallbackFile = isIos ? `${apkSlug}-iOS-${buildMode}.ipa` : expectedApkName;
      return `https://github.com/${targetOwner}/${app.repoName}/releases/download/v${selectedRun.run_number}/${fallbackFile}`;
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden text-slate-800">
        
        <div className="px-6 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-base flex items-center space-x-2">
              <span>Riwayat Build</span>
              <span className="text-slate-400 font-mono text-xs">{targetOwner}/{app.repoName}</span>
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">{app.appId}</p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={fetchLogs}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 transition"
              title="Muat Ulang"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {triggerError && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 flex items-center justify-between text-xs font-medium text-red-700">
            <span>{triggerError}</span>
            <button onClick={() => setTriggerError(null)} className="text-red-500 hover:text-red-800">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs bg-slate-50/50">
          
          <div className="space-y-3 md:border-r md:border-slate-200 md:pr-5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 uppercase tracking-wider text-[11px]">Workflow</span>
              <button
                onClick={handleTriggerRebuild}
                disabled={dispatching}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-[11px] flex items-center space-x-1 transition disabled:opacity-50"
              >
                <Play className="w-3 h-3 fill-white" />
                <span>{dispatching ? 'Memproses...' : 'Jalankan'}</span>
              </button>
            </div>

            {loading ? (
              <div className="py-8 text-center text-slate-500 font-mono">Memuat...</div>
            ) : runs.length === 0 ? (
              <div className="p-4 bg-white border border-slate-200 rounded-xl text-slate-500 text-center">
                Belum ada riwayat build.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {runs.map((run) => (
                  <div
                    key={run.id}
                    onClick={() => handleSelectRun(run)}
                    className={`p-3 rounded-xl border cursor-pointer transition ${
                      selectedRun?.id === run.id
                        ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold">Run #{run.run_number}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase ${
                          run.conclusion === 'success'
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : run.status === 'in_progress'
                            ? 'bg-amber-500/15 text-amber-600'
                            : 'bg-red-500/15 text-red-600'
                        }`}
                      >
                        {run.status === 'in_progress' ? 'Proses' : run.conclusion || 'Jalan'}
                      </span>
                    </div>
                    <div className={`text-[10px] truncate ${selectedRun?.id === run.id ? 'text-slate-300' : 'text-slate-500'}`}>
                      {run.head_commit?.message || 'Build commit'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-2 space-y-5">
            {selectedRun ? (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 text-sm">Run #{selectedRun.run_number}</span>
                    <a
                      href={selectedRun.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-slate-700 hover:text-slate-950 hover:underline flex items-center space-x-1 font-medium"
                    >
                      <span>Buka Actions</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="text-slate-600 text-xs font-mono">
                    Status: <strong className="text-slate-900">{selectedRun.status}</strong> • Hasil: <strong className="text-slate-900">{selectedRun.conclusion || 'Proses'}</strong>
                  </div>
                </div>

                {matchedRelease && matchedRelease.assets.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-semibold text-slate-700 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                      <Tag className="w-3.5 h-3.5 text-slate-500" />
                      <span>Release {matchedRelease.tag_name}</span>
                    </h4>
                    <div className="space-y-2">
                      {matchedRelease.assets.map((asset) => {
                        const directUrl =
                          asset.browser_download_url ||
                          `https://github.com/${targetOwner}/${app.repoName}/releases/download/${matchedRelease.tag_name}/${asset.name}`;
                        return (
                          <div key={asset.id} className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 text-xs font-mono truncate">{asset.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono truncate">
                                {(asset.size / (1024 * 1024)).toFixed(2)} MB
                              </div>
                            </div>
                            <a
                              href={directUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-xs flex items-center space-x-1.5 transition shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Unduh APK</span>
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <h4 className="font-semibold text-slate-700 text-xs uppercase tracking-wider flex items-center space-x-1.5">
                    <Package className="w-3.5 h-3.5 text-slate-500" />
                    <span>Artifacts</span>
                  </h4>
                  {artifacts.length === 0 ? (
                    <div className="p-4 bg-white border border-slate-200 rounded-xl text-slate-500 text-center font-mono text-[11px]">
                      {selectedRun.status === 'in_progress'
                        ? 'Proses build sedang berjalan di GitHub Actions...'
                        : 'Tidak ada artifact pada run ini.'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {artifacts.map((art) => {
                        const releaseDirectUrl = getDirectDownloadUrlForArtifact(art);
                        return (
                          <div key={art.id} className="p-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 text-xs font-mono truncate">{art.name}</div>
                              <div className="text-[10px] text-slate-500">
                                {(art.size_in_bytes / (1024 * 1024)).toFixed(2)} MB • {new Date(art.created_at).toLocaleTimeString()}
                              </div>
                            </div>
                            {releaseDirectUrl ? (
                              <a
                                href={releaseDirectUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-xs flex items-center space-x-1.5 transition shrink-0"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Unduh</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAuthenticatedArtifactDownload(art)}
                                disabled={downloadingArtifactId === art.id}
                                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-xs flex items-center space-x-1.5 transition disabled:opacity-50 shrink-0"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{downloadingArtifactId === art.id ? 'Mengunduh...' : 'Unduh ZIP'}</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>
            ) : (
              <div className="py-12 text-center text-slate-500 font-mono">
                Pilih salah satu riwayat di sebelah kiri.
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
};
