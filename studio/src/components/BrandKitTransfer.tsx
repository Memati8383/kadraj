import { useRef, useState } from "react";
import { importBrandKits, serializeBrandKits, type BrandKit } from "../lib/brand";
import { toMessage } from "../lib/errors";
import { Button } from "./ui";

type Props = { kits: BrandKit[]; onImport: (kits: BrandKit[]) => void };

export const BrandKitTransfer: React.FC<Props> = ({ kits, onImport }) => {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  // Dosya okunurken kaydedilen/silinen kitleri eski listeyle ezme.
  const latest = useRef({ kits, onImport });
  latest.current = { kits, onImport };

  const readFile = async (file: File): Promise<void> => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      if (file.size > 1024 * 1024) throw new Error("Marka yedeği 1 MB sınırını aşıyor.");
      const text = await file.text();
      const result = importBrandKits(latest.current.kits, text);
      latest.current.onImport(result.kits);
      setMessage(`${result.added} kit eklendi; ${result.duplicates} aynı kit atlandı.${!result.saved ? " Kalıcı depolamaya yazılamadı; kitler yalnızca bu oturumda kullanılabilir. Yedeği sakla." : ""}`);
    } catch (reason) {
      setError(toMessage(reason, "Marka yedeği okunamadı."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const download = (): void => {
    setMessage("");
    setError("");
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([serializeBrandKits(kits)], { type: "application/json;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "kadraj-marka-kitleri.json";
      document.body.append(link);
      try { link.click(); } finally { link.remove(); }
      setMessage("Yedek indirme isteği gönderildi. Dosyanın kaydedildiğini indirilenlerden kontrol et.");
    } catch {
      setError("Yedek indirmesi başlatılamadı.");
    } finally {
      if (url) {
        const objectUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      }
    }
  };

  return (
    <details className="brand-transfer">
      <summary>Marka kitlerini yedekle ve taşı</summary>
      <p className="section-note">En fazla 24 kit. JSON yedeği renk, yazı tipi ve göreli logo yolunu içerir; logo dosyasını içermez. Başka bilgisayarda logoyu ayrıca seçmen gerekebilir. İçe alma mevcut kitleri silmez.</p>
      <Button variant="quiet" disabled={kits.length === 0 || busy} onClick={download}>
        Kitleri JSON olarak indir
      </Button>
      <label className="field">
        <span className="field-label">Marka yedeğini içe al · JSON, en fazla 1 MB</span>
        <input className="input" type="file" accept=".json,application/json" disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void readFile(file);
          }} />
      </label>
      <p className="section-note" role="status">{busy ? "Yedek okunuyor…" : message}</p>
      {error ? <p className="section-note" role="alert">{error}</p> : null}
    </details>
  );
};
