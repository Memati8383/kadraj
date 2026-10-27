import { Component, type ErrorInfo, type ReactNode } from "react";
import { toMessage } from "../lib/errors";
import { BrandMark } from "./BrandMark";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Arayüzde yakalanmayan bir hata olduğunda beyaz ekran yerine anlaşılır bir
 * kurtarma ekranı gösterir. Proje dosyaları Rust tarafında yazıldığı için
 * son kaydedilen durum korunur.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Kadraj arayüz hatası", error, info);
  }

  render(): ReactNode {
    if (!this.state.error) {
      return this.props.children;
    }
    return (
      <div className="desktop-only">
        <div className="desktop-only-card" role="alert">
          <BrandMark />
          <span className="eyebrow">Kadraj</span>
          <h1>Beklenmeyen bir hata</h1>
          <p>
            Arayüz beklenmedik bir durumla karşılaştı. Son kaydedilen proje
            durumu diskte duruyor; uygulamayı yeniden yükleyerek devam
            edebilirsin.
          </p>
          <p className="desktop-only-error mono">{toMessage(this.state.error)}</p>
          <p className="desktop-only-hint">
            Sorun sürerse uygulamayı kapatıp aç. Proje dosyaların{" "}
            <code>studio-projects</code> klasöründe.
          </p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => window.location.reload()}
          >
            <span>Arayüzü yeniden yükle</span>
          </button>
        </div>
      </div>
    );
  }
}
