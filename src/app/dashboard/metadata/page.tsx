import { Metadata } from 'next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import { MetadataDashboard } from '../../../components/metadata/metadata-dashboard';
import { UploadForm } from '../../../components/metadata/upload-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/card';
import { Database, Upload, BarChart, Settings } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Metadata Management | TOEIC Egg Admin',
  description: 'Manage question metadata, upload content, and monitor system performance',
};

export default function MetadataPage() {
  return (
    <div className="container mx-auto p-6 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Metadata Management</h1>
        <p className="text-muted-foreground mt-2">
          Manage question metadata, upload content, and monitor system performance
        </p>
      </div>

      <Tabs defaultValue="dashboard" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="dashboard" className="flex items-center space-x-2">
            <BarChart className="h-4 w-4" />
            <span>Dashboard</span>
          </TabsTrigger>
          <TabsTrigger value="practice-upload" className="flex items-center space-x-2">
            <Upload className="h-4 w-4" />
            <span>Practice Upload</span>
          </TabsTrigger>
          <TabsTrigger value="exam-upload" className="flex items-center space-x-2">
            <Upload className="h-4 w-4" />
            <span>Exam Upload</span>
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex items-center space-x-2">
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-6">
          <MetadataDashboard />
        </TabsContent>

        <TabsContent value="practice-upload" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <UploadForm
                type="practice"
                onUploadComplete={(batchId, result) => {
                  console.log('Practice upload completed:', { batchId, result });
                  // TODO: Show success notification, refresh dashboard
                }}
              />
            </div>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Practice Upload Guide</CardTitle>
                  <CardDescription>Tips for uploading practice question sets</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Best Practices</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Use unique dates for each practice set</li>
                      <li>• Balance level distribution (50/50 or 60/40)</li>
                      <li>• Include both grammar and vocabulary questions</li>
                      <li>• Add relevant categories for better organization</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Recommended Settings</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• 10 questions per daily set</li>
                      <li>• 5 Level 1, 5 Level 2 questions</li>
                      <li>• 5 grammar, 5 vocabulary questions</li>
                      <li>• Use GPT generation for consistency</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Recent Uploads</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground text-center py-4">
                    Upload history will appear here after successful uploads
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="exam-upload" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <UploadForm
                type="exam"
                onUploadComplete={(batchId, result) => {
                  console.log('Exam upload completed:', { batchId, result });
                  // TODO: Show success notification, refresh dashboard
                }}
              />
            </div>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Exam Upload Guide</CardTitle>
                  <CardDescription>Guidelines for creating exam rounds</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Exam Structure</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• 30 questions per exam round (standard)</li>
                      <li>• Use clear, unique round IDs</li>
                      <li>• Set appropriate time limits (60-90 minutes)</li>
                      <li>• Choose realistic passing scores (70-80%)</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Difficulty Levels</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Beginner: Mostly Level 1 questions</li>
                      <li>• Intermediate: Balanced Level 1 & 2</li>
                      <li>• Advanced: Mostly Level 2 questions</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Active Exam Rounds</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground text-center py-4">
                    Available exam rounds will be listed here
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Database className="h-5 w-5" />
                  <span>Metadata Settings</span>
                </CardTitle>
                <CardDescription>
                  Configure metadata generation and caching behavior
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Metadata settings configuration will be implemented here.
                  This will include cache TTL settings, validation rules,
                  and performance optimizations.
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Settings className="h-5 w-5" />
                  <span>System Configuration</span>
                </CardTitle>
                <CardDescription>
                  System-wide configuration options
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  System configuration options will be available here,
                  including Firebase settings, batch operation limits,
                  and error handling preferences.
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}