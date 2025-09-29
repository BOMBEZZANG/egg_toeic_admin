'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  DollarSign,
  Calendar,
  TrendingUp,
  CheckCircle,
  Clock,
  AlertTriangle,
  BarChart3,
  RefreshCw,
} from 'lucide-react';
import { CostMetrics } from '@/types/generation';

interface CostDashboardProps {
  currentSessionCost?: number;
  onRefresh?: () => void;
}

export function CostDashboard({ currentSessionCost = 0, onRefresh }: CostDashboardProps) {
  const [timeRange, setTimeRange] = useState<'day' | 'week' | 'month'>('month');
  const [costData, setCostData] = useState<CostMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCostData();
  }, [timeRange]);

  const fetchCostData = async () => {
    setLoading(true);
    try {
      // Mock data for now - in production, fetch from API
      const mockData: CostMetrics = {
        currentSession: currentSessionCost,
        dailyCost: 2.45,
        monthlyCost: 48.90,
        questionsGenerated: 156,
        dailyTokens: 42000,
        successRate: 94.2,
        approvedQuestions: 147,
        totalTokens: 1280000,
        averageCostPerQuestion: 0.014,
      };

      setCostData(mockData);
      onRefresh?.();
    } catch (error) {
      console.error('Error fetching cost data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getBudgetProgress = () => {
    if (!costData) return 0;
    const monthlyBudget = 50; // $50 budget
    return (costData.monthlyCost / monthlyBudget) * 100;
  };

  const getBudgetStatus = () => {
    const progress = getBudgetProgress();
    if (progress >= 90) return { color: 'text-red-600', label: 'Over Budget', icon: AlertTriangle };
    if (progress >= 75) return { color: 'text-orange-600', label: 'Near Limit', icon: AlertTriangle };
    return { color: 'text-green-600', label: 'On Track', icon: CheckCircle };
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!costData) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-48">
          <p className="text-muted-foreground">Failed to load cost data</p>
        </CardContent>
      </Card>
    );
  }

  const budgetStatus = getBudgetStatus();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Cost Tracking</h3>
          <p className="text-sm text-muted-foreground">
            Monitor your GPT API usage and costs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={timeRange} onValueChange={(value: any) => setTimeRange(value)}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={fetchCostData}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Cost Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Session</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${costData.currentSession.toFixed(4)}</div>
            <p className="text-xs text-muted-foreground">
              This generation session
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Cost</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${costData.dailyCost.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              {costData.dailyTokens.toLocaleString()} tokens used
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Cost</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${costData.monthlyCost.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              Budget: $50
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{costData.successRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">
              {costData.approvedQuestions} approved questions
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Budget Progress */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Monthly Budget</CardTitle>
            <div className="flex items-center gap-2">
              <budgetStatus.icon className={`h-4 w-4 ${budgetStatus.color}`} />
              <Badge variant={getBudgetProgress() >= 90 ? 'destructive' : getBudgetProgress() >= 75 ? 'secondary' : 'default'}>
                {budgetStatus.label}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Progress value={getBudgetProgress()} className="h-2" />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              ${costData.monthlyCost.toFixed(2)} / $50.00
            </span>
            <span className={budgetStatus.color}>
              {(100 - getBudgetProgress()).toFixed(1)}% remaining
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Usage Statistics */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Usage Statistics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Questions Generated:</span>
              <span className="font-medium">{costData.questionsGenerated}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Total Tokens:</span>
              <span className="font-medium">{costData.totalTokens.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Avg Cost/Question:</span>
              <span className="font-medium">${costData.averageCostPerQuestion.toFixed(4)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Quality Metrics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Approved Questions:</span>
              <span className="font-medium text-green-600">{costData.approvedQuestions}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Rejected Questions:</span>
              <span className="font-medium text-red-600">{costData.questionsGenerated - costData.approvedQuestions}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Success Rate:</span>
              <span className="font-medium">{costData.successRate.toFixed(1)}%</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cost Optimization Tips */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Cost Optimization Tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="text-sm space-y-1">
            <p className="flex items-center gap-2">
              <CheckCircle className="h-3 w-3 text-green-600" />
              Use batch generation to reduce API calls
            </p>
            <p className="flex items-center gap-2">
              <CheckCircle className="h-3 w-3 text-green-600" />
              Optimize prompt templates for efficiency
            </p>
            <p className="flex items-center gap-2">
              <Clock className="h-3 w-3 text-orange-600" />
              Monitor daily usage to stay within budget
            </p>
            <p className="flex items-center gap-2">
              <AlertTriangle className="h-3 w-3 text-red-600" />
              Review and approve generated questions to maintain quality
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}