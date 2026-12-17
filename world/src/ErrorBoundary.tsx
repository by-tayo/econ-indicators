import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  onError: (message: string) => void;
}

/** If the 3D scene throws, hand control back to the app so it can show the data view instead of a blank page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error.message || "The 3D scene stopped working.");
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}
