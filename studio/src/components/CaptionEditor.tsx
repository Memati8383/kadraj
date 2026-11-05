import { ArrowDownUp, Clock3, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { StudioCaption } from "../../../src/videos/studio/types";
import { captionWarnings, replaceCaptionText, trimCaptionsToVideo } from "../lib/captionTools";

type Props = {
  captions: StudioCaption[];
  fps: number;
  totalFrames: number;
  currentFrame: number;
  onChange: (captions: StudioCaption[]) => void;
};

const tenth = (value: number): string => String(Math.round(value * 10) / 10);

const clampCaption = (caption: StudioCaption): StudioCaption => {
  const startMs = Math.max(0, Math.round(caption.startMs));
  const endMs = Math.max(startMs + 1, Math.round(caption.endMs));
  return { ...caption, startMs, endMs };
};

/**
 * Gerçek transkriptten gelen altyazı satırlarını düzenler. Yeni satır
 * eklenen boş satır için kullanıcıya açıkça belirtilen geçerli oynatma imleci
 * ve iki saniyelik düzenleme aralığı kullanılır; transkript üretilmez.
 */
export const CaptionEditor: React.FC<Props> = ({
  captions,
  fps,
  totalFrames,
  currentFrame,
  onChange,
}) => {
  const totalMs = Math.max(1, Math.round((totalFrames / Math.max(1, fps)) * 1000));
  const [search, setSearch] = useState("");
  const [replacement, setReplacement] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [notice, setNotice] = useState("");
  const warnings = useMemo(() => captionWarnings(captions, totalMs), [captions, totalMs]);
  const visibleRows = captions.map((caption, index) => ({ caption, index })).filter(({ caption, index }) =>
    (!onlyIssues || warnings[index].length > 0) &&
    caption.text.toLocaleLowerCase("tr-TR").includes(search.toLocaleLowerCase("tr-TR")),
  );
  const exactMatches = search ? captions.reduce((count, caption) => count + caption.text.split(search).length - 1, 0) : 0;

  const patch = (index: number, partial: Partial<StudioCaption>): void => {
    onChange(
      captions.map((caption, position) =>
        position === index ? clampCaption({ ...caption, ...partial }) : caption,
      ),
    );
  };

  const remove = (index: number): void => {
    onChange(captions.filter((_, position) => position !== index));
  };

  const add = (): void => {
    const startMs = Math.min(
      totalMs - 1,
      Math.max(0, Math.round((currentFrame / Math.max(1, fps)) * 1000)),
    );
    const endMs = Math.min(totalMs, startMs + 2000);
    onChange([
      ...captions,
      {
        text: "",
        startMs,
        endMs: Math.max(startMs + 1, endMs),
        timestampMs: null,
        confidence: null,
      },
    ]);
  };

  const shift = (deltaMs: number): void => {
    onChange(
      captions.map((caption) =>
        clampCaption({
          ...caption,
          startMs: caption.startMs + deltaMs,
          endMs: caption.endMs + deltaMs,
        }),
      ),
    );
  };

  const fit = (): void => {
    const lastEnd = captions.reduce(
      (latest, caption) => Math.max(latest, caption.endMs),
      0,
    );
    if (lastEnd <= 0) {
      return;
    }
    const ratio = totalMs / lastEnd;
    onChange(
      captions.map((caption) =>
        clampCaption({
          ...caption,
          startMs: Math.round(caption.startMs * ratio),
          endMs: Math.round(caption.endMs * ratio),
        }),
      ),
    );
  };

  const sort = (): void => {
    onChange(
      [...captions].sort((left, right) => left.startMs - right.startMs),
    );
  };

  const invalid = captions.filter((caption) => caption.endMs <= caption.startMs).length;
  const overflow = captions.filter((caption) => caption.startMs < 0 || caption.endMs > totalMs).length;

  return (
    <div className="caption-editor">
      <details className="caption-batch">
        <summary>Altyazıda ara ve toplu düzenle</summary>
        <label className="field"><span className="field-label">Metin ara</span>
          <input className="input" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <label className="field"><span className="field-label">Yeni metin</span>
          <input className="input" value={replacement} onChange={(event) => setReplacement(event.target.value)} />
        </label>
        <p className="section-note">Arama Türkçe büyük/küçük harfe duyarsızdır. Değiştirme, yazdığın metinle tam eşleşen {exactMatches} yeri kapsar; zaman kodları değişmez.</p>
        <button className="text-add" type="button" disabled={exactMatches === 0} onClick={() => {
          onChange(replaceCaptionText(captions, search, replacement));
          setNotice(`${exactMatches} eşleşme değiştirildi.`);
        }}>Tüm eşleşmeleri değiştir</button>
        <label className="caption-issue-toggle"><input type="checkbox" checked={onlyIssues}
          onChange={(event) => setOnlyIssues(event.target.checked)} /> Yalnızca uyarılı satırlar</label>
        <button className="text-add" type="button" disabled={overflow === 0} onClick={() => {
          onChange(trimCaptionsToVideo(captions, totalMs));
          setNotice("Video dışındaki kısımlar kırpıldı; tamamen dışarıdaki satırlar çıkarıldı.");
        }}>Video sınırlarında kırp</button>
        <p className="section-note">Okunabilirlik eşikleri düzenleme önerisidir; erişilebilirlik veya transkript doğruluğu garantisi değildir. Kırpma konuşmayı yeniden zamanlamaz.</p>
      </details>
      <p className="section-note">{visibleRows.length} / {captions.length} satır gösteriliyor</p>
      <p className="section-note" role="status">{notice}</p>
      <div className="caption-toolbar">
        <span className="caption-stats mono">
          {captions.length} satır · {tenth(totalMs / 1000)} sn
          {invalid > 0 ? ` · ${invalid} geçersiz` : ""}
          {overflow > 0 ? ` · ${overflow} taşan` : ""}
        </span>
        <div className="caption-actions">
          <button type="button" className="text-add" onClick={() => shift(-500)}>
            −0,5 sn
          </button>
          <button type="button" className="text-add" onClick={() => shift(500)}>
            +0,5 sn
          </button>
        </div>
      </div>

      {captions.length === 0 ? (
        <p className="section-note">
          Henüz altyazı yok. SRT/VTT içe aktar ya da geçerli kareye boş bir satır
          ekle.
        </p>
      ) : (
        <div className="caption-list">
          {visibleRows.map(({ caption, index }) => (
            <div className="caption-row" key={index}>
              <span className="caption-index mono">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="caption-fields">
                <div className="caption-times">
                  <label className="caption-time">
                    <span className="mono">BAŞ</span>
                    <input
                      className="input mono"
                      type="number"
                      min={0}
                      step={0.1}
                      value={tenth(caption.startMs / 1000)}
                      onChange={(event) =>
                        patch(index, {
                          startMs: Math.round(Number(event.target.value) * 1000),
                        })
                      }
                    />
                  </label>
                  <label className="caption-time">
                    <span className="mono">BİT</span>
                    <input
                      className="input mono"
                      type="number"
                      min={0}
                      step={0.1}
                      value={tenth(caption.endMs / 1000)}
                      onChange={(event) =>
                        patch(index, {
                          endMs: Math.round(Number(event.target.value) * 1000),
                        })
                      }
                    />
                  </label>
                  <span className="caption-duration mono">
                    <Clock3 size={11} />
                    {tenth((caption.endMs - caption.startMs) / 1000)} sn
                  </span>
                </div>
                <textarea
                  className="input caption-text"
                  aria-label={`${index + 1}. altyazı metni`}
                  rows={2}
                  value={caption.text}
                  onChange={(event) => patch(index, { text: event.target.value })}
                  placeholder="Altyazı metni"
                />
                {warnings[index].length > 0 ? <p className="caption-warning">{warnings[index].join(" · ")}</p> : null}
              </div>
              <button
                type="button"
                className="caption-remove"
                onClick={() => remove(index)}
                aria-label={`${index + 1}. altyazıyı sil`}
                title="Satırı sil"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
          {visibleRows.length === 0 ? <p className="section-note">Bu filtreyle eşleşen satır yok.</p> : null}
        </div>
      )}

      <div className="caption-add-row">
        <button type="button" className="text-add" onClick={add}>
          <Plus size={13} /> Geçerli kareye satır ekle
        </button>
        {captions.length > 1 ? (
          <>
            <button type="button" className="text-add" onClick={sort}>
              <ArrowDownUp size={13} /> Zamana göre diz
            </button>
            {overflow > 0 ? (
              <button type="button" className="text-add" onClick={fit}>
                Zamanları orantılı ölçekle
              </button>
            ) : null}
          </>
        ) : null}
      </div>

      <p className="section-note">
        İçe aktarılan zaman kodları transkriptten gelir. Yeni boş satır, geçerli
        karede en fazla iki saniyelik bir düzenleme aralığı açar; metni ve zamanı
        gerçek konuşmaya göre kontrol et. Orantılı ölçekleme konuşma eşleşmesini
        bozabilir; sınırda kırpma ise zaman ölçeğini değiştirmez.
      </p>
    </div>
  );
};
