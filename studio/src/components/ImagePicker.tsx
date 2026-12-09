import { useEffect, useState } from "react";
import { HardDriveUpload, Image as ImageIcon, Loader2 } from "lucide-react";
import type { AssetItem, AssetLibrary } from "../lib/api";
import { api } from "../lib/api";
import { assetUrl } from "../../../src/videos/studio";
import { Button, EmptyHint, Modal } from "./ui";

type Props = {
  projectId: string;
  title?: string;
  onClose: () => void;
  onPick: (path: string) => void;
};

export const ImagePicker: React.FC<Props> = ({
  projectId,
  title,
  onClose,
  onPick,
}) => {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [library, setLibrary] = useState<AssetLibrary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .listAssets()
      .then((assets) => {
        if (!cancelled) {
          setLibrary(assets);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const items: AssetItem[] = library?.images ?? [];

  const upload = async (): Promise<void> => {
    setError(null);
    try {
      const file = await api.pickFile("image");
      if (!file) {
        return;
      }
      setBusy(true);
      const relative = await api.importAsset(projectId, file, "image");
      onPick(relative);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const pick = async (path: string): Promise<void> => {
    if (!path.startsWith("studio/") || path.startsWith(`studio/${projectId}/`)) {
      onPick(path);
      onClose();
      return;
    }
    // Başka bir projenin görseli seçildiyse bu projeye kopyala; kaynak proje
    // silindiğinde görselin kırılmaması için sahiplik devralınır.
    setError(null);
    setAdopting(true);
    try {
      const relative = await api.importAsset(projectId, path, "image");
      onPick(relative);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setAdopting(false);
    }
  };

  const groups = Object.entries(
    items.reduce<Record<string, AssetItem[]>>((accumulator, item) => {
      const key = item.group || "Diğer";
      accumulator[key] = [...(accumulator[key] ?? []), item];
      return accumulator;
    }, {}),
  );

  return (
    <Modal
      title={title ?? "Görsel seç"}
      subtitle="Kütüphaneden seç ya da bilgisayarından bir dosya ekle."
      onClose={onClose}
      width={780}
    >
      <div className="tabs">
        <button
          type="button"
          className={tab === "library" ? "tab active" : "tab"}
          onClick={() => setTab("library")}
        >
          Kütüphane
        </button>
        <button
          type="button"
          className={tab === "upload" ? "tab active" : "tab"}
          onClick={() => setTab("upload")}
        >
          Bilgisayardan
        </button>
      </div>

      {error ? <div className="alert">{error}</div> : null}
      {adopting ? (
        <div className="loading-row">
          <Loader2 size={16} className="spin" /> Görsel projeye kopyalanıyor…
        </div>
      ) : null}

      {tab === "library" ? (
        loading ? (
          <div className="loading-row">
            <Loader2 size={16} className="spin" /> Kütüphane taranıyor…
          </div>
        ) : items.length === 0 ? (
          <EmptyHint>
            Kütüphane boş. <strong>Bilgisayardan</strong> sekmesinden dosya
            ekleyebilirsin.
          </EmptyHint>
        ) : (
          <div className="asset-groups">
            {groups.map(([group, groupItems]) => (
              <div key={group}>
                <div className="asset-group-label mono">{group}</div>
                <div className="asset-grid">
                  {groupItems.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      className="asset-tile"
                      disabled={adopting}
                      onClick={() => {
                        void pick(item.path);
                      }}
                    >
                      {/* eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz küçük resmi, render edilmez */}
                      <img
                        src={assetUrl(item.path)}
                        alt={item.label}
                        loading="lazy"
                      />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="upload-pane">
          <div className="upload-icon">
            <ImageIcon size={26} />
          </div>
          <h3>Bir ekran görüntüsü seç</h3>
          <p>
            Dosya projenin{" "}
            <span className="mono">public/studio/{projectId}</span> klasörüne
            kopyalanır. Orijinal dosyan değişmez.
          </p>
          <Button
            variant="primary"
            icon={HardDriveUpload}
            onClick={upload}
            disabled={busy}
          >
            {busy ? "Kopyalanıyor…" : "Dosya seç"}
          </Button>
        </div>
      )}
    </Modal>
  );
};
