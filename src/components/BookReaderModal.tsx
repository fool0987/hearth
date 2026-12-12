import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { BookData } from '../types/game';

interface BookReaderModalProps {
  book: BookData;
  pageIndex: number;
  onChangePage: (nextIndex: number) => void;
  onClose: () => void;
}

export const BookReaderModal: React.FC<BookReaderModalProps> = ({
  book,
  pageIndex,
  onChangePage,
  onClose,
}) => {
  const totalPages = book.pages.length;
  const clampedIdx = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const currentPage = book.pages[clampedIdx];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && clampedIdx < totalPages - 1) {
        onChangePage(clampedIdx + 1);
      } else if (e.key === 'ArrowLeft' && clampedIdx > 0) {
        onChangePage(clampedIdx - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clampedIdx, totalPages, onChangePage, onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 md:p-8 bg-[#0e0a07]/85"
      role="dialog"
      aria-modal="true"
      aria-label={book.title}
    >
      {/* Cloth-bound hardcover frame */}
      <div
        className="relative w-full max-w-4xl rounded-xl p-2.5 md:p-3.5 shadow-2xl border border-[#d4b475]/25"
        style={{ backgroundColor: book.spineColor }}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute -top-3.5 -right-3.5 w-9 h-9 rounded-full bg-[#241a13] border border-[#e8a85a]/40 text-[#f5ede0] hover:bg-[#36261b] flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Close book"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Two-page archival paper spread */}
        <div className="grid grid-cols-1 md:grid-cols-2 rounded-lg overflow-hidden bg-[#f5efe2] text-[#2a2118] shadow-inner min-h-[430px] md:min-h-[490px]">
          {/* Left Page: Book Frontispiece / Metadata */}
          <div className="relative p-7 md:p-10 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#d9ceb8] bg-gradient-to-r from-[#f1ead9] via-[#f6f0e4] to-[#e9dfc9]">
            <div>
              <div className="text-xs text-[#7c6a54] mb-4 flex items-center gap-2">
                <span>{book.locationLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{book.year}</span>
              </div>

              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#1e1710] leading-tight mb-2">
                {book.title}
              </h2>
              <p className="text-sm text-[#5e4f3f] mb-6">{book.subtitle}</p>

              <div className="w-12 h-px bg-[#b89762] mb-6" />

              <p className="font-display italic text-lg text-[#433629] leading-relaxed">
                {book.epigraph}
              </p>
            </div>

            <div className="pt-6 text-xs text-[#6f5e4b] flex items-center justify-between">
              <span>By {book.author}</span>
              <span className="tabular-nums">
                Page {clampedIdx + 1} of {totalPages}
              </span>
            </div>
          </div>

          {/* Right Page: Current Readable Text */}
          <div className="relative p-7 md:p-10 flex flex-col justify-between bg-gradient-to-l from-[#f1ead9] via-[#f6f0e4] to-[#ebe1cc]">
            <div>
              {currentPage.chapter && (
                <h3 className="font-display text-xl font-semibold text-[#4a3520] mb-4">
                  {currentPage.chapter}
                </h3>
              )}
              <div className="space-y-4 text-[15px] leading-[1.72] text-[#2c2218] whitespace-pre-line">
                {currentPage.text}
              </div>
            </div>

            {/* Page Navigation */}
            <div className="pt-6 mt-6 border-t border-[#ddd1bc] flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={clampedIdx === 0}
                onClick={() => onChangePage(clampedIdx - 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#e7dcc7] text-[#2a2118] hover:bg-[#ddd0b7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous Page
              </button>

              <span className="text-xs text-[#73624f] tabular-nums">
                {clampedIdx + 1} / {totalPages}
              </span>

              <button
                type="button"
                disabled={clampedIdx >= totalPages - 1}
                onClick={() => onChangePage(clampedIdx + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#2e2319] text-[#f5efe2] hover:bg-[#413224] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
              >
                Next Page
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
