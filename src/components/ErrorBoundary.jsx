import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { getUserFriendlyError } from '../utils/errors.js';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: getUserFriendlyError(error, 'Something went wrong while rendering this view.'),
    };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught:', error?.name, error?.message);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#0B1220] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-6 text-center">
            <div className="w-11 h-11 rounded-lg bg-[#FEE9E7] text-[#B42318] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-[#17233D] dark:text-white mb-2">
              Unable to load this page
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mb-5 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
