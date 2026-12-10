import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, CheckCircle2, Palette, MousePointerClick } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { analyticsHelpers } from '../utils/analytics';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Versioned dismissal key: bump the suffix whenever the modal content changes
// so the modal reappears once per user for the new release.
export const WHATS_NEW_DISMISSED_KEY = 'whatsNewModalDismissed_v0.6.0';

export const WhatsNewModal = ({ isOpen, onClose }: WhatsNewModalProps) => {
  const { t } = useI18n();
  const [isUnderstood, setIsUnderstood] = useState(false);
  const [hasScrolledToEnd, setHasScrolledToEnd] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Prevenir scroll do body quando modal estiver aberto
  useEffect(() => {
    if (!isOpen) return;
    
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = 'hidden';
    analyticsHelpers.logWhatsNewModalOpened();
    
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, [isOpen]);

  // Detectar quando o usuário rola até o final do conteúdo
  useEffect(() => {
    if (!isOpen || !contentRef.current) return;

    const handleScroll = () => {
      const element = contentRef.current;
      if (!element) return;

      // Verificar se chegou ao final (com uma pequena margem de tolerância)
      const isAtBottom = 
        element.scrollHeight - element.scrollTop <= element.clientHeight + 10;
      
      setHasScrolledToEnd(isAtBottom);
    };

    const element = contentRef.current;
    element.addEventListener('scroll', handleScroll);
    
    // Verificar estado inicial
    handleScroll();

    return () => {
      element.removeEventListener('scroll', handleScroll);
    };
  }, [isOpen]);

  // Prevenir fechamento com ESC
  useEffect(() => {
    if (!isOpen) return;
    
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (!isUnderstood || !hasScrolledToEnd)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, isUnderstood, hasScrolledToEnd]);

  const handleClose = () => {
    if (!isUnderstood || !hasScrolledToEnd) {
      return; // Não permite fechar sem marcar o checkbox e rolar até o final
    }
    analyticsHelpers.logWhatsNewModalClosed(hasScrolledToEnd, isUnderstood);
    localStorage.setItem(WHATS_NEW_DISMISSED_KEY, 'true');
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && (!isUnderstood || !hasScrolledToEnd)) {
      return; // Não permite fechar clicando no backdrop sem marcar o checkbox e rolar até o final
    }
    if (isUnderstood && hasScrolledToEnd) {
      handleClose();
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-50 flex items-end sm:items-center justify-center sm:p-4 animate-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-title"
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-2xl max-h-[90dvh] bg-surface-elevated flex flex-col rounded-t-[28px] sm:rounded-2xl shadow-floating ring-1 ring-line-subtle animate-modal-panel">
        {/* Header - Sem botão de fechar se não estiver marcado */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-line-subtle flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-brand-soft rounded-lg">
              <Sparkles className="h-6 w-6 text-brand-on-soft" aria-hidden="true" />
            </div>
            <h2
              id="whats-new-title"
              className="font-rounded text-xl font-bold text-content"
            >
              {t.whatsNewTitle || 'Novidades do Nitivela'}
            </h2>
          </div>
          {isUnderstood && hasScrolledToEnd && (
            <button
              onClick={handleClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-sunken text-content-secondary hover:text-content transition-colors"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div 
          ref={contentRef}
          className="overflow-y-auto flex-1 p-6 space-y-6"
        >
          <div className="space-y-4">
            <p className="text-[15px] leading-relaxed text-content-secondary">{t.whatsNewV06Intro}</p>

            {[
              { icon: Palette, tint: 'bg-brand-soft text-brand-on-soft', title: t.whatsNewV06LookTitle, items: [t.whatsNewV06Look2, t.whatsNewV06Look3] },
              { icon: MousePointerClick, tint: 'bg-info/10 text-info', title: t.whatsNewV06EasierTitle, items: [t.whatsNewV06Easier1, t.whatsNewV06Easier2, t.whatsNewV06Easier3, t.whatsNewV06Easier4] },
            ].map(({ icon: Icon, tint, title, items }) => (
              <section key={title} className="rounded-xl bg-surface-sunken/70 p-4">
                <div className="flex items-center gap-3 mb-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tint}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-rounded text-base font-semibold text-content">{title}</h3>
                </div>
                <ul className="space-y-2 text-sm text-content-secondary">
                  {items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-positive" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {/* Footer com Checkbox - Dentro do conteúdo scrollável */}
            <div className="mt-2 pt-5 border-t border-line-subtle">
              {!hasScrolledToEnd && (
                <div className="text-center py-4">
                  <p className="text-sm text-content-tertiary italic">
                    {t.pleaseScrollToEndToContinue}
                  </p>
                </div>
              )}
              {hasScrolledToEnd && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={isUnderstood}
                      onChange={(e) => setIsUnderstood(e.target.checked)}
                      className="h-5 w-5 rounded accent-[rgb(var(--brand-fill))]"
                    />
                    <span className="text-sm text-content-secondary group-hover:text-content transition-colors">
                      {t.whatsNewUnderstand || 'Eu compreendo e li todas as informações acima'}
                    </span>
                  </label>
                  <button
                    onClick={handleClose}
                    disabled={!isUnderstood}
                    className={`h-11 px-6 rounded-lg text-[15px] font-semibold transition-colors ${
                      isUnderstood
                        ? 'bg-brand-fill hover:bg-brand-fill-hover text-white cursor-pointer'
                        : 'bg-surface-sunken text-content-tertiary cursor-not-allowed'
                    }`}
                  >
                    {t.whatsNewContinue || 'Continuar'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
