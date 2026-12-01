import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected render failure.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container error-boundary" role="alert">
          <h2>Portal view failed to render</h2>
          <p>{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
