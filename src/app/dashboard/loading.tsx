import { LoadingSpinner } from '@/components/shared/loading-spinner';

export default function Loading() {
  return (
    <div className="flex h-full items-center justify-center">
      <LoadingSpinner className="h-8 w-8" />
      <span className="ml-2">Loading...</span>
    </div>
  );
}