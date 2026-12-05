import React, { useState, useEffect } from 'react';
import {
  Folder,
  File,
  Trash2,
  Edit3,
  Plus,
  ArrowLeft,
  RefreshCw,
  Search,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  X,
  Github,
  Save,
  FileCode,
  Globe,
  Lock,
} from 'lucide-react';
import { GitHubRepoItem, GitHubFileItem } from '../types';
import {
  listUserRepos,
  deleteRepository,
  getRepoContents,
  getFileContent,
  updateRepoFile,
  deleteRepoFile,
} from '../utils/githubApi';

interface GitHubExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  username?: string;
  onOpenTokenModal?: () => void;
}

export const GitHubExplorerModal: React.FC<GitHubExplorerModalProps> = ({
  isOpen,
  onClose,
  token,
  username = '',
  onOpenTokenModal,
}) => {
  // Navigation & State
  const [view, setView] = useState<'repos' | 'tree' | 'editor'>('repos');
  const [repos, setRepos] = useState<GitHubRepoItem[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Current Repo & Tree State
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepoItem | null>(null);
  const [currentPath, setCurrentPath] = useState('');
  const [fileItems, setFileItems] = useState<GitHubFileItem[]>([]);
  const [loadingTree, setLoadingTree] = useState(false);

  // Editor State
  const [selectedFile, setSelectedFile] = useState<{
    path: string;
    content: string;
    sha?: string;
    isNew?: boolean;
  } | null>(null);
  const [fileContentInput, setFileContentInput] = useState('');
  const [filePathInput, setFilePathInput] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [savingFile, setSavingFile] = useState(false);

  // Status & Notification
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (token) {
        loadRepos();
      } else {
        setRepos([]);
        setErrorMsg(null);
      }
    }
  }, [isOpen, token, username]);

  const loadRepos = async () => {
    if (!token) {
      setRepos([]);
      return;
    }
    setLoadingRepos(true);
    setErrorMsg(null);
    try {
      const data = await listUserRepos(token, username);
      setRepos(data);
    } catch (err: any) {
      setErrorMsg('Gagal memuat daftar repositori. Pastikan kredensial valid dan koneksi stabil.');
    } finally {
      setLoadingRepos(false);
    }
  };

  const handleDeleteRepo = async (repo: GitHubRepoItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) {
      setErrorMsg('Personal Access Token dengan izin delete_repo diperlukan untuk menghapus repositori.');
      return;
    }
    const confirmName = prompt(
      `Repositori "${repo.full_name}" akan dihapus permanen. Ketik "${repo.name}" untuk konfirmasi:`
    );
    if (confirmName !== repo.name) {
      if (confirmName !== null) {
        setErrorMsg('Nama repositori tidak cocok. Penghapusan dibatalkan.');
      }
      return;
    }

    try {
      setLoadingRepos(true);
      await deleteRepository(token, repo.owner.login, repo.name);
      setSuccessMsg(`Repositori "${repo.name}" berhasil dihapus.`);
      setRepos((prev) => prev.filter((r) => r.id !== repo.id));
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(`Gagal menghapus repositori: ${err.message || 'Pastikan token memiliki scope delete_repo'}`);
    } finally {
      setLoadingRepos(false);
    }
  };

  const handleOpenRepo = async (repo: GitHubRepoItem) => {
    setSelectedRepo(repo);
    setCurrentPath('');
    setView('tree');
    await loadTree(repo, '');
  };

  const loadTree = async (repo: GitHubRepoItem, path: string) => {
    setLoadingTree(true);
    setErrorMsg(null);
    try {
      const items = await getRepoContents(token, repo.owner.login, repo.name, path);
      // Sort: directories first, then files alphabetically
      const sorted = items.sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name);
        return a.type === 'dir' ? -1 : 1;
      });
      setFileItems(sorted);
      setCurrentPath(path);
    } catch (err: any) {
      setErrorMsg(`Gagal membaca direktori "${path || 'root'}": ${err.message || ''}`);
    } finally {
      setLoadingTree(false);
    }
  };

  const handleOpenFolder = (item: GitHubFileItem) => {
    if (!selectedRepo) return;
    loadTree(selectedRepo, item.path);
  };

  const handleOpenFile = async (item: GitHubFileItem) => {
    if (!selectedRepo) return;
    setLoadingFile(true);
    setErrorMsg(null);
    setView('editor');
    try {
      const { content, sha } = await getFileContent(token, selectedRepo.owner.login, selectedRepo.name, item.path);
      setSelectedFile({
        path: item.path,
        content,
        sha,
        isNew: false,
      });
      setFilePathInput(item.path);
      setFileContentInput(content);
      setCommitMessage(`Update ${item.path}`);
    } catch (err: any) {
      setErrorMsg(`Gagal membuka file: ${err.message || 'File mungkin biner atau terlalu besar'}`);
      setView('tree');
    } finally {
      setLoadingFile(false);
    }
  };

  const handleCreateNewFile = () => {
    const defaultPath = currentPath ? `${currentPath}/new-file.txt` : 'new-file.txt';
    setSelectedFile({
      path: defaultPath,
      content: '',
      isNew: true,
    });
    setFilePathInput(defaultPath);
    setFileContentInput('');
    setCommitMessage(`Create ${defaultPath}`);
    setView('editor');
  };

  const handleSaveFile = async () => {
    if (!selectedRepo || !selectedFile) return;
    if (!token) {
      setErrorMsg('Token GitHub diperlukan untuk menyimpan perubahan berkas.');
      return;
    }
    const cleanPath = filePathInput.trim();
    if (!cleanPath) {
      setErrorMsg('Path berkas tidak boleh kosong.');
      return;
    }

    setSavingFile(true);
    setErrorMsg(null);
    try {
      const res = await updateRepoFile(
        token,
        selectedRepo.owner.login,
        selectedRepo.name,
        cleanPath,
        fileContentInput,
        commitMessage || `Update ${cleanPath}`,
        selectedFile.isNew ? undefined : selectedFile.sha
      );
      setSuccessMsg(`Berkas "${cleanPath}" berhasil disimpan.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      setSelectedFile({
        path: cleanPath,
        content: fileContentInput,
        sha: res.sha,
        isNew: false,
      });
    } catch (err: any) {
      setErrorMsg(`Gagal menyimpan berkas: ${err.message || 'Periksa hak akses token'}`);
    } finally {
      setSavingFile(false);
    }
  };

  const handleDeleteFile = async (itemPath: string, sha: string) => {
    if (!selectedRepo) return;
    if (!token) {
      setErrorMsg('Token GitHub diperlukan untuk menghapus berkas.');
      return;
    }
    if (!confirm(`Hapus berkas "${itemPath}" dari GitHub?`)) return;

    try {
      setLoadingTree(true);
      await deleteRepoFile(
        token,
        selectedRepo.owner.login,
        selectedRepo.name,
        itemPath,
        `Delete ${itemPath}`,
        sha
      );
      setSuccessMsg(`Berkas "${itemPath}" berhasil dihapus.`);
      setTimeout(() => setSuccessMsg(null), 4000);
      if (view === 'editor') {
        setView('tree');
      }
      await loadTree(selectedRepo, currentPath);
    } catch (err: any) {
      setErrorMsg(`Gagal menghapus berkas: ${err.message || ''}`);
    } finally {
      setLoadingTree(false);
    }
  };

  if (!isOpen) return null;

  const filteredRepos = repos.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.description && r.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-5xl w-full h-[88vh] flex flex-col text-slate-800 shadow-2xl overflow-hidden relative">
        
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white shrink-0">
              <Github className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-base tracking-tight text-white">
                Repositori
              </h3>
              <p className="text-xs text-slate-400">
                Kelola berkas dan repositori GitHub
              </p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Alerts */}
        {successMsg && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 flex items-center justify-between text-xs font-semibold text-emerald-800 shrink-0 animate-in fade-in">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-900">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-2.5 flex items-center justify-between text-xs font-semibold text-red-800 shrink-0 animate-in fade-in">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="text-red-600 hover:text-red-900">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* VIEW 1: REPOSITORY LIST */}
        {view === 'repos' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/50">
            <div className="p-4 sm:p-6 border-b border-slate-200/80 bg-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari repositori..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center space-x-2 justify-end">
                <button
                  onClick={loadRepos}
                  disabled={loadingRepos}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingRepos ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>

            {/* Repos Grid */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {!token ? (
                <div className="h-64 flex flex-col items-center justify-center space-y-3 text-center p-6 border-2 border-dashed border-slate-200 rounded-2xl bg-white">
                  <Lock className="w-9 h-9 text-slate-300" />
                  <h4 className="font-semibold text-slate-800">Belum Login</h4>
                  <p className="text-xs text-slate-500 max-w-sm">
                    Kamu belum login ke akun Anda. Silakan login dulu dengan mengisi username dan key GitHub.
                  </p>
                  {onOpenTokenModal && (
                    <button
                      onClick={onOpenTokenModal}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                    >
                      Isi Key dan Username
                    </button>
                  )}
                </div>
              ) : loadingRepos ? (
                <div className="h-64 flex flex-col items-center justify-center space-y-3">
                  <RefreshCw className="w-7 h-7 text-slate-600 animate-spin" />
                  <p className="text-xs font-medium text-slate-500">Memuat repositori...</p>
                </div>
              ) : filteredRepos.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center space-y-3 text-center p-6 border-2 border-dashed border-slate-200 rounded-2xl">
                  <Folder className="w-10 h-10 text-slate-300" />
                  <h4 className="font-semibold text-slate-700">Repositori Kosong</h4>
                  <p className="text-xs text-slate-500 max-w-sm">
                    {searchQuery
                      ? `Tidak ada repositori yang cocok dengan "${searchQuery}".`
                      : 'Belum ada repositori di akun ini atau periksa token GitHub.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredRepos.map((repo) => (
                    <div
                      key={repo.id}
                      onClick={() => handleOpenRepo(repo)}
                      className="bg-white border border-slate-200 hover:border-slate-400 rounded-2xl p-4 shadow-2xs hover:shadow-md transition cursor-pointer flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <Folder className="w-4 h-4 text-slate-700 shrink-0 transition" />
                            <h4 className="font-semibold text-sm text-slate-900 truncate">
                              {repo.name}
                            </h4>
                          </div>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase shrink-0 ${
                              repo.private
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {repo.private ? <Lock className="w-2.5 h-2.5 inline mr-1" /> : <Globe className="w-2.5 h-2.5 inline mr-1" />}
                            {repo.private ? 'Private' : 'Public'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-500 line-clamp-2 mb-3 h-8">
                          {repo.description || 'Tidak ada deskripsi'}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                        <span className="text-[11px] font-mono">{repo.default_branch}</span>
                        <div className="flex items-center space-x-1.5">
                          <a
                            href={repo.html_url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-900 transition"
                            title="Buka di GitHub"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={(e) => handleDeleteRepo(repo, e)}
                            className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-600 transition"
                            title="Hapus Repositori"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: FILE TREE (EXPLORER) */}
        {view === 'tree' && selectedRepo && (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/30">
            {/* Breadcrumb & Navigation Header */}
            <div className="px-6 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-2 text-xs font-bold text-slate-700">
                <button
                  onClick={() => setView('repos')}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Daftar Repo</span>
                </button>
                <span className="text-slate-300">/</span>
                <span className="text-slate-900 font-mono font-semibold">{selectedRepo.name}</span>
                {currentPath.split('/').filter(Boolean).map((part, idx, arr) => (
                  <React.Fragment key={idx}>
                    <span className="text-slate-300">/</span>
                    <button
                      onClick={() => loadTree(selectedRepo, arr.slice(0, idx + 1).join('/'))}
                      className="hover:text-slate-900 transition font-mono"
                    >
                      {part}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={handleCreateNewFile}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>File Baru</span>
                </button>
                <button
                  onClick={() => loadTree(selectedRepo, currentPath)}
                  disabled={loadingTree}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                  title="Muat Ulang"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingTree ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Tree List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {loadingTree ? (
                <div className="h-64 flex flex-col items-center justify-center space-y-3">
                  <RefreshCw className="w-7 h-7 text-slate-600 animate-spin" />
                  <p className="text-xs font-medium text-slate-500">Membaca berkas...</p>
                </div>
              ) : fileItems.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center space-y-3 text-center p-6 border-2 border-dashed border-slate-200 rounded-2xl bg-white">
                  <File className="w-10 h-10 text-slate-300" />
                  <h4 className="font-semibold text-slate-700">Folder Kosong</h4>
                  <p className="text-xs text-slate-500">Pilih File Baru untuk menambahkan berkas.</p>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100">
                  {currentPath && (
                    <div
                      onClick={() => {
                        const parts = currentPath.split('/');
                        parts.pop();
                        loadTree(selectedRepo, parts.join('/'));
                      }}
                      className="px-4 py-3 hover:bg-slate-50 cursor-pointer flex items-center space-x-3 text-xs font-semibold text-slate-700 transition"
                    >
                      <Folder className="w-4 h-4 text-slate-600" />
                      <span>..</span>
                    </div>
                  )}

                  {fileItems.map((item) => (
                    <div
                      key={item.sha}
                      onClick={() => (item.type === 'dir' ? handleOpenFolder(item) : handleOpenFile(item))}
                      className="px-4 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between text-xs transition group"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        {item.type === 'dir' ? (
                          <Folder className="w-4 h-4 text-amber-500 shrink-0 fill-amber-500/20" />
                        ) : (
                          <FileCode className="w-4 h-4 text-slate-600 shrink-0" />
                        )}
                        <span className="font-mono font-medium text-slate-800 group-hover:text-slate-950 truncate">
                          {item.name}
                        </span>
                      </div>

                      <div className="flex items-center space-x-3 text-slate-400 shrink-0">
                        {item.type !== 'dir' && (
                          <span className="text-[11px] font-mono text-slate-400">
                            {(item.size / 1024).toFixed(1)} KB
                          </span>
                        )}
                        <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition">
                          {item.type !== 'dir' && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenFile(item);
                              }}
                              className="p-1 hover:bg-slate-200 rounded text-slate-700"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (item.type === 'dir') {
                                setErrorMsg('Untuk menghapus folder, hapus isi berkasnya terlebih dahulu.');
                              } else {
                                handleDeleteFile(item.path, item.sha);
                              }
                            }}
                            className="p-1 hover:bg-red-100 rounded text-red-600"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 3: CODE / FILE EDITOR */}
        {view === 'editor' && selectedRepo && selectedFile && (
          <div className="flex-1 flex flex-col overflow-hidden bg-white">
            {/* Editor Top Bar */}
            <div className="px-6 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-3 min-w-0">
                <button
                  onClick={() => setView('tree')}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-white hover:bg-slate-200 border border-slate-200 rounded-xl text-slate-700 text-xs font-semibold transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali</span>
                </button>
                <div className="flex items-center space-x-2 min-w-0">
                  <FileCode className="w-4 h-4 text-slate-600 shrink-0" />
                  {selectedFile.isNew ? (
                    <input
                      type="text"
                      value={filePathInput}
                      onChange={(e) => setFilePathInput(e.target.value)}
                      placeholder="src/index.ts"
                      className="bg-white border border-slate-300 rounded-xl px-2.5 py-1 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  ) : (
                    <span className="font-mono font-bold text-xs text-slate-800 truncate">
                      {filePathInput}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                {!selectedFile.isNew && selectedFile.sha && (
                  <button
                    onClick={() => handleDeleteFile(selectedFile.path, selectedFile.sha!)}
                    className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                )}
                <button
                  onClick={handleSaveFile}
                  disabled={savingFile || loadingFile}
                  className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition disabled:opacity-50"
                >
                  <Save className={`w-3.5 h-3.5 ${savingFile ? 'animate-spin' : ''}`} />
                  <span>{savingFile ? 'Menyimpan...' : 'Simpan'}</span>
                </button>
              </div>
            </div>

            <div className="px-6 py-2 bg-slate-100 border-b border-slate-200 flex items-center space-x-3 text-xs shrink-0">
              <span className="font-medium text-slate-600 shrink-0">Pesan Commit</span>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Ringkasan perubahan..."
                className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1 text-xs text-slate-800 focus:outline-none focus:border-slate-900"
              />
            </div>

            {/* Textarea Editor */}
            <div className="flex-1 relative overflow-hidden flex flex-col bg-slate-950">
              {loadingFile ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-3 text-slate-300">
                  <RefreshCw className="w-7 h-7 animate-spin text-slate-400" />
                  <span className="text-xs font-medium">Membaca isi berkas...</span>
                </div>
              ) : (
                <textarea
                  value={fileContentInput}
                  onChange={(e) => setFileContentInput(e.target.value)}
                  placeholder="Tulis isi berkas di sini..."
                  className="w-full h-full bg-transparent text-slate-100 font-mono text-xs sm:text-sm p-4 sm:p-6 focus:outline-none resize-none leading-relaxed selection:bg-slate-700"
                  spellCheck={false}
                />
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
