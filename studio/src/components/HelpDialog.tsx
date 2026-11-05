import { Keyboard } from "lucide-react";
import { SHORTCUT_GROUPS } from "../lib/shortcuts";
import { Modal } from "./ui";

/**
 * Klavye kısayolları ve kısa kullanım notları.
 *
 * Tablo `lib/shortcuts.ts` içindeki tek listeden gelir; ayrı bir kopya yok.
 * Metinler Türkçedir, tuş adları işletim sisteminden bağımsız yazılır
 * (Ctrl hem Windows hem macOS için anlaşılır kısaltmadır).
 */
export const HelpDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Modal
    title="Kısayollar ve kısa notlar"
    subtitle="Fare olmadan çalışmak için gerekenler."
    onClose={onClose}
    width={520}
  >
    <div className="help-dialog">
      {SHORTCUT_GROUPS.map((group) => (
        <section className="help-group" key={group.id} aria-labelledby={`help-${group.id}`}>
          <h3 className="help-group-title" id={`help-${group.id}`}>
            {group.title}
          </h3>
          <dl className="help-list">
            {group.entries.map((entry) => (
              <div className="help-row" key={`${group.id}-${entry.description}`}>
                <dt className="help-keys">
                  {entry.keys.map((key, index) => (
                    <span key={key}>
                      <kbd className="help-key mono">{key}</kbd>
                      {index < entry.keys.length - 1 ? (
                        <span className="help-plus" aria-hidden="true">
                          +
                        </span>
                      ) : null}
                    </span>
                  ))}
                </dt>
                <dd className="help-desc">{entry.description}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="section-note">
        Kısayollar metin alanlarında ve açık bir pencere varken çalışmaz. Uzun
        işlemler (render, model indirme) sürerken editör kapanmaz; iptal
        düğmesi her zaman erişilebilir.
      </p>
      <p className="section-note help-footnote">
        <Keyboard size={14} aria-hidden="true" /> Tam kullanım kılavuzu depoda:{" "}
        <code>docs/kullanim-kilavuzu.md</code>
      </p>
    </div>
  </Modal>
);
