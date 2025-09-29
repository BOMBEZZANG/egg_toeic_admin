'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Sparkles, Calendar, BookOpen, Loader2, CheckCircle } from 'lucide-react';
import { GENERATION_TEMPLATES, calculateDistribution } from '@/types/generation-templates';
import { toast } from 'sonner';

interface GenerationFormProps {
  onGenerate: (data: any) => void;
  isLoading?: boolean;
}

export function GenerationForm({ onGenerate, isLoading }: GenerationFormProps) {
  const [mode, setMode] = useState<'template' | 'custom'>('template');
  const [selectedTemplate, setSelectedTemplate] = useState('daily-10');
  const [customConfig, setCustomConfig] = useState({
    mode: 'practice',
    quantity: 10,
    difficultyLevel: 'mixed' as 'mixed' | '1' | '2' | '3',
    questionType: 'mixed' as 'mixed' | 'grammar' | 'vocabulary',
    testNumber: '',
    date: new Date().toISOString().split('T')[0],
    customInstructions: ''
  });

  const handleTemplateGeneration = async () => {
    if (!onGenerate) {
      console.error('onGenerate function is not provided');
      return;
    }

    const template = GENERATION_TEMPLATES.find(t => t.id === selectedTemplate);
    if (!template) return;

    const distribution = calculateDistribution(template);
    const requests: any[] = [];

    // Create separate requests for each distribution item
    distribution.forEach((count, key) => {
      const [level, type] = key.split('-');
      if (count > 0) {
        requests.push({
          difficultyLevel: parseInt(level),
          questionType: type,
          quantity: count
        });
      }
    });

    onGenerate({
      mode: customConfig.mode,
      template: template.id,
      requests,
      date: customConfig.date,
      testNumber: customConfig.testNumber ? parseInt(customConfig.testNumber) : undefined,
      randomizeOrder: true // Add flag to randomize question order
    });
  };

  const handleCustomGeneration = () => {
    if (!onGenerate) {
      console.error('onGenerate function is not provided');
      return;
    }

    const data = {
      mode: customConfig.mode,
      quantity: customConfig.quantity,
      difficultyLevel: customConfig.difficultyLevel === 'mixed' ? undefined : parseInt(customConfig.difficultyLevel),
      questionType: customConfig.questionType === 'mixed' ? 'mixed' : customConfig.questionType,
      date: customConfig.date,
      testNumber: customConfig.testNumber ? parseInt(customConfig.testNumber) : undefined,
      customInstructions: customConfig.customInstructions || undefined
    };
    onGenerate(data);
  };

  const handleSubmit = () => {
    if (mode === 'template') {
      handleTemplateGeneration();
    } else {
      handleCustomGeneration();
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Generation Mode</CardTitle>
          <CardDescription>Choose how you want to generate questions</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup value={mode} onValueChange={(v) => setMode(v as 'template' | 'custom')}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="template" id="template" />
              <Label htmlFor="template" className="cursor-pointer">
                Use Template (Recommended)
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="custom" id="custom" />
              <Label htmlFor="custom" className="cursor-pointer">
                Custom Configuration
              </Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {mode === 'template' ? (
        <Card>
          <CardHeader>
            <CardTitle>Select Template</CardTitle>
            <CardDescription>Choose a pre-configured question template</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4">
              {GENERATION_TEMPLATES.map((template) => (
                <div
                  key={template.id}
                  className={`p-4 border rounded-lg cursor-pointer transition-all ${
                    selectedTemplate === template.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedTemplate(template.id)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {selectedTemplate === template.id && (
                          <CheckCircle className="h-5 w-5 text-blue-500" />
                        )}
                        <h3 className="font-semibold">{template.name}</h3>
                      </div>
                      <p className="text-sm text-gray-600 mb-3">{template.description}</p>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-gray-500">Distribution:</p>
                        {template.distribution.map((dist, idx) => (
                          <div key={idx} className="text-xs text-gray-600">
                            • Level {dist.difficultyLevel} {dist.questionType}: {dist.minCount}-{dist.maxCount} questions ({dist.percentage})
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-4 pt-4 border-t">
              <div>
                <Label htmlFor="template-mode">Question Mode</Label>
                <Select
                  value={customConfig.mode}
                  onValueChange={(v) => setCustomConfig({ ...customConfig, mode: v as 'practice' | 'exam' })}
                >
                  <SelectTrigger id="template-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="practice">Practice Mode</SelectItem>
                    <SelectItem value="exam">Exam Mode</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {customConfig.mode === 'practice' ? (
                <div>
                  <Label htmlFor="template-date">Practice Date</Label>
                  <Input
                    id="template-date"
                    type="date"
                    value={customConfig.date}
                    onChange={(e) => setCustomConfig({ ...customConfig, date: e.target.value })}
                  />
                </div>
              ) : (
                <div>
                  <Label htmlFor="template-test">Test Number</Label>
                  <Input
                    id="template-test"
                    type="number"
                    placeholder="Enter test number"
                    value={customConfig.testNumber}
                    onChange={(e) => setCustomConfig({ ...customConfig, testNumber: e.target.value })}
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Custom Configuration</CardTitle>
            <CardDescription>Configure your generation parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="custom-mode">Question Mode</Label>
                <Select
                  value={customConfig.mode}
                  onValueChange={(v) => setCustomConfig({ ...customConfig, mode: v as 'practice' | 'exam' })}
                >
                  <SelectTrigger id="custom-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="practice">Practice Mode</SelectItem>
                    <SelectItem value="exam">Exam Mode</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="quantity">Number of Questions</Label>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  max="50"
                  value={customConfig.quantity}
                  onChange={(e) => setCustomConfig({ ...customConfig, quantity: parseInt(e.target.value) || 1 })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="difficulty">Difficulty Level</Label>
                <Select
                  value={customConfig.difficultyLevel}
                  onValueChange={(v) => setCustomConfig({ ...customConfig, difficultyLevel: v as any })}
                >
                  <SelectTrigger id="difficulty">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mixed">Mixed</SelectItem>
                    <SelectItem value="1">Level 1</SelectItem>
                    <SelectItem value="2">Level 2</SelectItem>
                    <SelectItem value="3">Level 3</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="type">Question Type</Label>
                <Select
                  value={customConfig.questionType}
                  onValueChange={(v) => setCustomConfig({ ...customConfig, questionType: v as any })}
                >
                  <SelectTrigger id="type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mixed">Mixed</SelectItem>
                    <SelectItem value="grammar">Grammar</SelectItem>
                    <SelectItem value="vocabulary">Vocabulary</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {customConfig.mode === 'practice' ? (
              <div>
                <Label htmlFor="custom-date">Practice Date</Label>
                <Input
                  id="custom-date"
                  type="date"
                  value={customConfig.date}
                  onChange={(e) => setCustomConfig({ ...customConfig, date: e.target.value })}
                />
              </div>
            ) : (
              <div>
                <Label htmlFor="custom-test">Test Number</Label>
                <Input
                  id="custom-test"
                  type="number"
                  placeholder="Enter test number"
                  value={customConfig.testNumber}
                  onChange={(e) => setCustomConfig({ ...customConfig, testNumber: e.target.value })}
                />
              </div>
            )}

            <div>
              <Label htmlFor="instructions">Custom Instructions (Optional)</Label>
              <Textarea
                id="instructions"
                placeholder="Add any specific instructions for the AI..."
                value={customConfig.customInstructions}
                onChange={(e) => setCustomConfig({ ...customConfig, customInstructions: e.target.value })}
                rows={3}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Button
          size="lg"
          onClick={handleSubmit}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" />
              Generate Questions
            </>
          )}
        </Button>
      </div>
    </div>
  );
}