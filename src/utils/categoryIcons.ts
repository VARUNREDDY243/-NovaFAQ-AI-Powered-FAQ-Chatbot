import {
  Brain,
  Building2,
  Code2,
  Cpu,
  FolderOpen,
  Globe,
  GraduationCap,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryMeta {
  Icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  tagline: string;
}

export function getCategoryMeta(categoryName: string): CategoryMeta {
  const lower = categoryName.trim().toLowerCase();

  if (lower.includes('education')) {
    return {
      Icon: GraduationCap,
      iconBg: 'bg-violet-500/12 dark:bg-violet-500/20 border-violet-500/25',
      iconColor: 'text-violet-600 dark:text-violet-300',
      tagline: 'Study habits, exams & learning methods',
    };
  }
  if (lower.includes('college') || lower.includes('campus') || lower.includes('university')) {
    return {
      Icon: Building2,
      iconBg: 'bg-sky-500/12 dark:bg-sky-500/20 border-sky-500/25',
      iconColor: 'text-sky-600 dark:text-sky-300',
      tagline: 'Admissions, scholarships & campus life',
    };
  }
  if (lower.includes('artificial') || lower === 'ai' || lower.includes('machine')) {
    return {
      Icon: Brain,
      iconBg: 'bg-fuchsia-500/12 dark:bg-fuchsia-500/20 border-fuchsia-500/25',
      iconColor: 'text-fuchsia-600 dark:text-fuchsia-300',
      tagline: 'NLP, TF-IDF, neural networks & ML',
    };
  }
  if (lower.includes('program') || lower.includes('code') || lower.includes('software')) {
    return {
      Icon: Code2,
      iconBg: 'bg-emerald-500/12 dark:bg-emerald-500/20 border-emerald-500/25',
      iconColor: 'text-emerald-600 dark:text-emerald-300',
      tagline: 'Python, web dev, algorithms & APIs',
    };
  }
  if (lower.includes('tech')) {
    return {
      Icon: Cpu,
      iconBg: 'bg-blue-500/12 dark:bg-blue-500/20 border-blue-500/25',
      iconColor: 'text-blue-600 dark:text-blue-300',
      tagline: 'Cloud, cybersecurity & modern systems',
    };
  }
  if (lower.includes('general')) {
    return {
      Icon: Globe,
      iconBg: 'bg-amber-500/12 dark:bg-amber-500/20 border-amber-500/25',
      iconColor: 'text-amber-600 dark:text-amber-300',
      tagline: 'Everyday science & core concepts',
    };
  }

  return {
    Icon: FolderOpen,
    iconBg: 'bg-indigo-500/12 dark:bg-indigo-500/20 border-indigo-500/25',
    iconColor: 'text-indigo-600 dark:text-indigo-300',
    tagline: 'Curated knowledge base topic',
  };
}
