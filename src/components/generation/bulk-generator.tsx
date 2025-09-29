'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Zap,
  Clock,
  DollarSign,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Download,
  Save,
  Pause,
  Play,
} from 'lucide-react';
import { BulkGenerationConfig, GenerationResult } from '@/types/generation';
import { toast } from 'sonner';

const bulkConfigSchema = z.object({
  totalQuestions: z.number().min(10).max(500),
  batchSize: z.number().min(5).max(50),
  mode: z.enum(['exam', 'practice']),
  difficultyLevel: z.number().min(1).max(3),
  questionType: z.enum(['grammar', 'vocabulary', 'mixed']),
  testNumber: z.number().optional(),
  date: z.string().optional(),
  delay: z.number().min(1000).max(10000), // delay between batches in ms
});

type BulkConfigFormData = z.infer<typeof bulkConfigSchema>;

interface BulkGeneratorProps {
  onComplete?: (results: GenerationResult[]) => void;
}

export function BulkGenerator({ onComplete }: BulkGeneratorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [paused, setPaused] = useState(false);
  const [results, setResults] = useState<GenerationResult[]>([]);
  const [progress, setProgress] = useState(0);
  const [currentBatch, setCurrentBatch] = useState(0);
  const [totalBatches, setTotalBatches] = useState(0);
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [estimatedTime, setEstimatedTime] = useState(0);

  const form = useForm<BulkConfigFormData>({
    resolver: zodResolver(bulkConfigSchema),
    defaultValues: {
      totalQuestions: 50,
      batchSize: 10,
      mode: 'exam',
      difficultyLevel: 2,
      questionType: 'mixed',
      delay: 3000, // 3 seconds
    },
  });

  const { watch } = form;
  const totalQuestions = watch('totalQuestions');
  const batchSize = watch('batchSize');
  const delay = watch('delay');
  const mode = watch('mode');

  // Calculate estimates
  const calculateEstimates = () => {
    const batches = Math.ceil(totalQuestions / batchSize);
    const costPerQuestion = 0.015; // rough estimate
    const timePerBatch = 5; // rough estimate in seconds
    const totalTime = batches * timePerBatch + ((batches - 1) * delay) / 1000;

    setTotalBatches(batches);
    setEstimatedCost(totalQuestions * costPerQuestion);
    setEstimatedTime(Math.ceil(totalTime));
  };

  const handleConfigChange = () => {
    calculateEstimates();
  };

  const handleBulkGenerate = async (config: BulkConfigFormData) => {
    setGenerating(true);
    setProgress(0);
    setCurrentBatch(0);
    setResults([]);
    setPaused(false);

    const batches = Math.ceil(config.totalQuestions / config.batchSize);

    try {
      const response = await fetch('/api/generate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });

      if (!response.ok) {
        throw new Error('Bulk generation failed');
      }

      const data = await response.json();

      if (data.success) {
        setResults(data.data.results);
        setProgress(100);
        toast.success(
          `Bulk generation completed! Generated ${data.data.questions.length} questions across ${batches} batches.`
        );

        if (onComplete) {
          onComplete(data.data.results);
        }
      } else {
        throw new Error(data.error || 'Bulk generation failed');
      }

    } catch (error) {
      console.error('Bulk generation error:', error);
      toast.error(`Bulk generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setGenerating(false);
      setPaused(false);
    }
  };

  const handleSaveAllResults = async () => {
    const allQuestions = results
      .filter(r => r.success)
      .flatMap(r => r.questions);

    if (allQuestions.length === 0) {
      toast.error('No successful questions to save');
      return;
    }

    try {
      const firstQuestion = allQuestions[0];
      const mode = firstQuestion.id.startsWith('EXAM_') ? 'exam' : 'practice';

      let testNumber: number | undefined;
      let date: string | undefined;

      if (mode === 'exam') {
        const match = firstQuestion.id.match(/EXAM_T(\d+)_/);
        testNumber = match ? parseInt(match[1]) : 1;
      } else {
        const match = firstQuestion.id.match(/PRAC_(\d{4}_\d{2}_\d{2})_/);
        if (match) {
          date = match[1].replace(/_/g, '-');
        } else {
          date = new Date().toISOString().split('T')[0];
        }
      }

      const response = await fetch('/api/generate', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: allQuestions,
          mode,
          testNumber,
          date,
          metadata: results[0]?.metadata,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save questions');
      }

      const result = await response.json();
      toast.success(`Successfully saved ${result.data.saved} questions!`);
      setIsOpen(false);
      setResults([]);

    } catch (error) {
      console.error('Save error:', error);
      toast.error(`Failed to save questions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const getResultIcon = (result: GenerationResult) => {
    if (result.success) {
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    } else {
      return <XCircle className="h-4 w-4 text-red-500" />;
    }
  };

  const getTotalCost = () => {
    return results
      .filter(r => r.success)
      .reduce((sum, r) => sum + (r.metadata?.estimatedCost || 0), 0);
  };

  const getTotalQuestions = () => {
    return results
      .filter(r => r.success)
      .reduce((sum, r) => sum + r.questions.length, 0);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <Zap className="mr-2 h-4 w-4" />
          Bulk Generation
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Bulk Question Generation</DialogTitle>
          <DialogDescription>
            Generate large batches of questions with progress tracking and cost monitoring
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Configuration Panel */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Configuration</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(handleBulkGenerate)} className="space-y-4">
                    {/* Total Questions */}
                    <FormField
                      control={form.control}
                      name="totalQuestions"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Total Questions</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) => {
                                field.onChange(parseInt(e.target.value));
                                handleConfigChange();
                              }}
                            />
                          </FormControl>
                          <FormDescription>10-500 questions</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Batch Size */}
                    <FormField
                      control={form.control}
                      name="batchSize"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Batch Size</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) => {
                                field.onChange(parseInt(e.target.value));
                                handleConfigChange();
                              }}
                            />
                          </FormControl>
                          <FormDescription>Questions per batch (5-50)</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Mode */}
                    <FormField
                      control={form.control}
                      name="mode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mode</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="exam">Exam Questions</SelectItem>
                              <SelectItem value="practice">Practice Questions</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Mode-specific fields */}
                    {mode === 'exam' ? (
                      <FormField
                        control={form.control}
                        name="testNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Test Number</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || undefined)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ) : (
                      <FormField
                        control={form.control}
                        name="date"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Practice Date</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    {/* Question Type */}
                    <FormField
                      control={form.control}
                      name="questionType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Question Type</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="grammar">Grammar</SelectItem>
                              <SelectItem value="vocabulary">Vocabulary</SelectItem>
                              <SelectItem value="mixed">Mixed</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Difficulty Level */}
                    <FormField
                      control={form.control}
                      name="difficultyLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Difficulty Level</FormLabel>
                          <Select
                            onValueChange={(value) => field.onChange(parseInt(value))}
                            defaultValue={field.value.toString()}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="1">1 - Beginner</SelectItem>
                              <SelectItem value="2">2 - Intermediate</SelectItem>
                              <SelectItem value="3">3 - Advanced</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Delay */}
                    <FormField
                      control={form.control}
                      name="delay"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Delay Between Batches (ms)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              {...field}
                              onChange={(e) => {
                                field.onChange(parseInt(e.target.value));
                                handleConfigChange();
                              }}
                            />
                          </FormControl>
                          <FormDescription>1000-10000ms delay for rate limiting</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Estimates */}
                    <div className="pt-4">
                      <Separator className="mb-4" />
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4 text-green-600" />
                          <span>Est. Cost:</span>
                          <strong>${estimatedCost.toFixed(3)}</strong>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-blue-600" />
                          <span>Est. Time:</span>
                          <strong>{Math.floor(estimatedTime / 60)}m {estimatedTime % 60}s</strong>
                        </div>
                        <div className="col-span-2 text-center">
                          <Badge variant="outline">
                            {totalBatches} batches of {batchSize} questions each
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <Button
                      type="submit"
                      size="lg"
                      disabled={generating}
                      className="w-full"
                    >
                      {generating ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                          Generating Batch {currentBatch}/{totalBatches}...
                        </>
                      ) : (
                        <>
                          <Zap className="mr-2 h-4 w-4" />
                          Start Bulk Generation
                        </>
                      )}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>

          {/* Progress and Results Panel */}
          <div className="space-y-4">
            {/* Progress */}
            {(generating || results.length > 0) && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Progress</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Progress value={progress} />
                  <div className="text-sm text-center text-muted-foreground">
                    {generating
                      ? `Generating batch ${currentBatch} of ${totalBatches}...`
                      : `Completed ${results.filter(r => r.success).length}/${results.length} batches`
                    }
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Results */}
            {results.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Results</CardTitle>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSaveAllResults}
                        disabled={getTotalQuestions() === 0}
                      >
                        <Save className="mr-1 h-3 w-3" />
                        Save All ({getTotalQuestions()})
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4 mb-4 text-sm">
                    <div className="text-center">
                      <div className="text-xl font-bold text-green-600">{getTotalQuestions()}</div>
                      <div className="text-muted-foreground">Questions</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xl font-bold text-blue-600">${getTotalCost().toFixed(3)}</div>
                      <div className="text-muted-foreground">Total Cost</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xl font-bold">{results.filter(r => r.success).length}/{results.length}</div>
                      <div className="text-muted-foreground">Success Rate</div>
                    </div>
                  </div>

                  <ScrollArea className="h-48">
                    <div className="space-y-2">
                      {results.map((result, index) => (
                        <div
                          key={index}
                          className={`flex items-center justify-between p-3 rounded-lg border ${
                            result.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {getResultIcon(result)}
                            <div>
                              <div className="font-medium text-sm">
                                Batch {result.batchNumber}
                              </div>
                              {result.success ? (
                                <div className="text-xs text-muted-foreground">
                                  {result.questions.length} questions generated
                                </div>
                              ) : (
                                <div className="text-xs text-red-600">
                                  {result.error}
                                </div>
                              )}
                            </div>
                          </div>
                          {result.success && result.metadata && (
                            <div className="text-xs text-right text-muted-foreground">
                              <div>${result.metadata.estimatedCost.toFixed(4)}</div>
                              <div>{result.metadata.tokensUsed} tokens</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}