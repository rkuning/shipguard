import { Component } from "react";
import type { ReactNode } from "react";
import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center p-6">
          <Card variant="framed" className="max-w-md w-full">
            <CardContent className="space-y-4 text-center">
              <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-[var(--risk-high)] bg-[var(--risk-high-bg)] text-[var(--risk-high)]">
                <WarningCircle size={22} weight="bold" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold">Terjadi gangguan tampilan / Display error</h1>
              <p className="text-xs text-[var(--muted-foreground)]">
                Muat ulang halaman untuk memulihkan sesi ShipGuard.
              </p>
              <Button
                onClick={this.handleReload}
                leftIcon={<ArrowClockwise size={16} weight="bold" aria-hidden="true" />}
              >
                Muat Ulang
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
