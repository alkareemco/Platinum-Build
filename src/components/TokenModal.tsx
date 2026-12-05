import React, { useState, useEffect } from 'react';
import { Key, ShieldAlert, CheckCircle2, X, ExternalLink, RefreshCw, Lock, User, Copy, Check } from 'lucide-react';
import { GitHubUser } from '../types';
import { validateToken } from '../utils/githubApi';

interface TokenModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  username?: string;
  onSaveToken: (newToken: string, newUsername: string, user: GitHubUser | null) => void;
  currentUser: GitHubUser | null;
}

export const TokenModal: React.FC<TokenModalProps> = ({
  isOpen,
  onClose,
  token: initialToken,
  username: initialUsername = '',
  onSaveToken,
  currentUser,
}) => {
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [usernameInput, setUsernameInput] = useState(initialUsername || currentUser?.login || '');
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validatedUser, setValidatedUser] = useState<GitHubUser | null>(currentUser);

  useEffect(() => {
    setTokenInput(initialToken);
  }, [initialToken]);

  useEffect(() => {
    if (initialUsername) {
      setUsernameInput(initialUsername);
    } else if (currentUser?.login) {
      setUsernameInput(currentUser.login);
    } else {
      setUsernameInput('');
    }
  }, [initialUsername, currentUser]);

  if (!isOpen) return null;

  const handleTestAndSave = async () => {
    const cleanUser = usernameInput.trim();
    const cleanToken = tokenInput.trim();

    if (!cleanUser && !cleanToken) {
      setError('Silakan isi Username dan Personal Access Token GitHub terlebih dahulu.');
      return;
    }
    if (!cleanUser) {
      setError('Username GitHub wajib diisi.');
      return;
    }
    if (!cleanToken) {
      setError('Personal Access Token (Key) wajib diisi.');
      return;
    }

    setTesting(true);
    setError(null);

    try {
      const user = await validateToken(cleanToken);
      setValidatedUser(user);
      onSaveToken(cleanToken, user.login || cleanUser, user);
    } catch (err: any) {
      setError(err?.message || 'Token GitHub tidak valid atau gagal terhubung ke GitHub.');
    } finally {
      setTesting(false);
    }
  };

  const handleCopyToken = () => {
    if (!tokenInput) return;
    navigator.clipboard.writeText(tokenInput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleClearData = () => {
    setTokenInput('');
    setUsernameInput('');
    setValidatedUser(null);
    onSaveToken('', '', null);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 text-slate-800 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center text-white shrink-0">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-base text-slate-900">Akun GitHub</h3>
              <p className="text-xs text-slate-500">Hubungkan akun untuk sinkronisasi repositori</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {validatedUser && (
          <div className="mb-5 p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <img
                src={validatedUser.avatar_url}
                alt={validatedUser.login}
                className="w-8 h-8 rounded-full border border-slate-200"
              />
              <div>
                <div className="font-semibold text-xs text-slate-900 flex items-center space-x-1.5">
                  <span>@{validatedUser.login}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                </div>
                <div className="text-[11px] text-slate-500">{validatedUser.name}</div>
              </div>
            </div>
            <a
              href={validatedUser.html_url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-slate-600 hover:text-slate-900 flex items-center space-x-1 font-medium"
            >
              <span>Profil</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Username GitHub
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="username-github"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Personal Access Token
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-slate-900"
              />
              {tokenInput && (
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-xl transition shrink-0 flex items-center space-x-1"
                  title="Salin Token"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin'}</span>
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start space-x-2">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-[11px] text-slate-600">
            <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
              <Lock className="w-3 h-3 text-slate-500" />
              <span>Scope Token</span>
            </div>
            <div className="font-mono text-slate-700">repo, workflow, delete_repo</div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={handleClearData}
            className="text-xs text-slate-500 hover:text-red-600 transition font-medium"
          >
            Keluar
          </button>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
            >
              Batal
            </button>
            <button
              onClick={handleTestAndSave}
              disabled={testing}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition disabled:opacity-50"
            >
              {testing && <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />}
              <span>{testing ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
