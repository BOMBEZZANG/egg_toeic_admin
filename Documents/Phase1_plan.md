# 📋 Phase 1: Foundation - Detailed Development Request

## 1. Project Overview

### Objective
Set up the foundational infrastructure for the TOEIC Egg Admin Dashboard with Next.js 14, including project configuration, styling system, Firebase Admin SDK integration, and basic layout components.

### Deliverables
- Fully configured Next.js 14 project with TypeScript
- Tailwind CSS + Shadcn/ui component library setup
- Firebase Admin SDK integration
- Basic layout structure (sidebar, header, main content area)
- Environment configuration for development and production

### Timeline
- **Duration**: 5 working days
- **Start Date**: January 15, 2024
- **End Date**: January 19, 2024

---

## 2. Technical Requirements

### 2.1 Project Initialization

#### Create Next.js Project
```bash
npx create-next-app@latest toeic-egg-admin --typescript --tailwind --app --eslint
cd toeic-egg-admin
```

#### Project Settings
```javascript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: true,
  },
  images: {
    domains: ['firebasestorage.googleapis.com'],
  },
}

module.exports = nextConfig
```

### 2.2 Dependencies Installation

#### Core Dependencies
```json
{
  "dependencies": {
    "next": "14.1.0",
    "react": "^18",
    "react-dom": "^18",
    "typescript": "^5",
    "firebase-admin": "^12.0.0",
    "@tanstack/react-query": "^5.17.0",
    "zustand": "^4.4.7",
    "zod": "^3.22.4"
  }
}
```

#### UI Dependencies
```bash
# Shadcn/ui setup
npx shadcn-ui@latest init

# Select the following options:
# - TypeScript: Yes
# - Style: Default
# - Base color: Slate
# - Global CSS: src/app/globals.css
# - CSS variables: Yes
# - Tailwind config: tailwind.config.ts
# - Component alias: @/components
# - Utils alias: @/lib/utils

# Install initial components
npx shadcn-ui@latest add button
npx shadcn-ui@latest add card
npx shadcn-ui@latest add table
npx shadcn-ui@latest add form
npx shadcn-ui@latest add input
npx shadcn-ui@latest add select
npx shadcn-ui@latest add tabs
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add dropdown-menu
npx shadcn-ui@latest add sheet
npx shadcn-ui@latest add badge
npx shadcn-ui@latest add skeleton
```

#### Additional UI Libraries
```bash
npm install lucide-react       # Icons
npm install clsx               # Class utilities
npm install tailwind-merge     # Tailwind class merging
npm install date-fns           # Date formatting
```

---

## 3. File Structure Setup

### 3.1 Directory Structure
```
toeic-egg-admin/
├── app/
│   ├── layout.tsx             # Root layout
│   ├── page.tsx              # Landing/redirect page
│   ├── globals.css           # Global styles
│   └── (dashboard)/          # Dashboard group route
│       ├── layout.tsx        # Dashboard layout with sidebar
│       ├── page.tsx          # Dashboard home
│       └── loading.tsx       # Loading state
├── components/
│   ├── ui/                   # Shadcn components
│   ├── layout/
│   │   ├── sidebar.tsx       # Sidebar navigation
│   │   ├── header.tsx        # Top header
│   │   └── footer.tsx        # Footer (optional)
│   └── shared/
│       ├── loading-spinner.tsx
│       └── error-boundary.tsx
├── lib/
│   ├── firebase/
│   │   ├── admin.ts          # Firebase Admin initialization
│   │   └── config.ts         # Firebase configuration
│   ├── utils/
│   │   ├── cn.ts             # Class name utility
│   │   └── format.ts         # Formatting helpers
│   └── constants/
│       └── navigation.ts      # Navigation items
├── types/
│   ├── index.ts              # Global type definitions
│   └── firebase.ts           # Firebase-specific types
├── public/
│   └── images/
│       └── logo.svg          # App logo
├── .env.local                # Local environment variables
├── .env.example              # Environment variables template
└── middleware.ts             # Next.js middleware (optional)
```

---

## 4. Implementation Details

### 4.1 Firebase Admin Setup

#### Firebase Admin Configuration
```typescript
// lib/firebase/admin.ts
import { initializeApp, cert, getApps, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

let app: App | undefined;
let db: Firestore | undefined;

const initializeFirebaseAdmin = () => {
  if (getApps().length === 0) {
    const serviceAccount = JSON.parse(
      process.env.FIREBASE_ADMIN_KEY || '{}'
    );

    app = initializeApp({
      credential: cert(serviceAccount),
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });

    db = getFirestore(app);
  } else {
    app = getApps()[0];
    db = getFirestore(app);
  }

  return { app, db };
};

export const getFirebaseAdmin = () => {
  if (!app || !db) {
    return initializeFirebaseAdmin();
  }
  return { app, db };
};

export const adminDb = () => {
  const { db } = getFirebaseAdmin();
  return db!;
};
```

#### Firebase Configuration Types
```typescript
// lib/firebase/config.ts
export const COLLECTIONS = {
  EXAM_QUESTIONS: 'examQuestions',
  PRACTICE_QUESTIONS: 'practiceQuestions',
  EXAM_SETS: 'examSets',
  DAILY_SETS: 'dailySets',
  ADMIN_LOGS: 'adminLogs',
} as const;

export const QUESTION_MODES = {
  EXAM: 'exam',
  PRACTICE: 'practice',
} as const;

export const DIFFICULTY_LEVELS = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
} as const;
```

### 4.2 Layout Components

#### Root Layout
```typescript
// app/layout.tsx
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'TOEIC Egg Admin',
  description: 'Admin Dashboard for TOEIC Egg App',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
```

#### Dashboard Layout
```typescript
// app/(dashboard)/layout.tsx
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
```

#### Sidebar Component
```typescript
// components/layout/sidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  FileQuestion,
  Sparkles,
  Rocket,
  BarChart3,
  Settings,
} from 'lucide-react';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Questions', href: '/questions', icon: FileQuestion },
  { name: 'Generate', href: '/generate', icon: Sparkles },
  { name: 'Deploy', href: '/deploy', icon: Rocket },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="flex w-64 flex-col bg-white border-r">
      <div className="flex h-16 items-center justify-center border-b">
        <h1 className="text-xl font-bold">TOEIC Egg Admin</h1>
      </div>
      <nav className="flex-1 space-y-1 p-4">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                pathname === item.href
                  ? 'bg-gray-100 text-gray-900'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <Icon className="h-5 w-5" />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
```

#### Header Component
```typescript
// components/layout/header.tsx
'use client';

import { Button } from '@/components/ui/button';
import { Bell, User } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function Header() {
  return (
    <header className="flex h-16 items-center justify-between border-b bg-white px-6">
      <div>
        <h2 className="text-lg font-semibold">Dashboard</h2>
        <p className="text-sm text-gray-600">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>
      
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon">
          <Bell className="h-5 w-5" />
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <User className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>Profile</DropdownMenuItem>
            <DropdownMenuItem>Settings</DropdownMenuItem>
            <DropdownMenuItem>Logout</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
```

### 4.3 Dashboard Home Page

```typescript
// app/(dashboard)/page.tsx
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileQuestion, Users, Target, TrendingUp } from 'lucide-react';

const stats = [
  {
    title: 'Total Questions',
    value: '1,234',
    icon: FileQuestion,
    change: '+12%',
  },
  {
    title: 'Active Users',
    value: '456',
    icon: Users,
    change: '+5%',
  },
  {
    title: 'Daily Completions',
    value: '89',
    icon: Target,
    change: '-3%',
  },
  {
    title: 'Avg. Score',
    value: '72%',
    icon: TrendingUp,
    change: '+8%',
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard Overview</h1>
        <p className="text-gray-600">
          Monitor your TOEIC app performance and content
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-gray-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-gray-600">
                  <span className={
                    stat.change.startsWith('+') 
                      ? 'text-green-600' 
                      : 'text-red-600'
                  }>
                    {stat.change}
                  </span>
                  {' from last month'}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Placeholder for charts and additional content */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">Activity chart will go here</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Question Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">Performance metrics will go here</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
```

### 4.4 Environment Configuration

#### Environment Variables Template
```bash
# .env.example
# Firebase Admin SDK
FIREBASE_ADMIN_KEY={"type":"service_account","project_id":"..."}
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id

# OpenAI API (for future use)
OPENAI_API_KEY=sk-...

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development

# Security
INTERNAL_ACCESS_TOKEN=your-secure-token-here
```

#### TypeScript Configuration
```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

---

## 5. Development Tasks Checklist

### Day 1-2: Project Setup
- [ ] Initialize Next.js project with TypeScript
- [ ] Configure Tailwind CSS
- [ ] Setup Shadcn/ui component library
- [ ] Install all required dependencies
- [ ] Configure ESLint and Prettier

### Day 3: Firebase Integration
- [ ] Setup Firebase Admin SDK
- [ ] Create service account and configure credentials
- [ ] Test Firebase connection
- [ ] Create initial Firebase utility functions
- [ ] Setup environment variables

### Day 4: Layout Implementation
- [ ] Create dashboard layout structure
- [ ] Implement sidebar navigation
- [ ] Build header component
- [ ] Setup routing structure
- [ ] Add loading and error states

### Day 5: Polish and Testing
- [ ] Create dashboard home page
- [ ] Add placeholder pages for all routes
- [ ] Implement responsive design
- [ ] Test all navigation flows
- [ ] Documentation and code cleanup

---

## 6. Acceptance Criteria

### Required Deliverables
1. **Working Next.js Application**
   - Runs locally without errors
   - TypeScript properly configured
   - All dependencies installed

2. **Firebase Integration**
   - Successfully connects to Firebase
   - Can read from Firestore
   - Admin SDK properly initialized

3. **UI Components**
   - Sidebar navigation functional
   - All routes accessible
   - Responsive on desktop/tablet
   - Consistent styling with Tailwind

4. **Development Environment**
   - Environment variables documented
   - README with setup instructions
   - Clean code structure

### Quality Standards
- No TypeScript errors
- ESLint warnings resolved
- Components properly typed
- Consistent code formatting
- Git repository initialized with proper .gitignore

---

## 7. Testing Requirements

### Manual Testing Checklist
- [ ] App starts without errors
- [ ] All navigation links work
- [ ] Firebase connection successful
- [ ] Responsive layout functions correctly
- [ ] Environment variables load properly

### Browser Compatibility
- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

---

## 8. Delivery Format

### Repository Structure
```
- Main branch: stable code
- Development branch: ongoing work
- Feature branches: individual features
```

### Documentation Required
- README.md with setup instructions
- Environment variables documentation
- Basic architecture overview
- Known issues or limitations

---

## 9. Next Steps (Phase 2 Preview)

After completing Phase 1, the foundation will be ready for:
- Question CRUD operations
- Review workflow implementation
- Bulk upload functionality
- Advanced Firebase queries

---

This completes the Phase 1 Foundation development request. Please proceed with implementation and report any blockers or questions during development.