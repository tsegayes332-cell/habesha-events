import React from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';
import i18n from '../i18n';
import { reportError } from '../utils/errorReporting';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    reportError(error, { extra: { componentStack: errorInfo?.componentStack } });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="min-h-screen flex items-center justify-center bg-habesha-white px-4">
          <div className="max-w-md w-full text-center">
            <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-8">
              <AlertCircle className="w-10 h-10 text-red-600" />
            </div>
            <h1 className="text-3xl font-playfair font-black text-imperial-green mb-4">{i18n.t('errors.crash_title')}</h1>
            <p className="text-charcoal/60 mb-10 leading-relaxed">
              {i18n.t('errors.crash_msg')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button 
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto px-8 py-3 bg-imperial-green text-white rounded-2xl font-bold hover:bg-imperial-green/90 transition-all flex items-center justify-center space-x-2 shadow-imperial"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{i18n.t('errors.try_again')}</span>
              </button>
              <a 
                href="/"
                className="w-full sm:w-auto px-8 py-3 bg-white border border-imperial-green/15 rounded-2xl font-bold hover:bg-slate-50 transition-all flex items-center justify-center space-x-2"
              >
                <Home className="w-4 h-4" />
                <span>{i18n.t('not_found.home')}</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
