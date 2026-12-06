import { Octokit } from 'octokit';
import { GitHubUser, WorkflowRun, Artifact, ReleaseInfo, AppConfig, GitHubRepoItem, GitHubFileItem } from '../types';
import { generateWorkflowYaml, generateCapacitorConfig } from './yamlGenerator';

export function getOctokit(token: string): Octokit {
  return new Octokit({ auth: token });
}

export async function validateToken(token: string): Promise<GitHubUser> {
  const octokit = getOctokit(token);
  const { data } = await octokit.rest.users.getAuthenticated();
  return {
    login: data.login,
    name: data.name || data.login,
    avatar_url: data.avatar_url,
    html_url: data.html_url,
    public_repos: data.public_repos,
  };
}

export async function createRepository(
  token: string,
  repoName: string,
  isPrivate: boolean,
  description: string
) {
  const octokit = getOctokit(token);
  try {
    const { data } = await octokit.rest.repos.createForAuthenticatedUser({
      name: repoName,
      private: isPrivate,
      description,
      auto_init: true, // initializes with README so main branch exists
    });
    return data;
  } catch (err: any) {
    if (err.status === 422) {
      // Repository already exists, fetch it
      const user = await validateToken(token);
      const { data } = await octokit.rest.repos.get({
        owner: user.login,
        repo: repoName,
      });
      return data;
    }
    throw err;
  }
}

export async function getOrCreateRepository(
  token: string,
  owner: string,
  repoName: string,
  isPrivate: boolean,
  description: string
) {
  const octokit = getOctokit(token);
  try {
    const { data } = await octokit.rest.repos.get({
      owner,
      repo: repoName,
    });
    return data;
  } catch (err: any) {
    if (err.status === 404) {
      return await createRepository(token, repoName, isPrivate, description);
    }
    throw err;
  }
}

export interface CommitFile {
  path: string;
  content: string | Uint8Array; // UTF-8 string or binary uint8array for ZIP
  isBinary?: boolean;
}

export async function uint8ArrayToBase64Async(bytes: Uint8Array): Promise<string> {
  if (typeof Blob !== 'undefined' && typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const blob = new Blob([bytes]);
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const base64 = dataUrl.split(',')[1] || '';
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  let binary = '';
  const len = bytes.byteLength;
  const chunkSize = 8192;
  for (let i = 0; i < len; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
  }
  return btoa(binary);
}

export async function pushFilesToRepo(
  token: string,
  owner: string,
  repo: string,
  files: CommitFile[],
  commitMessage: string = 'Automated setup via APK Generator',
  onProgress?: (msg: string) => void
) {
  const octokit = getOctokit(token);

  // Get current main ref
  let defaultBranch = 'main';
  try {
    const repoData = await octokit.rest.repos.get({ owner, repo });
    defaultBranch = repoData.data.default_branch || 'main';
  } catch (e) {
    console.warn('Could not get default branch, falling back to main');
  }

  // Get ref head
  let parentCommitSha: string | undefined;
  try {
    const refData = await octokit.rest.git.getRef({
      owner,
      repo,
      ref: `heads/${defaultBranch}`,
    });
    parentCommitSha = refData.data.object.sha;
  } catch (e) {
    // Branch might not exist yet
  }

  // Create blobs for each file
  const treeItems = [];
  let fileIndex = 0;
  for (const file of files) {
    fileIndex++;
    if (onProgress) {
      onProgress(`Mengunggah file (${fileIndex}/${files.length}): ${file.path}`);
    }

    let contentEncoding: 'utf-8' | 'base64' = 'utf-8';
    let fileContentStr = '';

    if (file.isBinary && file.content instanceof Uint8Array) {
      contentEncoding = 'base64';
      fileContentStr = await uint8ArrayToBase64Async(file.content);
    } else {
      fileContentStr = typeof file.content === 'string' ? file.content : new TextDecoder().decode(file.content);
    }

    const blobRes = await octokit.rest.git.createBlob({
      owner,
      repo,
      content: fileContentStr,
      encoding: contentEncoding,
    });

    treeItems.push({
      path: file.path,
      mode: '100644' as const,
      type: 'blob' as const,
      sha: blobRes.data.sha,
    });
  }

  // Get base tree if parent commit exists
  let baseTreeSha: string | undefined;
  if (parentCommitSha) {
    const parentCommit = await octokit.rest.git.getCommit({
      owner,
      repo,
      commit_sha: parentCommitSha,
    });
    baseTreeSha = parentCommit.data.tree.sha;
  }

  // Create Tree
  const treeRes = await octokit.rest.git.createTree({
    owner,
    repo,
    tree: treeItems,
    base_tree: baseTreeSha,
  });

  // Create Commit
  const commitRes = await octokit.rest.git.createCommit({
    owner,
    repo,
    message: commitMessage,
    tree: treeRes.data.sha,
    parents: parentCommitSha ? [parentCommitSha] : [],
  });

  // Update or Create Ref
  try {
    await octokit.rest.git.updateRef({
      owner,
      repo,
      ref: `heads/${defaultBranch}`,
      sha: commitRes.data.sha,
      force: true,
    });
  } catch (e) {
    await octokit.rest.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${defaultBranch}`,
      sha: commitRes.data.sha,
    });
  }

  return commitRes.data;
}

export async function getUserRepositories(token: string) {
  const octokit = getOctokit(token);
  try {
    const res = await octokit.rest.repos.listForAuthenticatedUser({
      sort: 'updated',
      direction: 'desc',
      per_page: 50,
    });
    return res.data;
  } catch (err) {
    console.error('Error fetching user repositories:', err);
    return [];
  }
}

export async function triggerWorkflowDispatch(
  token: string,
  owner: string,
  repo: string,
  workflowFileName: string = 'build-apk.yml',
  ref: string = 'main'
) {
  const octokit = getOctokit(token);
  await octokit.rest.actions.createWorkflowDispatch({
    owner,
    repo,
    workflow_id: workflowFileName,
    ref,
  });
}

export async function cleanupLegacyWorkflows(
  token: string,
  owner: string,
  repo: string
): Promise<void> {
  try {
    const items = await getRepoContents(token, owner, repo, '.github/workflows');
    for (const item of items) {
      if (
        item.type === 'file' &&
        item.name !== 'build-apk.yml' &&
        (item.name.endsWith('.yml') || item.name.endsWith('.yaml'))
      ) {
        try {
          const { content, sha } = await getFileContent(token, owner, repo, item.path);
          if (content.includes('setup-android')) {
            await deleteRepoFile(
              token,
              owner,
              repo,
              item.path,
              `Remove legacy workflow ${item.name}`,
              sha
            );
          }
        } catch {
          // ignore unreadable workflow file
        }
      }
    }
  } catch {
    // .github/workflows may not exist yet
  }
}

export async function ensureWorkflowAndTrigger(
  token: string,
  owner: string,
  repo: string,
  appConfig?: Partial<AppConfig>
) {
  const octokit = getOctokit(token);

  let defaultBranch = appConfig?.branch || 'main';
  try {
    const repoInfo = await octokit.rest.repos.get({ owner, repo });
    if (repoInfo.data.default_branch) {
      defaultBranch = repoInfo.data.default_branch;
    }
  } catch {
    // keep fallback branch
  }

  await cleanupLegacyWorkflows(token, owner, repo);

  const yamlContent = generateWorkflowYaml({
    ...appConfig,
    appName: appConfig?.appName || repo,
    repoName: repo,
    branch: defaultBranch,
    nodeVersion: appConfig?.nodeVersion || '22',
  });
  const capConfig = generateCapacitorConfig(
    appConfig?.appName || repo,
    appConfig?.appId || `com.${owner}.${repo}`
  );

  try {
    await pushFilesToRepo(
      token,
      owner,
      repo,
      [
        {
          path: '.github/workflows/build-apk.yml',
          content: yamlContent,
        },
        {
          path: 'capacitor.config.json',
          content: capConfig,
        },
      ],
      `Update GitHub Actions workflow`
    );
  } catch (err) {
    console.warn('Could not push updated workflow file:', err);
  }

  try {
    await octokit.rest.actions.createWorkflowDispatch({
      owner,
      repo,
      workflow_id: 'build-apk.yml',
      ref: defaultBranch,
    });
  } catch {
    console.log('Workflow triggered via commit event');
  }
}

export async function getWorkflowRuns(
  token: string,
  owner: string,
  repo: string
): Promise<WorkflowRun[]> {
  const octokit = getOctokit(token);
  try {
    const res = await octokit.rest.actions.listWorkflowRunsForRepo({
      owner,
      repo,
      per_page: 10,
    });
    return res.data.workflow_runs as WorkflowRun[];
  } catch (err) {
    return [];
  }
}

export async function getRunArtifacts(
  token: string,
  owner: string,
  repo: string,
  runId: number
): Promise<Artifact[]> {
  const octokit = getOctokit(token);
  try {
    const res = await octokit.rest.actions.listWorkflowRunArtifacts({
      owner,
      repo,
      run_id: runId,
    });
    return res.data.artifacts as Artifact[];
  } catch (err) {
    return [];
  }
}

export async function getLatestRelease(
  token: string,
  owner: string,
  repo: string
): Promise<ReleaseInfo | null> {
  const octokit = getOctokit(token);
  try {
    const res = await octokit.rest.repos.getLatestRelease({ owner, repo });
    return res.data as ReleaseInfo;
  } catch (err) {
    return null;
  }
}

export async function listReleases(
  token: string,
  owner: string,
  repo: string
): Promise<ReleaseInfo[]> {
  const octokit = getOctokit(token);
  try {
    const res = await octokit.rest.repos.listReleases({ owner, repo, per_page: 20 });
    return res.data as ReleaseInfo[];
  } catch (err) {
    return [];
  }
}

export async function listUserRepos(
  token: string,
  username?: string
): Promise<GitHubRepoItem[]> {
  const octokit = getOctokit(token);
  try {
    if (token) {
      const res = await octokit.rest.repos.listForAuthenticatedUser({
        sort: 'updated',
        per_page: 100,
        affiliation: 'owner,collaborator,organization_member',
      });
      return res.data as GitHubRepoItem[];
    } else if (username) {
      const res = await octokit.rest.repos.listForUser({
        username,
        sort: 'updated',
        per_page: 100,
      });
      return res.data as GitHubRepoItem[];
    }
  } catch (err) {
    console.error('Failed to fetch repos:', err);
  }
  return [];
}

export async function deleteRepository(
  token: string,
  owner: string,
  repo: string
): Promise<void> {
  const octokit = getOctokit(token);
  await octokit.rest.repos.delete({ owner, repo });
}

export async function getRepoContents(
  token: string,
  owner: string,
  repo: string,
  path: string = ''
): Promise<GitHubFileItem[]> {
  const octokit = getOctokit(token);
  const res = await octokit.rest.repos.getContent({ owner, repo, path });
  if (Array.isArray(res.data)) {
    return res.data as GitHubFileItem[];
  } else if (res.data && 'type' in res.data) {
    return [res.data as GitHubFileItem];
  }
  return [];
}

function base64ToUtf8(base64: string): string {
  try {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return atob(base64);
  }
}

function utf8ToBase64(str: string): string {
  try {
    const bytes = new TextEncoder().encode(str);
    let binaryString = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binaryString += String.fromCharCode(bytes[i]);
    }
    return btoa(binaryString);
  } catch {
    return btoa(unescape(encodeURIComponent(str)));
  }
}

export async function getFileContent(
  token: string,
  owner: string,
  repo: string,
  path: string
): Promise<{ content: string; sha: string }> {
  const octokit = getOctokit(token);
  const res = await octokit.rest.repos.getContent({ owner, repo, path });
  if (res.data && !Array.isArray(res.data) && 'content' in res.data) {
    const rawContent = res.data.content || '';
    return {
      content: base64ToUtf8(rawContent.replace(/\s/g, '')),
      sha: res.data.sha,
    };
  }
  throw new Error('File not found or is a directory');
}

export async function updateRepoFile(
  token: string,
  owner: string,
  repo: string,
  path: string,
  content: string,
  message: string,
  sha?: string
): Promise<{ sha: string }> {
  const octokit = getOctokit(token);
  const res = await octokit.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message: message || `Update ${path}`,
    content: utf8ToBase64(content),
    sha,
  });
  return { sha: res.data.content?.sha || '' };
}

export async function deleteRepoFile(
  token: string,
  owner: string,
  repo: string,
  path: string,
  message: string,
  sha: string
): Promise<void> {
  const octokit = getOctokit(token);
  await octokit.rest.repos.deleteFile({
    owner,
    repo,
    path,
    message: message || `Delete ${path}`,
    sha,
  });
}
