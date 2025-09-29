import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3, Users, Target, TrendingUp, Clock } from 'lucide-react';

const analyticsCards = [
  {
    title: 'Real-time Users',
    value: '24',
    icon: Users,
    description: 'Currently active',
  },
  {
    title: 'Daily Completions',
    value: '89',
    icon: Target,
    description: 'Questions completed today',
  },
  {
    title: 'Avg. Response Time',
    value: '45s',
    icon: Clock,
    description: 'Per question',
  },
  {
    title: 'Success Rate',
    value: '72%',
    icon: TrendingUp,
    description: 'This week',
  },
];

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
        <p className="text-gray-600">
          Monitor user performance and app usage
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {analyticsCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {card.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-gray-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-gray-600">{card.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Analytics & Monitoring</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Real-time analytics will be implemented in Phase 5</p>
        </CardContent>
      </Card>
    </div>
  );
}