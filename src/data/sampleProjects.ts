export interface SampleProject {
  id: string;
  name: string;
  packageId: string;
  repoSlug: string;
  description: string;
  category: string;
  nodeVersion: string;
  javaVersion: string;
  hasGemini: boolean;
  zipFileName: string;
  iconBg: string;
  iconName: string;
}

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    id: "starter-app",
    name: "Starter App",
    packageId: "com.example.starter",
    repoSlug: "starter-app",
    description: "Template dasar aplikasi mobile.",
    category: "General",
    nodeVersion: "22",
    javaVersion: "21",
    hasGemini: false,
    zipFileName: "app-source.zip",
    iconBg: "bg-slate-800",
    iconName: "Smartphone"
  }
];
