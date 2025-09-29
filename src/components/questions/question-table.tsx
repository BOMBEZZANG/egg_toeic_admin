'use client';

import { useState, useEffect } from 'react';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  ColumnFiltersState,
  SortingState,
} from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreHorizontal, ArrowUpDown, Search, Filter, Copy, BookOpen } from 'lucide-react';
import { Question } from '@/types/question';

interface QuestionTableProps {
  data: Question[];
  loading?: boolean;
  onEdit?: (question: Question) => void;
  onDelete?: (question: Question) => void;
  onStatusChange?: (question: Question, status: Question['status']) => void;
}

export function QuestionTable({
  data,
  loading = false,
  onEdit,
  onDelete,
  onStatusChange,
}: QuestionTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [rowSelection, setRowSelection] = useState({});
  const [globalFilter, setGlobalFilter] = useState('');

  // Copy functions
  const copyPracticeMode = async (question: Question) => {
    const optionsText = question.options
      .map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`)
      .join('\n');

    const practiceText = `${question.questionText}\n\n${optionsText}`;

    try {
      await navigator.clipboard.writeText(practiceText);
      alert('✅ Practice mode copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy practice mode:', err);
      alert('❌ Failed to copy to clipboard. Please try again.');
    }
  };

  const copyExplanationMode = async (question: Question) => {
    const optionsText = question.options
      .map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`)
      .join('\n');

    const correctAnswer = `${String.fromCharCode(65 + question.correctAnswerIndex)}. ${question.options[question.correctAnswerIndex]}`;
    const tagsText = question.tags.length > 0 ? question.tags.join(', ') : 'No tags';

    const explanationText = `${question.questionText}\n\n${optionsText}\n\n✅ Correct Answer: ${correctAnswer}\n\n📝 Explanation: ${question.explanation}\n\n🏷️ Tags: ${tagsText}`;

    try {
      await navigator.clipboard.writeText(explanationText);
      alert('✅ Explanation mode copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy explanation mode:', err);
      alert('❌ Failed to copy to clipboard. Please try again.');
    }
  };

  const columns: ColumnDef<Question>[] = [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'id',
      header: 'ID',
      cell: ({ row }) => (
        <div className="font-mono text-xs truncate max-w-[120px]">
          {row.getValue('id')}
        </div>
      ),
    },
    {
      accessorKey: 'questionText',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 p-0"
        >
          Question
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="max-w-[300px] truncate" title={row.getValue('questionText')}>
          {row.getValue('questionText')}
        </div>
      ),
    },
    {
      accessorKey: 'mode',
      header: 'Mode',
      cell: ({ row }) => (
        <Badge variant={row.getValue('mode') === 'exam' ? 'default' : 'secondary'}>
          {row.getValue('mode')}
        </Badge>
      ),
    },
    {
      accessorKey: 'questionType',
      header: 'Type',
      cell: ({ row }) => (
        <span className="capitalize">{row.getValue('questionType')}</span>
      ),
    },
    {
      accessorKey: 'difficultyLevel',
      header: 'Level',
      cell: ({ row }) => (
        <Badge variant="outline">{row.getValue('difficultyLevel')}</Badge>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const status = row.getValue('status') as string;
        return (
          <Badge
            variant={
              status === 'published'
                ? 'default'
                : status === 'approved'
                ? 'secondary'
                : status === 'in_review'
                ? 'outline'
                : 'secondary'
            }
            className={
              status === 'published'
                ? 'bg-green-100 text-green-800'
                : status === 'approved'
                ? 'bg-blue-100 text-blue-800'
                : status === 'in_review'
                ? 'bg-yellow-100 text-yellow-800'
                : 'bg-gray-100 text-gray-800'
            }
          >
            {status}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'tags',
      header: 'Tags',
      cell: ({ row }) => {
        const tags = row.getValue('tags') as string[];
        return (
          <div className="flex gap-1 flex-wrap max-w-[150px]">
            {tags.slice(0, 2).map((tag, index) => (
              <Badge key={index} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
            {tags.length > 2 && (
              <Badge variant="outline" className="text-xs">
                +{tags.length - 2}
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'updatedAt',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 p-0"
        >
          Updated
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const date = row.getValue('updatedAt') as Date;
        return (
          <div className="text-sm text-gray-600">
            {date ? date.toLocaleDateString() : 'N/A'}
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const question = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => copyPracticeMode(question)}>
                <Copy className="mr-2 h-4 w-4" />
                Copy Practice Mode
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => copyExplanationMode(question)}>
                <BookOpen className="mr-2 h-4 w-4" />
                Copy Explanation Mode
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onEdit?.(question)}>
                Edit
              </DropdownMenuItem>
              {question.status === 'draft' && (
                <DropdownMenuItem
                  onClick={() => onStatusChange?.(question, 'in_review')}
                >
                  Submit for Review
                </DropdownMenuItem>
              )}
              {question.status === 'in_review' && (
                <>
                  <DropdownMenuItem
                    onClick={() => onStatusChange?.(question, 'approved')}
                  >
                    Approve
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => onStatusChange?.(question, 'draft')}
                  >
                    Reject
                  </DropdownMenuItem>
                </>
              )}
              {question.status === 'approved' && (
                <DropdownMenuItem
                  onClick={() => onStatusChange?.(question, 'published')}
                >
                  Publish
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => onDelete?.(question)}
                className="text-red-600"
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: 'includesString',
    state: {
      sorting,
      columnFilters,
      rowSelection,
      globalFilter,
    },
  });

  return (
    <div className="space-y-4">
      {/* Search and Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search questions..."
              value={globalFilter ?? ''}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="pl-8 max-w-sm"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {table.getFilteredSelectedRowModel().rows.length > 0 && (
            <div className="text-sm text-gray-600">
              {table.getFilteredSelectedRowModel().rows.length} selected
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  Loading questions...
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && 'selected'}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No questions found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between space-x-2 py-4">
        <div className="flex-1 text-sm text-gray-600">
          {table.getFilteredSelectedRowModel().rows.length} of{' '}
          {table.getFilteredRowModel().rows.length} row(s) selected.
        </div>
        <div className="space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}