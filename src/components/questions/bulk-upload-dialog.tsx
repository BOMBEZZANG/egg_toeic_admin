'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Upload, FileText, AlertCircle, CheckCircle, X, Download } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  BulkUploadPreview,
  BulkUploadResult,
  BulkUploadOptions,
  FieldMapping,
  SUPPORTED_FILE_TYPES,
  REQUIRED_FIELDS,
} from '@/types/bulk-upload';

const uploadOptionsSchema = z.object({
  skipDuplicates: z.boolean().default(true),
  skipErrors: z.boolean().default(false),
  defaultStatus: z.enum(['draft', 'in_review', 'approved', 'published']).default('draft'),
  defaultMode: z.enum(['exam', 'practice']).default('exam'),
  defaultDifficulty: z.number().min(1).max(5).default(1),
  testNumber: z.number().optional(),
  tags: z.string().optional(),
});

type UploadFormData = z.infer<typeof uploadOptionsSchema>;

interface BulkUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploadComplete: () => void;
}

type UploadStep = 'file' | 'preview' | 'mapping' | 'options' | 'uploading' | 'results';

export function BulkUploadDialog({ open, onOpenChange, onUploadComplete }: BulkUploadDialogProps) {
  const [currentStep, setCurrentStep] = useState<UploadStep>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<BulkUploadPreview | null>(null);
  const [fieldMappings, setFieldMappings] = useState<{ [sourceField: string]: string }>({});
  const [uploadResult, setUploadResult] = useState<BulkUploadResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<UploadFormData>({
    resolver: zodResolver(uploadOptionsSchema),
    defaultValues: {
      skipDuplicates: true,
      skipErrors: false,
      defaultStatus: 'draft',
      defaultMode: 'exam',
      defaultDifficulty: 1,
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    const isSupported = Object.values(SUPPORTED_FILE_TYPES).some(types =>
      types.includes(extension as any)
    );

    if (!isSupported) {
      setError(`Unsupported file type. Supported formats: ${Object.values(SUPPORTED_FILE_TYPES).flat().join(', ')}`);
      return;
    }

    setSelectedFile(file);
    setError(null);
  };

  const generatePreview = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('mode', 'preview');

      const response = await fetch('/api/questions/bulk-upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        setPreview(result.data);

        // Auto-populate field mappings from suggestions
        const mappings: { [sourceField: string]: string } = {};
        result.data.mappingSuggestions.forEach((mapping: FieldMapping) => {
          if (mapping.sourceField && mapping.confidence > 0.5) {
            mappings[mapping.sourceField] = mapping.targetField;
          }
        });
        setFieldMappings(mappings);

        setCurrentStep('mapping');
      } else {
        setError(result.error);
      }
    } catch (error) {
      setError('Failed to process file');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFieldMappingChange = (sourceField: string, targetField: string) => {
    setFieldMappings(prev => ({
      ...prev,
      [sourceField]: targetField,
    }));
  };

  const validateMappings = (): string[] => {
    const errors: string[] = [];
    const mappedTargets = new Set(Object.values(fieldMappings));

    // Check all required fields are mapped
    REQUIRED_FIELDS.forEach(requiredField => {
      if (!mappedTargets.has(requiredField)) {
        errors.push(`Required field "${requiredField}" is not mapped`);
      }
    });

    return errors;
  };

  const handleUpload = async (formData: UploadFormData) => {
    if (!selectedFile || !preview) return;

    const mappingErrors = validateMappings();
    if (mappingErrors.length > 0) {
      setError(mappingErrors.join('. '));
      return;
    }

    setIsProcessing(true);
    setCurrentStep('uploading');
    setError(null);

    try {
      const options: BulkUploadOptions = {
        mode: 'import',
        skipDuplicates: formData.skipDuplicates,
        skipErrors: formData.skipErrors,
        defaultStatus: formData.defaultStatus,
        defaultMode: formData.defaultMode,
        defaultDifficulty: formData.defaultDifficulty,
        testNumber: formData.testNumber,
        tags: formData.tags ? formData.tags.split(',').map(tag => tag.trim()) : [],
      };

      const uploadFormData = new FormData();
      uploadFormData.append('file', selectedFile);
      uploadFormData.append('mode', 'import');
      uploadFormData.append('mappings', JSON.stringify(fieldMappings));
      uploadFormData.append('options', JSON.stringify(options));

      const response = await fetch('/api/questions/bulk-upload', {
        method: 'POST',
        body: uploadFormData,
      });

      const result = await response.json();

      if (result.success) {
        setUploadResult(result.data);
        setCurrentStep('results');
        if (result.data.successCount > 0) {
          onUploadComplete();
        }
      } else {
        setError(result.error);
        setCurrentStep('options');
      }
    } catch (error) {
      setError('Upload failed');
      setCurrentStep('options');
    } finally {
      setIsProcessing(false);
    }
  };

  const resetDialog = () => {
    setCurrentStep('file');
    setSelectedFile(null);
    setPreview(null);
    setFieldMappings({});
    setUploadResult(null);
    setError(null);
    form.reset();
  };

  const handleClose = () => {
    resetDialog();
    onOpenChange(false);
  };

  const downloadTemplate = () => {
    const template = {
      questions: [
        {
          questionText: "Choose the correct form of the verb: 'She _____ to school yesterday.'",
          options: ["go", "goes", "went", "going"],
          correctAnswerIndex: 2,
          questionType: "grammar",
          difficultyLevel: 2,
          mode: "exam",
          grammarPoint: "Past Tense",
          explanation: "We use 'went' for past tense.",
          tags: "grammar,past-tense",
          testNumber: 1,
          status: "draft"
        }
      ]
    };

    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'question-template.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Upload Questions</DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {currentStep === 'file' && (
          <div className="space-y-4">
            <div className="text-center">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8">
                <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <Label htmlFor="file-upload" className="cursor-pointer">
                  <div className="text-lg font-medium">Upload Questions File</div>
                  <div className="text-sm text-gray-500 mt-1">
                    Supports Excel (.xlsx), CSV (.csv), and JSON (.json) files
                  </div>
                  <Input
                    id="file-upload"
                    type="file"
                    accept=".xlsx,.xls,.csv,.json"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </Label>
              </div>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <FileText className="h-5 w-5 text-blue-500" />
                  <div>
                    <div className="font-medium">{selectedFile.name}</div>
                    <div className="text-sm text-gray-500">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                </div>
                <Button
                  onClick={() => setSelectedFile(null)}
                  variant="ghost"
                  size="sm"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            <div className="flex justify-between">
              <Button
                variant="outline"
                onClick={downloadTemplate}
              >
                <Download className="mr-2 h-4 w-4" />
                Download Template
              </Button>
              <Button
                onClick={generatePreview}
                disabled={!selectedFile || isProcessing}
              >
                {isProcessing ? 'Processing...' : 'Preview'}
              </Button>
            </div>
          </div>
        )}

        {currentStep === 'mapping' && preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">File Preview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-gray-600 mb-2">
                    Found {preview.totalRows} rows with {preview.headers.length} columns
                  </div>
                  <div className="max-h-48 overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {preview.headers.slice(0, 4).map((header) => (
                            <TableHead key={header} className="text-xs">
                              {header}
                            </TableHead>
                          ))}
                          {preview.headers.length > 4 && <TableHead className="text-xs">...</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {preview.sampleData.map((row, index) => (
                          <TableRow key={index}>
                            {preview.headers.slice(0, 4).map((header) => (
                              <TableCell key={header} className="text-xs max-w-32 truncate">
                                {String(row[header] || '')}
                              </TableCell>
                            ))}
                            {preview.headers.length > 4 && <TableCell className="text-xs">...</TableCell>}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Field Mapping</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {preview.headers.map((header) => (
                    <div key={header} className="flex items-center justify-between">
                      <Label className="text-sm font-medium min-w-0 flex-1 truncate">
                        {header}
                      </Label>
                      <Select
                        value={fieldMappings[header] || ''}
                        onValueChange={(value) => handleFieldMappingChange(header, value)}
                      >
                        <SelectTrigger className="w-40">
                          <SelectValue placeholder="Skip" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">Skip</SelectItem>
                          {REQUIRED_FIELDS.map((field) => (
                            <SelectItem key={field} value={field}>
                              {field} *
                            </SelectItem>
                          ))}
                          <SelectItem value="option1">option1</SelectItem>
                          <SelectItem value="option2">option2</SelectItem>
                          <SelectItem value="option3">option3</SelectItem>
                          <SelectItem value="option4">option4</SelectItem>
                          <SelectItem value="mode">mode</SelectItem>
                          <SelectItem value="difficultyLevel">difficultyLevel</SelectItem>
                          <SelectItem value="grammarPoint">grammarPoint</SelectItem>
                          <SelectItem value="explanation">explanation</SelectItem>
                          <SelectItem value="tags">tags</SelectItem>
                          <SelectItem value="testNumber">testNumber</SelectItem>
                          <SelectItem value="status">status</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                  <div className="text-xs text-gray-500 mt-2">
                    * Required fields
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="flex justify-between">
              <Button
                variant="outline"
                onClick={() => setCurrentStep('file')}
              >
                Back
              </Button>
              <Button
                onClick={() => setCurrentStep('options')}
              >
                Next
              </Button>
            </div>
          </div>
        )}

        {currentStep === 'options' && (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleUpload)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="defaultMode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Mode</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="exam">Exam</SelectItem>
                          <SelectItem value="practice">Practice</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="defaultStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Status</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="draft">Draft</SelectItem>
                          <SelectItem value="in_review">In Review</SelectItem>
                          <SelectItem value="approved">Approved</SelectItem>
                          <SelectItem value="published">Published</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="defaultDifficulty"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Difficulty</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={5}
                          {...field}
                          onChange={e => field.onChange(parseInt(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="testNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Test Number (optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          onChange={e => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Tags (comma-separated)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="grammar, vocabulary, beginner"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <FormField
                  control={form.control}
                  name="skipDuplicates"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Skip duplicate questions</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="skipErrors"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Continue on errors (skip invalid rows)</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep('mapping')}
                >
                  Back
                </Button>
                <Button type="submit" disabled={isProcessing}>
                  {isProcessing ? 'Uploading...' : 'Upload Questions'}
                </Button>
              </div>
            </form>
          </Form>
        )}

        {currentStep === 'uploading' && (
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <div className="text-lg font-medium">Processing questions...</div>
            <div className="text-sm text-gray-500">This may take a few moments</div>
          </div>
        )}

        {currentStep === 'results' && uploadResult && (
          <div className="space-y-4">
            <div className="text-center">
              {uploadResult.success ? (
                <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-4" />
              ) : (
                <AlertCircle className="mx-auto h-12 w-12 text-red-500 mb-4" />
              )}
              <h3 className="text-lg font-semibold mb-2">
                {uploadResult.success ? 'Upload Completed' : 'Upload Failed'}
              </h3>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{uploadResult.totalProcessed}</div>
                <div className="text-sm text-gray-500">Total Processed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{uploadResult.successCount}</div>
                <div className="text-sm text-gray-500">Successful</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{uploadResult.errorCount}</div>
                <div className="text-sm text-gray-500">Errors</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">{uploadResult.duplicates}</div>
                <div className="text-sm text-gray-500">Duplicates</div>
              </div>
            </div>

            {uploadResult.errors.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-red-600">Errors ({uploadResult.errors.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="max-h-40 overflow-auto space-y-2">
                    {uploadResult.errors.map((error, index) => (
                      <div key={index} className="text-sm">
                        <span className="font-medium">Row {error.row}:</span> {error.message}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="flex justify-center">
              <Button onClick={handleClose}>Close</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}