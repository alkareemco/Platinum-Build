export interface AppConfig {
  id: string;
  appName: string;
  appId: string; // e.g. com.example.myapp
  repoName: string; // e.g. my-app
  isPrivate: boolean;
  zipFileName: string;
  unzipFolder: string; // default: "app"
  nodeVersion: string; // default: "20"
  javaVersion: string; // default: "17"
  buildType: 'debug' | 'release';
  targetPlatform?: 'android' | 'ios' | 'both';
  androidKeystoreBase64?: string;
  androidKeystorePassword?: string;
  androidKeyAlias?: string;
  androidKeyPassword?: string;
  iosCertificateBase64?: string;
  iosCertificatePassword?: string;
  iosProvisioningProfileBase64?: string;
  enableGeminiKey: boolean;
  geminiApiKey?: string;
  customSecrets?: { key: string; value: string }[];
  iconUrl?: string;
  outputType: 'artifact' | 'release' | 'both';
  workflowName: string;
  branch: string; // default: "main"
  useResend?: boolean;
  resendApiKey?: string;
  emailFrom?: string;
  emailRecipients?: string;
  createdAt: string;
  githubRepoUrl?: string;
  ownerLogin?: string;
  lastBuildStatus?: 'queued' | 'in_progress' | 'completed' | 'success' | 'failure' | 'cancelled';
  lastBuildRunId?: number;
  apkDownloadUrl?: string;
  releaseUrl?: string;
}

export interface GitHubUser {
  login: string;
  name: string;
  avatar_url: string;
  html_url: string;
  public_repos: number;
}

export interface WorkflowRun {
  id: number;
  name: string;
  status: 'queued' | 'in_progress' | 'completed' | 'waiting';
  conclusion: 'success' | 'failure' | 'neutral' | 'cancelled' | 'timed_out' | null;
  html_url: string;
  created_at: string;
  updated_at: string;
  run_number: number;
  event: string;
  head_commit?: {
    message: string;
    id: string;
  };
}

export interface Artifact {
  id: number;
  name: string;
  size_in_bytes: number;
  archive_download_url: string;
  created_at: string;
  expired: boolean;
}

export interface ReleaseAsset {
  id: number;
  name: string;
  browser_download_url: string;
  size: number;
}

export interface ReleaseInfo {
  id: number;
  tag_name: string;
  name: string;
  html_url: string;
  assets: ReleaseAsset[];
}

export interface GitHubRepoItem {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  default_branch: string;
  updated_at: string;
  owner: {
    login: string;
    avatar_url: string;
  };
}

export interface GitHubFileItem {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string | null;
  type: 'file' | 'dir' | 'submodule' | 'symlink';
}
