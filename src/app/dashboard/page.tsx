'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  FileQuestion,
  Tags,
  Sparkles,
  TrendingUp,
  Users,
  Calendar,
  CheckCircle,
  Clock
} from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const stats = [
    {
      title: 'Total Questions',
      value: '1,234',
      icon: FileQuestion,
      change: '+12%',
      href: '/dashboard/questions'
    },
    {
      title: 'Active Users',
      value: '456',
      icon: Users,
      change: '+23%',
      href: '/dashboard/analytics'
    },
    {
      title: 'Questions Today',
      value: '78',
      icon: Calendar,
      change: '+5%',
      href: '/dashboard/questions'
    },
    {
      title: 'Pending Review',
      value: '12',
      icon: Clock,
      change: '-3%',
      href: '/dashboard/questions'
    }
  ];

  const quickActions = [
    {
      title: 'Generate Questions',
      description: 'Create new TOEIC questions with AI',
      icon: Sparkles,
      href: '/dashboard/generate',
      color: 'bg-blue-500'
    },
    {
      title: 'Manage Questions',
      description: 'View and edit existing questions',
      icon: FileQuestion,
      href: '/dashboard/questions',
      color: 'bg-green-500'
    },
    {
      title: 'Tag Management',
      description: 'Organize questions with tags',
      icon: Tags,
      href: '/dashboard/tags',
      color: 'bg-purple-500'
    },
    {
      title: 'View Analytics',
      description: 'Track performance and usage',
      icon: TrendingUp,
      href: '/dashboard/analytics',
      color: 'bg-orange-500'
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard Overview</h1>
        <p className="text-gray-600 mt-2">
          Welcome to TOEIC Egg Admin Dashboard
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.title} href={stat.href}>
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-gray-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className={`text-xs ${
                  stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
                }`}>
                  {stat.change} from last week
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => (
            <Link key={action.title} href={action.href}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader>
                  <div className={`w-12 h-12 ${action.color} rounded-lg flex items-center justify-center mb-3`}>
                    <action.icon className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle className="text-lg">{action.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600">{action.description}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div className="flex-1">
                <p className="text-sm font-medium">10 questions generated</p>
                <p className="text-xs text-gray-500">Daily 10 Questions template - 2 minutes ago</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <FileQuestion className="h-5 w-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-sm font-medium">Question #1234 approved</p>
                <p className="text-xs text-gray-500">Level 2 Grammar - 15 minutes ago</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Tags className="h-5 w-5 text-purple-500" />
              <div className="flex-1">
                <p className="text-sm font-medium">New tag "Conditionals" created</p>
                <p className="text-xs text-gray-500">Grammar category - 1 hour ago</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}