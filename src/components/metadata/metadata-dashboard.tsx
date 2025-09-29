'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Separator } from '../ui/separator';
import { LoadingSpinner } from '../shared/loading-spinner';
import {
  BarChart,
  Calendar,
  Database,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  TrendingUp,
  BookOpen,
  FileText,
} from 'lucide-react';
import { MetadataAnalytics, PracticeSummaryMetadata, ExamSummaryMetadata } from '../../types/metadata';

interface MetadataDashboardProps {
  className?: string;
}

interface DashboardStats {
  practice: PracticeSummaryMetadata | null;
  exam: ExamSummaryMetadata | null;
  analytics: MetadataAnalytics | null;
  loading: boolean;
  error: string | null;
  lastRefresh: Date | null;
}

export function MetadataDashboard({ className }: MetadataDashboardProps) {
  const [stats, setStats] = useState<DashboardStats>({
    practice: null,
    exam: null,
    analytics: null,
    loading: true,
    error: null,
    lastRefresh: null,
  });

  const [refreshing, setRefreshing] = useState(false);

  const fetchMetadata = async (useCache = true) => {
    try {
      setRefreshing(!useCache);

      const [practiceRes, examRes, analyticsRes] = await Promise.all([
        fetch(`/api/metadata/practice?type=summary&cache=${useCache}`),
        fetch(`/api/metadata/exam?type=summary&cache=${useCache}`),
        fetch('/api/metadata/analytics'),
      ]);

      const [practiceData, examData, analyticsData] = await Promise.all([
        practiceRes.ok ? practiceRes.json() : { data: null },
        examRes.ok ? examRes.json() : { data: null },
        analyticsRes.ok ? analyticsRes.json() : { data: null },
      ]);

      setStats({
        practice: practiceData.data,
        exam: examData.data,
        analytics: analyticsData.data,
        loading: false,
        error: null,
        lastRefresh: new Date(),
      });
    } catch (error) {
      console.error('Error fetching metadata:', error);
      setStats(prev => ({
        ...prev,
        loading: false,
        error: error instanceof Error ? error.message : 'Failed to fetch metadata',
      }));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetadata();
  }, []);

  const handleRefresh = () => {
    fetchMetadata(false);
  };

  if (stats.loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <LoadingSpinner className="h-8 w-8" />
      </div>
    );
  }

  if (stats.error) {
    return (
      <Card className="p-6">
        <div className="flex items-center space-x-2 text-destructive">
          <AlertCircle className="h-5 w-5" />
          <span>{stats.error}</span>
        </div>
        <Button onClick={handleRefresh} className="mt-4">
          Try Again
        </Button>
      </Card>
    );
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Metadata Dashboard</h1>
          <p className="text-muted-foreground mt-2">
            Monitor question metadata, analytics, and performance metrics
          </p>
        </div>
        <div className="flex items-center space-x-4">
          {stats.lastRefresh && (
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>Updated {stats.lastRefresh.toLocaleTimeString()}</span>
            </div>
          )}
          <Button
            onClick={handleRefresh}
            disabled={refreshing}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Practice Questions</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.practice?.totalQuestions.toLocaleString() || '0'}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {stats.practice?.totalSets || 0} daily sets
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Exam Questions</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.exam?.totalQuestions.toLocaleString() || '0'}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {stats.exam?.totalRounds || 0} exam rounds
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Dates</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.practice?.availableDates.length || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              Practice days available
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cache Performance</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Math.round((stats.analytics?.performance.cachePerformance.hitRate || 0) * 100)}%
            </div>
            <p className="text-xs text-muted-foreground">
              Cache hit rate
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Practice Metadata Details */}
      {stats.practice && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BookOpen className="h-5 w-5" />
              <span>Practice Questions Metadata</span>
            </CardTitle>
            <CardDescription>
              Detailed statistics for practice question sets
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-medium mb-3">Level Distribution</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Level 1</span>
                    <div className="flex items-center space-x-2">
                      <Badge variant="secondary">
                        {stats.practice.levelStats.level1.total}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        ({stats.practice.levelStats.level1.vocabulary}V, {stats.practice.levelStats.level1.grammar}G)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Level 2</span>
                    <div className="flex items-center space-x-2">
                      <Badge variant="secondary">
                        {stats.practice.levelStats.level2.total}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        ({stats.practice.levelStats.level2.vocabulary}V, {stats.practice.levelStats.level2.grammar}G)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium mb-3">Popular Categories</h4>
                <div className="space-y-2">
                  {Object.entries(stats.practice.categoryStats)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 5)
                    .map(([category, count]) => (
                      <div key={category} className="flex items-center justify-between">
                        <span className="text-sm truncate">{category}</span>
                        <Badge variant="outline">{count}</Badge>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-3">
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(stats.practice.performanceMetrics.averageLoadTime)}ms
                </div>
                <p className="text-xs text-muted-foreground">Average Load Time</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(stats.practice.performanceMetrics.cacheHitRate * 100)}%
                </div>
                <p className="text-xs text-muted-foreground">Cache Hit Rate</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(stats.practice.performanceMetrics.errorRate * 100)}%
                </div>
                <p className="text-xs text-muted-foreground">Error Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Exam Metadata Details */}
      {stats.exam && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <FileText className="h-5 w-5" />
              <span>Exam Questions Metadata</span>
            </CardTitle>
            <CardDescription>
              Detailed statistics for exam question rounds
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-medium mb-3">Level Distribution</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Level 1</span>
                    <div className="flex items-center space-x-2">
                      <Badge variant="secondary">
                        {stats.exam.levelStats.level1.total}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        ({stats.exam.levelStats.level1.vocabulary}V, {stats.exam.levelStats.level1.grammar}G)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Level 2</span>
                    <div className="flex items-center space-x-2">
                      <Badge variant="secondary">
                        {stats.exam.levelStats.level2.total}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        ({stats.exam.levelStats.level2.vocabulary}V, {stats.exam.levelStats.level2.grammar}G)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium mb-3">Available Rounds</h4>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {stats.exam?.availableRounds.map((roundId) => (
                    <div key={roundId} className="flex items-center justify-between">
                      <span className="text-sm truncate">{roundId}</span>
                      <Badge variant="outline">
                        {stats.exam?.completionStats[roundId]?.totalAttempts || 0} attempts
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-3">
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(stats.exam.performanceMetrics.averageLoadTime)}ms
                </div>
                <p className="text-xs text-muted-foreground">Average Load Time</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(stats.exam.performanceMetrics.cacheHitRate * 100)}%
                </div>
                <p className="text-xs text-muted-foreground">Cache Hit Rate</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {Math.round(stats.exam.performanceMetrics.errorRate * 100)}%
                </div>
                <p className="text-xs text-muted-foreground">Error Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analytics Summary */}
      {stats.analytics && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart className="h-5 w-5" />
              <span>System Analytics</span>
            </CardTitle>
            <CardDescription>
              Overall system performance and usage statistics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-medium mb-3">Practice Analytics</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm">Total Days</span>
                    <span className="font-medium">{stats.analytics.practice.totalDays}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Avg Questions/Day</span>
                    <span className="font-medium">{stats.analytics.practice.averageQuestionsPerDay}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Popular Categories</span>
                    <span className="font-medium">{stats.analytics.practice.popularCategories.length}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium mb-3">Exam Analytics</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm">Total Rounds</span>
                    <span className="font-medium">{stats.analytics.exam.totalRounds}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Avg Questions/Round</span>
                    <span className="font-medium">{stats.analytics.exam.averageQuestionsPerRound}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Difficulty Levels</span>
                    <span className="font-medium">
                      {Object.keys(stats.analytics.exam.difficultyDistribution).length}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <Separator className="my-4" />

            <div>
              <h4 className="text-sm font-medium mb-3">Performance Metrics</h4>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="text-center">
                  <div className="text-lg font-bold">
                    {Math.round(stats.analytics.performance.averageUploadTime)}ms
                  </div>
                  <p className="text-xs text-muted-foreground">Avg Upload Time</p>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold">
                    {Math.round(stats.analytics.performance.cachePerformance.hitRate * 100)}%
                  </div>
                  <p className="text-xs text-muted-foreground">Cache Hit Rate</p>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold">
                    {Math.round(stats.analytics.performance.cachePerformance.averageResponseTime)}ms
                  </div>
                  <p className="text-xs text-muted-foreground">Avg Response Time</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Status Indicators */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Database className="h-5 w-5" />
            <span>System Status</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center space-x-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-sm font-medium">Metadata Service</p>
                <p className="text-xs text-muted-foreground">Operational</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-sm font-medium">Firebase</p>
                <p className="text-xs text-muted-foreground">Connected</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-sm font-medium">Cache Layer</p>
                <p className="text-xs text-muted-foreground">Active</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-sm font-medium">Upload Service</p>
                <p className="text-xs text-muted-foreground">Ready</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}