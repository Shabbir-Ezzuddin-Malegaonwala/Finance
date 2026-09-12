import { Component, type ReactNode } from 'react';
import { ErrorState } from '@/components/feedback/ErrorState';

type Props = { children: ReactNode };
type State = { hasError: boolean };

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('route render failed', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <ErrorState
        title="This view hit an unexpected error"
        description="Reloading usually fixes it. If it keeps happening, clear the filters in the address bar."
        action={{ label: 'Reload', onClick: () => window.location.reload() }}
      />
    );
  }
}
