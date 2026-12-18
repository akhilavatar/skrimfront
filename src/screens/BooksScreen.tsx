/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Book, BookOpen, Trash2, Search, UploadCloud, X, ChevronLeft, ChevronRight, Info, Lock, Eye, Sparkles, FileText, Bookmark as BookmarkIcon, Plus } from 'lucide-react';
import { useCurrentUser } from "../hooks/useCurrentUser";
import {
  loadBooks as loadBooksRemote,
  uploadBook,
  removeBook,
  Book as BookType,
  Bookmark,
  getBookmarks,
  addBookmark,
  deleteBookmark,
  ownerIdFor,
  BooksUserNotFoundError,
  BOOK_PDF_MAX_BYTES,
} from "../lib/booksLibrary";
import { isTrustedMediaUrl } from "../lib/mediaHosts";
import { SkrimShelf } from "../components/SkrimShelf";
import { readerPosition, saveReaderPosition, uploadPercent } from "../lib/books/round11";

export default function BooksScreen() {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const currentUser = useCurrentUser();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Determine if viewing own books or someone else's
  // If username is provided, we are viewing that specific user's books.
  // If not, we are viewing our own library.
  const isOwnLibrary = !username || (currentUser && (username === currentUser.username?.replace("@", "") || username === currentUser.id));
  
  // Normalize usernames for filtering
  const targetUsername = username
    ? username.startsWith("@") ? username : `@${username}`
    : (currentUser?.username || "@me");

  const [books, setBooks] = useState<BookType[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingStatus, setUploadingStatus] = useState<string>("Uploading publication...");
  
  // Reader state
  const [activeBook, setActiveBook] = useState<BookType | null>(null);
  const [readerTheme, setReaderTheme] = useState<"sepia" | "charcoal" | "light">("sepia");
  const [readerFontSize, setReaderFontSize] = useState<number>(18);
  const [readerPage, setReaderPage] = useState<number>(0);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [readerMode, setReaderMode] = useState<"text" | "pdf">("text");
  const [deleteTarget, setDeleteTarget] = useState<BookType | null>(null);

  // Scroll and overall progress state
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const readerScrollContainerRef = useRef<HTMLDivElement>(null);

  // Bookmarks state
  const [activeBookmarks, setActiveBookmarks] = useState<Bookmark[]>([]);
  const [showBookmarksSidebar, setShowBookmarksSidebar] = useState(false);
  const [newBookmarkLabel, setNewBookmarkLabel] = useState("");

  // Calculate progress based on scroll position within the current page.
  // When a page's content fits entirely on screen (nothing to scroll), the
  // whole page is already visible/read, so it should count as 100% of that
  // page's contribution — otherwise the last page can never reach 100%.
  const computeReadProgress = (pageIndex: number, scrollFraction: number, totalPages: number) => {
    const clampedScroll = Math.min(1, Math.max(0, scrollFraction));
    const pageContribution = pageIndex / totalPages;
    const scrollContribution = clampedScroll / totalPages;
    return Math.min(100, Math.round((pageContribution + scrollContribution) * 100));
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!activeBook) return;
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const totalScrollable = scrollHeight - clientHeight;
    // No scrollable overflow => the entire page is already visible => fully read.
    const scrollPercent = totalScrollable > 0 ? scrollTop / totalScrollable : 1;

    const totalPages = activeBook.content?.length || 1;
    setScrollProgress(computeReadProgress(readerPage, scrollPercent, totalPages));
  };

  // Reset scroll and initialize progress on page or book change
  useEffect(() => {
    if (readerScrollContainerRef.current) {
      readerScrollContainerRef.current.scrollTop = 0;
    }
    if (!activeBook) {
      setScrollProgress(0);
      return;
    }
    const totalPages = activeBook.content?.length || 1;
    // Measure after layout so short pages (no scrollbar) are correctly
    // treated as fully read the moment they're opened.
    const raf = requestAnimationFrame(() => {
      const el = readerScrollContainerRef.current;
      const totalScrollable = el ? el.scrollHeight - el.clientHeight : 0;
      const scrollPercent = totalScrollable > 0 ? 0 : 1;
      setScrollProgress(computeReadProgress(readerPage, scrollPercent, totalPages));
    });
    return () => cancelAnimationFrame(raf);
  }, [readerPage, activeBook]);

  // Round 11 (COI-I09): remember the page so the book reopens there.
  useEffect(() => {
    if (activeBook) saveReaderPosition(activeBook.id, readerPage);
  }, [readerPage, activeBook]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // BOK-B01: someone else's page also shows the books they wrote here.
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [noSuchUser, setNoSuchUser] = useState(false);
  // BOK-B04: reader problems are shown in the reader, not behind it.
  const [readerError, setReaderError] = useState<string | null>(null);
  const [readerNotice, setReaderNotice] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

  // Load books
  const loadBooks = async () => {
    setLoading(true);
    setError(null);
    setNoSuchUser(false);
    try {
      const fetched = await loadBooksRemote(isOwnLibrary ? null : targetUsername);
      setBooks(fetched);
      if (!isOwnLibrary) setOwnerId(await ownerIdFor(targetUsername).catch(() => null));
    } catch (err: any) {
      console.error(err);
      if (err instanceof BooksUserNotFoundError) setNoSuchUser(true);
      else setError(err.message || "Failed to load publications");
    } finally {
      setLoading(false);
    }
  };

  // Load bookmarks for the active book
  const loadActiveBookmarks = () => {
    if (activeBook) {
      const id = activeBook.id;
      getBookmarks(id)
        .then(list => setActiveBookmarks(list))
        .catch(() => setActiveBookmarks([]));
    } else {
      setActiveBookmarks([]);
    }
  };

  useEffect(() => {
    loadBooks();
  }, [username, currentUser?.id]);

  useEffect(() => {
    loadActiveBookmarks();
    // Reset new bookmark label input and sidebar state when switching books
    setNewBookmarkLabel("");
    setShowBookmarksSidebar(false);
  }, [activeBook]);

  // Filter books based on search query and ownership
  const filteredBooks = books.filter((book) => {
    const matchesSearch =
      book.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      book.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
      book.ownerDisplayName.toLowerCase().includes(searchQuery.toLowerCase());

    if (isOwnLibrary) {
      // In my books view, we show ALL books but highlight search results, or filter down
      return matchesSearch;
    } else {
      // Viewing someone else's books: must strictly match their username
      const bookOwner = book.ownerUsername.replace("@", "").toLowerCase();
      const targetUserClean = targetUsername.replace("@", "").toLowerCase();
      return bookOwner === targetUserClean && matchesSearch;
    }
  });

  // Handle Drag & Drop events
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      chooseFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      chooseFile(files[0]);
    }
    e.target.value = '';
  };

  // Low round 10 (BOK-B05): after picking a PDF you can set its title and
  // author before it uploads.
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingTitle, setPendingTitle] = useState('');
  const [pendingAuthor, setPendingAuthor] = useState('');
  const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const chooseFile = (file: File) => {
    setUploadError(null);
    if (!isPdf(file)) { setUploadError("Only PDF files can be uploaded."); return; }
    if (file.size > BOOK_PDF_MAX_BYTES) { setUploadError("This PDF is over 50 MB. Please upload a smaller file."); return; }
    setPendingFile(file);
    setPendingTitle(file.name.replace(/\.pdf$/i, "").replace(/[-_]/g, " ").trim());
    setPendingAuthor(currentUser?.fullName || currentUser?.displayName || currentUser?.name || "");
  };

  // Helper to dynamically load PDF.js and extract text page-by-page
  const extractTextFromPDF = async (file: Blob): Promise<string[]> => {
    if (typeof window === "undefined") return [];
    
    // 1. BOK-B03: PDF.js now ships with the app (same version, 3.11.174)
    // instead of being loaded from a public CDN with no integrity check.
    const [pdfjsLib, worker] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.js?url"),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;

    // 2. Load the document
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    const pagesText: string[] = [];

    // 3. Loop through pages and extract text
    for (let i = 1; i <= numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const items = textContent.items as any[];
      
      let lastY: number | null = null;
      let pageText = "";
      
      for (const item of items) {
        if (lastY !== null && Math.abs(item.transform[5] - lastY) > 12) {
          pageText += "\n";
        }
        pageText += item.str + " ";
        lastY = item.transform[5];
      }

      if (!pageText.trim()) {
        pageText = items.map(item => item.str).join(" ");
      }

      pagesText.push(pageText.trim() || `[Blank Page ${i}]`);
    }

    return pagesText;
  };

  // Check file type and size before uploading
  const processFile = async (file: File, meta?: { title: string; author: string }) => {
    setUploadError(null);
    setUploadingStatus("Uploading publication...");
    if (!isPdf(file)) {
      setUploadError("Only PDF files can be uploaded.");
      return;
    }

    // BOK-B02: same 50 MB limit the server enforces.
    if (file.size > BOOK_PDF_MAX_BYTES) {
      setUploadError("This PDF is over 50 MB. Please upload a smaller file.");
      return;
    }

    // Low round 10 (BOK-B05): no made-up percentage. Round 11 (COI-I10): the
    // bar fills with the real upload progress once the file starts moving.
    setUploadProgress(0);

    try {
      
      setUploadingStatus("Uploading your publication…");
      // The same title always gets the same cover colour.
      const gradients = [
        "from-emerald-950 via-teal-950 to-black text-emerald-100 border-emerald-900/30",
        "from-purple-950 via-violet-950 to-black text-purple-100 border-violet-900/30",
        "from-rose-950 via-red-950 to-black text-rose-100 border-rose-900/30",
        "from-sky-950 via-blue-950 to-black text-sky-100 border-blue-900/30",
        "from-amber-950 via-yellow-950 to-black text-amber-100 border-amber-900/30"
      ];
      const title = (meta?.title || file.name.replace(/\.pdf$/i, "").replace(/[-_]/g, " ")).trim() || "Untitled";
      let h = 0;
      for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const coverColor = gradients[h % gradients.length];

      // Saved on the server (the PDF goes to the media store), so it's on
      // every phone and others can see your shelf.
      await uploadBook(file, {
        title,
        author: (meta?.author ?? (currentUser?.fullName || currentUser?.displayName || currentUser?.name || "")).trim(),
        coverColor,
      }, (loaded, total) => setUploadProgress(uploadPercent(loaded, total)));
      setPendingFile(null);

      setUploadProgress(100);
      setTimeout(() => {
        setUploadProgress(null);
        loadBooks(); // reload catalog state immediately
      }, 300);

    } catch (err) {
      console.error("Book upload failed:", err);
      const msg = String((err as any)?.message || "");
      // Never show setup names like S3_BUCKET_NAME to people.
      setUploadError(/S3_|BUCKET|REGION|not set|config/i.test(msg) || !msg
        ? "Uploads aren't available right now. Please try again later."
        : /over 50 MB/i.test(msg) ? msg : "Upload failed. Check your internet and try again.");
      setUploadProgress(null);
    }
  };

  // Delete Book handler
  const handleDelete = (e: React.MouseEvent, book: BookType) => {
    e.stopPropagation();
    setDeleteTarget(book);
  };

  const confirmDelete = async () => {
    if (deleteTarget) {
      const target = deleteTarget;
      setDeleteTarget(null);
      try {
        await removeBook(target.id);
        setBooks(prev => prev.filter(b => b.id !== target.id));
      } catch (err: any) {
        setUploadError(err?.message || "Couldn't delete it. Please try again.");
      }
    }
  };

  // Programmatic container click handler for file picker
  const handleContainerClick = () => {
    if (uploadProgress !== null) return;
    fileInputRef.current?.click();
  };

  // Open the reader: download the real PDF, then read its text for text mode.
  const openReader = async (book: BookType) => {
    setActiveBook(book);
    // Round 11 (COI-I09): pick up where you left off.
    setReaderPage(readerPosition(book.id));
    setPdfBlobUrl(null);
    setReaderError(null);
    setReaderNotice(null);
    setReaderMode(book.content ? "text" : "pdf");
    // BOK-B02: only open files from SkrimChat's own media storage.
    if (!isTrustedMediaUrl(book.pdfUrl)) {
      setReaderError("This file isn't stored on SkrimChat, so it can't be opened here.");
      return;
    }
    try {
      const res = await fetch(book.pdfUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      setPdfBlobUrl(URL.createObjectURL(blob));
      if (!book.content) {
        setExtracting(true);
        extractTextFromPDF(blob)
          .then(pages => {
            if (!pages.length) return;
            setActiveBook(cur => (cur && cur.id === book.id ? { ...cur, content: pages } : cur));
            setBooks(prev => prev.map(b => (b.id === book.id ? { ...b, content: pages } : b)));
          })
          .catch(e => console.warn("Couldn't read the PDF's text", e))
          .finally(() => setExtracting(false));
      }
    } catch (e) {
      console.error("Error loading PDF:", e);
      // BOK-B04: say so, instead of showing a blank frame.
      setReaderError("Couldn't open this PDF. Check your internet and try again.");
    }
  };

  const closeReader = () => {
    setActiveBook(null);
    setReaderError(null);
    setReaderNotice(null);
    setExtracting(false);
    if (pdfBlobUrl && pdfBlobUrl.startsWith("blob:")) {
      URL.revokeObjectURL(pdfBlobUrl);
    }
    setPdfBlobUrl(null);
  };

  return (
    <div id="books-screen" className="w-full h-full min-h-screen bg-black text-white overflow-y-auto no-scrollbar pb-32 relative select-none">
      
      {/* ────────────────── HEADER ────────────────── */}
      <div className="sticky top-0 z-40 bg-black/85 backdrop-blur-xl border-b border-white/10 py-5 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button aria-label="Back"
            onClick={() => navigate(-1)}
            className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all border border-white/5"
          >
            <ChevronLeft className="w-6 h-6 text-white" />
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-neon-purple" />
              {isOwnLibrary ? "Publications & Library" : `${targetUsername}'s Publications`}
            </h1>
            <p className="text-xs text-gray-400 font-medium tracking-wide flex items-center gap-1">
              <BookOpen className="w-3 h-3 text-neon-blue" /> {isOwnLibrary ? "Your PDFs, on every device" : "PDFs and books they've shared"}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6 space-y-8">
        
        {/* ────────────────── UPLOAD ZONE (Only for Own Library) ────────────────── */}
        {isOwnLibrary && (
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload a PDF"
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleContainerClick(); } }}
            onClick={handleContainerClick}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative rounded-2xl border-2 border-dashed p-8 transition-all duration-300 flex flex-col items-center text-center group cursor-pointer ${
              isDragging
                ? "border-neon-purple bg-neon-purple/5 shadow-[0_0_20px_rgba(176,38,255,0.15)]"
                : "border-white/10 bg-[#0A0A0F] hover:border-white/20"
            }`}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-neon-purple/5 to-neon-blue/5 rounded-2xl opacity-50 blur-xl pointer-events-none group-hover:opacity-100 transition-opacity duration-500" />
            
            <UploadCloud className="w-12 h-12 text-neon-purple mb-3 group-hover:scale-110 transition-transform duration-300" />
            <h3 className="text-sm font-bold text-white mb-1">Upload a PDF Publication</h3>
            <p className="text-xs text-gray-400 max-w-sm mb-4">
              Drag & drop your publication here, or <span className="text-neon-blue underline cursor-pointer font-semibold">browse files</span>
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
            <div className="flex items-center gap-2 text-xs text-gray-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
              <Info className="w-3 h-3 text-neon-purple" />
              <span>Max size: 50 MB • Only PDF publications allowed</span>
            </div>

            {/* Upload Progress */}
            {uploadProgress !== null && (
              <div className="w-full max-w-xs mt-4 space-y-1.5 animate-in fade-in duration-200">
                <div className="flex justify-between text-xs font-bold text-gray-300">
                  <span>{uploadProgress >= 100 ? "Uploaded" : uploadingStatus}</span>
                  {/* Round 11 (COI-I10): the real percentage once bytes start moving. */}
                  {uploadProgress > 0 && uploadProgress < 100 && <span>{uploadProgress}%</span>}
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uploadProgress > 0 ? uploadProgress : undefined}>
                  <div
                    className={`h-full bg-gradient-to-r from-neon-purple to-neon-blue rounded-full transition-[width] ${uploadProgress >= 100 ? 'w-full' : uploadProgress > 0 ? '' : 'w-1/3 animate-pulse'}`}
                    style={uploadProgress > 0 && uploadProgress < 100 ? { width: `${uploadProgress}%` } : undefined}
                  />
                </div>
              </div>
            )}

            {/* Upload Error */}
            {uploadError && (
              <p className="text-xs text-red-500 font-bold mt-3 animate-pulse">
                ⚠️ {uploadError}
              </p>
            )}
          </div>
        )}

        {isOwnLibrary && pendingFile && uploadProgress === null && (
          <form
            onSubmit={(e) => { e.preventDefault(); const f = pendingFile; void processFile(f, { title: pendingTitle, author: pendingAuthor }); }}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3"
          >
            <p className="text-sm font-bold text-white">{pendingFile.name}</p>
            <label className="block text-xs text-gray-300">Title
              <input value={pendingTitle} maxLength={200} required onChange={(e) => setPendingTitle(e.target.value)} className="mt-1 w-full min-h-11 bg-black/40 border border-white/10 rounded-lg px-3 text-sm text-white outline-none focus:border-neon-purple/50" />
            </label>
            <label className="block text-xs text-gray-300">Author
              <input value={pendingAuthor} maxLength={200} onChange={(e) => setPendingAuthor(e.target.value)} className="mt-1 w-full min-h-11 bg-black/40 border border-white/10 rounded-lg px-3 text-sm text-white outline-none focus:border-neon-purple/50" />
            </label>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setPendingFile(null)} className="min-h-11 px-4 rounded-full bg-white/10 text-white text-xs font-bold">Cancel</button>
              <button type="submit" disabled={!pendingTitle.trim()} className="min-h-11 px-4 rounded-full bg-neon-purple text-white text-xs font-bold disabled:opacity-50">Upload</button>
            </div>
          </form>
        )}

        {/* ────────────────── UPLOAD RESPONSIBILITY DISCLAIMER ────────────────── */}
        {isOwnLibrary && (
          <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/5">
            <Info className="w-3.5 h-3.5 text-gray-500 mt-0.5 shrink-0" />
            <p className="text-xs text-gray-500 leading-relaxed">
              By uploading a book or PDF, you confirm you own the rights to this content or have permission to share it, and you are solely responsible for ensuring it does not infringe on any copyright or third-party rights.
            </p>
          </div>
        )}

        {/* ────────────────── SEARCH BAR ────────────────── */}
        <div className="relative">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Search className="w-5 h-5 text-gray-500" />
          </div>
          <input
            type="text"
            placeholder="Search publications by title, author, or publisher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3.5 bg-[#0A0A0F] border border-white/10 rounded-2xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50 focus:ring-1 focus:ring-neon-purple/50 transition-all duration-300"
          />
        </div>

        {/* ────────────── WRITTEN ON SKRIMCHAT (books of article chapters) ────────────── */}
        {isOwnLibrary ? <SkrimShelf /> : ownerId && !noSuchUser ? <SkrimShelf authorId={ownerId} /> : null}

        {/* ────────────────── CATALOG GRID ────────────────── */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-neon-blue" /> 
              {isOwnLibrary ? "Publications Collection" : "Shared PDFs"}
            </h2>
            {!loading && !error && !noSuchUser && (
              <span className="text-xs text-gray-500 bg-white/5 px-2.5 py-1 rounded-full border border-white/5 font-semibold">
                {filteredBooks.length} {filteredBooks.length === 1 ? "item" : "items"}
              </span>
            )}
          </div>

          {loading ? (
            <div className="bg-[#0A0A0F] border border-white/5 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
              <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-4" />
              <p className="text-sm font-bold text-gray-300">Loading library publications...</p>
            </div>
          ) : noSuchUser ? (
            <div className="bg-[#0A0A0F] border border-white/5 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
              <Book className="w-12 h-12 text-gray-600 mb-3" />
              <p className="text-sm font-bold text-gray-300">No one here by that name</p>
              <p className="text-xs text-gray-500 mt-1 max-w-xs">There's no one on SkrimChat with the username {targetUsername}.</p>
            </div>
          ) : error ? (
            <div className="bg-[#0A0A0F] border border-white/5 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
              <p className="text-red-400 font-medium mb-3">{error}</p>
              <button onClick={() => loadBooks()} className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try Again</button>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="bg-[#0A0A0F] border border-white/5 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
              <Book className="w-12 h-12 text-gray-600 mb-3" />
              <p className="text-sm font-bold text-gray-300">{isOwnLibrary ? "No publications found" : "No PDFs shared yet"}</p>
              <p className="text-xs text-gray-500 mt-1 max-w-xs">
                {isOwnLibrary 
                  ? "Your reading collection is empty. Drag or upload a PDF to publish it safely." 
                  : "Any books they write on SkrimChat show above, under Written on SkrimChat."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBooks.map((book) => {
                const sizeMB = (book.sizeBytes / (1024 * 1024)).toFixed(2);
                const dateString = new Date(book.uploadedAt).toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                  year: "numeric"
                });
                const isOwnBook = currentUser && book.ownerUsername.toLowerCase() === currentUser.username?.toLowerCase();

                return (
                  <motion.div
                    key={book.id}
                    whileHover={{ y: -4, scale: 1.02 }}
                    onClick={() => openReader(book)}
                    className="flex flex-col bg-[#0A0A0F] border border-white/10 rounded-2xl overflow-hidden cursor-pointer group shadow-xl hover:shadow-[0_10px_25px_rgba(0,0,0,0.5)] transition-all duration-300"
                  >
                    {/* Visual Premium Hardcover Cover */}
                    <div className={`h-48 w-full bg-gradient-to-br ${book.coverColor} p-5 flex flex-col justify-between relative border-b overflow-hidden`}>
                      <div className="absolute top-0 right-0 w-12 h-full bg-gradient-to-l from-white/5 to-transparent skew-x-12 pointer-events-none" />
                      {/* Spine detail */}
                      <div className="absolute left-0 top-0 bottom-0 w-[6px] bg-black/40 border-r border-white/10" />
                      
                      <div className="flex justify-between items-start pl-2">
                        <span className="text-xs uppercase tracking-widest font-black bg-black/40 px-2 py-0.5 rounded border border-white/10">
                          PROTECTED
                        </span>
                        <BookOpen className="w-4 h-4 text-white/70" />
                      </div>

                      <div className="space-y-1.5 pl-2 z-10">
                        <h3 className="font-serif text-lg font-extrabold leading-snug line-clamp-2 tracking-tight group-hover:text-white transition-colors">
                          {book.title}
                        </h3>
                        <p className="text-xs text-white/75 font-medium italic truncate">
                          by {book.author}
                        </p>
                      </div>

                      <div className="flex justify-between items-end pl-2 z-10 text-xs text-white/70 border-t border-white/10 pt-2">
                        <span>{book.ownerDisplayName}</span>
                        <span className="font-mono">{sizeMB} MB</span>
                      </div>
                    </div>

                    {/* Meta info & actions */}
                    <div className="p-4 flex flex-col justify-between flex-1 space-y-3">
                      <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                        {book.description || `${(book.sizeBytes / (1024 * 1024)).toFixed(1)} MB · PDF`}
                      </p>
                      
                      <div className="flex justify-between items-center text-xs text-gray-500 border-t border-white/5 pt-3">
                        <span className="font-mono">{dateString}</span>
                        <div className="flex items-center gap-1.5">
                          {isOwnBook && (
                            <button aria-label="Delete Publication"
                              onClick={(e) => handleDelete(e, book)}
                              className="w-11 h-11 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all duration-200"
                              title="Delete Publication"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            className="px-3 py-1.5 rounded-full bg-neon-purple/10 border border-neon-purple/20 text-neon-blue group-hover:bg-neon-purple group-hover:text-white transition-all duration-300 font-bold text-xs flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> Read
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ────────────────── PROTECTED FULL-SCREEN READER MODAL ────────────────── */}
      <AnimatePresence>
        {activeBook && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[999] bg-black flex flex-col select-none"
            onContextMenu={(e) => e.preventDefault()} // Block right click
          >
            {/* Top Toolbar */}
            <div className="bg-[#0A0A0F] border-b border-white/10 py-4 px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button aria-label="Back"
                  onClick={closeReader}
                  className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition-all border border-white/5"
                >
                  <ChevronLeft className="w-6 h-6 text-white" />
                </button>
                <div>
                  <h2 className="text-sm font-bold text-white leading-tight">
                    {activeBook.title}
                  </h2>
                  <p className="text-xs text-neon-blue font-medium tracking-wide flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span className="text-gray-400">{activeBook.author || activeBook.ownerDisplayName}</span>
                    <span className="text-gray-600">•</span>
                    <span className="bg-gradient-to-r from-neon-purple to-neon-blue text-transparent bg-clip-text font-mono font-bold text-xs px-1.5 py-0.5 rounded border border-neon-purple/30">
                      {scrollProgress}% Read
                    </span>
                  </p>
                </div>
              </div>

              {/* Reader Adjustments */}
              <div className="flex items-center gap-4">
                {/* Theme select (Only for built-in text reading) */}
                {readerMode === "text" && activeBook.content && (
                  <div className="flex items-center bg-white/5 rounded-xl p-0.5 border border-white/5">
                    {(["sepia", "charcoal", "light"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setReaderTheme(t)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                          readerTheme === t
                            ? "bg-gradient-to-r from-neon-purple to-neon-blue text-white"
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}

                {/* Font sizing (Only for built-in text reading) */}
                {readerMode === "text" && activeBook.content && (
                  <div className="flex items-center bg-white/5 rounded-xl border border-white/5 divide-x divide-white/5">
                    <button
                      onClick={() => setReaderFontSize((f) => Math.max(12, f - 2))}
                      className="w-11 h-11 flex items-center justify-center hover:bg-white/10 font-bold"
                    >
                      A-
                    </button>
                    <button
                      onClick={() => setReaderFontSize((f) => Math.min(28, f + 2))}
                      className="w-11 h-11 flex items-center justify-center hover:bg-white/10 font-bold"
                    >
                      A+
                    </button>
                  </div>
                )}

                {extracting && <span className="text-xs text-gray-400 flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-t-transparent border-neon-purple animate-spin" /> Preparing text mode…</span>}
                {/* Bookmarks Toggle */}
                <button
                  onClick={() => setShowBookmarksSidebar((prev) => !prev)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                    showBookmarksSidebar
                      ? "bg-gradient-to-r from-neon-purple to-neon-blue text-white border-transparent shadow-lg shadow-neon-purple/20"
                      : "bg-white/5 border-white/5 text-gray-400 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <BookmarkIcon className={`w-3.5 h-3.5 ${showBookmarksSidebar ? "fill-white" : ""}`} />
                  <span>Bookmarks ({activeBookmarks.length})</span>
                </button>

                <button aria-label="Close"
                  onClick={closeReader}
                  className="w-11 h-11 rounded-full bg-red-500/15 border border-red-500/30 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Reading Progress Bar */}
            <div className="w-full h-1 bg-white/5 relative z-40 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${scrollProgress}%` }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-neon-purple to-neon-blue"
              />
            </div>

            {/* Immersive Protected Container */}
            <div className="flex-1 w-full flex relative overflow-hidden">
              
              {/* Main Reader Viewport */}
              <div className="flex-1 h-full flex flex-col justify-between relative overflow-hidden bg-black">
                {/* If it is in PDF mode, render the PDF viewer */}
                {readerMode === "pdf" ? (
                  <div className="w-full h-full flex flex-col items-center justify-center relative">
                    {/* PDF Viewer */}
                    {readerError ? (
                      <div className="text-center p-8 flex flex-col items-center justify-center gap-3">
                        <p className="text-sm text-red-400 font-medium max-w-xs">{readerError}</p>
                        {isTrustedMediaUrl(activeBook.pdfUrl) && (
                          <button onClick={() => openReader(activeBook)} className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Try again</button>
                        )}
                      </div>
                    ) : pdfBlobUrl ? (
                      <iframe
                        src={`${pdfBlobUrl}#page=${readerPage + 1}&toolbar=0&navpanes=0&scrollbar=0`}
                        className="w-full h-full bg-[#121214] border-none"
                        title={activeBook.title}
                        id="secure-pdf-iframe"
                      />
                    ) : (
                      /* Round 11 (COI-I09): a page-shaped skeleton while the book downloads. */
                      <div className="w-full max-w-md p-8 flex flex-col gap-3 animate-pulse" role="status" aria-label="Loading the book" data-testid="book-skeleton">
                        <div className="h-5 w-2/3 rounded bg-white/10" />
                        {Array.from({ length: 9 }).map((_, i) => <div key={i} className={`h-3 rounded bg-white/5 ${i % 3 === 2 ? 'w-4/5' : 'w-full'}`} />)}
                        <p className="text-xs text-gray-500 mt-2">Opening {activeBook.title}…</p>
                      </div>
                    )}

                  </div>
                ) : (
                  /* Beautifully formatted Epub/Simulated chapter book reader */
                  <div
                    ref={readerScrollContainerRef}
                    onScroll={handleScroll}
                    className={`w-full h-full flex flex-col justify-between p-8 transition-colors duration-300 overflow-y-auto ${
                      readerTheme === "sepia"
                        ? "bg-[#FAF4E8] text-[#433422]"
                        : readerTheme === "charcoal"
                        ? "bg-[#141416] text-[#E4E4E7]"
                        : "bg-white text-[#1F2937]"
                    }`}
                  >
                    <div className="max-w-2xl mx-auto flex-1 flex flex-col justify-center py-6">
                      {/* Chapter Page Content */}
                      <div
                        className="font-serif leading-relaxed space-y-6 select-text whitespace-pre-line"
                        style={{ fontSize: `${readerFontSize}px` }}
                      >
                        {activeBook.content && activeBook.content[readerPage]}
                      </div>
                    </div>

                    {/* Book Pagination & Footer controls */}
                    <div className="max-w-2xl mx-auto w-full flex items-center justify-between border-t border-black/10 dark:border-white/10 pt-4 text-xs font-semibold select-none">
                      <button
                        disabled={readerPage === 0}
                        onClick={() => setReaderPage((p) => p - 1)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-colors ${
                          readerTheme === "sepia"
                            ? "hover:bg-black/5 text-[#433422]/80 hover:text-[#433422]"
                            : readerTheme === "charcoal"
                            ? "hover:bg-white/5 text-[#E4E4E7]/80 hover:text-[#E4E4E7]"
                            : "hover:bg-black/5 text-[#1F2937]/80 hover:text-[#1F2937]"
                        } ${readerPage === 0 ? "opacity-30 cursor-not-allowed" : ""}`}
                      >
                        <ChevronLeft className="w-4 h-4" /> Previous
                      </button>
                      <span className="font-mono opacity-80">
                        Page {readerPage + 1} of {activeBook.content?.length || 1}
                      </span>
                      <button
                        disabled={readerPage === (activeBook.content?.length || 1) - 1}
                        onClick={() => setReaderPage((p) => p + 1)}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-colors ${
                          readerTheme === "sepia"
                            ? "hover:bg-black/5 text-[#433422]/80 hover:text-[#433422]"
                            : readerTheme === "charcoal"
                            ? "hover:bg-white/5 text-[#E4E4E7]/80 hover:text-[#E4E4E7]"
                            : "hover:bg-black/5 text-[#1F2937]/80 hover:text-[#1F2937]"
                        } ${readerPage === (activeBook.content?.length || 1) - 1 ? "opacity-30 cursor-not-allowed" : ""}`}
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Collapsible Bookmarks Sidebar */}
              <AnimatePresence>
                {showBookmarksSidebar && (
                  <motion.div
                    initial={{ x: "100%", opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: "100%", opacity: 0 }}
                    transition={{ type: "spring", damping: 25, stiffness: 220 }}
                    className="w-80 h-full border-l border-white/10 bg-[#0A0A0F]/95 backdrop-blur-md flex flex-col z-20 shrink-0 relative"
                  >
                    {/* Sidebar Header */}
                    <div className="p-4 border-b border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BookmarkIcon className="w-4 h-4 text-neon-purple fill-neon-purple/20" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                          Saved Positions
                        </h3>
                      </div>
                      <button aria-label="Close"
                        onClick={() => setShowBookmarksSidebar(false)}
                        className="w-7 h-7 rounded-full bg-white/5 border border-white/5 flex items-center justify-center text-gray-400 hover:text-white transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Quick Add Form */}
                    <div className="p-4 border-b border-white/10 space-y-3 bg-white/[0.01]">
                      <div className="flex justify-between items-center text-xs text-gray-400 font-mono">
                        <span>Current Location:</span>
                        <span className="text-neon-blue font-bold bg-neon-blue/10 px-2 py-0.5 rounded">
                          Page {readerPage + 1}
                        </span>
                      </div>
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={newBookmarkLabel}
                          onChange={(e) => setNewBookmarkLabel(e.target.value)}
                          placeholder="Optional short note (e.g., Chapter 2 start)"
                          className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple transition-colors"
                          maxLength={45}
                        />
                        <button
                          onClick={() => {
                            if (!activeBook) return;
                            let finalLabel = newBookmarkLabel.trim();
                            if (!finalLabel) {
                              if (readerMode === "text" && activeBook.content && activeBook.content[readerPage]) {
                                const text = activeBook.content[readerPage].trim();
                                const firstLine = text.split("\n")[0].trim();
                                finalLabel = firstLine.length > 35 ? firstLine.substring(0, 35) + "..." : firstLine;
                              } else {
                                finalLabel = `Saved Position at Page ${readerPage + 1}`;
                              }
                            }
                            addBookmark(activeBook.id, readerPage, finalLabel.slice(0, 120))
                              .then(() => { setNewBookmarkLabel(""); loadActiveBookmarks(); })
                              .catch((err: any) => setReaderNotice(err?.message || "Couldn't save the bookmark. Try again."));
                          }}
                          className="w-full py-2 bg-gradient-to-r from-neon-purple to-neon-blue rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Bookmark This Page</span>
                        </button>
                      </div>
                    </div>

                    {readerNotice && <p className="text-xs text-red-400 px-1 pb-2">{readerNotice}</p>}
                    {/* Bookmarks List */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
                      {activeBookmarks.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 py-12 space-y-2">
                          <BookmarkIcon className="w-8 h-8 opacity-20 text-neon-purple" />
                          <p className="text-xs font-medium text-gray-400">No saved positions yet</p>
                          <p className="text-xs opacity-60 leading-normal max-w-[180px]">
                            Bookmark pages to easily save and jump back to key sections.
                          </p>
                        </div>
                      ) : (
                        [...activeBookmarks]
                          .sort((a, b) => a.pageIndex - b.pageIndex)
                          .map((bm) => {
                            const isCurrent = readerPage === bm.pageIndex;
                            return (
                              <div
                                key={bm.id}
                                onClick={() => setReaderPage(bm.pageIndex)}
                                className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col gap-1.5 text-left relative group ${
                                  isCurrent
                                    ? "bg-neon-purple/10 border-neon-purple/30 shadow-[0_0_15px_rgba(176,38,255,0.05)]"
                                    : "bg-white/[0.02] border-white/5 hover:bg-white/5 hover:border-white/10"
                                }`}
                              >
                                <div className="flex justify-between items-center">
                                  <span className="text-xs font-mono font-bold text-neon-blue bg-neon-blue/10 px-2 py-0.5 rounded">
                                    Page {bm.pageIndex + 1}
                                  </span>
                                  <button aria-label="Delete bookmark"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteBookmark(bm.id).then(() => { setReaderNotice(null); loadActiveBookmarks(); }).catch((err: any) => setReaderNotice(err?.message || "Couldn't remove the bookmark. Try again."));
                                    }}
                                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/15 text-gray-400 hover:text-red-500 transition-all"
                                    title="Delete bookmark"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <p className={`text-xs ${isCurrent ? "text-white font-semibold" : "text-gray-300"}`}>
                                  {bm.label}
                                </p>
                                <span className="text-xs text-gray-500 font-mono">
                                  {new Date(bm.createdAt).toLocaleDateString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </span>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modern custom confirmation dialog */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />
            
            {/* Content Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="relative w-full max-w-md bg-[#0A0A0F] border border-white/10 rounded-2xl overflow-hidden shadow-2xl z-10 p-6 space-y-6"
            >
              <div className="flex items-center gap-3 border-b border-white/5 pb-4">
                <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Delete Publication
                  </h3>
                  <p className="text-xs text-gray-500 font-mono">
                    This action is irreversible
                  </p>
                </div>
                <button aria-label="Close"
                  onClick={() => setDeleteTarget(null)}
                  className="ml-auto w-11 h-11 rounded-full bg-white/5 border border-white/5 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-xs text-gray-300 leading-relaxed">
                  Are you sure you want to remove the publication <span className="font-bold text-white italic">"{deleteTarget.title}"</span> from your catalog?
                </p>
                <p className="text-xs text-gray-500 leading-normal bg-red-500/5 border border-red-500/10 rounded-xl p-3">
                  This permanently removes the publication and its bookmarks from your shelf on every device.
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-gray-300 text-xs font-bold hover:bg-white/10 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white text-xs font-bold hover:opacity-90 active:scale-95 transition-all shadow-md shadow-red-900/20"
                >
                  Confirm Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
