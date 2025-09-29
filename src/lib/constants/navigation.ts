import {
  LayoutDashboard,
  FileQuestion,
  Tags,
  Sparkles,
  Rocket,
  BarChart3,
  Settings,
  Database,
  Shield
} from 'lucide-react';

export const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Questions', href: '/dashboard/questions', icon: FileQuestion },
  { name: 'Tags', href: '/dashboard/tags', icon: Tags },
  { name: 'Generate', href: '/dashboard/generate', icon: Sparkles },
  { name: 'Validation', href: '/dashboard/validation', icon: Shield },
  { name: 'Metadata', href: '/dashboard/metadata', icon: Database },
  { name: 'Deploy', href: '/dashboard/deploy', icon: Rocket },
  { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3 },
  { name: 'Settings', href: '/dashboard/settings', icon: Settings },
];