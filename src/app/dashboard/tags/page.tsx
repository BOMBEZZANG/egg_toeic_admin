import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Tags } from 'lucide-react';

export default function TagsPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Tag Management</h1>
          <p className="text-gray-600">
            Organize and categorize your TOEIC questions
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          New Tag
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Tags</CardTitle>
          <CardDescription>
            Manage tags used to categorize questions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <Tags className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Tag management will be implemented in Phase 2</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}