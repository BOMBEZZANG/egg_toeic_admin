'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Plus,
  Search,
  Filter,
  CheckCircle,
  Clock,
  AlertCircle,
  BookOpen,
  MessageSquare,
  Calendar,
  User,
  Copy,
  FileText,
  Square,
  CheckSquare,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

interface Question {
  id: string;
  mode: 'exam' | 'practice';
  part?: 'part5' | 'part6';
  questionText: string;
  options: string[];
  correctAnswerIndex: number;
  difficultyLevel: 1 | 2 | 3;
  questionType: 'grammar' | 'vocabulary' | 'sentence-insertion';
  grammarPoint?: string;
  explanation: string;
  tags: string[];
  status: 'draft' | 'in_review' | 'approved' | 'published';
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
  testNumber?: number;
  date?: string;
  // Part 6 specific fields
  passageId?: string;
  passageNumber?: number;
  passageText?: string;
  passageTitle?: string;
  documentType?: string;
  questionNumber?: number;
}

export default function QuestionsPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterLevel, setFilterLevel] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterPart, setFilterPart] = useState<string>('all');
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copyText, setCopyText] = useState('');
  const [copyTitle, setCopyTitle] = useState('');
  const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());
  const [selectedPassages, setSelectedPassages] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchQuestions();
  }, []);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/questions');
      if (!response.ok) {
        throw new Error('Failed to fetch questions');
      }
      const result = await response.json();
      console.log('Fetched questions data:', result.data); // Debug log
      setQuestions(result.data || []);
    } catch (error) {
      console.error('Error fetching questions:', error);
      toast.error('Failed to load questions');
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredQuestions = questions.filter(question => {
    const matchesSearch = (question.questionText || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (question.explanation || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (Array.isArray(question.tags) ? question.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase())) : false);

    const matchesMode = filterMode === 'all' || question.mode === filterMode;
    const matchesStatus = filterStatus === 'all' || question.status === filterStatus;
    const matchesLevel = filterLevel === 'all' || question.difficultyLevel.toString() === filterLevel;
    const matchesType = filterType === 'all' || question.questionType === filterType;
    const matchesPart = filterPart === 'all' || question.part === filterPart;

    return matchesSearch && matchesMode && matchesStatus && matchesLevel && matchesType && matchesPart;
  });

  // Separate Part 5 and Part 6 questions
  const part5Questions = filteredQuestions.filter(q => q.part === 'part5');
  const part6Questions = filteredQuestions.filter(q => q.part === 'part6');

  // Debug: Log Part 6 questions to check passageId
  console.log('Part 6 Questions:', part6Questions.map(q => ({
    id: q.id,
    questionNumber: q.questionNumber,
    passageId: q.passageId,
    passageNumber: q.passageNumber,
    hasPassageText: !!q.passageText,
    passageTextLength: q.passageText?.length
  })));

  // Group Part 6 questions by passageId
  const part6Passages = part6Questions.reduce((acc, question) => {
    const passageId = question.passageId || `passage_${question.passageNumber || 'unknown'}`;
    if (!acc[passageId]) {
      acc[passageId] = [];
    }
    acc[passageId].push(question);
    return acc;
  }, {} as Record<string, Question[]>);

  console.log('Grouped Part 6 Passages:', Object.entries(part6Passages).map(([id, questions]) => ({
    passageId: id,
    questionCount: questions.length,
    questionNumbers: questions.map(q => q.questionNumber)
  })));

  // Sort questions within each passage by question number
  Object.values(part6Passages).forEach(questions => {
    questions.sort((a, b) => (a.questionNumber || 0) - (b.questionNumber || 0));
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'published': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'approved': return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case 'in_review': return <Clock className="h-4 w-4 text-yellow-500" />;
      default: return <AlertCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'bg-green-100 text-green-800';
      case 'approved': return 'bg-blue-100 text-blue-800';
      case 'in_review': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // Copy functions with fallback
  const copyToClipboard = async (text: string): Promise<boolean> => {
    try {
      // Modern clipboard API
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }

      // Fallback for older browsers or insecure contexts
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);

      return successful;
    } catch (err) {
      console.error('Copy failed:', err);
      return false;
    }
  };

  const copyPracticeMode = async (question: Question) => {
    const optionsText = question.options
      .map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`)
      .join('\n');

    let practiceText = `**Q${question.questionNumber || ''}: ${question.questionText}**\n`;
    practiceText += `${optionsText}\n`;

    // Add 10 empty lines before answer
    practiceText += '\n\n\n\n\n\n\n\n\n\n\n';

    // Add answer line
    practiceText += `정답 ${question.questionNumber || ''}) ${String.fromCharCode(65 + question.correctAnswerIndex)}`;

    const success = await copyToClipboard(practiceText);

    if (success) {
      toast.success('✅ Practice mode copied to clipboard!');
    } else {
      // Show the text in a modal for manual copying
      setCopyTitle('Copy Practice Mode - Manual Copy');
      setCopyText(practiceText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  const copyExplanationMode = async (question: Question) => {
    const optionsText = question.options
      .map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`)
      .join('\n');

    const correctAnswer = `${String.fromCharCode(65 + question.correctAnswerIndex)}. ${question.options[question.correctAnswerIndex]}`;
    const tagsText = question.tags && question.tags.length > 0 ? question.tags.join(', ') : 'No tags';

    let explanationText = `**Q${question.questionNumber || ''}: ${question.questionText}**\n`;
    explanationText += `${optionsText}\n\n`;
    explanationText += `✅ Correct Answer: ${correctAnswer}\n`;
    explanationText += `📝 Explanation: ${question.explanation}\n`;
    explanationText += `🏷️ Tags: ${tagsText}`;

    const success = await copyToClipboard(explanationText);

    if (success) {
      toast.success('✅ Explanation mode copied to clipboard!');
    } else {
      // Show the text in a modal for manual copying
      setCopyTitle('Copy Explanation Mode - Manual Copy');
      setCopyText(explanationText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  // Part 6 Passage Copy Functions
  const copyPassagePracticeMode = async (passageQuestions: Question[]) => {
    if (passageQuestions.length === 0) return;

    const firstQuestion = passageQuestions[0];
    const passageText = firstQuestion.passageText || '';

    let practiceText = `📄 Passage ${firstQuestion.passageNumber}: ${firstQuestion.passageTitle}\n`;
    practiceText += `Type: ${firstQuestion.documentType}\n\n`;
    practiceText += `${passageText}\n\n`;
    practiceText += `Questions:\n\n`;

    passageQuestions.forEach((q, idx) => {
      const optionsText = q.options
        .map((option, optIndex) => `${String.fromCharCode(65 + optIndex)}. ${option}`)
        .join('\n');

      practiceText += `${idx + 1}. Q${q.questionNumber}: ${q.questionText}\n${optionsText}\n\n`;
    });

    const success = await copyToClipboard(practiceText);

    if (success) {
      toast.success(`✅ Passage ${firstQuestion.passageNumber} copied in practice mode!`);
    } else {
      setCopyTitle(`Copy Passage ${firstQuestion.passageNumber} - Practice Mode`);
      setCopyText(practiceText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  const copyPassageExplanationMode = async (passageQuestions: Question[]) => {
    if (passageQuestions.length === 0) return;

    const firstQuestion = passageQuestions[0];
    const passageText = firstQuestion.passageText || '';

    let explanationText = `📄 Passage ${firstQuestion.passageNumber}: ${firstQuestion.passageTitle}\n`;
    explanationText += `Type: ${firstQuestion.documentType}\n\n`;
    explanationText += `${passageText}\n\n`;
    explanationText += `Questions & Answers:\n\n`;

    passageQuestions.forEach((q, idx) => {
      const optionsText = q.options
        .map((option, optIndex) => `${String.fromCharCode(65 + optIndex)}. ${option}`)
        .join('\n');

      const correctAnswer = `${String.fromCharCode(65 + q.correctAnswerIndex)}. ${q.options[q.correctAnswerIndex]}`;

      explanationText += `${idx + 1}. Q${q.questionNumber}: ${q.questionText}\n`;
      explanationText += `${optionsText}\n`;
      explanationText += `✅ Correct Answer: ${correctAnswer}\n`;
      explanationText += `📝 Explanation: ${q.explanation}\n`;
      explanationText += `🏷️ Type: ${q.questionType}\n\n`;
    });

    const success = await copyToClipboard(explanationText);

    if (success) {
      toast.success(`✅ Passage ${firstQuestion.passageNumber} copied with explanations!`);
    } else {
      setCopyTitle(`Copy Passage ${firstQuestion.passageNumber} - Explanation Mode`);
      setCopyText(explanationText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  // Selection helper functions
  const handleSelectQuestion = (questionId: string, checked: boolean) => {
    const newSelection = new Set(selectedQuestions);
    if (checked) {
      newSelection.add(questionId);
    } else {
      newSelection.delete(questionId);
    }
    setSelectedQuestions(newSelection);
  };

  const handleSelectAll = () => {
    setSelectedQuestions(new Set(filteredQuestions.map(q => q.id)));
  };

  const handleClearSelection = () => {
    setSelectedQuestions(new Set());
  };

  const getSelectedQuestions = () => {
    return filteredQuestions.filter(q => selectedQuestions.has(q.id));
  };

  // Part 6 Passage selection helper functions
  const handleSelectPassage = (passageId: string, checked: boolean) => {
    const newSelection = new Set(selectedPassages);
    if (checked) {
      newSelection.add(passageId);
    } else {
      newSelection.delete(passageId);
    }
    setSelectedPassages(newSelection);
  };

  const handleSelectAllPassages = () => {
    const allPassageIds = Object.keys(part6Passages);
    setSelectedPassages(new Set(allPassageIds));
  };

  const handleClearPassageSelection = () => {
    setSelectedPassages(new Set());
  };

  const getSelectedPassages = () => {
    return Object.entries(part6Passages).filter(([passageId]) => selectedPassages.has(passageId));
  };

  // Bulk copy functions
  const bulkCopyPracticeMode = async () => {
    const selectedQs = getSelectedQuestions();
    if (selectedQs.length === 0) {
      toast.error('No questions selected');
      return;
    }

    let allText = '';

    selectedQs.forEach((question, index) => {
      const optionsText = question.options
        .map((option, optIndex) => `${String.fromCharCode(65 + optIndex)}. ${option}`)
        .join('\n');

      allText += `**Q${question.questionNumber || index + 1}: ${question.questionText}**\n`;
      allText += `${optionsText}\n`;

      // Add 2 empty lines between questions (except after last question)
      if (index < selectedQs.length - 1) {
        allText += '\n\n\n';
      }
    });

    // Add 10 empty lines before the answer line
    allText += '\n\n\n\n\n\n\n\n\n\n\n';

    // Add answer line for all questions
    const answerLine = '정답 ' + selectedQs
      .map((q) => `${q.questionNumber || ''}) ${String.fromCharCode(65 + q.correctAnswerIndex)}`)
      .join('   ');
    allText += answerLine;

    const success = await copyToClipboard(allText);

    if (success) {
      toast.success(`✅ ${selectedQs.length} questions copied in practice mode!`);
    } else {
      setCopyTitle(`Copy ${selectedQs.length} Questions - Practice Mode`);
      setCopyText(allText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  const bulkCopyExplanationMode = async () => {
    const selectedQs = getSelectedQuestions();
    if (selectedQs.length === 0) {
      toast.error('No questions selected');
      return;
    }

    let allText = '';

    selectedQs.forEach((question, index) => {
      const optionsText = question.options
        .map((option, optIndex) => `${String.fromCharCode(65 + optIndex)}. ${option}`)
        .join('\n');

      const correctAnswer = `${String.fromCharCode(65 + question.correctAnswerIndex)}. ${question.options[question.correctAnswerIndex]}`;
      const tagsText = question.tags && question.tags.length > 0 ? question.tags.join(', ') : 'No tags';

      allText += `**Q${question.questionNumber || index + 1}: ${question.questionText}**\n`;
      allText += `${optionsText}\n\n`;
      allText += `✅ Correct Answer: ${correctAnswer}\n`;
      allText += `📝 Explanation: ${question.explanation}\n`;
      allText += `🏷️ Tags: ${tagsText}\n`;

      // Add 2 empty lines between questions (except after last question)
      if (index < selectedQs.length - 1) {
        allText += '\n\n\n';
      }
    });

    const success = await copyToClipboard(allText);

    if (success) {
      toast.success(`✅ ${selectedQs.length} questions copied with explanations!`);
    } else {
      setCopyTitle(`Copy ${selectedQs.length} Questions - Explanation Mode`);
      setCopyText(allText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  // Part 6 Bulk Copy Functions - Question Mode
  const bulkCopyPassagesQuestionMode = async () => {
    const selectedPassageEntries = getSelectedPassages();
    if (selectedPassageEntries.length === 0) {
      toast.error('No passages selected');
      return;
    }

    const allText = selectedPassageEntries.map(([passageId, passageQuestions]) => {
      const firstQuestion = passageQuestions[0];
      const passageText = firstQuestion.passageText || '';

      // Build passage text
      let text = `${passageText}\n\n`;

      // Add all 4 questions with question text and options
      passageQuestions.forEach((q, index) => {
        text += `**Q${q.questionNumber}: ${q.questionText}**\n`;
        const optionsText = q.options
          .map((option, optIndex) => `${String.fromCharCode(65 + optIndex)}. ${option}`)
          .join('\n');
        text += `${optionsText}\n`;

        // Add 2 empty lines between questions (except after last question)
        if (index < passageQuestions.length - 1) {
          text += `\n\n\n`;
        }
      });

      // Add 10 empty lines before the answer line
      text += '\n\n\n\n\n\n\n\n\n\n\n';

      // Add answer line: 정답 131) A   132) B  133) A   134) D
      const answerLine = '정답 ' + passageQuestions
        .map((q) => `${q.questionNumber}) ${String.fromCharCode(65 + q.correctAnswerIndex)}`)
        .join('   ');
      text += `${answerLine}\n\n---\n\n`;

      return text;
    }).join('\n');

    const success = await copyToClipboard(allText);

    if (success) {
      toast.success(`✅ ${selectedPassageEntries.length} passages copied in Question Mode!`);
    } else {
      setCopyTitle(`Copy ${selectedPassageEntries.length} Passages - Question Mode`);
      setCopyText(allText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  // Part 6 Bulk Copy Functions - Explanation Mode
  const bulkCopyPassagesExplanationMode = async () => {
    const selectedPassageEntries = getSelectedPassages();
    if (selectedPassageEntries.length === 0) {
      toast.error('No passages selected');
      return;
    }

    const allText = selectedPassageEntries.map(([passageId, passageQuestions]) => {
      const firstQuestion = passageQuestions[0];
      const passageText = firstQuestion.passageText || '';
      const passageTextKorean = firstQuestion.passageTextKorean || '';

      // Build passage text
      let text = `${passageText}\n\n`;

      // Add Korean translation if available
      if (passageTextKorean) {
        text += `${passageTextKorean}\n\n`;
      }

      // Add all questions with explanations
      passageQuestions.forEach((q, index) => {
        text += `**Q${q.questionNumber}: ${q.questionText}**\n`;
        const optionsText = q.options
          .map((option, optIndex) => `${String.fromCharCode(65 + optIndex)}. ${option}`)
          .join('\n');

        const correctAnswer = `${String.fromCharCode(65 + q.correctAnswerIndex)}. ${q.options[q.correctAnswerIndex]}`;
        const tagsText = q.tags && q.tags.length > 0 ? q.tags.join(', ') : 'No tags';

        text += `${optionsText}\n\n`;
        text += `✅ Correct Answer: ${correctAnswer}\n`;
        text += `📝 Explanation: ${q.explanation}\n`;
        text += `🏷️ Tags: ${tagsText}\n`;

        // Add 2 empty lines between questions (except after last question)
        if (index < passageQuestions.length - 1) {
          text += `\n\n\n`;
        }
      });

      text += `\n---\n\n`;
      return text;
    }).join('\n');

    const success = await copyToClipboard(allText);

    if (success) {
      toast.success(`✅ ${selectedPassageEntries.length} passages copied with Explanations!`);
    } else {
      setCopyTitle(`Copy ${selectedPassageEntries.length} Passages - Explanation Mode`);
      setCopyText(allText);
      setCopyDialogOpen(true);
      toast.error('❌ Please copy the text manually from the dialog.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Questions</h1>
          <p className="text-gray-600">
            Manage and review TOEIC questions ({questions.length} total)
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Question
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters & Search
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-7">
            <div>
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search questions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Part</label>
              <Select value={filterPart} onValueChange={setFilterPart}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Parts</SelectItem>
                  <SelectItem value="part5">Part 5</SelectItem>
                  <SelectItem value="part6">Part 6</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Mode</label>
              <Select value={filterMode} onValueChange={setFilterMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Modes</SelectItem>
                  <SelectItem value="practice">Practice</SelectItem>
                  <SelectItem value="exam">Exam</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Type</label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="vocabulary">Vocabulary</SelectItem>
                  <SelectItem value="grammar">Grammar</SelectItem>
                  <SelectItem value="sentence-insertion">Sentence Insertion</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Status</label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Level</label>
              <Select value={filterLevel} onValueChange={setFilterLevel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Levels</SelectItem>
                  <SelectItem value="1">Level 1</SelectItem>
                  <SelectItem value="2">Level 2</SelectItem>
                  <SelectItem value="3">Level 3</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                variant="outline"
                onClick={fetchQuestions}
                className="w-full"
              >
                Refresh
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Selection Controls */}
      {filteredQuestions.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={selectedQuestions.size === filteredQuestions.length && filteredQuestions.length > 0}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        handleSelectAll();
                      } else {
                        handleClearSelection();
                      }
                    }}
                  />
                  <span className="text-sm font-medium">
                    {selectedQuestions.size === 0
                      ? 'Select All'
                      : `${selectedQuestions.size} of ${filteredQuestions.length} selected`
                    }
                  </span>
                </div>

                {selectedQuestions.size > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearSelection}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear Selection
                  </Button>
                )}
              </div>

              {selectedQuestions.size > 0 && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={bulkCopyPracticeMode}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copy Practice ({selectedQuestions.size})
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={bulkCopyExplanationMode}
                  >
                    <FileText className="h-4 w-4 mr-1" />
                    Copy Explanation ({selectedQuestions.size})
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Questions List */}
      <div className="space-y-4">
        {loading ? (
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
                <span className="ml-2">Loading questions...</span>
              </div>
            </CardContent>
          </Card>
        ) : filteredQuestions.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No questions found</h3>
              <p className="text-gray-500 mb-4">
                {questions.length === 0
                  ? "No questions have been created yet. Generate some questions to see them here."
                  : "No questions match your current filters. Try adjusting your search criteria."
                }
              </p>
              {questions.length === 0 && (
                <Button onClick={() => window.location.href = '/dashboard/generate'}>
                  Generate Questions
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Part 6 Bulk Selection Controls */}
            {Object.keys(part6Passages).length > 0 && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedPassages.size === Object.keys(part6Passages).length && Object.keys(part6Passages).length > 0}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              handleSelectAllPassages();
                            } else {
                              handleClearPassageSelection();
                            }
                          }}
                        />
                        <span className="text-sm font-medium">
                          {selectedPassages.size === 0
                            ? 'Select All Part 6 Passages'
                            : `${selectedPassages.size} of ${Object.keys(part6Passages).length} passages selected`
                          }
                        </span>
                      </div>

                      {selectedPassages.size > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleClearPassageSelection}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Clear Selection
                        </Button>
                      )}
                    </div>

                    {selectedPassages.size > 0 && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={bulkCopyPassagesQuestionMode}
                        >
                          <Copy className="h-4 w-4 mr-1" />
                          Question Mode ({selectedPassages.size})
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={bulkCopyPassagesExplanationMode}
                        >
                          <FileText className="h-4 w-4 mr-1" />
                          Explanation Mode ({selectedPassages.size})
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Part 6 Passages - Grouped by Passage */}
            {Object.entries(part6Passages).map(([passageId, passageQuestions]) => {
              const firstQuestion = passageQuestions[0];
              const isSelected = selectedPassages.has(passageId);
              return (
                <Card key={passageId} className={`hover:shadow-md transition-shadow border-2 ${isSelected ? 'border-blue-500 ring-2 ring-blue-300 bg-blue-50' : 'border-purple-200'}`}>
                  <CardHeader className={isSelected ? 'bg-blue-100' : 'bg-purple-50'}>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3 flex-1">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) => handleSelectPassage(passageId, !!checked)}
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            {getStatusIcon(firstQuestion.status)}
                            <Badge variant="secondary" className={getStatusColor(firstQuestion.status)}>
                              {firstQuestion.status}
                            </Badge>
                            <Badge variant="default" className="bg-purple-600">
                              PART 6 PASSAGE
                            </Badge>
                            <Badge variant="outline">
                              Level {firstQuestion.difficultyLevel}
                            </Badge>
                            <Badge variant="outline">
                              {firstQuestion.mode}
                            </Badge>
                            <Badge variant="outline" className="bg-blue-50">
                              {firstQuestion.documentType}
                            </Badge>
                          </div>
                          <CardTitle className="text-lg font-bold text-purple-900">
                            📄 Passage {firstQuestion.passageNumber}: {firstQuestion.passageTitle}
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {passageId} | {passageQuestions.length} Questions (Q{passageQuestions[0].questionNumber}-Q{passageQuestions[passageQuestions.length - 1].questionNumber})
                          </CardDescription>
                        </div>
                      </div>
                      <div className="text-right text-sm text-gray-500">
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {firstQuestion.createdBy}
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <Calendar className="h-3 w-3" />
                          {firstQuestion.createdAt ?
                            new Date(firstQuestion.createdAt).toLocaleDateString() :
                            'Unknown date'
                          }
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {/* Passage Text */}
                    <div className="mb-6 p-4 bg-gray-50 rounded-lg border-2 border-gray-200">
                      <h4 className="text-sm font-semibold text-gray-700 mb-2">📖 Passage Text:</h4>
                      {firstQuestion.passageText ? (
                        <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                          {firstQuestion.passageText}
                        </p>
                      ) : (
                        <div className="text-sm text-red-600 bg-red-50 p-3 rounded border border-red-200">
                          ⚠️ Passage text is missing!
                          <div className="mt-2 text-xs">
                            <strong>Debug Info:</strong>
                            <br />Passage ID: {passageId}
                            <br />Passage Number: {firstQuestion.passageNumber}
                            <br />Question Count: {passageQuestions.length}
                            <br />First Question ID: {firstQuestion.id}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Questions */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-semibold text-gray-700">❓ Questions:</h4>
                      {passageQuestions.map((question, qIdx) => (
                        <div key={question.id} className="p-4 bg-white rounded-lg border border-gray-300">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-semibold text-purple-700">Q{question.questionNumber}:</span>
                            <Badge variant="outline" className="text-xs">
                              {question.questionType}
                            </Badge>
                          </div>
                          <p className="text-sm mb-3">{question.questionText}</p>

                          {/* Options */}
                          <div className="grid gap-1 mb-3">
                            {question.options.map((option, optIdx) => (
                              <div
                                key={optIdx}
                                className={`text-sm p-2 rounded ${
                                  optIdx === question.correctAnswerIndex
                                    ? 'bg-green-50 border border-green-300 font-medium text-green-800'
                                    : 'bg-gray-50 border border-gray-200'
                                }`}
                              >
                                {String.fromCharCode(65 + optIdx)}. {option}
                                {optIdx === question.correctAnswerIndex && (
                                  <span className="ml-2 text-green-600">✓ Correct</span>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Explanation */}
                          <div className="mt-2">
                            <p className="text-xs font-medium text-gray-600 mb-1">📝 Explanation:</p>
                            <p className="text-xs text-gray-700 bg-blue-50 p-2 rounded border border-blue-200">
                              {question.explanation}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Copy Buttons for Passage */}
                    <div className="border-t pt-4 mt-4">
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyPassagePracticeMode(passageQuestions)}
                          className="flex items-center gap-1"
                        >
                          <Copy className="h-4 w-4" />
                          Copy Passage - Practice Mode
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyPassageExplanationMode(passageQuestions)}
                          className="flex items-center gap-1"
                        >
                          <FileText className="h-4 w-4" />
                          Copy Passage - Explanation Mode
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {/* Part 5 Questions - Individual Cards */}
            {part5Questions.map((question) => (
            <Card key={question.id} className={`hover:shadow-md transition-shadow ${selectedQuestions.has(question.id) ? 'ring-2 ring-blue-500 bg-blue-50' : ''}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <Checkbox
                      checked={selectedQuestions.has(question.id)}
                      onCheckedChange={(checked) => handleSelectQuestion(question.id, !!checked)}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {getStatusIcon(question.status)}
                        <Badge variant="secondary" className={getStatusColor(question.status)}>
                          {question.status}
                        </Badge>
                        {question.part && (
                          <Badge variant="default" className="bg-purple-500">
                            {question.part.toUpperCase()}
                          </Badge>
                        )}
                        <Badge variant="outline">
                          Level {question.difficultyLevel}
                        </Badge>
                        <Badge variant="outline">
                          {question.questionType}
                        </Badge>
                        <Badge variant="outline">
                          {question.mode}
                        </Badge>
                        {question.documentType && (
                          <Badge variant="outline" className="bg-blue-50">
                            {question.documentType}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-base font-medium">
                        {question.questionNumber && `Q${question.questionNumber}: `}
                        {question.questionText}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        ID: {question.id}
                        {question.passageNumber && ` | Passage ${question.passageNumber}`}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="text-right text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {question.createdBy}
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      <Calendar className="h-3 w-3" />
                      {question.createdAt ?
                        new Date(question.createdAt).toLocaleDateString() :
                        'Unknown date'
                      }
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {/* Part 6 Passage Display */}
                  {question.part === 'part6' && question.passageText && (
                    <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-semibold text-gray-700">
                          📄 Passage {question.passageNumber}
                          {question.passageTitle && `: ${question.passageTitle}`}
                        </h4>
                        {question.documentType && (
                          <Badge variant="outline" className="text-xs">
                            {question.documentType}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 whitespace-pre-wrap">
                        {question.passageText}
                      </p>
                    </div>
                  )}

                  <div>
                    <h4 className="text-sm font-medium mb-2">Options:</h4>
                    <div className="grid gap-1">
                      {Array.isArray(question.options) && question.options.length > 0 ? (
                        question.options.map((option, index) => (
                          <div
                            key={index}
                            className={`text-sm p-2 rounded ${
                              index === question.correctAnswerIndex
                                ? 'bg-green-50 border border-green-200 font-medium text-green-800'
                                : 'bg-gray-50'
                            }`}
                          >
                            {String.fromCharCode(65 + index)}. {option}
                            {index === question.correctAnswerIndex && (
                              <span className="ml-2 text-green-600">✓ Correct</span>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-red-500 p-2 bg-red-50 rounded border border-red-200">
                          ⚠️ Options data is invalid or missing
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-medium mb-1 flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" />
                      Explanation:
                    </h4>
                    <p className="text-sm text-gray-600 bg-blue-50 p-2 rounded">
                      {question.explanation}
                    </p>
                  </div>

                  {question.grammarPoint && (
                    <div>
                      <h4 className="text-sm font-medium mb-1">Grammar Point:</h4>
                      <Badge variant="secondary">{question.grammarPoint}</Badge>
                    </div>
                  )}

                  {Array.isArray(question.tags) && question.tags.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium mb-1">Tags:</h4>
                      <div className="flex flex-wrap gap-1">
                        {question.tags.map((tag, index) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Copy Buttons */}
                  <div className="border-t pt-3 mt-3">
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyPracticeMode(question)}
                        className="flex items-center gap-1 text-xs"
                      >
                        <Copy className="h-3 w-3" />
                        Copy Practice Mode
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyExplanationMode(question)}
                        className="flex items-center gap-1 text-xs"
                      >
                        <FileText className="h-3 w-3" />
                        Copy Explanation Mode
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          </>
        )}
      </div>

      {/* Copy Dialog for Manual Copying */}
      <Dialog open={copyDialogOpen} onOpenChange={setCopyDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>{copyTitle}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Automatic copying failed. Please select and copy the text below manually:
            </p>
            <Textarea
              value={copyText}
              readOnly
              className="min-h-[300px] font-mono text-sm"
              onClick={(e) => {
                const textarea = e.target as HTMLTextAreaElement;
                textarea.select();
              }}
            />
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  const textarea = document.querySelector('textarea[readonly]') as HTMLTextAreaElement;
                  if (textarea) {
                    textarea.select();
                    document.execCommand('copy');
                    toast.success('✅ Text selected! Press Ctrl+C to copy.');
                  }
                }}
                variant="outline"
              >
                Select All
              </Button>
              <Button onClick={() => setCopyDialogOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}