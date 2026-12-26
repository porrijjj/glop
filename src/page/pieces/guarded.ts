import { Component, type ReactNode } from 'react';

interface Props {
  /** What it shows. After it failed, it tries again once this is something else. */
  of?: unknown;
  instead: ReactNode;
  /** Hears why. */
  onFail?: (error: unknown) => void;
  children: ReactNode;
}

interface State {
  of?: unknown;
  failed: boolean;
}

/** Shows something else when what is in it fails, such as a file type whose code can't be loaded, so the page goes on. */
export class Guarded extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps({ of }: Props, state: State) {
    return of === state.of ? null : { of, failed: false };
  }

  override componentDidCatch(error: unknown) {
    this.props.onFail?.(error);
  }

  override render() {
    return this.state.failed ? this.props.instead : this.props.children;
  }
}
