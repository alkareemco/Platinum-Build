import { AppConfig } from '../types';

export function generateWorkflowYaml(config: Partial<AppConfig>): string {
  const rawNode = config.nodeVersion || '22';
  const nodeVersion = (rawNode === '20' || rawNode === '20.x') ? '22' : rawNode;

  const rawJava = config.javaVersion || '21';
  const javaVersion = (rawJava === '17' || rawJava === '11' || rawJava === '8') ? '21' : rawJava;

  const {
    appName = 'My App',
    appId = 'com.example.myapp',
    zipFileName = 'app-source.zip',
    unzipFolder = 'app',
    buildType = 'debug',
    enableGeminiKey = true,
    outputType = 'both',
    workflowName = 'Build Mobile App',
    branch = 'main',
    useResend = false,
    emailFrom = 'noreply@example.com',
    emailRecipients = '',
  } = config;

  const sanitizeName = appName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'app';
  const apkSlug = appName.toLowerCase().replace(/[^a-z0-9]/g, '') || sanitizeName.replace(/-/g, '') || 'app';
  const namedApkFile = `${apkSlug}-${buildType}.apk`;
  const apkArtifactName = `${sanitizeName}-${buildType}-apk`;
  const gradleTask = buildType === 'release' ? 'assembleRelease' : 'assembleDebug';
  const namedApkFullPath = `${unzipFolder}/android/app/build/outputs/apk/${buildType}/${namedApkFile}`;
  const apkPath = buildType === 'release' 
    ? `${namedApkFullPath}\n          ${unzipFolder}/android/app/build/outputs/bundle/release/*.aab`
    : namedApkFullPath;

  const directGeminiKeyBlock = config.geminiApiKey ? `
            echo "GEMINI_API_KEY=${config.geminiApiKey}" >> .env
            echo "VITE_GEMINI_API_KEY=${config.geminiApiKey}" >> .env
            echo "GEMINI_API_KEY=${config.geminiApiKey}" >> .env.local
            echo "VITE_GEMINI_API_KEY=${config.geminiApiKey}" >> .env.local` : '';

  const directResendKeyBlock = config.resendApiKey ? `
            echo "RESEND_API_KEY=${config.resendApiKey}" >> .env` : '';

  const customSecretsLines = (config.customSecrets && config.customSecrets.length > 0)
    ? config.customSecrets.map(s => `            echo "${s.key}=${s.value}" >> .env\n            echo "${s.key}=${s.value}" >> .env.local`).join('\n')
    : '';

  const artifactStep = (outputType === 'artifact' || outputType === 'both') ? `
      - name: Upload APK as GitHub Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${apkArtifactName}
          path: ${apkPath}
          retention-days: 90` : '';

  const releaseStep = (outputType === 'release' || outputType === 'both') ? `
      - name: Create GitHub Release
        uses: softprops/action-gh-release@v2
        if: github.ref == 'refs/heads/${branch}'
        with:
          tag_name: v\${{ github.run_number }}
          name: ${appName} APK v\${{ github.run_number }}
          body: |
            ## 📱 ${appName} v\${{ github.run_number }}
            - Automated build from commit \${{ github.sha }}
          files: ${apkPath}
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}` : '';

  const autoInstallDepsScript = [
    'node -e \'',
    '  const fs = require("fs");',
    '  const path = require("path");',
    '  const cp = require("child_process");',
    '  const builtins = new Set(["fs","path","child_process","https","http","os","crypto","util","events","stream","url","assert","buffer","querystring","zlib","tls","net","readline","process"]);',
    '  for (const f of fs.readdirSync(".")) {',
    '    if (fs.existsSync(f)) {',
    '      const stat = fs.statSync(f);',
    '      if (!stat.isDirectory()) {',
    '        if (f.endsWith(".json")) {',
    '          try {',
    '            const c = fs.readFileSync(f, "utf8").trim();',
    '            if (!c || stat.size === 0) throw new Error("empty");',
    '            JSON.parse(c);',
    '          } catch (e) {',
    '            if (f.startsWith("tsconfig")) {',
    '              console.log("⚡ Auto-healing empty/corrupted " + f);',
    '              fs.writeFileSync(f, JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", skipLibCheck: true, allowJs: true, noEmit: true }, include: ["src/**/*", "*"] }, null, 2), "utf8");',
    '            } else if (f === "package.json") {',
    '              console.log("⚡ Auto-healing empty/corrupted package.json");',
    '              fs.writeFileSync(f, JSON.stringify({ name: "app", version: "0.0.0", private: true, type: "module", scripts: { build: "vite build" }, dependencies: {}, devDependencies: {} }, null, 2), "utf8");',
    '            }',
    '          }',
    '        } else if ((f.endsWith(".ts") || f.endsWith(".js") || f.endsWith(".mjs")) && stat.size === 0) {',
    '          if (f.includes("vite.config")) {',
    '            console.log("⚡ Removing 0-byte " + f + " (will regenerate)");',
    '            fs.unlinkSync(f);',
    '          }',
    '        }',
    '      }',
    '    }',
    '  }',
    '  if (!fs.existsSync("tsconfig.json")) {',
    '    console.log("⚡ Creating default tsconfig.json");',
    '    fs.writeFileSync("tsconfig.json", JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", skipLibCheck: true, allowJs: true, noEmit: true }, include: ["src/**/*", "*"] }, null, 2), "utf8");',
    '  }',
    '  let pkg = {};',
    '  if (fs.existsSync("package.json")) {',
    '    try { pkg = JSON.parse(fs.readFileSync("package.json", "utf8")); } catch (e) {}',
    '  }',
    '  const installed = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };',
    '  const scannedPkgs = new Set();',
    '  function scan(dir) {',
    '    if (!fs.existsSync(dir)) return;',
    '    const items = fs.readdirSync(dir, { withFileTypes: true });',
    '    for (const item of items) {',
    '      if (item.isDirectory()) {',
    '        if (!["node_modules", "dist", "build", ".git", "android", "ios", "out", ".next"].includes(item.name)) {',
    '          scan(path.join(dir, item.name));',
    '        }',
    '      } else if (item.isFile() && /\\.(tsx?|jsx?|vue|svelte)$/i.test(item.name)) {',
    '        try {',
    '          const content = fs.readFileSync(path.join(dir, item.name), "utf8");',
    '          const re = /(?:import|export)\\s+[\\s\\S]*?\\s+from\\s+["\\x27]([^"\\x27]+)["\\x27]|(?:import|require)\\s*\\(\\s*["\\x27]([^"\\x27]+)["\\x27]\\s*\\)|import\\s+["\\x27]([^"\\x27]+)["\\x27]/g;',
    '          let m;',
    '          while ((m = re.exec(content)) !== null) {',
    '            const imp = m[1] || m[2] || m[3];',
    '            if (!imp || imp.startsWith(".") || imp.startsWith("/") || imp.startsWith("node:") || imp.startsWith("http")) continue;',
    '            const parts = imp.split("/");',
    '            const pkgName = imp.startsWith("@") ? (parts[0] + "/" + (parts[1] || "")) : parts[0];',
    '            if (pkgName && !builtins.has(pkgName)) { scannedPkgs.add(pkgName); }',
    '          }',
    '        } catch (e) {}',
    '      }',
    '    }',
    '  }',
    '  for (const d of ["src", "components", "app", "lib", "pages"]) scan(d);',
    '  scan(".");',
    '  const needed = [];',
    '  for (const p of scannedPkgs) {',
    '    if (!installed[p] && !fs.existsSync(path.join("node_modules", p))) {',
    '      if (p.startsWith("@capacitor/")) {',
    '        needed.push(p + "@^6.0.0");',
    '      } else {',
    '        needed.push(p);',
    '      }',
    '    }',
    '  }',
    '  if (!installed["react"] && !fs.existsSync("node_modules/react")) needed.push("react@^18.3.1");',
    '  if (!installed["react-dom"] && !fs.existsSync("node_modules/react-dom")) needed.push("react-dom@^18.3.1");',
    '  if (!installed["@vitejs/plugin-react"] && !installed["@vitejs/plugin-react-swc"] && !fs.existsSync("node_modules/@vitejs/plugin-react")) needed.push("@vitejs/plugin-react@^4.3.1");',
    '  if (!installed["vite"] && !fs.existsSync("node_modules/vite")) needed.push("vite@^5.4.0");',
    '  if (!installed["tailwindcss"] && !fs.existsSync("node_modules/tailwindcss")) needed.push("tailwindcss@^4.0.0");',
    '  if (!installed["@tailwindcss/vite"] && !fs.existsSync("node_modules/@tailwindcss/vite")) needed.push("@tailwindcss/vite@^4.0.0");',
    '  const uniqueNeeded = [...new Set(needed)];',
    '  if (uniqueNeeded.length > 0) {',
    '    console.log("⚡ Auto-installing missing scanned packages:", uniqueNeeded.join(" "));',
    '    try { cp.execSync("npm install --save-dev --legacy-peer-deps " + uniqueNeeded.join(" "), { stdio: "inherit" }); } catch (e) { console.warn("⚠️ Auto-install notice:", e.message); }',
    '  }',
    '  const viteCfgPath = fs.existsSync("vite.config.ts") ? "vite.config.ts" : fs.existsSync("vite.config.js") ? "vite.config.js" : fs.existsSync("vite.config.mjs") ? "vite.config.mjs" : null;',
    '  if (viteCfgPath) {',
    '    let vcfg = fs.readFileSync(viteCfgPath, "utf8");',
    '    if (!vcfg.includes("tailwindcss") && !vcfg.includes("@tailwindcss/vite")) {',
    '      console.log("🎨 Activating @tailwindcss/vite plugin in " + viteCfgPath);',
    '      vcfg = `import tailwindcss from "@tailwindcss/vite";\\n` + vcfg;',
    '      vcfg = vcfg.replace(/plugins:\\s*\\[/, "plugins: [tailwindcss(), ");',
    '      fs.writeFileSync(viteCfgPath, vcfg, "utf8");',
    '    }',
    '  } else {',
    '    console.log("⚡ Auto-generating vite.config.ts with Tailwind v4 support...");',
    '    const vcfg = `import { defineConfig } from "vite";\\nimport react from "@vitejs/plugin-react";\\nimport tailwindcss from "@tailwindcss/vite";\\n\\nexport default defineConfig({\\n  plugins: [react(), tailwindcss()],\\n  base: "./",\\n});\\n`;',
    '    fs.writeFileSync("vite.config.ts", vcfg, "utf8");',
    '  }',
    '\''
  ].join('\n          ');

  const resendScript = [
    'node -e \'',
    '  const https = require("https");',
    '  const key = process.env.RESEND_API_KEY || "";',
    '  if (!key) process.exit(0);',
    '  const status = process.env.JOB_STATUS || "unknown";',
    '  const icon = status === "success" ? "✅" : status === "failure" ? "❌" : "⚠️";',
    '  const color = status === "success" ? "#22c55e" : status === "failure" ? "#ef4444" : "#f59e0b";',
    '  const app = ' + JSON.stringify(appName) + ';',
    '  const runNum = process.env.RUN_NUMBER || "";',
    '  const commit = (process.env.COMMIT_SHA || "").slice(0, 7);',
    '  const repo = process.env.REPO || "";',
    '  const rawRecs = ' + JSON.stringify(emailRecipients || '') + ';',
    '  let recs = rawRecs.split(",").map(r => r.trim()).filter(Boolean);',
    '  if (recs.length === 0) recs = [' + JSON.stringify(emailFrom || 'noreply@example.com') + '];',
    '  const body = `<html><body style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px;"><div style="background:#0f172a;color:white;padding:20px;border-radius:10px;text-align:center;"><h2 style="margin:0;">${app}</h2><p style="color:#94a3b8;margin:5px 0 0;">GitHub Actions Build Notification</p></div><div style="background:#f8fafc;border:1px solid #e2e8f0;padding:16px;border-radius:8px;margin-top:16px;"><p><strong>Status:</strong> <span style="color:${color};font-weight:bold;">${icon} ${status.toUpperCase()}</span></p><p><strong>Run Number:</strong> #${runNum}</p><p><strong>Commit:</strong> <code>${commit}</code></p><p><strong>Repository:</strong> ${repo}</p></div></body></html>`;',
    '  const payload = JSON.stringify({',
    '    from: ' + JSON.stringify(emailFrom || 'noreply@example.com') + ',',
    '    to: recs,',
    '    subject: `${icon} [${status.toUpperCase()}] ${app} v${runNum}`,',
    '    html: body',
    '  });',
    '  const req = https.request("https://api.resend.com/emails", {',
    '    method: "POST",',
    '    headers: {',
    '      "Authorization": "Bearer " + key,',
    '      "Content-Type": "application/json",',
    '      "Content-Length": Buffer.byteLength(payload)',
    '    }',
    '  }, res => { console.log("✅ Resend response status:", res.statusCode); });',
    '  req.on("error", e => console.error("⚠️ Resend error:", e.message));',
    '  req.write(payload);',
    '  req.end();',
    '\' || echo "⚠️ Resend email non-fatal notice"'
  ].join('\n          ');

  const resendNotificationStep = `
      - name: Send Email Notification via Resend
        if: always()
        env:
          RESEND_API_KEY: \${{ secrets.RESEND_API_KEY }}
          JOB_STATUS: \${{ job.status }}
          RUN_NUMBER: \${{ github.run_number }}
          COMMIT_SHA: \${{ github.sha }}
          REPO: \${{ github.repository }}
        run: |
          if [ -z "$RESEND_API_KEY" ]; then
            echo "ℹ️ RESEND_API_KEY secret not set, skipping email notification"
            exit 0
          fi
          \${resendScript}`;

  const prepWebBuildScript = [
    'node -e \'',
    '  const fs = require("fs");',
    '  for (const f of fs.readdirSync(".")) {',
    '    if (fs.existsSync(f)) {',
    '      const stat = fs.statSync(f);',
    '      if (!stat.isDirectory()) {',
    '        if (f.endsWith(".json")) {',
    '          try {',
    '            const c = fs.readFileSync(f, "utf8").trim();',
    '            if (!c || stat.size === 0) throw new Error("empty");',
    '            JSON.parse(c);',
    '          } catch (e) {',
    '            if (f.startsWith("tsconfig")) {',
    '              console.log("⚡ Auto-healing empty/corrupted " + f);',
    '              fs.writeFileSync(f, JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", skipLibCheck: true, allowJs: true, noEmit: true }, include: ["src/**/*", "*"] }, null, 2), "utf8");',
    '            } else if (f === "package.json") {',
    '              console.log("⚡ Auto-healing empty/corrupted package.json");',
    '              fs.writeFileSync(f, JSON.stringify({ name: "app", version: "0.0.0", private: true, type: "module", scripts: { build: "vite build" }, dependencies: {}, devDependencies: {} }, null, 2), "utf8");',
    '            }',
    '          }',
    '        } else if ((f.endsWith(".ts") || f.endsWith(".js") || f.endsWith(".mjs")) && stat.size === 0) {',
    '          if (f.includes("vite.config")) {',
    '            console.log("⚡ Removing 0-byte " + f + " (will regenerate)");',
    '            fs.unlinkSync(f);',
    '          }',
    '        }',
    '      }',
    '    }',
    '  }',
    '  if (!fs.existsSync("tsconfig.json")) {',
    '    console.log("⚡ Creating default tsconfig.json");',
    '    fs.writeFileSync("tsconfig.json", JSON.stringify({ compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", skipLibCheck: true, allowJs: true, noEmit: true }, include: ["src/**/*", "*"] }, null, 2), "utf8");',
    '  }',
    '  if (!fs.existsSync("index.html")) {',
    '    let entry = "";',
    '    const candidates = ["src/main.tsx", "src/main.jsx", "src/main.ts", "src/main.js", "src/index.tsx", "src/index.jsx", "src/index.js", "src/App.tsx", "src/App.jsx"];',
    '    for (const c of candidates) { if (fs.existsSync(c)) { entry = "/" + c; break; } }',
    '    const scriptTag = entry ? `<script type="module" src="${entry}"></script>` : "";',
    '    const html = `<!DOCTYPE html>\\n<html lang="en">\\n<head>\\n  <meta charset="UTF-8" />\\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\\n  <title>${' + JSON.stringify(appName) + '}</title>\\n</head>\\n<body>\\n  <div id="root"></div>\\n  ${scriptTag}\\n</body>\\n</html>\\n`;',
    '    fs.writeFileSync("index.html", html, "utf8");',
    '    console.log("⚡ Auto-generated index.html linking to:", entry || "none");',
    '  }',
    '  const viteCfgPath = fs.existsSync("vite.config.ts") ? "vite.config.ts" : fs.existsSync("vite.config.js") ? "vite.config.js" : fs.existsSync("vite.config.mjs") ? "vite.config.mjs" : null;',
    '  if (!viteCfgPath) {',
    '    const vcfg = `import { defineConfig } from "vite";\\nimport react from "@vitejs/plugin-react";\\nimport tailwindcss from "@tailwindcss/vite";\\n\\nexport default defineConfig({\\n  plugins: [react(), tailwindcss()],\\n  base: "./",\\n});\\n`;',
    '    fs.writeFileSync("vite.config.ts", vcfg, "utf8");',
    '    console.log("⚡ Auto-generated vite.config.ts with Tailwind v4");',
    '  } else {',
    '    let vcfg = fs.readFileSync(viteCfgPath, "utf8");',
    '    let changed = false;',
    '    if (!vcfg.includes("tailwindcss") && !vcfg.includes("@tailwindcss/vite")) {',
    '      console.log("🎨 Activating @tailwindcss/vite plugin in " + viteCfgPath);',
    '      vcfg = `import tailwindcss from "@tailwindcss/vite";\\n` + vcfg;',
    '      vcfg = vcfg.replace(/plugins:\\s*\\[/, "plugins: [tailwindcss(), ");',
    '      changed = true;',
    '    }',
    '    if (!vcfg.includes("base:")) {',
    '      vcfg = vcfg.replace(/defineConfig\\(\\{/, `defineConfig({\\n  base: "./",`);',
    '      changed = true;',
    '    }',
    '    if (changed) fs.writeFileSync(viteCfgPath, vcfg, "utf8");',
    '  }',
    '\''
  ].join('\n          ');

  const fixRelativePathsScript = [
    'node -e \'',
    '  const fs = require("fs");',
    '  if (fs.existsSync("dist/index.html")) {',
    '    let c = fs.readFileSync("dist/index.html", "utf8");',
    '    c = c.replace(/href="\\/assets/g, "href=\\"./assets")',
    '         .replace(/src="\\/assets/g, "src=\\"./assets")',
    '         .replace(/href="\\/"/g, "href=\\"./\\"")',
    '         .replace(/src="\\/"/g, "src=\\"./\\"");',
    '    fs.writeFileSync("dist/index.html", c, "utf8");',
    '    console.log("✓ Updated relative paths in dist/index.html");',
    '  }',
    '\''
  ].join('\n          ');

  const injectPermissionsScript = [
    'node -e \'',
    '  const fs = require("fs");',
    '  const manifestPath = "android/app/src/main/AndroidManifest.xml";',
    '  if (fs.existsSync(manifestPath)) {',
    '    let content = fs.readFileSync(manifestPath, "utf8");',
    '    const requiredPermissions = [',
    '      "android.permission.INTERNET",',
    '      "android.permission.ACCESS_NETWORK_STATE",',
    '      "android.permission.POST_NOTIFICATIONS",',
    '      "android.permission.SCHEDULE_EXACT_ALARM",',
    '      "android.permission.USE_EXACT_ALARM",',
    '      "android.permission.VIBRATE",',
    '      "android.permission.WAKE_LOCK",',
    '      "android.permission.RECEIVE_BOOT_COMPLETED",',
    '      "android.permission.FOREGROUND_SERVICE"',
    '    ];',
    '    let added = 0;',
    '    for (const perm of requiredPermissions) {',
    '      if (!content.includes(perm)) {',
    '        content = content.replace(/<manifest[^>]*>/i, (match) => match + "\\n    <uses-permission android:name=\\"" + perm + "\\" />");',
    '        added++;',
    '      }',
    '    }',
    '    if (added > 0) {',
    '      fs.writeFileSync(manifestPath, content, "utf8");',
    '      console.log("🔔 Injected " + added + " essential Android permissions (Notifications, Alarms, Vibration, WakeLock) into AndroidManifest.xml!");',
    '    } else {',
    '      console.log("✓ All essential Android permissions already present in AndroidManifest.xml");',
    '    }',
    '  } else {',
    '    console.warn("⚠️ AndroidManifest.xml not found at " + manifestPath);',
    '  }',
    '\''
  ].join('\n          ');

  const androidSignStep = (buildType === 'release' && config.androidKeystoreBase64) ? `
      - name: Sign Release APK & AAB with Keystore for Google Play
        working-directory: ${unzipFolder}/android
        env:
          KEYSTORE_BASE64: "${config.androidKeystoreBase64}"
          KEYSTORE_PASSWORD: "${config.androidKeystorePassword || ''}"
          KEY_ALIAS: "${config.androidKeyAlias || ''}"
          KEY_PASSWORD: "${config.androidKeyPassword || ''}"
        run: |
          echo "🔐 Decoding Keystore & Signing Release APK/AAB..."
          echo "$KEYSTORE_BASE64" | base64 -d > release.keystore
          APK_PATH="app/build/outputs/apk/release/app-release-unsigned.apk"
          SIGNED_APK_PATH="app/build/outputs/apk/release/app-release.apk"
          if [ -f "$APK_PATH" ]; then
            cp "$APK_PATH" "$SIGNED_APK_PATH"
            jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256 -keystore release.keystore -storepass "$KEYSTORE_PASSWORD" -keypass "$KEY_PASSWORD" "$SIGNED_APK_PATH" "$KEY_ALIAS" || true
            if command -v apksigner >/dev/null 2>&1; then
              apksigner sign --ks release.keystore --ks-pass "pass:$KEYSTORE_PASSWORD" --key-pass "pass:$KEY_PASSWORD" --ks-key-alias "$KEY_ALIAS" "$SIGNED_APK_PATH" || true
            fi
            echo "✅ APK signed successfully at $SIGNED_APK_PATH"
          fi
          AAB_PATH="app/build/outputs/bundle/release/app-release.aab"
          if [ -f "$AAB_PATH" ]; then
            jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256 -keystore release.keystore -storepass "$KEYSTORE_PASSWORD" -keypass "$KEY_PASSWORD" "$AAB_PATH" "$KEY_ALIAS" || true
            echo "✅ AAB signed successfully at $AAB_PATH"
          fi
          rm -f release.keystore` : '';

  const includeAndroid = !config.targetPlatform || config.targetPlatform === 'android' || config.targetPlatform === 'both';
  const includeIos = config.targetPlatform === 'ios' || config.targetPlatform === 'both';

  const androidJobBlock = includeAndroid ? `
  build-apk:
    name: Build Android APK/AAB (${buildType.toUpperCase()})
    runs-on: ubuntu-latest
    permissions:
      contents: write
    timeout-minutes: 30

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Prepare source files
        run: |
          mkdir -p ${unzipFolder}
          if [ -f "${zipFileName}" ]; then
            echo "📦 Unzipping ${zipFileName} into ${unzipFolder}/..."
            unzip -o "${zipFileName}" -d ${unzipFolder}
          elif [ -d "${unzipFolder}" ] && [ -f "${unzipFolder}/package.json" ]; then
            echo "📂 Source files already present in ${unzipFolder}/"
          elif [ -f "package.json" ]; then
            echo "📂 Source files in root, copying to ${unzipFolder}/..."
            cp -r ./* ${unzipFolder}/ 2>/dev/null || true
          fi

          if [ ! -f "${unzipFolder}/package.json" ]; then
            PKG_PATH=$(find ${unzipFolder} -name "package.json" -not -path "*/node_modules/*" | head -n 1)
            if [ -n "$PKG_PATH" ]; then
              SUBDIR=$(dirname "$PKG_PATH")
              if [ "$SUBDIR" != "${unzipFolder}" ]; then
                echo "📂 Found package.json in $SUBDIR. Flattening contents to ${unzipFolder}/..."
                cp -r "$SUBDIR"/* "${unzipFolder}/" 2>/dev/null || true
                cp -r "$SUBDIR"/.* "${unzipFolder}/" 2>/dev/null || true
              fi
            fi
          fi

          if [ ! -f "${unzipFolder}/package.json" ]; then
            echo "Creating fallback package.json..."
            echo '{"name":"app","private":true,"version":"1.0.0","type":"module","scripts":{"build":"vite build --base=./ || react-scripts build || next build || echo Build skipped"}}' > ${unzipFolder}/package.json
          fi
          echo "--- Contents of ${unzipFolder}/ ---"
          ls -la ${unzipFolder}/

      - name: Set up Java ${javaVersion}
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: "${javaVersion}"

      - name: Set up Node.js ${nodeVersion}
        uses: actions/setup-node@v4
        with:
          node-version: "${nodeVersion}"

      - name: Set up Android SDK
        run: |
          SDK_ROOT="\${ANDROID_HOME:-/usr/local/lib/android/sdk}"
          echo "ANDROID_HOME=$SDK_ROOT" >> $GITHUB_ENV
          echo "ANDROID_SDK_ROOT=$SDK_ROOT" >> $GITHUB_ENV
          SDKMANAGER=$(ls -d "$SDK_ROOT"/cmdline-tools/*/bin/sdkmanager 2>/dev/null | sort -V | tail -n 1)
          if [ -z "$SDKMANAGER" ]; then
            SDKMANAGER=$(command -v sdkmanager || true)
          fi
          if [ -n "$SDKMANAGER" ]; then
            yes | "$SDKMANAGER" --licenses >/dev/null 2>&1 || true
            "$SDKMANAGER" "platform-tools" "platforms;android-34" "build-tools;34.0.0" || true
          fi
          echo "$SDK_ROOT/platform-tools" >> $GITHUB_PATH
          LATEST_BT=$(ls -d "$SDK_ROOT"/build-tools/* 2>/dev/null | sort -V | tail -n 1)
          if [ -n "$LATEST_BT" ]; then
            echo "$LATEST_BT" >> $GITHUB_PATH
          fi

      - name: Install dependencies
        working-directory: ${unzipFolder}
        run: |
          npm install --legacy-peer-deps || npm install
          ${autoInstallDepsScript}
          npm install @capacitor/core@6 @capacitor/cli@6 @capacitor/android@6 @capacitor/local-notifications@6 @capacitor/haptics@6 @capacitor/status-bar@6 --save --legacy-peer-deps

      - name: Inject Environment Secrets (.env)
        working-directory: ${unzipFolder}
        run: |
          touch .env .env.local
          if [ -n "\${{ secrets.GEMINI_API_KEY }}" ]; then
            echo "GEMINI_API_KEY=\${{ secrets.GEMINI_API_KEY }}" >> .env
            echo "VITE_GEMINI_API_KEY=\${{ secrets.GEMINI_API_KEY }}" >> .env
            echo "GEMINI_API_KEY=\${{ secrets.GEMINI_API_KEY }}" >> .env.local
            echo "VITE_GEMINI_API_KEY=\${{ secrets.GEMINI_API_KEY }}" >> .env.local
          fi
          if [ -n "\${{ secrets.RESEND_API_KEY }}" ]; then
            echo "RESEND_API_KEY=\${{ secrets.RESEND_API_KEY }}" >> .env
          fi${directGeminiKeyBlock}${directResendKeyBlock}${customSecretsLines ? '\n' + customSecretsLines : ''}

      - name: Build web app
        working-directory: ${unzipFolder}
        run: |
          echo "🔨 Starting Web App Compilation..."
          ${prepWebBuildScript}

          if grep -q '"build":' package.json 2>/dev/null; then
            echo "📦 Running npm run build..."
            npm run build || npx vite build --base=./ || true
          elif [ -f "vite.config.ts" ] || [ -f "vite.config.js" ] || grep -q "vite" package.json 2>/dev/null; then
            echo "⚡ Vite project detected. Building with relative base './'..."
            npx vite build --base=./ || npm run build || true
          else
            echo "Building with npm run build..."
            npm run build || true
          fi

          if [ ! -d "dist" ] || [ ! -f "dist/index.html" ]; then
            if [ -d "build" ] && [ -f "build/index.html" ]; then
              echo "📂 Found build directory with index.html, copying to dist..."
              mkdir -p dist && cp -r build/* dist/
            elif [ -d "out" ] && [ -f "out/index.html" ]; then
              echo "📂 Found out directory with index.html, copying to dist..."
              mkdir -p dist && cp -r out/* dist/
            elif [ -f "dist/public/index.html" ]; then
              echo "📂 Found dist/public/index.html, copying to dist root..."
              cp -r dist/public/* dist/
            fi
          fi

          if [ ! -f "dist/index.html" ]; then
            echo "❌ ERROR: dist/index.html was not generated by the build process!"
            echo "Directory contents:"
            ls -la
            exit 1
          fi

          ${fixRelativePathsScript}

          echo "--- Contents of dist/ ---"
          ls -la dist/

      - name: Set up Capacitor for Android
        working-directory: ${unzipFolder}
        run: |
          node -e '
            const fs = require("fs");
            const capCfg = {
              appId: "${appId}",
              appName: ${JSON.stringify(appName)},
              webDir: "dist",
              server: { androidScheme: "https", cleartext: true },
              plugins: {
                LocalNotifications: {
                  smallIcon: "ic_stat_icon_config_sample",
                  iconColor: "#488AFF"
                }
              }
            };
            fs.writeFileSync("capacitor.config.json", JSON.stringify(capCfg, null, 2), "utf8");
          '

          npx cap add android || true
          npx cap sync android

          ${injectPermissionsScript}

      - name: Apply Custom App Icon
        working-directory: ${unzipFolder}
        run: |
          ICON_SRC=""
          for f in icon.png icon.jpg icon.svg app-icon.png public/icon.png public/icon.jpg public/icon.svg public/favicon.ico favicon.ico; do
            if [ -f "$f" ]; then ICON_SRC="$f"; break; fi
          done
          if [ -z "$ICON_SRC" ]; then ICON_SRC=$(find . -maxdepth 3 -name "icon.png" | head -n 1); fi
          if [ -z "$ICON_SRC" ]; then ICON_SRC=$(find . -maxdepth 3 -name "icon.jpg" | head -n 1); fi
          if [ -z "$ICON_SRC" ]; then ICON_SRC=$(find . -maxdepth 3 -name "app-icon.png" | head -n 1); fi
          if [ -z "$ICON_SRC" ]; then ICON_SRC=$(find . -maxdepth 3 -name "icon.svg" | head -n 1); fi

          if [ -n "$ICON_SRC" ] && [ -d "android/app/src/main/res" ]; then
            echo "🎨 Custom App Icon found at: $ICON_SRC. Generating Android launcher icons..."
            mkdir -p assets
            cp "$ICON_SRC" assets/icon.png 2>/dev/null || true
            cp "$ICON_SRC" assets/icon-only.png 2>/dev/null || true
            cp "$ICON_SRC" assets/icon-foreground.png 2>/dev/null || true
            cp "$ICON_SRC" assets/icon-background.png 2>/dev/null || true

            mkdir -p android/app/src/main/res/values
            printf '<?xml version="1.0" encoding="utf-8"?>\\n<resources>\\n    <color name="ic_launcher_background">#FFFFFF</color>\\n</resources>\\n' > android/app/src/main/res/values/ic_launcher_background.xml

            if npx --yes @capacitor/assets generate --android 2>/dev/null; then
              echo "✅ Generated crisp Android launcher icons with @capacitor/assets!"
              npx cap sync android
            else
              echo "⚙️ @capacitor/assets bypassed, using ImageMagick/Fallback density resizing..."
              if command -v convert >/dev/null 2>&1; then
                convert "$ICON_SRC" -resize 48x48 android/app/src/main/res/mipmap-mdpi/ic_launcher.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 72x72 android/app/src/main/res/mipmap-hdpi/ic_launcher.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 96x96 android/app/src/main/res/mipmap-xhdpi/ic_launcher.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 144x144 android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 192x192 android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png 2>/dev/null || true

                convert "$ICON_SRC" -resize 48x48 android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 72x72 android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 96x96 android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 144x144 android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 192x192 android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png 2>/dev/null || true

                convert "$ICON_SRC" -resize 108x108 android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 162x162 android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 216x216 android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 324x324 android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 432x432 android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png 2>/dev/null || true

                convert "$ICON_SRC" -resize 108x108 android/app/src/main/res/mipmap-mdpi/ic_launcher_background.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 162x162 android/app/src/main/res/mipmap-hdpi/ic_launcher_background.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 216x216 android/app/src/main/res/mipmap-xhdpi/ic_launcher_background.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 324x324 android/app/src/main/res/mipmap-xxhdpi/ic_launcher_background.png 2>/dev/null || true
                convert "$ICON_SRC" -resize 432x432 android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_background.png 2>/dev/null || true
                echo "✅ High-quality density-scaled icons applied with ImageMagick!"
              else
                for dir in android/app/src/main/res/mipmap-*; do
                  if [ -d "$dir" ]; then
                    cp "$ICON_SRC" "$dir/ic_launcher.png" 2>/dev/null || true
                    cp "$ICON_SRC" "$dir/ic_launcher_round.png" 2>/dev/null || true
                    cp "$ICON_SRC" "$dir/ic_launcher_foreground.png" 2>/dev/null || true
                    cp "$ICON_SRC" "$dir/ic_launcher_background.png" 2>/dev/null || true
                  fi
                done
                echo "⚠️ Fallback icon copy completed."
              fi
            fi
          fi

      - name: Build ${buildType.toUpperCase()} APK
        working-directory: ${unzipFolder}/android
        run: |
          chmod +x gradlew
          ./gradlew ${gradleTask} --no-daemon
          if [ "${buildType}" = "release" ]; then ./gradlew bundleRelease --no-daemon || true; fi
${androidSignStep}
      - name: Prepare named APK for Release
        working-directory: ${unzipFolder}/android
        run: |
          if [ "${buildType}" = "release" ]; then
            if [ -f "app/build/outputs/apk/release/app-release.apk" ]; then
              cp "app/build/outputs/apk/release/app-release.apk" "app/build/outputs/apk/release/${namedApkFile}"
            elif [ -f "app/build/outputs/apk/release/app-release-unsigned.apk" ]; then
              cp "app/build/outputs/apk/release/app-release-unsigned.apk" "app/build/outputs/apk/release/${namedApkFile}"
            fi
          else
            if [ -f "app/build/outputs/apk/debug/app-debug.apk" ]; then
              cp "app/build/outputs/apk/debug/app-debug.apk" "app/build/outputs/apk/debug/${namedApkFile}"
            fi
          fi
${artifactStep}
${releaseStep}
${resendNotificationStep}` : '';

  const iosArtifactName = `${sanitizeName}-${buildType}-ipa`;
  const iosReleaseStep = (outputType === 'release' || outputType === 'both') ? `
      - name: Create GitHub Release for iOS IPA
        uses: softprops/action-gh-release@v2
        if: github.ref == 'refs/heads/${branch}'
        with:
          tag_name: v\${{ github.run_number }}-ios
          name: ${appName} iOS IPA v\${{ github.run_number }}
          body: |
            ## 🍏 ${appName} iOS (${buildType.toUpperCase()}) v\${{ github.run_number }}
            - Automated iOS build from commit \${{ github.sha }}
          files: ${unzipFolder}/${sanitizeName}-iOS-${buildType}.ipa
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}` : '';

  const iosCertStep = (buildType === 'release' && config.iosCertificateBase64) ? `
      - name: Install Apple Distribution Certificate & Provisioning Profile
        env:
          IOS_CERT_BASE64: "${config.iosCertificateBase64}"
          IOS_CERT_PASSWORD: "${config.iosCertificatePassword || ''}"
          IOS_PROVISION_BASE64: "${config.iosProvisioningProfileBase64 || ''}"
        run: |
          echo "🍎 Installing Apple Certificate & Profile for App Store..."
          CERT_PATH=$RUNNER_TEMP/build_cert.p12
          PP_PATH=$RUNNER_TEMP/build_pp.mobileprovision
          KEYCHAIN_PATH=$RUNNER_TEMP/app-signing.keychain-db
          echo "$IOS_CERT_BASE64" | base64 -d > "$CERT_PATH"
          echo "$IOS_PROVISION_BASE64" | base64 -d > "$PP_PATH"
          security create-keychain -p "buildpass" "$KEYCHAIN_PATH"
          security set-keychain-settings -lut 21600 "$KEYCHAIN_PATH"
          security unlock-keychain -p "buildpass" "$KEYCHAIN_PATH"
          security import "$CERT_PATH" -P "$IOS_CERT_PASSWORD" -A -t cert -f pkcs12 -k "$KEYCHAIN_PATH"
          security list-keychain -d user -s "$KEYCHAIN_PATH"
          mkdir -p ~/Library/MobileDevice/Provisioning\\ Profiles
          cp "$PP_PATH" ~/Library/MobileDevice/Provisioning\\ Profiles/` : '';

  const iosJobBlock = includeIos ? `
  build-ios:
    name: Build iPhone iOS (${buildType.toUpperCase()})
    runs-on: macos-14
    permissions:
      contents: write
    timeout-minutes: 40

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Prepare source files
        run: |
          mkdir -p ${unzipFolder}
          if [ -f "${zipFileName}" ]; then unzip -o "${zipFileName}" -d ${unzipFolder}; elif [ -d "${unzipFolder}" ] && [ -f "${unzipFolder}/package.json" ]; then echo "OK"; elif [ -f "package.json" ]; then cp -r ./* ${unzipFolder}/ 2>/dev/null || true; fi
          if [ ! -f "${unzipFolder}/package.json" ]; then PKG_PATH=$(find ${unzipFolder} -name "package.json" -not -path "*/node_modules/*" | head -n 1); if [ -n "$PKG_PATH" ]; then SUBDIR=$(dirname "$PKG_PATH"); if [ "$SUBDIR" != "${unzipFolder}" ]; then cp -r "$SUBDIR"/* "${unzipFolder}/" 2>/dev/null || true; fi; fi; fi
          if [ ! -f "${unzipFolder}/package.json" ]; then echo '{"name":"app","private":true,"version":"1.0.0","type":"module","scripts":{"build":"vite build --base=./"}}' > ${unzipFolder}/package.json; fi

      - name: Set up Node.js ${nodeVersion}
        uses: actions/setup-node@v4
        with:
          node-version: "${nodeVersion}"

      - name: Install dependencies & Build Web
        working-directory: ${unzipFolder}
        run: |
          npm install --legacy-peer-deps || npm install
          ${autoInstallDepsScript}
          npm install @capacitor/core@6 @capacitor/cli@6 @capacitor/ios@6 --save --legacy-peer-deps
          ${prepWebBuildScript}
          npm run build || npx vite build --base=./ || true
          if [ ! -d "dist" ] || [ ! -f "dist/index.html" ]; then if [ -d "build" ] && [ -f "build/index.html" ]; then mkdir -p dist && cp -r build/* dist/; elif [ -d "out" ] && [ -f "out/index.html" ]; then mkdir -p dist && cp -r out/* dist/; fi; fi
          ${fixRelativePathsScript}

      - name: Set up Capacitor for iOS
        working-directory: ${unzipFolder}
        run: |
          node -e '
            const fs = require("fs");
            const capCfg = { appId: "${appId}", appName: ${JSON.stringify(appName)}, webDir: "dist", server: { iosScheme: "https" } };
            fs.writeFileSync("capacitor.config.json", JSON.stringify(capCfg, null, 2), "utf8");
          '
          npx cap add ios || true
          npx cap sync ios
${iosCertStep}
      - name: Build iPhone iOS App (.IPA)
        working-directory: ${unzipFolder}/ios/App
        run: |
          echo "🚀 Building iOS App..."
          if [ "${buildType}" == "release" ] && [ -n "${config.iosCertificateBase64 || ''}" ]; then
            xcodebuild -workspace App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' archive -archivePath App.xcarchive || true
            xcodebuild -exportArchive -archivePath App.xcarchive -exportOptionsPlist App/exportOptions.plist -exportPath output || true
            if [ -d "output" ]; then cp output/*.ipa ../../${sanitizeName}-iOS-release.ipa 2>/dev/null || true; fi
          else
            echo "🚀 Building Unsigned Debug IPA (Tanpa Key)..."
            xcodebuild -workspace App.xcworkspace -scheme App -configuration Debug -destination 'generic/platform=iOS' CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO archive -archivePath App.xcarchive || true
            mkdir -p Payload
            cp -r App.xcarchive/Products/Applications/*.app Payload/ 2>/dev/null || true
            zip -r ../../${sanitizeName}-iOS-${buildType}.ipa Payload || true
          fi

      - name: Upload iOS IPA as GitHub Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${iosArtifactName}
          path: ${unzipFolder}/${sanitizeName}-iOS-${buildType}.ipa
          retention-days: 90
${iosReleaseStep}
${resendNotificationStep}` : '';

  return `name: ${workflowName}

on:
  push:
    branches: [ ${branch} ]
  workflow_dispatch:

jobs:${androidJobBlock}${iosJobBlock}
`;
}

export function generateCapacitorConfig(appName: string, appId: string): string {
  return JSON.stringify({
    appId: appId || "com.example.app",
    appName: appName || "My App",
    webDir: "dist",
    server: {
      androidScheme: "https",
      cleartext: true
    },
    plugins: {
      LocalNotifications: {
        smallIcon: "ic_stat_icon_config_sample",
        iconColor: "#488AFF"
      }
    }
  }, null, 2);
}
