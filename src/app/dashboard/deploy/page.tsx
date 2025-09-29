import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Rocket } from 'lucide-react';

export default function DeployPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Deployment Center</h1>
          <p className="text-gray-600">
            Deploy questions to exam and daily practice
          </p>
        </div>
        <Button>
          <Rocket className="mr-2 h-4 w-4" />
          Deploy Now
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Exam Deployment</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">Exam deployment tools will be implemented in Phase 4</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily Practice</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">Daily practice scheduler will be implemented in Phase 4</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}