import React, { Component } from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  errorMessage: string | null;
}

export class SceneErrorBoundary extends Component<Props, State> {
  state: State = { errorMessage: null };

  static getDerivedStateFromError(error: Error): State {
    return { errorMessage: error.message || 'Gagal memuat tampilan 3D.' };
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.errorMessage) {
      return (
        <div className="scene-error" role="alert">
          <div className="scene-error-card">
            <h1>Tampilan 3D tidak dapat dimuat</h1>
            <p>
              Browser mungkin belum mengaktifkan WebGL atau terjadi gangguan saat memuat scene.
            </p>
            <p className="scene-error-detail">{this.state.errorMessage}</p>
            <button type="button" className="hud-btn hud-btn-primary" onClick={this.handleReload}>
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
