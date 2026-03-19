import { ErrorBoundary } from 'react-error-boundary';
import type { FallbackProps } from 'react-error-boundary';
import styles from './AppErrorBoundary.module.css';
import type { ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

function AppErrorBoundary({ children }: AppErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallbackRender={({ error }: FallbackProps) => (
        <div className={styles.container} role="alert">
          <h1 className={styles.title}>页面出现异常</h1>
          <p className={styles.message}>{error.message}</p>
        </div>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}

export default AppErrorBoundary;
