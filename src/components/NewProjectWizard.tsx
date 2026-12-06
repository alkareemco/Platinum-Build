import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Upload,
  FileArchive,
  GitBranch,
  Rocket,
  Check,
  RefreshCw,
  ExternalLink,
  Lock,
  Globe,
  Layers,
  X,
  AlertTriangle,
  Download,
  Terminal,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Key,
  Plus,
  Trash2,
  FolderGit2,
  Search
} from 'lucide-react';
import { AppConfig, GitHubUser } from '../types';
import { generateWorkflowYaml, generateCapacitorConfig } from '../utils/yamlGenerator';
import { createRepository, getOrCreateRepository, pushFilesToRepo, triggerWorkflowDispatch, validateToken, cleanupLegacyWorkflows } from '../utils/githubApi';
import JSZip from 'jszip';

interface NewProjectWizardProps {
  isOpen: boolean;
  onClose: () => void;
  user: GitHubUser | null;
  token: string;
  onOpenTokenModal: () => void;
  onAppCreated: (newApp: AppConfig) => void;
  recentApps?: AppConfig[];
  rebuildApp?: AppConfig | null;
  onOpenBuildLogs?: (app: AppConfig) => void;
}

export const NewProjectWizard: React.FC<NewProjectWizardProps> = ({
  isOpen,
  onClose,
  user,
  token,
  onOpenTokenModal,
  onAppCreated,
  recentApps = [],
  rebuildApp = null,
  onOpenBuildLogs,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const isRebuildMode = Boolean(rebuildApp);
  const isLoggedIn = Boolean(user && token);

  const [isRepoPickerOpen, setIsRepoPickerOpen] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [showZipOverwriteWarning, setShowZipOverwriteWarning] = useState(false);
  const [dontRemindZipOverwrite, setDontRemindZipOverwrite] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);

  // App Metadata
  const [appName, setAppName] = useState(rebuildApp ? rebuildApp.appName : '');
  const [packageId, setPackageId] = useState(rebuildApp ? rebuildApp.appId : '');
  const [repoName, setRepoName] = useState(rebuildApp ? rebuildApp.repoName : '');
  const [isPrivate, setIsPrivate] = useState(rebuildApp ? rebuildApp.isPrivate : false);
  const [selectedRecentApp, setSelectedRecentApp] = useState<AppConfig | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);

  // App Icon Upload
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconBuffer, setIconBuffer] = useState<Uint8Array | null>(null);
  const [iconPreviewUrl, setIconPreviewUrl] = useState<string | null>(null);
  const [zipBuffer, setZipBuffer] = useState<Uint8Array | null>(null);

  // Secrets & API Keys
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [customSecrets, setCustomSecrets] = useState<{ id: string; key: string; value: string }[]>([]);
  const [newSecretKey, setNewSecretKey] = useState('');
  const [newSecretVal, setNewSecretVal] = useState('');

  // Build Options
  const [nodeVersion, setNodeVersion] = useState('22');
  const [javaVersion, setJavaVersion] = useState('21');
  const [buildType, setBuildType] = useState<'debug' | 'release'>('debug');
  const [targetPlatform, setTargetPlatform] = useState<'android' | 'ios' | 'both'>('android');
  const [androidKeystoreBase64, setAndroidKeystoreBase64] = useState('');
  const [androidKeystorePassword, setAndroidKeystorePassword] = useState('');
  const [androidKeyAlias, setAndroidKeyAlias] = useState('');
  const [androidKeyPassword, setAndroidKeyPassword] = useState('');
  const [iosCertificateBase64, setIosCertificateBase64] = useState('');
  const [iosCertificatePassword, setIosCertificatePassword] = useState('');
  const [iosProvisioningProfileBase64, setIosProvisioningProfileBase64] = useState('');
  const [enableGeminiKey, setEnableGeminiKey] = useState(false);
  const [outputType, setOutputType] = useState<'artifact' | 'release' | 'both'>('both');

  const handleFileUploadToBase64 = (file: File, setter: (val: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || result;
      setter(base64);
    };
    reader.readAsDataURL(file);
  };

  // Push Status
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildProgress, setBuildProgress] = useState<string>('');
  const [buildError, setBuildError] = useState<string | null>(null);
  const [completedApp, setCompletedApp] = useState<AppConfig | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setIconFile(null);
    setIconBuffer(null);
    setIconPreviewUrl(null);
    setZipFile(null);
    setZipBuffer(null);
    setBuildError(null);
    setStep1Error(null);
    setIsRepoPickerOpen(false);
    setRepoSearch('');
    setShowZipOverwriteWarning(false);
    setDontRemindZipOverwrite(false);
    setCompletedApp(null);
    setIsBuilding(false);
    setStep(1);

    if (rebuildApp) {
      setSelectedRecentApp(null);
      setAppName(rebuildApp.appName || 'My App');
      setPackageId(rebuildApp.appId || 'com.example.myapp');
      setRepoName(rebuildApp.repoName || 'my-app');
      setIsPrivate(Boolean(rebuildApp.isPrivate));
      setNodeVersion(rebuildApp.nodeVersion || '22');
      setJavaVersion(rebuildApp.javaVersion || '21');
      setBuildType(rebuildApp.buildType || 'debug');
      setTargetPlatform(rebuildApp.targetPlatform || 'android');
      setEnableGeminiKey(Boolean(rebuildApp.enableGeminiKey));
      setGeminiApiKey(rebuildApp.geminiApiKey || '');
      setOutputType(rebuildApp.outputType || 'both');
      setAndroidKeystoreBase64(rebuildApp.androidKeystoreBase64 || '');
      setAndroidKeystorePassword(rebuildApp.androidKeystorePassword || '');
      setAndroidKeyAlias(rebuildApp.androidKeyAlias || '');
      setAndroidKeyPassword(rebuildApp.androidKeyPassword || '');
      setIosCertificateBase64(rebuildApp.iosCertificateBase64 || '');
      setIosCertificatePassword(rebuildApp.iosCertificatePassword || '');
      setIosProvisioningProfileBase64(rebuildApp.iosProvisioningProfileBase64 || '');
    } else {
      setSelectedRecentApp(null);
      setAppName('');
      setPackageId('');
      setRepoName('');
      setIsPrivate(false);
      setNodeVersion('22');
      setJavaVersion('21');
      setBuildType('debug');
      setTargetPlatform('android');
      setEnableGeminiKey(false);
      setGeminiApiKey('');
      setOutputType('both');
    }
  }, [isOpen, rebuildApp, isLoggedIn]);

  if (!isOpen) return null;

  const handleSelectNewMode = () => {
    setSelectedRecentApp(null);
    setAppName('');
    setPackageId('');
    setRepoName('');
    setIsPrivate(false);
    setStep1Error(null);
  };

  const handleSelectExistingRepo = (app: AppConfig) => {
    setSelectedRecentApp(app);
    setAppName(app.appName);
    setPackageId(app.appId);
    setRepoName(app.repoName);
    setIsPrivate(Boolean(app.isPrivate));
    if (app.nodeVersion) setNodeVersion(app.nodeVersion);
    if (app.javaVersion) setJavaVersion(app.javaVersion);
    if (app.buildType) setBuildType(app.buildType);
    if (app.targetPlatform) setTargetPlatform(app.targetPlatform);
    if (app.enableGeminiKey !== undefined) setEnableGeminiKey(app.enableGeminiKey);
    if (app.geminiApiKey) setGeminiApiKey(app.geminiApiKey);
    setIsRepoPickerOpen(false);
    setStep1Error(null);
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setIconFile(file);
      setIconPreviewUrl(URL.createObjectURL(file));
      try {
        const buf = await file.arrayBuffer();
        setIconBuffer(new Uint8Array(buf));
      } catch (err) {
        console.error('Pre-buffering icon failed:', err);
      }
    }
  };

  const handleAddSecret = () => {
    if (!newSecretKey.trim()) return;
    const formattedKey = newSecretKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    setCustomSecrets((prev) => [
      ...prev,
      { id: Date.now().toString(), key: formattedKey, value: newSecretVal.trim() },
    ]);
    setNewSecretKey('');
    setNewSecretVal('');
  };

  const handleRemoveSecret = (id: string) => {
    setCustomSecrets((prev) => prev.filter((s) => s.id !== id));
  };

  const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setZipFile(file);
      setStep1Error(null);
      try {
        const buf = await file.arrayBuffer();
        setZipBuffer(new Uint8Array(buf));
      } catch (err) {
        console.error('Pre-buffering zip failed:', err);
      }
      if (!selectedRecentApp) {
        const nameWithoutExt = file.name.replace(/\.zip$/i, '');
        const formattedName = nameWithoutExt
          .split(/[-_]/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        if (!appName.trim()) setAppName(formattedName);
        const slug = nameWithoutExt.toLowerCase().replace(/[^a-z0-9]/g, '-');
        if (!repoName.trim()) setRepoName(slug);
        if (!packageId.trim()) {
          setPackageId(`com.${user?.login || 'example'}.${slug.replace(/[^a-z0-9]/g, '')}`);
        }
      }
    }
  };

  const isTargetingExistingRepo = Boolean(
    isRebuildMode ||
      selectedRecentApp ||
      (repoName.trim() &&
        recentApps.some(
          (r) => r.repoName.toLowerCase() === repoName.trim().toLowerCase()
        ))
  );

  const handleNextStep = () => {
    if (step === 1) {
      if (!appName.trim() || !packageId.trim() || !repoName.trim()) {
        setStep1Error('Lengkapi Nama Aplikasi, Package ID, dan Nama Repositori terlebih dahulu.');
        return;
      }
      setStep1Error(null);

      if (zipFile && isTargetingExistingRepo) {
        const skipWarning = localStorage.getItem('skip_zip_overwrite_warning') === 'true';
        if (!skipWarning) {
          setShowZipOverwriteWarning(true);
          return;
        }
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      setStep(3);
    }
  };

  const handleConfirmZipOverwrite = () => {
    if (dontRemindZipOverwrite) {
      localStorage.setItem('skip_zip_overwrite_warning', 'true');
    }
    setShowZipOverwriteWarning(false);
    setStep(2);
  };

  const generatedYaml = generateWorkflowYaml({
    appName,
    appId: packageId,
    zipFileName: zipFile ? zipFile.name : rebuildApp ? rebuildApp.zipFileName : selectedRecentApp ? selectedRecentApp.zipFileName : 'app-source.zip',
    unzipFolder: 'app',
    nodeVersion,
    javaVersion,
    buildType,
    targetPlatform,
    androidKeystoreBase64,
    androidKeystorePassword,
    androidKeyAlias,
    androidKeyPassword,
    iosCertificateBase64,
    iosCertificatePassword,
    iosProvisioningProfileBase64,
    enableGeminiKey,
    geminiApiKey,
    customSecrets,
    outputType,
    branch: rebuildApp?.branch || 'main',
  });

  const generatedCapacitorConfig = generateCapacitorConfig(appName, packageId);

  const handleStartBuildAndPush = async () => {
    if (!token) {
      onOpenTokenModal();
      return;
    }

    setStep(4);
    setIsBuilding(true);
    setBuildError(null);
    setBuildProgress('Memverifikasi akun GitHub...');

    try {
      let currentUser = user;
      if (!currentUser) {
        currentUser = await validateToken(token);
      }

      const targetOwner =
        (isRebuildMode && rebuildApp?.ownerLogin) ||
        selectedRecentApp?.ownerLogin ||
        currentUser.login;

      setBuildProgress(
        isTargetingExistingRepo
          ? `Menghubungkan ke ${targetOwner}/${repoName}...`
          : `Membuat repositori ${targetOwner}/${repoName}...`
      );
      const repoData = isTargetingExistingRepo
        ? await getOrCreateRepository(token, targetOwner, repoName, isPrivate, `${appName}`)
        : await createRepository(token, repoName, isPrivate, `${appName}`);

      const activeBranch = repoData.default_branch || rebuildApp?.branch || 'main';
      
      setBuildProgress('Menyiapkan konfigurasi build...');

      await cleanupLegacyWorkflows(token, targetOwner, repoName);

      const finalWorkflowYaml = generateWorkflowYaml({
        appName,
        appId: packageId,
        zipFileName: zipFile ? zipFile.name : rebuildApp ? rebuildApp.zipFileName : selectedRecentApp ? selectedRecentApp.zipFileName : 'app-source.zip',
        unzipFolder: 'app',
        nodeVersion,
        javaVersion,
        buildType,
        targetPlatform,
        androidKeystoreBase64,
        androidKeystorePassword,
        androidKeyAlias,
        androidKeyPassword,
        iosCertificateBase64,
        iosCertificatePassword,
        iosProvisioningProfileBase64,
        enableGeminiKey,
        geminiApiKey,
        customSecrets,
        outputType,
        branch: activeBranch,
      });

      const commitFiles: { path: string; content: string | Uint8Array; isBinary?: boolean }[] = [];

      commitFiles.push({
        path: '.github/workflows/build-apk.yml',
        content: finalWorkflowYaml,
      });

      commitFiles.push({
        path: 'capacitor.config.json',
        content: generatedCapacitorConfig,
      });

      if (!isRebuildMode) {
        commitFiles.push({
          path: 'README.md',
          content: `# ${appName}\n\nPackage ID: \`${packageId}\`\n`,
        });
      }

      if (iconBuffer || iconFile) {
        try {
          const iconBytes = iconBuffer || new Uint8Array(await iconFile!.arrayBuffer());
          const fname = iconFile?.name || 'icon.png';
          const isJpg = fname.toLowerCase().endsWith('.jpg') || fname.toLowerCase().endsWith('.jpeg');
          const iconFileName = isJpg ? 'icon.jpg' : 'icon.png';
          commitFiles.push(
            { path: `app/${iconFileName}`, content: iconBytes, isBinary: true },
            { path: `app/public/${iconFileName}`, content: iconBytes, isBinary: true },
            { path: iconFileName, content: iconBytes, isBinary: true }
          );
        } catch (err) {
          console.warn('Icon upload skipped:', err);
        }
      }

      const envLines: string[] = [];
      if (geminiApiKey) {
        envLines.push(`GEMINI_API_KEY=${geminiApiKey}`);
        envLines.push(`VITE_GEMINI_API_KEY=${geminiApiKey}`);
      }
      customSecrets.forEach((s) => {
        if (s.key && s.value) {
          envLines.push(`${s.key.trim()}=${s.value.trim()}`);
        }
      });
      if (envLines.length > 0) {
        const envContent = envLines.join('\n');
        commitFiles.push({ path: 'app/.env', content: envContent });
        commitFiles.push({ path: 'app/.env.local', content: envContent });
      }

      if (zipBuffer || zipFile) {
        setBuildProgress(`Mengekstrak ${zipFile?.name || 'arsip'}...`);
        let zipBytes: Uint8Array;
        try {
          zipBytes = zipBuffer || new Uint8Array(await zipFile!.arrayBuffer());
        } catch {
          throw new Error('Gagal membaca arsip ZIP. Silakan pilih file kembali.');
        }

        try {
          const loadedZip = await JSZip.loadAsync(zipBytes);
          const zipPromises: Promise<void>[] = [];
          
          const filePaths = Object.keys(loadedZip.files).filter((p) => !loadedZip.files[p].dir);
          let commonPrefix = '';
          if (filePaths.length > 0) {
            const firstPart = filePaths[0].split('/')[0];
            if (firstPart && filePaths.every((p) => p.startsWith(`${firstPart}/`))) {
              commonPrefix = `${firstPart}/`;
            }
          }

          let extractedCount = 0;
          loadedZip.forEach((relativePath, file) => {
            const isIgnored =
              file.dir ||
              relativePath.includes('node_modules/') ||
              relativePath.includes('.git/') ||
              relativePath.includes('dist/') ||
              relativePath.includes('build/') ||
              relativePath.endsWith('.DS_Store');

            if (!isIgnored) {
              let cleanPath = relativePath;
              if (commonPrefix && cleanPath.startsWith(commonPrefix)) {
                cleanPath = cleanPath.slice(commonPrefix.length);
              }
              if (cleanPath) {
                zipPromises.push(
                  file.async('uint8array').then((content) => {
                    commitFiles.push({
                      path: `app/${cleanPath}`,
                      content,
                      isBinary: true,
                    });
                    extractedCount++;
                  })
                );
              }
            }
          });
          await Promise.all(zipPromises);
          setBuildProgress(`Mengunggah ${extractedCount} berkas ke GitHub...`);
        } catch (e: any) {
          throw new Error(`Gagal mengekstrak ZIP: ${e.message || e}`);
        }
      } else if (!selectedRecentApp && !isRebuildMode) {
        commitFiles.push({
          path: 'app/package.json',
          content: JSON.stringify(
            {
              name: repoName,
              private: true,
              version: '1.0.0',
              type: 'module',
              scripts: {
                build: 'vite build',
              },
              dependencies: {
                '@capacitor/android': '^6.0.0',
                '@capacitor/cli': '^6.0.0',
                '@capacitor/core': '^6.0.0',
                react: '^18.3.1',
                'react-dom': '^18.3.1',
              },
              devDependencies: {
                vite: '^5.0.0',
              },
            },
            null,
            2
          ),
        });

        commitFiles.push({
          path: 'app/index.html',
          content: `<!DOCTYPE html>\n<html><head><title>${appName}</title></head><body><div id="root"><h1>${appName}</h1></div></body></html>`,
        });
      }

      await pushFilesToRepo(
        token,
        targetOwner,
        repoName,
        commitFiles,
        isRebuildMode ? `Rebuild ${appName}` : `Build ${appName}`,
        (msg) => setBuildProgress(msg)
      );

      setBuildProgress('Menjalankan workflow...');
      try {
        await triggerWorkflowDispatch(token, targetOwner, repoName, 'build-apk.yml', activeBranch);
      } catch {
        console.warn('Workflow triggered via push event');
      }

      const newApp: AppConfig = {
        id: rebuildApp?.id || Date.now().toString(),
        appName,
        appId: packageId,
        repoName,
        ownerLogin: targetOwner,
        isPrivate,
        zipFileName: zipFile ? zipFile.name : rebuildApp ? rebuildApp.zipFileName : selectedRecentApp ? selectedRecentApp.zipFileName : 'app-source.zip',
        unzipFolder: 'app',
        nodeVersion,
        javaVersion,
        buildType,
        targetPlatform,
        androidKeystoreBase64,
        androidKeystorePassword,
        androidKeyAlias,
        androidKeyPassword,
        iosCertificateBase64,
        iosCertificatePassword,
        iosProvisioningProfileBase64,
        enableGeminiKey,
        outputType,
        workflowName: targetPlatform === 'ios' ? 'Build iOS' : targetPlatform === 'both' ? 'Build Mobile' : 'Build Android',
        branch: activeBranch,
        createdAt: rebuildApp?.createdAt || new Date().toISOString(),
        githubRepoUrl: repoData.html_url,
        lastBuildStatus: 'in_progress',
      };

      setCompletedApp(newApp);
      onAppCreated(newApp);
    } catch (err: any) {
      console.error('Build error:', err);
      setBuildError(err?.message || 'Gagal mendorong commit ke GitHub. Periksa izin token Anda.');
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-800">
        
        {/* Step Bar */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center space-x-2 text-xs font-medium shrink-0">
            <span
              onClick={() => step > 1 && setStep(1)}
              className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                step === 1 ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              1. Proyek
            </span>
            <span className="text-slate-300">›</span>
            <span
              onClick={() => step > 2 && setStep(2)}
              className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                step === 2 ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              2. Konfigurasi
            </span>
            <span className="text-slate-300">›</span>
            <span
              onClick={() => step > 3 && setStep(3)}
              className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                step === 3 ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              }`}
            >
              3. Tinjau
            </span>
            <span className="text-slate-300">›</span>
            <span
              className={`px-3 py-1 rounded-lg transition ${
                step === 4 ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              4. Build
            </span>
          </div>

          <button onClick={onClose} className="text-slate-400 hover:text-slate-800 p-1 rounded-lg transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 text-slate-700 text-xs space-y-6">
          
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {isRebuildMode ? `Rebuild ${appName}` : 'Proyek Baru'}
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    {isRebuildMode
                      ? 'Menggunakan kode yang sudah tersimpan di GitHub tanpa unggah ZIP.'
                      : 'Lengkapi identitas aplikasi dan unggah arsip proyek.'}
                  </p>
                </div>
                {isRebuildMode && (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium flex items-center space-x-1.5 shrink-0">
                    <GitBranch className="w-3.5 h-3.5 text-slate-600" />
                    <span>{repoName}</span>
                  </span>
                )}
              </div>

              {isRebuildMode ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 flex flex-col justify-center space-y-1.5 h-28">
                    <div className="flex items-center space-x-2 text-slate-900 font-semibold text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Sumber GitHub</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed font-mono truncate">
                      {rebuildApp?.ownerLogin || user?.login || 'user'}/{repoName}
                    </p>
                  </div>

                  <label className="border border-dashed border-slate-300 hover:border-slate-900 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-50 hover:bg-slate-100/70 transition h-28">
                    {iconPreviewUrl ? (
                      <div className="flex items-center space-x-2">
                        <img src={iconPreviewUrl} alt="Preview" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                        <span className="font-medium text-slate-900 text-xs truncate max-w-[140px]">{iconFile?.name}</span>
                      </div>
                    ) : (
                      <>
                        <ImageIcon className="w-5 h-5 text-slate-600 mb-1" />
                        <span className="font-medium text-slate-800 text-center">Unggah Icon</span>
                        <span className="text-[10px] text-slate-500 text-center">PNG, JPG</span>
                      </>
                    )}
                    <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={handleIconUpload} className="hidden" />
                  </label>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="border border-dashed border-slate-300 hover:border-slate-900 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-50 hover:bg-slate-100/70 transition h-28">
                      <FileArchive className="w-5 h-5 text-slate-600 mb-1" />
                      <span className="font-medium text-slate-800 text-center truncate max-w-full px-2">
                        {zipFile ? zipFile.name : 'Unggah ZIP'}
                      </span>
                      <span className="text-[10px] text-slate-500 text-center">
                        Format ZIP
                      </span>
                      <input type="file" accept=".zip" onChange={handleZipUpload} className="hidden" />
                    </label>

                    <label className="border border-dashed border-slate-300 hover:border-slate-900 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-50 hover:bg-slate-100/70 transition h-28">
                      {iconPreviewUrl ? (
                        <div className="flex items-center space-x-2">
                          <img src={iconPreviewUrl} alt="Preview" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                          <span className="font-medium text-slate-900 text-xs truncate max-w-[120px]">{iconFile?.name}</span>
                        </div>
                      ) : (
                        <>
                          <ImageIcon className="w-5 h-5 text-slate-600 mb-1" />
                          <span className="font-medium text-slate-800 text-center">Unggah Icon</span>
                          <span className="text-[10px] text-slate-500 text-center">PNG, JPG</span>
                        </>
                      )}
                      <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={handleIconUpload} className="hidden" />
                    </label>
                  </div>

                  {!isLoggedIn ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-xs text-slate-900">Account: Unknown</div>
                        <p className="text-[11px] text-slate-600">
                          Kamu belum login ke akun Anda. Silakan login dulu dengan mengisi username dan key GitHub.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenTokenModal}
                        className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition shrink-0 flex items-center space-x-1.5 self-start sm:self-auto"
                      >
                        <Key className="w-3.5 h-3.5" />
                        <span>Isi Key dan Username</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={handleSelectNewMode}
                        className={`p-3 rounded-xl border transition flex items-center justify-center space-x-2 text-xs font-medium ${
                          !selectedRecentApp
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>New</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsRepoPickerOpen(true)}
                        className={`p-3 rounded-xl border transition flex items-center justify-center space-x-2 text-xs font-medium min-w-0 ${
                          selectedRecentApp
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <FolderGit2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {selectedRecentApp ? selectedRecentApp.repoName : 'Pilih Repo'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {step1Error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{step1Error}</span>
                </div>
              )}

              {/* Form Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Nama Aplikasi</label>
                  <input
                    type="text"
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="My App"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 font-medium focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Package ID</label>
                  <input
                    type="text"
                    value={packageId}
                    onChange={(e) => setPackageId(e.target.value)}
                    placeholder="com.example.myapp"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-mono text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Nama Repositori</label>
                  <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden px-3 py-2 text-slate-800 font-mono">
                    <span className="text-slate-400 mr-1">{isLoggedIn ? `${user!.login}/` : 'unknown/'}</span>
                    <input
                      type="text"
                      value={repoName}
                      onChange={(e) => {
                        const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-');
                        setRepoName(val);
                        if (selectedRecentApp && val !== selectedRecentApp.repoName) {
                          setSelectedRecentApp(null);
                        }
                      }}
                      placeholder="my-app"
                      className="bg-transparent text-slate-900 font-semibold focus:outline-none w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Visibilitas</label>
                  <div className="flex space-x-2 mt-0.5">
                    <button
                      type="button"
                      onClick={() => setIsPrivate(false)}
                      className={`flex-1 py-2.5 px-3 rounded-xl border flex items-center justify-center space-x-1.5 transition ${
                        !isPrivate
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Public</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsPrivate(true)}
                      className={`flex-1 py-2.5 px-3 rounded-xl border flex items-center justify-center space-x-1.5 transition ${
                        isPrivate
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Private</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Konfigurasi Build</h3>
                <p className="text-slate-500 mt-0.5">
                  Pilih platform, mode kompilasi, serta kunci distribusi jika diperlukan.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">Node.js</label>
                  <select
                    value={nodeVersion}
                    onChange={(e) => setNodeVersion(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="18">Node.js 18</option>
                    <option value="20">Node.js 20</option>
                    <option value="22">Node.js 22</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Java JDK</label>
                  <select
                    value={javaVersion}
                    onChange={(e) => setJavaVersion(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="17">JDK 17</option>
                    <option value="21">JDK 21</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1.5">Platform</label>
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTargetPlatform('android')}
                      className={`py-2.5 px-3 rounded-xl border flex items-center justify-center space-x-2 transition ${
                        targetPlatform === 'android'
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Android</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetPlatform('ios')}
                      className={`py-2.5 px-3 rounded-xl border flex items-center justify-center space-x-2 transition ${
                        targetPlatform === 'ios'
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Globe className="w-4 h-4" />
                      <span>iOS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetPlatform('both')}
                      className={`py-2.5 px-3 rounded-xl border flex items-center justify-center space-x-2 transition ${
                        targetPlatform === 'both'
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Layers className="w-4 h-4" />
                      <span>Keduanya</span>
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1.5">Mode Build</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setBuildType('debug')}
                      className={`py-3 px-4 rounded-xl border text-left transition ${
                        buildType === 'debug'
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-semibold">Debug</div>
                      <p className={`text-[11px] mt-0.5 ${buildType === 'debug' ? 'text-slate-300' : 'text-slate-500'}`}>
                        Tanpa key, langsung uji di perangkat
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuildType('release')}
                      className={`py-3 px-4 rounded-xl border text-left transition ${
                        buildType === 'release'
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-semibold">Release</div>
                      <p className={`text-[11px] mt-0.5 ${buildType === 'release' ? 'text-slate-300' : 'text-slate-500'}`}>
                        Dengan sertifikat untuk Play Store & App Store
                      </p>
                    </button>
                  </div>
                </div>

                {buildType === 'release' && (
                  <div className="sm:col-span-2 space-y-4 pt-2 border-t border-slate-200">
                    {(targetPlatform === 'android' || targetPlatform === 'both') && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2 text-slate-900 font-semibold text-xs">
                            <Key className="w-4 h-4 text-slate-700" />
                            <span>Android Keystore (Play Store)</span>
                          </div>
                          <span className="text-[11px] text-slate-500">Opsional</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 mb-1">Keystore Base64</label>
                            <div className="flex items-center space-x-2">
                              <input
                                type="text"
                                placeholder="Tempel Base64 atau unggah keystore"
                                value={androidKeystoreBase64}
                                onChange={(e) => setAndroidKeystoreBase64(e.target.value)}
                                className="flex-1 bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                              />
                              <label className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-xl text-xs font-medium cursor-pointer flex items-center space-x-1 shrink-0 transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Unggah</span>
                                <input
                                  type="file"
                                  accept=".jks,.keystore"
                                  className="hidden"
                                  onChange={(e) => {
                                    if (e.target.files?.[0]) handleFileUploadToBase64(e.target.files[0], setAndroidKeystoreBase64);
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Keystore Password</label>
                            <input
                              type="password"
                              value={androidKeystorePassword}
                              onChange={(e) => setAndroidKeystorePassword(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Key Alias</label>
                            <input
                              type="text"
                              value={androidKeyAlias}
                              onChange={(e) => setAndroidKeyAlias(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 mb-1">Key Password</label>
                            <input
                              type="password"
                              value={androidKeyPassword}
                              onChange={(e) => setAndroidKeyPassword(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {(targetPlatform === 'ios' || targetPlatform === 'both') && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2 text-slate-900 font-semibold text-xs">
                            <Globe className="w-4 h-4 text-slate-700" />
                            <span>Sertifikat Apple (App Store)</span>
                          </div>
                          <span className="text-[11px] text-slate-500">Opsional</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 mb-1">Certificate (.p12) Base64</label>
                            <div className="flex items-center space-x-2">
                              <input
                                type="text"
                                placeholder="Tempel Base64 atau unggah .p12"
                                value={iosCertificateBase64}
                                onChange={(e) => setIosCertificateBase64(e.target.value)}
                                className="flex-1 bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                              />
                              <label className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-xl text-xs font-medium cursor-pointer flex items-center space-x-1 shrink-0 transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Unggah</span>
                                <input
                                  type="file"
                                  accept=".p12"
                                  className="hidden"
                                  onChange={(e) => {
                                    if (e.target.files?.[0]) handleFileUploadToBase64(e.target.files[0], setIosCertificateBase64);
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Certificate Password</label>
                            <input
                              type="password"
                              value={iosCertificatePassword}
                              onChange={(e) => setIosCertificatePassword(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">Provisioning Profile</label>
                            <div className="flex items-center space-x-2">
                              <input
                                type="text"
                                placeholder="Base64 profile"
                                value={iosProvisioningProfileBase64}
                                onChange={(e) => setIosProvisioningProfileBase64(e.target.value)}
                                className="flex-1 bg-white border border-slate-200 rounded-xl p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none font-mono"
                              />
                              <label className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-xl text-xs font-medium cursor-pointer flex items-center space-x-1 shrink-0 transition">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Unggah</span>
                                <input
                                  type="file"
                                  accept=".mobileprovision"
                                  className="hidden"
                                  onChange={(e) => {
                                    if (e.target.files?.[0]) handleFileUploadToBase64(e.target.files[0], setIosProvisioningProfileBase64);
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-medium mb-1.5">Output</label>
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setOutputType('artifact')}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        outputType === 'artifact'
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Artifacts
                    </button>

                    <button
                      type="button"
                      onClick={() => setOutputType('release')}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        outputType === 'release'
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Release
                    </button>

                    <button
                      type="button"
                      onClick={() => setOutputType('both')}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        outputType === 'both'
                          ? 'bg-slate-900 border-slate-900 text-white font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Keduanya
                    </button>
                  </div>
                </div>

                {/* Environment Variables */}
                <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-slate-900 font-semibold text-xs">
                      <Key className="w-3.5 h-3.5 text-slate-600" />
                      <span>Environment Variables</span>
                    </div>
                    <label className="flex items-center space-x-2 cursor-pointer text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={enableGeminiKey}
                        onChange={(e) => setEnableGeminiKey(e.target.checked)}
                        className="rounded text-slate-900 focus:ring-slate-900"
                      />
                      <span>Gunakan Secret GEMINI_API_KEY</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 font-medium mb-1">GEMINI_API_KEY (Opsional)</label>
                      <input
                        type="password"
                        value={geminiApiKey}
                        onChange={(e) => setGeminiApiKey(e.target.value)}
                        placeholder="Opsional"
                        className="w-full bg-white border border-slate-200 rounded-xl p-2 font-mono text-slate-900 text-xs focus:border-slate-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 font-medium mb-1">Variabel Tambahan</label>
                      <div className="flex space-x-1.5">
                        <input
                          type="text"
                          value={newSecretKey}
                          onChange={(e) => setNewSecretKey(e.target.value)}
                          placeholder="KEY"
                          className="w-1/2 bg-white border border-slate-200 rounded-xl p-2 font-mono text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          value={newSecretVal}
                          onChange={(e) => setNewSecretVal(e.target.value)}
                          placeholder="VALUE"
                          className="w-1/2 bg-white border border-slate-200 rounded-xl p-2 font-mono text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={handleAddSecret}
                          className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-xl text-xs flex items-center shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {customSecrets.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
                      {customSecrets.map((s) => (
                        <div key={s.id} className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg flex items-center space-x-2 text-[11px] font-mono">
                          <span className="text-slate-900 font-semibold">{s.key}</span>
                          <span className="text-slate-400">=</span>
                          <span className="text-slate-600 truncate max-w-[120px]">{s.value}</span>
                          <button type="button" onClick={() => handleRemoveSecret(s.id)} className="text-red-500 hover:text-red-700 ml-1">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {isRebuildMode ? 'Tinjau Pembaruan' : 'Tinjau Konfigurasi'}
                </h3>
                <p className="text-slate-500 mt-0.5">
                  {isRebuildMode
                    ? `Memperbarui konfigurasi workflow${iconFile ? ' dan icon baru' : ''} pada ${repoName}.`
                    : 'Berkas konfigurasi berikut akan dibuat pada repositori.'}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-700 font-mono">
                  <span className="font-medium">.github/workflows/build-apk.yml</span>
                  <span className="text-slate-500 font-sans">Workflow</span>
                </div>
                <div className="font-mono bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-[11px] text-slate-200 max-h-56 overflow-y-auto whitespace-pre">
                  {generatedYaml}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-700 font-mono">
                  <span className="font-medium">capacitor.config.json</span>
                  <span className="text-slate-500 font-sans">Capacitor</span>
                </div>
                <div className="font-mono bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-[11px] text-slate-200 max-h-32 overflow-y-auto whitespace-pre">
                  {generatedCapacitorConfig}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-6 text-center py-4">
              {isBuilding ? (
                <div className="space-y-4 py-8">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center mx-auto text-white shadow-md">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {isRebuildMode ? 'Memproses Rebuild' : 'Mengunggah ke GitHub'}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">{buildProgress}</p>
                </div>
              ) : buildError ? (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-left space-y-3">
                  <div className="flex items-center space-x-2 text-red-700 font-semibold text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Proses Gagal</span>
                  </div>
                  <p className="text-xs text-red-800 font-mono">{buildError}</p>
                  <button
                    onClick={() => setStep(1)}
                    className="mt-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-xs text-white font-medium"
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : completedApp ? (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 text-left text-white shadow-xl">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-400 shrink-0">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-base text-white">{completedApp.appName}</h4>
                        <p className="text-xs text-slate-400 font-mono">
                          {completedApp.ownerLogin || user?.login}/{completedApp.repoName}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 bg-white/10 text-slate-200 border border-white/15 text-[11px] font-medium rounded-lg flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 animate-spin text-slate-300" />
                      <span>Proses Build</span>
                    </span>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs space-y-1.5 font-mono text-slate-300">
                    <p>{isRebuildMode ? 'Konfigurasi diperbarui.' : 'Repositori dibuat.'}</p>
                    <p>Workflow sedang berjalan di GitHub Actions.</p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {onOpenBuildLogs && (
                      <button
                        type="button"
                        onClick={() => onOpenBuildLogs(completedApp)}
                        className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-xs transition"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                        <span>Pantau Build</span>
                      </button>
                    )}

                    <a
                      href={`${completedApp.githubRepoUrl}/actions`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs border border-white/15 transition"
                    >
                      <span>Actions</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <a
                      href={`${completedApp.githubRepoUrl}/releases`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs border border-white/15 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Releases</span>
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          )}

        </div>

        {/* Footer */}
        {step < 4 && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <button
              onClick={() => step > 1 && setStep((s) => (s - 1) as any)}
              disabled={step === 1}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-30"
            >
              Kembali
            </button>

            {step < 3 ? (
              <button
                onClick={handleNextStep}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition"
              >
                Lanjut
              </button>
            ) : (
              <button
                onClick={handleStartBuildAndPush}
                disabled={isBuilding}
                className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition disabled:opacity-50"
              >
                {isBuilding ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Rocket className="w-3.5 h-3.5" />
                )}
                <span>
                  {isBuilding
                    ? 'Memproses...'
                    : isRebuildMode
                    ? 'Rebuild'
                    : 'Generate'}
                </span>
              </button>
            )}
          </div>
        )}

      </div>

      {/* Repo Picker Popup */}
      {isRepoPickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl text-slate-800 flex flex-col max-h-[80vh]">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FolderGit2 className="w-4 h-4 text-slate-300" />
                <h4 className="font-semibold text-sm">Pilih Repositori</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsRepoPickerOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 bg-slate-50">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={repoSearch}
                  onChange={(e) => setRepoSearch(e.target.value)}
                  placeholder="Cari repositori..."
                  className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="p-3 overflow-y-auto space-y-2 flex-1">
              {recentApps.filter(
                (a) =>
                  a.repoName.toLowerCase().includes(repoSearch.toLowerCase()) ||
                  a.appName.toLowerCase().includes(repoSearch.toLowerCase())
              ).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Belum ada repositori tersedia.
                </div>
              ) : (
                recentApps
                  .filter(
                    (a) =>
                      a.repoName.toLowerCase().includes(repoSearch.toLowerCase()) ||
                      a.appName.toLowerCase().includes(repoSearch.toLowerCase())
                  )
                  .map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => handleSelectExistingRepo(app)}
                      className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 ${
                        selectedRecentApp?.id === app.id
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-400 text-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-xs truncate">{app.appName}</div>
                        <div
                          className={`text-[11px] font-mono truncate ${
                            selectedRecentApp?.id === app.id ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {app.repoName} • {app.appId}
                        </div>
                      </div>
                      {selectedRecentApp?.id === app.id && (
                        <Check className="w-4 h-4 text-white shrink-0" />
                      )}
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ZIP Overwrite Warning Popup */}
      {showZipOverwriteWarning && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl text-slate-800 space-y-4">
            <div className="flex items-start space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-sm text-slate-900">Konfirmasi Timpa Repositori</h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  File ZIP yang Anda unggah akan menimpa seluruh isi proyek sebelumnya di repositori{' '}
                  <strong className="font-mono text-slate-900">{repoName}</strong> dan menjadikannya kode terbaru untuk membangun APK.
                </p>
              </div>
            </div>

            <label className="flex items-center space-x-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs text-slate-700 select-none">
              <input
                type="checkbox"
                checked={dontRemindZipOverwrite}
                onChange={(e) => setDontRemindZipOverwrite(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Untuk seterusnya jangan ingatkan lagi</span>
            </label>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowZipOverwriteWarning(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmZipOverwrite}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition"
              >
                Paham, Lanjut
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
