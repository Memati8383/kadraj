import { useEffect, useMemo, useState } from "react";
import { toMessage } from "../lib/errors";
import { Film, HardDriveUpload, Image as ImageIcon, Loader2, Search } from "lucide-react";
import type { AssetItem, AssetLibrary } from "../lib/api";
import { api } from "../lib/api";
import { assetUrl } from "../../../src/videos/studio";
import { Button, EmptyHint, Modal } from "./ui";

type MediaKind = "image" | "video";

type Props = {
  projectId: string;
  kind?: MediaKind;
  title?: string;
  onClose: () => void;
  onPick: (path: string) => void;
};

export const ImagePicker: React.FC<Props> = ({
  projectId,
  kind = "image",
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
  const [query, setQuery] = useState("");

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
          setError(toMessage(reason));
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

  const items: AssetItem[] = useMemo(
    () => (kind === "video" ? library?.videos ?? [] : library?.images ?? []),
    [library, kind],
  );
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("tr");
    if (!term) {
      return items;
    }
    return items.filter((item) =>
      `${item.label} ${item.path} ${item.group ?? ""}`
        .toLocaleLowerCase("tr")
        .includes(term),
    );
  }, [items, query]);

  const upload = async (): Promise<void> => {
    setError(null);
    try {
      const file = await api.pickFile(kind);
      if (!file) {
        return;
      }
      setBusy(true);
      const relative = await api.importAsset(projectId, file, kind);
      onPick(relative);
      onClose();
    } catch (reason) {
      setError(toMessage(reason));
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
      const relative = await api.importAsset(projectId, path, kind);
      onPick(relative);
      onClose();
    } catch (reason) {
      setError(toMessage(reason));
    } finally {
      setAdopting(false);
    }
  };

  const groups = Object.entries(
    filtered.reduce<Record<string, AssetItem[]>>((accumulator, item) => {
      const key = item.group || "Diğer";
      accumulator[key] = [...(accumulator[key] ?? []), item];
      return accumulator;
    }, {}),
  );

  const isVideo = kind === "video";
  const mediaWord = isVideo ? "video" : "görsel";

  return (
    <Modal
      title={title ?? (isVideo ? "Video seç" : "Görsel seç")}
      subtitle={
        isVideo
          ? "Sessiz bir video seç; sahne boyunca döngüde oynar."
          : "Kütüphaneden seç ya da bilgisayarından bir dosya ekle."
      }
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
          <Loader2 size={16} className="spin" /> {isVideo ? "Video" : "Görsel"} projeye
          kopyalanıyor…
        </div>
      ) : null}

      {tab === "library" ? (
        loading ? (
          <div className="loading-row">
            <Loader2 size={16} className="spin" /> Kütüphane taranıyor…
          </div>
        ) : items.length === 0 ? (
          <EmptyHint>
            Kütüphane boş. <strong>Bilgisayardan</strong> sekmesinden {mediaWord}{" "}
            ekleyebilirsin.
          </EmptyHint>
        ) : (
          <>
            <label className="asset-search">
              <Search size={14} aria-hidden="true" />
              <input
                className="input"
                value={query}
                placeholder="Ada veya klasöre göre ara"
                onChange={(event) => setQuery(event.target.value)}
                spellCheck={false}
              />
              <span className="asset-search-count mono">
                {filtered.length}/{items.length}
              </span>
            </label>
            {filtered.length === 0 ? (
              <EmptyHint>
                “{query}” ile eşleşen {mediaWord} yok. Aramayı temizle ya da yeni
                dosya ekle.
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
                          {isVideo ? (
                            <span className="asset-tile-poster" aria-hidden="true">
                              <Film size={22} />
                            </span>
                          ) : (
                            // eslint-disable-next-line @remotion/warn-native-media-tag -- arayüz küçük resmi, render edilmez
                            <img
                              src={assetUrl(item.path)}
                              alt={item.label}
                              loading="lazy"
                            />
                          )}
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )
      ) : (
        <div className="upload-pane">
          <div className="upload-icon">
            {isVideo ? <Film size={26} /> : <ImageIcon size={26} />}
          </div>
          <h3>{isVideo ? "Bir video seç" : "Bir ekran görüntüsü seç"}</h3>
          <p>
            Dosya projenin{" "}
            <span className="mono">public/studio/{projectId}</span> klasörüne
            kopyalanır. Orijinal dosyan değişmez.
            {isVideo ? " Sahne videosu sessiz ve döngüde oynatılır." : ""}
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
