import ErrorBoundary from '@/components/ErrorBoundary';
import PosApp from '@/components/PosApp';

export default function Page() {
  return (
    <ErrorBoundary>
      <PosApp />
    </ErrorBoundary>
  );
}
