import { Component, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { IconAlertTriangle, IconRefresh } from "@tabler/icons-react";

interface State {
  error: Error | null;
}

class Boundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("Page crashed:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
          <IconAlertTriangle size={24} />
        </span>
        <h2 className="text-lg font-semibold">This page hit a problem</h2>
        <p className="mt-1 text-[13px] text-ink-500">The rest of the app is fine. If you just updated the code, restart the API server so it matches the web app.</p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-ink-50 p-3 text-left font-mono text-[11.5px] text-ink-600">{this.state.error.message}</pre>
        <button
          onClick={() => this.setState({ error: null })}
          className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-brand-600 px-4 text-[13px] font-medium text-white hover:bg-brand-700"
        >
          <IconRefresh size={16} /> Try again
        </button>
      </div>
    );
  }
}

/** Per-page boundary that resets whenever the route changes. */
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary key={pathname}>{children}</Boundary>;
}
