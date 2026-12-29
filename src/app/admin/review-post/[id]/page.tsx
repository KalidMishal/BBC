'use client';

import React, {
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import ArticleSidebarAds from '../../../../components/ArticleSidebarAds';
import AuthorProfile from '../../../../components/AuthorProfile';
import { SkeletonPage, Spinner } from '../../../../components/Skeletons';
import { API_BASE_URL, resolveMediaUrl } from '../../../../lib/api';
import {
  authHeaders,
  clearAuthSession,
  getAuthToken,
  getRoleDashboardPath,
  getStoredUser,
} from '../../../../lib/auth';
import {
  BBC_ALL_CATEGORY_OPTIONS,
  BBC_PLACEMENTS,
  normalizePlacementKey,
} from '../../../../data/editorialConfig';
import {
  buildFallbackBodyParagraphs,
  getArticleEnrichment,
} from '../../../../data/articleEnrichments';
import { Article, AuthUser, EditorialPost } from '../../../../types';

function parseStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === 'null') return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function extractFirstImageSrc(html: string): string {
  if (!html) return '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] ? match[1].trim() : '';
}

function extractAllImageSrcs(html: string): string[] {
  if (!html) return [];
  const matches = Array.from(html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi));
  return matches.map((m) => (m[1] || '').trim()).filter(Boolean);
}

function slugPreview(title: string): string {
  const clean = (title || 'your-bbc-headline-preview')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return clean || 'your-bbc-headline-preview';
}

interface SlashPluginItem {
  id: string;
  label: string;
  description: string;
  badge: string;
}

const SLASH_PLUGINS: SlashPluginItem[] = [
  {
    id: 'h2',
    label: 'Heading 2',
    description: 'Large section headline',
    badge: 'H2',
  },
  {
    id: 'h3',
    label: 'Heading 3',
    description: 'Sub-section heading',
    badge: 'H3',
  },
  {
    id: 'quote',
    label: 'Pull Quote',
    description: 'Highlighted editorial quote',
    badge: '“ ”',
  },
  {
    id: 'ul',
    label: 'Bullet List',
    description: 'Unordered bulleted points',
    badge: '•',
  },
  {
    id: 'ol',
    label: 'Numbered List',
    description: 'Ordered step-by-step list',
    badge: '1.',
  },
  {
    id: 'image',
    label: 'Insert Image',
    description: 'Upload or embed article photo',
    badge: 'IMG',
  },
  {
    id: 'code',
    label: 'Code / Note Block',
    description: 'Monospace formatted block',
    badge: '</>',
  },
  {
    id: 'divider',
    label: 'Divider Line',
    description: 'Horizontal story separator',
    badge: '—',
  },
];

export default function AdminReviewPostPage() {
  const router = useRouter();
  const params = useParams();
  const rawId = typeof params?.id === 'string' ? decodeURIComponent(params.id) : '';

  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingPost, setLoadingPost] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [postId, setPostId] = useState(rawId);
  const [postStatus, setPostStatus] = useState<EditorialPost['status']>('pending');
  const [postSlug, setPostSlug] = useState('');

  // Author info for preview / attribution
  const [authorInfo, setAuthorInfo] = useState<{
    id?: number | null;
    name: string;
    email?: string | null;
    bio?: string | null;
    photo?: string | null;
    linkedin?: string | null;
  }>({ name: 'BBC News Staff' });

  // Editorial fields
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [previewContent, setPreviewContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [mainCategory, setMainCategory] = useState<string>(
    BBC_ALL_CATEGORY_OPTIONS[0]
  );
  const [selectedSubCats, setSelectedSubCats] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [readDuration, setReadDuration] = useState<string>('5');
  const [keyword1, setKeyword1] = useState('');
  const [keyword2, setKeyword2] = useState('');
  const [placement, setPlacement] = useState<string>('archive');
  const [newsletterBanner, setNewsletterBanner] = useState<string>('auto');
  const [targetEmails, setTargetEmails] = useState<string[]>([]);
  const [isMailBoxOpen, setIsMailBoxOpen] = useState(false);
  const [recipientInput, setRecipientInput] = useState('');
  const [recipientError, setRecipientError] = useState('');

  // SEO fields
  const [cardSummary, setCardSummary] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [metaDescription, setMetaDescription] = useState('');

  // Studio UI State (Economist Clone layout)
  const [activeTab, setActiveTab] = useState<'DETAILS' | 'SEO'>('DETAILS');
  const [isSidebarVisible, setIsSidebarVisible] = useState(true);
  const [isPreview, setIsPreview] = useState(false);
  const [isEditorEmpty, setIsEditorEmpty] = useState(true);
  const [isProcessing, setIsProcessing] = useState<'publish' | 'reject' | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reject modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Editor & media refs
  const editorRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const subtitleRef = useRef<HTMLTextAreaElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const loadedPostIdRef = useRef<string | null>(null);

  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    ul: false,
    ol: false,
    blockquote: false,
    pre: false,
  });

  // Link Modal State
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const [linkTextInput, setLinkTextInput] = useState('');

  // Inline / Floating Figure Toolbar & Image Modal State
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isInsertingImage, setIsInsertingImage] = useState(false);
  const [isEditingImage, setIsEditingImage] = useState(false);
  const [modalImageUrl, setModalImageUrl] = useState('');
  const [imageFileName, setImageFileName] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [imageKeywords, setImageKeywords] = useState<string[]>([]);
  const [imageKeywordInput, setImageKeywordInput] = useState('');
  const [imageCredit, setImageCredit] = useState('');
  const [isUploadingCloud, setIsUploadingCloud] = useState(false);
  const [uploadedCloudSuccessMsg, setUploadedCloudSuccessMsg] = useState('');
  const [imageSize, setImageSize] = useState('Full-Width (100%)');
  const [imageAlignment, setImageAlignment] = useState('Center (No Wrap)');

  const selectedFigureRef = useRef<HTMLElement | null>(null);
  const editingFigureRef = useRef<HTMLElement | null>(null);
  const hasSeparateManualCoverRef = useRef<boolean>(false);
  const imageToolbarRef = useRef<HTMLDivElement>(null);
  const [hasSelectedFigure, setHasSelectedFigure] = useState(false);
  const [figurePosition, setFigurePosition] = useState<{
    top: number;
    left: number;
    transform: string;
  }>({
    top: 0,
    left: 0,
    transform: 'translateX(-50%)',
  });
  const [selectedSizeKey, setSelectedSizeKey] = useState<'S' | 'M' | 'FULL'>('M');
  const [selectedAlignKey, setSelectedAlignKey] = useState<'LEFT' | 'CENTER' | 'RIGHT'>(
    'CENTER'
  );

  // Slash command "/" plugin menu state
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashCoords, setSlashCoords] = useState({ top: 64, left: 32 });

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' = 'success') => {
      setToast({ type, text });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 4000);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Hide sidebar by default on small viewports
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      const id = window.requestAnimationFrame(() => setIsSidebarVisible(false));
      return () => window.cancelAnimationFrame(id);
    }
  }, []);

  const resizeHeaderTextareas = useCallback(() => {
    if (titleRef.current) {
      titleRef.current.style.height = 'auto';
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
    if (subtitleRef.current) {
      subtitleRef.current.style.height = 'auto';
      subtitleRef.current.style.height = `${subtitleRef.current.scrollHeight}px`;
    }
  }, []);

  useEffect(() => {
    resizeHeaderTextareas();
  }, [title, subtitle, isSidebarVisible, resizeHeaderTextareas]);

  useEffect(() => {
    const handleResize = () => resizeHeaderTextareas();
    window.addEventListener('resize', handleResize);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(handleResize).catch(() => {});
    }
    return () => window.removeEventListener('resize', handleResize);
  }, [resizeHeaderTextareas]);

  // Remove mainCategory from selectedSubCats if switched to match it
  useEffect(() => {
    if (
      selectedSubCats.some(
        (c) => c.toLowerCase() === mainCategory.toLowerCase()
      )
    ) {
      const id = window.requestAnimationFrame(() => {
        setSelectedSubCats((prev) =>
          prev.filter((c) => c.toLowerCase() !== mainCategory.toLowerCase())
        );
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [mainCategory, selectedSubCats]);

  const computeCleanEditorHtml = useCallback((): string => {
    if (!editorRef.current) return previewContent;
    const imgs = editorRef.current.querySelectorAll('img');
    const oldStyles = Array.from(imgs).map((img) => ({
      outline: img.style.outline,
      outlineOffset: img.style.outlineOffset,
    }));
    const figures = editorRef.current.querySelectorAll('figure');
    const oldPE = Array.from(figures).map(
      (f) => (f as HTMLElement).style.pointerEvents
    );

    imgs.forEach((img) => {
      img.style.outline = '';
      img.style.outlineOffset = '';
    });
    figures.forEach((f) => {
      (f as HTMLElement).style.pointerEvents = '';
    });

    const cleanHtml = editorRef.current.innerHTML.replace(
      /pointer-events:\s*(none|auto);?/gi,
      ''
    );

    imgs.forEach((img, idx) => {
      if (oldStyles[idx]?.outline) {
        img.style.outline = oldStyles[idx].outline;
        img.style.outlineOffset = oldStyles[idx].outlineOffset;
      }
    });
    figures.forEach((f, idx) => {
      if (oldPE[idx]) {
        (f as HTMLElement).style.pointerEvents = oldPE[idx];
      }
    });

    return cleanHtml;
  }, [previewContent]);

  const checkFormats = useCallback(() => {
    if (typeof document !== 'undefined') {
      try {
        const blockVal = (
          document.queryCommandValue('formatBlock') || ''
        ).toLowerCase();
        setActiveFormats({
          bold: document.queryCommandState('bold'),
          italic: document.queryCommandState('italic'),
          underline: document.queryCommandState('underline'),
          ul: document.queryCommandState('insertUnorderedList'),
          ol: document.queryCommandState('insertOrderedList'),
          blockquote: blockVal === 'blockquote',
          pre: blockVal === 'pre',
        });
      } catch {
        // Ignore queryCommandState errors
      }
    }
    if (editorRef.current) {
      const hasText = editorRef.current.innerText.trim().length > 0;
      const hasImgs = editorRef.current.querySelectorAll('img').length > 0;
      setIsEditorEmpty(!hasText && !hasImgs);
      if (!hasSeparateManualCoverRef.current) {
        const firstImg = editorRef.current.querySelector('img');
        if (firstImg) {
          setImageUrl(firstImg.getAttribute('src') || firstImg.src);
        }
      }
    }
  }, []);

  // Admin auth check + fetch post
  useEffect(() => {
    const token = getAuthToken();
    const stored = getStoredUser();

    if (!token || !stored) {
      router.replace(
        '/login?redirect=' + encodeURIComponent(`/admin/review-post/${rawId}`)
      );
      return;
    }

    if (stored.role !== 'admin') {
      router.replace(getRoleDashboardPath(stored.role));
      return;
    }

    let fetchFinished = false;
    const frameId = window.requestAnimationFrame(() => {
      setUser(stored);
      setAuthChecked(true);
      if (!rawId) {
        setLoadError('Missing article ID');
        setLoadingPost(false);
      } else if (!fetchFinished) {
        setLoadingPost(true);
      }
    });

    if (!rawId) {
      return () => window.cancelAnimationFrame(frameId);
    }

    fetch(`${API_BASE_URL}/posts/${encodeURIComponent(rawId)}`, {
      headers: authHeaders(),
      cache: 'no-store',
    })
      .then(async (res) => {
        if (res.status === 401) {
          clearAuthSession();
          router.replace('/login');
          return null;
        }
        const data = await res.json();
        if (!res.ok || !data.success || !data.post) {
          throw new Error(data.message || 'Unable to load article for review');
        }
        return data.post as EditorialPost;
      })
      .then((post) => {
        if (!post) return;
        setPostId(post.id);
        setPostStatus(post.status);
        setPostSlug(post.slug || post.id);
        setTitle(post.title || '');
        setSubtitle(post.subtitle || '');
        setAuthorInfo({
          id: post.author_id,
          name: post.authorName || post.author_name || 'BBC News Staff',
          email: post.author_email || null,
          bio: post.authorBio || post.author_bio || null,
          photo: post.authorProfilePicture || post.author_profile_picture || null,
          linkedin: post.authorLinkedinUrl || post.author_linkedin_url || null,
        });

        const resolvedMain =
          post.mainCategory ||
          post.main_category ||
          post.category ||
          BBC_ALL_CATEGORY_OPTIONS[0];
        const matchedMainOption = BBC_ALL_CATEGORY_OPTIONS.find(
          (c) => c.toLowerCase() === resolvedMain.toLowerCase()
        );
        const validMain = matchedMainOption || BBC_ALL_CATEGORY_OPTIONS[0];
        setMainCategory(validMain);

        const subs = parseStringArray(post.sub_categories).filter(
          (s) => s.toLowerCase() !== validMain.toLowerCase()
        );
        setSelectedSubCats(subs.slice(0, 5));

        setTags(parseStringArray(post.tags).slice(0, 8));
        setPlacement(normalizePlacementKey(post.placement || post.section_key || 'archive'));
        setNewsletterBanner(post.newsletterBanner || post.newsletter_banner || 'auto');
        setTargetEmails(parseStringArray(post.targetEmails ?? post.target_emails));
        setCardSummary(
          post.cardSummary || post.card_summary || post.summary || ''
        );
        setFocusKeyword(post.focusKeyword || post.focus_keyword || '');
        setMetaDescription(post.metaDescription || post.meta_description || '');
        setReadDuration(String(post.readDuration || post.read_duration || 5));
        setKeyword1(post.keyword1 || '');
        setKeyword2(post.keyword2 || '');

        const enrichment = getArticleEnrichment(post as unknown as Article);
        const loadedCover =
          post.imageUrl || post.image_url || enrichment?.imageUrl || '';
        let loadedHtml = (post.content || '').replace(
          /pointer-events:\s*(none|auto);?/gi,
          ''
        );

        // If content is empty or only a 1-sentence summary (< 180 chars), enrich with rich paragraphs
        const plainTextBody = loadedHtml.replace(/<[^>]+>/g, '').trim();
        if (!plainTextBody || plainTextBody.length < 180) {
          if (enrichment?.paragraphs?.length) {
            loadedHtml = enrichment.paragraphs.map((p) => `<p>${p}</p>`).join('');
          } else {
            const paras: string[] = [];
            if (post.summary?.trim()) {
              paras.push(post.summary.trim());
            }
            const fallbackParagraphs = buildFallbackBodyParagraphs(
              post as unknown as Article
            );
            paras.push(...fallbackParagraphs);
            if (paras.length) {
              loadedHtml = paras.map((p) => `<p>${p}</p>`).join('');
            }
          }
        }

        // Ensure article cover/lead image is present inside the editor if not already there
        if (loadedCover && !extractFirstImageSrc(loadedHtml)) {
          const capText = (
            post.subtitle ||
            enrichment?.caption ||
            post.title ||
            ''
          ).trim();
          const coverFigure = `<figure class="custom-figure" style="margin: 20px auto 28px auto; max-width: 780px; text-align: center;"><img src="${loadedCover}" alt="${post.title || 'Article image'}" style="width: 100%; max-height: 480px; object-fit: cover; border-radius: 8px; display: block;" />${
            capText
              ? `<figcaption style="font-size: 13px; color: #6b7280; font-style: italic; margin-top: 8px; text-align: left;">${capText}</figcaption>`
              : ''
          }</figure><p><br></p>`;
          loadedHtml = coverFigure + loadedHtml;
        }

        const effectiveSubtitle = (
          post.subtitle ||
          enrichment?.caption ||
          post.cardSummary ||
          post.summary ||
          ''
        ).trim();
        setSubtitle(effectiveSubtitle);

        if (!post.cardSummary && !post.card_summary) {
          setCardSummary(effectiveSubtitle || post.summary || '');
        }

        const resolvedLoadedCover = loadedCover
          ? resolveMediaUrl(loadedCover)
          : '';
        const loadedInlineSrcs = extractAllImageSrcs(loadedHtml).map((src) =>
          resolveMediaUrl(src)
        );
        hasSeparateManualCoverRef.current = Boolean(
          resolvedLoadedCover && !loadedInlineSrcs.includes(resolvedLoadedCover)
        );
        setImageUrl(loadedCover);
        setRejectionReason(post.rejection_reason || post.rejectionReason || '');

        setPreviewContent(loadedHtml);
        window.requestAnimationFrame(() => {
          if (editorRef.current) {
            editorRef.current.innerHTML = loadedHtml || '<p><br></p>';
          }
          setIsEditorEmpty(
            !loadedHtml ||
              (loadedHtml.replace(/<[^>]+>/g, '').trim() === '' &&
                !/<img\b/i.test(loadedHtml))
          );
          resizeHeaderTextareas();
        });
      })
      .catch((err: Error) => {
        setLoadError(err.message || 'Failed to load submission');
      })
      .finally(() => {
        fetchFinished = true;
        setLoadingPost(false);
      });

    return () => window.cancelAnimationFrame(frameId);
  }, [rawId, router, resizeHeaderTextareas]);

  useEffect(() => {
    if (!loadingPost && !isPreview && editorRef.current && previewContent) {
      if (loadedPostIdRef.current !== postId) {
        editorRef.current.innerHTML = previewContent;
        loadedPostIdRef.current = postId;
        setIsEditorEmpty(
          !previewContent ||
            (previewContent.replace(/<[^>]+>/g, '').trim() === '' &&
              !/<img\b/i.test(previewContent))
        );
        return;
      }
      const cur = editorRef.current.innerHTML.trim();
      if (!cur || cur === '<p><br></p>' || cur === '<br>' || cur === '<p></p>') {
        editorRef.current.innerHTML = previewContent;
        setIsEditorEmpty(
          !previewContent ||
            (previewContent.replace(/<[^>]+>/g, '').trim() === '' &&
              !/<img\b/i.test(previewContent))
        );
      }
    }
  }, [loadingPost, isPreview, previewContent, postId]);

  const computeFigureToolbarPosition = useCallback((figure: HTMLElement) => {
    if (!editorRef.current) return;
    const imgEl = figure.querySelector('img');
    const targetRect = (imgEl || figure).getBoundingClientRect();
    const figureRect = figure.getBoundingClientRect();
    const editorRect = editorRef.current.getBoundingClientRect();

    const toolbarEl = imageToolbarRef.current;
    const toolbarW =
      toolbarEl?.offsetWidth && toolbarEl.offsetWidth > 0
        ? toolbarEl.offsetWidth
        : Math.min(430, window.innerWidth - 16);
    const vw = window.innerWidth;

    const fl = figure.style.float || '';
    let left = targetRect.left + targetRect.width / 2;
    let transform = 'translateX(-50%)';

    if (fl === 'left') {
      transform = 'none';
      left = Math.max(8, Math.min(targetRect.left, vw - toolbarW - 8));
    } else if (fl === 'right') {
      transform = 'translateX(-100%)';
      left = Math.min(vw - 8, Math.max(toolbarW + 8, targetRect.right));
    } else {
      transform = 'translateX(-50%)';
      const halfW = toolbarW / 2;
      const rawCenter = targetRect.left + targetRect.width / 2;
      const safeMin = Math.max(halfW + 8, editorRect.left + halfW + 8);
      const safeMax = Math.min(vw - halfW - 8, editorRect.right - halfW - 8);
      left =
        safeMin <= safeMax
          ? Math.max(safeMin, Math.min(rawCenter, safeMax))
          : vw / 2;
    }

    const preferredTop = figureRect.top - 54;
    const top =
      preferredTop >= 68
        ? preferredTop
        : Math.min(window.innerHeight - 60, figureRect.bottom + 10);
    setFigurePosition({ top, left, transform });

    const w = figure.style.width || '';
    if (w === '100%' || figure.classList.contains('w-full')) setSelectedSizeKey('FULL');
    else if (w === '250px' || figure.classList.contains('max-w-[340px]')) setSelectedSizeKey('S');
    else setSelectedSizeKey('M');

    setSelectedAlignKey(
      fl === 'left' || figure.classList.contains('mr-auto')
        ? 'LEFT'
        : fl === 'right' || figure.classList.contains('ml-auto')
        ? 'RIGHT'
        : 'CENTER'
    );
  }, []);

  const syncSelectedFigureOutline = useCallback((targetFigure: HTMLElement | null) => {
    const editor = editorRef.current;
    if (!editor) return;
    const figures = editor.querySelectorAll('figure');
    figures.forEach((f) => {
      const img = f.querySelector('img');
      if (img) {
        if (f === targetFigure) {
          img.style.outline = '2px solid #3b82f6';
          img.style.outlineOffset = '2px';
        } else {
          img.style.outline = 'none';
        }
      }
    });
  }, []);

  const selectFigure = useCallback(
    (figure: HTMLElement | null) => {
      selectedFigureRef.current = figure;
      setHasSelectedFigure(Boolean(figure));
      syncSelectedFigureOutline(figure);
      if (figure) {
        computeFigureToolbarPosition(figure);
      }
    },
    [computeFigureToolbarPosition, syncSelectedFigureOutline]
  );

  useEffect(() => {
    if (!hasSelectedFigure) return;
    const handleScroll = () => {
      if (isImageModalOpen) return;
      const fig = selectedFigureRef.current;
      if (!fig) {
        selectFigure(null);
        return;
      }
      const rect = fig.getBoundingClientRect();
      if (rect.bottom < 120 || rect.top > window.innerHeight - 20) {
        selectFigure(null);
        return;
      }
      computeFigureToolbarPosition(fig);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasSelectedFigure, isImageModalOpen, selectFigure, computeFigureToolbarPosition]);

  useEffect(() => {
    if (!hasSelectedFigure) return;
    const updatePos = () => {
      if (selectedFigureRef.current) {
        computeFigureToolbarPosition(selectedFigureRef.current);
      }
    };
    const frameId = window.requestAnimationFrame(updatePos);
    const timerId = window.setTimeout(updatePos, 50);
    window.addEventListener('resize', updatePos);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', updatePos);
    };
  }, [
    hasSelectedFigure,
    selectedAlignKey,
    selectedSizeKey,
    isSidebarVisible,
    computeFigureToolbarPosition,
  ]);

  const execCommand = (command: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
    checkFormats();
  };

  const saveRangeNow = () => {
    const selection = window.getSelection();
    if (
      selection &&
      selection.rangeCount > 0 &&
      editorRef.current?.contains(selection.anchorNode)
    ) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
      return selection.toString();
    }
    return '';
  };

  const handleOpenLinkModal = () => {
    const selectedText = saveRangeNow();
    setLinkTextInput(selectedText);
    setLinkUrlInput('https://');
    setIsLinkModalOpen(true);
  };

  const handleApplyLink = (e: React.FormEvent) => {
    e.preventDefault();
    const rawHref = linkUrlInput.trim();
    if (!rawHref || !editorRef.current) return;
    const href = /^https?:\/\//i.test(rawHref) ? rawHref : `https://${rawHref}`;

    editorRef.current.focus();
    const selection = window.getSelection();
    if (savedRangeRef.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
    }

    if (selection && selection.toString().trim().length > 0) {
      const dummyUrl = 'https://bbc-temp-link.invalid/';
      document.execCommand('createLink', false, dummyUrl);
      const links = editorRef.current.querySelectorAll(`a[href="${dummyUrl}"]`);
      links.forEach((a) => {
        (a as HTMLAnchorElement).href = href;
        (a as HTMLAnchorElement).target = '_blank';
        (a as HTMLAnchorElement).rel = 'noopener noreferrer';
      });
    } else {
      const label = (linkTextInput.trim() || href)
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      document.execCommand(
        'insertHTML',
        false,
        `<a href="${href.replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer">${label}</a>`
      );
    }

    setIsLinkModalOpen(false);
    checkFormats();
  };

  const getCurrentFontSizeIndex = (): number => {
    const baseSize = parseInt(document.queryCommandValue('fontSize'), 10) || 3;
    if (baseSize === 7) {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        let parent = selection.anchorNode?.parentElement || null;
        while (parent && parent.tagName !== 'FONT' && parent.tagName !== 'DIV') {
          parent = parent.parentElement;
        }
        if (parent && parent.tagName === 'FONT') {
          const px = parent.style.fontSize;
          if (px === '64px') return 8;
          if (px === '80px') return 9;
          if (px === '96px') return 10;
          if (px === '112px') return 11;
          if (px === '128px') return 12;
        }
      }
    }
    return baseSize;
  };

  const applyDropCapStyling = (font: HTMLFontElement, newSize: number) => {
    const pxMap: Record<number, { size: string; pad: string; top: string }> = {
      8: { size: '64px', pad: '8px', top: '4px' },
      9: { size: '80px', pad: '8px', top: '4px' },
      10: { size: '96px', pad: '8px', top: '4px' },
      11: { size: '112px', pad: '8px', top: '4px' },
      12: { size: '128px', pad: '10px', top: '6px' },
    };
    const cfg = pxMap[newSize];
    if (!cfg) return;
    font.style.fontSize = cfg.size;
    font.style.float = 'left';
    font.style.lineHeight = '0.85';
    font.style.paddingRight = cfg.pad;
    font.style.marginTop = cfg.top;
  };

  const handleIncreaseFontSize = () => {
    const currentSize = getCurrentFontSizeIndex();
    if (currentSize < 12) {
      const newSize = currentSize + 1;
      execCommand('fontSize', newSize <= 7 ? newSize.toString() : '7');
      if (newSize > 7) {
        window.setTimeout(() => {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            let node: Node | null = selection.anchorNode;
            let fontNode: HTMLFontElement | null = null;
            while (node && node !== editorRef.current) {
              if (
                node.nodeName === 'FONT' &&
                (node as HTMLFontElement).size === '7'
              ) {
                fontNode = node as HTMLFontElement;
                break;
              }
              node = node.parentNode;
            }
            if (fontNode) applyDropCapStyling(fontNode, newSize);
          }
        }, 10);
      }
    }
  };

  const handleDecreaseFontSize = () => {
    const currentSize = getCurrentFontSizeIndex();
    if (currentSize > 1) {
      const newSize = currentSize - 1;
      execCommand('fontSize', newSize <= 7 ? newSize.toString() : '7');
      window.setTimeout(() => {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
          let node: Node | null = selection.anchorNode;
          let fontNode: HTMLFontElement | null = null;
          while (node && node !== editorRef.current) {
            if (node.nodeName === 'FONT') {
              fontNode = node as HTMLFontElement;
              break;
            }
            node = node.parentNode;
          }
          if (fontNode) {
            if (newSize > 7) {
              applyDropCapStyling(fontNode, newSize);
            } else {
              fontNode.style.float = '';
              fontNode.style.lineHeight = '';
              fontNode.style.paddingRight = '';
              fontNode.style.marginTop = '';
              fontNode.style.fontSize = '';
            }
          }
        }
      }, 10);
    }
  };

  const filteredSlashPlugins = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_PLUGINS;
    return SLASH_PLUGINS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [slashQuery]);

  const removeActiveSlashText = () => {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) return;
    const node = selection.anchorNode;
    if (node && node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || '';
      const offset = selection.anchorOffset;
      const before = text.slice(0, offset);
      const match = before.match(/\/([a-zA-Z0-9\s]*)$/);
      if (match && match.index !== undefined) {
        const after = text.slice(offset);
        node.textContent = text.slice(0, match.index) + after;
        const range = document.createRange();
        range.setStart(node, match.index);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  };

  const executeSlashPlugin = (pluginId: string) => {
    setSlashMenuOpen(false);
    setSlashQuery('');
    setSlashIndex(0);
    if (!editorRef.current) return;
    editorRef.current.focus();
    removeActiveSlashText();

    if (pluginId === 'h2') execCommand('formatBlock', '<h2>');
    else if (pluginId === 'h3') execCommand('formatBlock', '<h3>');
    else if (pluginId === 'quote') execCommand('formatBlock', '<blockquote>');
    else if (pluginId === 'ul') execCommand('insertUnorderedList');
    else if (pluginId === 'ol') execCommand('insertOrderedList');
    else if (pluginId === 'code') execCommand('formatBlock', '<pre>');
    else if (pluginId === 'divider') execCommand('insertHTML', '<hr /><p><br></p>');
    else if (pluginId === 'image') {
      saveRangeNow();
      setIsEditingImage(false);
      setIsInsertingImage(false);
      setModalImageUrl('');
      setImageFileName('');
      setImageCaption('');
      setImageCredit('');
      setImageKeywords([]);
      setImageKeywordInput('');
      setUploadedCloudSuccessMsg('');
      setImageSize('Full-Width (100%)');
      setImageAlignment('Center (No Wrap)');
      setIsImageModalOpen(true);
    }
  };

  const detectSlashCommand = () => {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !editorRef.current) {
      setSlashMenuOpen(false);
      return;
    }
    const range = selection.getRangeAt(0);
    const node = range.startContainer;
    if (!editorRef.current.contains(node) || node.nodeType !== Node.TEXT_NODE) {
      setSlashMenuOpen(false);
      return;
    }
    const textBefore = (node.textContent || '').slice(0, range.startOffset);
    const slashMatch = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
    if (slashMatch) {
      const query = slashMatch[1] || '';
      const caretRect = range.getBoundingClientRect();
      const editorBox = editorRef.current.getBoundingClientRect();
      const relTop = Math.max(
        42,
        caretRect.bottom ? caretRect.bottom - editorBox.top + 8 : 56
      );
      const relLeft = Math.max(
        16,
        Math.min(
          caretRect.left ? caretRect.left - editorBox.left : 32,
          Math.max(16, editorBox.width - 270)
        )
      );
      setSlashCoords({ top: relTop, left: relLeft });
      setSlashQuery(query);
      setSlashIndex(0);
      setSlashMenuOpen(true);
    } else {
      setSlashMenuOpen(false);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (slashMenuOpen && filteredSlashPlugins.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlashPlugins.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex(
          (i) =>
            (i - 1 + filteredSlashPlugins.length) % filteredSlashPlugins.length
        );
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredSlashPlugins[slashIndex];
        if (chosen) executeSlashPlugin(chosen.id);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenuOpen(false);
        return;
      }
    }

    if (e.key === 'Enter') {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount) return;
      const node = selection.anchorNode;
      if (!node) return;
      const figure =
        node.nodeType === 3
          ? node.parentElement?.closest('figure')
          : (node as HTMLElement).closest?.('figure');
      if (figure) {
        e.preventDefault();
        const p = document.createElement('p');
        p.appendChild(document.createElement('br'));
        if (figure.nextSibling) {
          figure.parentNode?.insertBefore(p, figure.nextSibling);
        } else {
          figure.parentNode?.appendChild(p);
        }
        const newRange = document.createRange();
        newRange.setStart(p, 0);
        newRange.collapse(true);
        selection.removeAllRanges();
        selection.addRange(newRange);
      } else {
        try {
          document.execCommand('defaultParagraphSeparator', false, 'p');
        } catch {
          // Ignore unsupported command
        }
      }
    }
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const figure =
      target.tagName === 'IMG' || Boolean(target.closest('figure'))
        ? (target.closest('figure') as HTMLElement | null)
        : null;
    if (figure && editorRef.current?.contains(figure)) {
      selectFigure(figure);
    } else if (!isImageModalOpen) {
      selectFigure(null);
    }
    detectSlashCommand();
  };

  const closeImageModal = () => {
    editingFigureRef.current = null;
    setIsImageModalOpen(false);
    setIsEditingImage(false);
    setIsInsertingImage(false);
    setModalImageUrl('');
    setImageFileName('');
    setImageCaption('');
    setImageCredit('');
    setImageKeywords([]);
    setImageKeywordInput('');
    setUploadedCloudSuccessMsg('');
  };

  const handleImageAction = (action: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const fig = selectedFigureRef.current;
    if (!fig) return;
    const img = fig.querySelector('img');
    if (!img) return;

    if (action === 'SIZE_S') {
      fig.classList.remove('max-w-[340px]', 'max-w-[560px]', 'w-full');
      fig.style.width = '250px';
    } else if (action === 'SIZE_M') {
      fig.classList.remove('max-w-[340px]', 'max-w-[560px]', 'w-full');
      fig.style.width = '450px';
    } else if (action === 'SIZE_FULL') {
      fig.classList.remove('max-w-[340px]', 'max-w-[560px]', 'w-full');
      fig.style.width = '100%';
    } else if (action === 'ALIGN_LEFT') {
      fig.classList.remove('mr-auto', 'mx-auto', 'ml-auto');
      fig.style.display = 'block';
      fig.style.textAlign = 'left';
      fig.style.float = 'left';
      fig.style.margin = '5px 20px 20px 0';
    } else if (action === 'ALIGN_CENTER') {
      fig.classList.remove('mr-auto', 'mx-auto', 'ml-auto');
      fig.style.display = 'block';
      fig.style.textAlign = 'center';
      fig.style.float = 'none';
      fig.style.margin = '20px auto';
    } else if (action === 'ALIGN_RIGHT') {
      fig.classList.remove('mr-auto', 'mx-auto', 'ml-auto');
      fig.style.display = 'block';
      fig.style.textAlign = 'right';
      fig.style.float = 'right';
      fig.style.margin = '5px 0 20px 20px';
    } else if (action === 'MOVE_UP') {
      let block: HTMLElement = fig;
      while (block.parentElement && block.parentElement !== editorRef.current) {
        block = block.parentElement;
      }
      if (block !== fig) {
        editorRef.current?.insertBefore(fig, block);
      } else {
        const prevBlock = block.previousElementSibling;
        if (prevBlock) {
          editorRef.current?.insertBefore(fig, prevBlock);
        }
      }
    } else if (action === 'MOVE_DOWN') {
      let block: HTMLElement = fig;
      while (block.parentElement && block.parentElement !== editorRef.current) {
        block = block.parentElement;
      }
      if (block !== fig) {
        if (block.nextElementSibling) {
          editorRef.current?.insertBefore(fig, block.nextElementSibling);
        } else {
          editorRef.current?.appendChild(fig);
        }
      } else {
        const nextBlock = block.nextElementSibling;
        if (nextBlock) {
          if (nextBlock.nextElementSibling) {
            editorRef.current?.insertBefore(fig, nextBlock.nextElementSibling);
          } else {
            editorRef.current?.appendChild(fig);
          }
        }
      }
    } else if (action === 'EDIT') {
      editingFigureRef.current = fig;
      const figcaption = fig.querySelector('figcaption');
      let caption = '';
      let credit = '';
      if (figcaption) {
        const spans = figcaption.querySelectorAll('span');
        if (spans.length > 0) caption = spans[0].innerText;
        else caption = figcaption.innerText;
        if (spans.length > 1) {
          credit = spans[1].innerText
            .replace(/^\(Photo:\s*/i, '')
            .replace(/\)$/, '');
        }
      }

      setModalImageUrl(img.src || '');
      setImageFileName('');
      setUploadedCloudSuccessMsg('');
      setImageCaption(caption || (img.alt !== 'Article image' ? img.alt : ''));
      setImageCredit(credit);

      const width = fig.style.width || img.style.maxWidth || '';
      if (width === '250px' || fig.classList.contains('max-w-[340px]')) {
        setImageSize('Small (Width: 250px)');
      } else if (width === '450px') {
        setImageSize('Medium (Width: 450px)');
      } else {
        setImageSize('Full-Width (100%)');
      }

      const fl = fig.style.float || '';
      if (fl === 'left' || fig.classList.contains('mr-auto')) {
        setImageAlignment('Left (Wrap Text Right)');
      } else if (fl === 'right' || fig.classList.contains('ml-auto')) {
        setImageAlignment('Right (Wrap Text Left)');
      } else {
        setImageAlignment('Center (No Wrap)');
      }

      setIsEditingImage(true);
      setIsImageModalOpen(true);
      return;
    } else if (action === 'DELETE') {
      const deletedSrc = img.src;
      fig.remove();
      editingFigureRef.current = null;
      selectFigure(null);
      if (
        !hasSeparateManualCoverRef.current ||
        resolveMediaUrl(imageUrl) === resolveMediaUrl(deletedSrc)
      ) {
        hasSeparateManualCoverRef.current = false;
        const nextFirst = editorRef.current
          ? extractFirstImageSrc(computeCleanEditorHtml())
          : '';
        setImageUrl(nextFirst);
      }
      checkFormats();
      return;
    }

    if (selectedFigureRef.current) {
      computeFigureToolbarPosition(selectedFigureRef.current);
    }
    checkFormats();
    window.setTimeout(() => {
      if (selectedFigureRef.current) {
        computeFigureToolbarPosition(selectedFigureRef.current);
      }
    }, 30);
  };

  const uploadArticleImageFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 1400;
          let width = img.width;
          let height = img.height;
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            async (blob) => {
              if (!blob) {
                reject(new Error('Image processing failed'));
                return;
              }
              const formData = new FormData();
              formData.append('folder', 'articles');
              formData.append(
                'file',
                blob,
                file.name.replace(/\.[^/.]+$/, '') + '.webp'
              );
              try {
                const res = await fetch(`${API_BASE_URL}/upload`, {
                  method: 'POST',
                  headers: authHeaders(),
                  body: formData,
                });
                const data = await res.json();
                if (!res.ok || !data.success || !data.url) {
                  reject(new Error(data.message || 'Upload failed'));
                  return;
                }
                resolve(resolveMediaUrl(data.url));
              } catch {
                reject(new Error('Network error during upload'));
              }
            },
            'image/webp',
            0.86
          );
        };
        img.onerror = () => reject(new Error('Unsupported image file'));
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddRecipients = () => {
    const raw = recipientInput.trim();
    if (!raw) {
      setRecipientError('Enter one or more valid email addresses.');
      return;
    }
    const candidates = raw
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
    const valid: string[] = [];
    const invalid: string[] = [];
    candidates.forEach((email) => {
      if (emailRegex.test(email)) {
        valid.push(email);
      } else {
        invalid.push(email);
      }
    });

    if (invalid.length > 0) {
      setRecipientError(`Invalid email format: ${invalid.join(', ')}`);
      return;
    }

    setRecipientError('');
    setTargetEmails((prev) => Array.from(new Set([...prev, ...valid])));
    setRecipientInput('');
  };

  const handleRemoveRecipient = (emailToRemove: string) => {
    setTargetEmails((prev) => prev.filter((email) => email !== emailToRemove));
  };

  const handleRecipientKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddRecipients();
    }
  };

  const handleFileUpload = (file: File) => {
    setImageFileName(file.name);
    setIsUploadingCloud(true);
    setUploadedCloudSuccessMsg('');

    uploadArticleImageFile(file)
      .then((resolved) => {
        setModalImageUrl(resolved);
        setUploadedCloudSuccessMsg(
          `✓ FILE "${file.name.toUpperCase()}" COMPRESSED & UPLOADED TO CLOUD!`
        );
      })
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : 'Image upload failed',
          'error'
        );
      })
      .finally(() => {
        setIsUploadingCloud(false);
      });
  };

  const handleInsertImage = async () => {
    let rawUrl = modalImageUrl.trim();
    if (!rawUrl || !editorRef.current) {
      showToast('Please paste an image URL or upload a file first', 'error');
      return;
    }

    setIsInsertingImage(true);

    try {
      // Convert external non-WebP image URLs automatically to WebP format via /api/upload
      if (
        rawUrl.startsWith('http') &&
        !rawUrl.toLowerCase().endsWith('.webp') &&
        !rawUrl.includes('/uploads/')
      ) {
        try {
          const convertRes = await fetch(`${API_BASE_URL}/upload`, {
            method: 'POST',
            headers: authHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ imageUrl: rawUrl, folder: 'articles' }),
          });
          const convertData = await convertRes.json();
          if (convertRes.ok && convertData.success && convertData.url) {
            rawUrl = convertData.url;
            setModalImageUrl(rawUrl);
          }
        } catch {
          // fallback to rawUrl
        }
      }

      const cleanUrl = resolveMediaUrl(rawUrl);
    editorRef.current.focus();
    const selection = window.getSelection();

    if (!isEditingImage) {
      if (savedRangeRef.current && selection) {
        selection.removeAllRanges();
        selection.addRange(savedRangeRef.current);
      } else if (selection) {
        const range = document.createRange();
        range.selectNodeContents(editorRef.current);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }

    const figure = document.createElement('figure');
    figure.contentEditable = 'false';
    figure.style.width = imageSize.includes('450')
      ? '450px'
      : imageSize.includes('Full')
      ? '100%'
      : '250px';
    figure.style.maxWidth = '100%';
    figure.style.borderBottom = '1px solid #e6e6e6';
    figure.style.paddingBottom = '16px';

    if (imageAlignment.includes('Center')) {
      figure.style.display = 'block';
      figure.style.textAlign = 'center';
      figure.style.float = 'none';
      figure.style.margin = '20px auto';
    } else if (imageAlignment.startsWith('Right')) {
      figure.style.display = 'block';
      figure.style.textAlign = 'right';
      figure.style.float = 'right';
      figure.style.margin = '5px 0 20px 20px';
    } else {
      figure.style.display = 'block';
      figure.style.textAlign = 'left';
      figure.style.float = 'left';
      figure.style.margin = '5px 20px 20px 0';
    }

    const img = document.createElement('img');
    img.src = cleanUrl;
    img.alt = imageCaption.trim() || 'Article image';
    img.style.width = '100%';
    img.style.height = 'auto';
    img.style.borderRadius = '8px';
    img.style.display = 'block';
    figure.appendChild(img);

    if (imageCaption.trim() || imageCredit.trim()) {
      const cap = document.createElement('figcaption');
      cap.style.display = 'flex';
      cap.style.justifyContent = 'space-between';
      cap.style.alignItems = 'flex-start';
      cap.style.fontSize = '14px';
      cap.style.color = '#767676';
      cap.style.marginTop = '8px';
      cap.style.fontFamily = 'serif';

      const capText = document.createElement('span');
      capText.innerText = imageCaption.trim();
      capText.style.textAlign = 'left';
      capText.style.fontStyle = 'italic';

      const creditText = document.createElement('span');
      const trimmedCredit = imageCredit.trim();
      creditText.innerText = trimmedCredit
        ? `(Photo: ${trimmedCredit.charAt(0).toUpperCase() + trimmedCredit.slice(1)})`
        : '';
      creditText.style.textAlign = 'right';
      creditText.style.fontSize = '12px';
      creditText.style.fontWeight = 'normal';
      creditText.style.color = '#a0a0a0';
      creditText.style.marginLeft = '16px';

      cap.appendChild(capText);
      cap.appendChild(creditText);
      figure.appendChild(cap);
    }

    const targetEditingFigure = isEditingImage
      ? editingFigureRef.current || selectedFigureRef.current
      : null;
    const oldImgSrc =
      targetEditingFigure?.querySelector('img')?.getAttribute('src') ||
      targetEditingFigure?.querySelector('img')?.src ||
      '';

    try {
      if (
        isEditingImage &&
        targetEditingFigure &&
        editorRef.current.contains(targetEditingFigure)
      ) {
        targetEditingFigure.replaceWith(figure);
        editingFigureRef.current = null;
        selectFigure(figure);
        window.setTimeout(() => computeFigureToolbarPosition(figure), 30);
      } else {
        const currentRange =
          selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
        if (currentRange && editorRef.current.contains(currentRange.startContainer)) {
          currentRange.deleteContents();
          currentRange.insertNode(figure);
          if (!figure.nextSibling) {
            const p = document.createElement('p');
            p.innerHTML = '<br>';
            figure.parentNode?.appendChild(p);
          }
          const finalRange = document.createRange();
          finalRange.setStartAfter(figure);
          if (selection) {
            selection.removeAllRanges();
            selection.addRange(finalRange);
          }
        } else {
          editorRef.current.appendChild(figure);
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          editorRef.current.appendChild(p);
        }
      }
    } catch {
      editorRef.current.appendChild(figure);
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      editorRef.current.appendChild(p);
    }

    const normalizedOldSrc = oldImgSrc ? resolveMediaUrl(oldImgSrc) : '';
    const normalizedCover = imageUrl.trim() ? resolveMediaUrl(imageUrl.trim()) : '';
    if (!hasSeparateManualCoverRef.current) {
      const firstImg = editorRef.current.querySelector('img');
      setImageUrl(
        firstImg ? firstImg.getAttribute('src') || firstImg.src : cleanUrl
      );
    } else if (
      !imageUrl.trim() ||
      (isEditingImage && normalizedOldSrc && normalizedCover === normalizedOldSrc)
    ) {
      setImageUrl(cleanUrl);
    }

    checkFormats();
    closeImageModal();
  } finally {
    setIsInsertingImage(false);
  }
};

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const newTag = tagInput.trim().replace(/,$/, '').toUpperCase();
      if (newTag && !tags.includes(newTag) && tags.length < 8) {
        setTags([...tags, newTag]);
        setTagInput('');
      }
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove));
  };

  const handleImageKeywordKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
      e.preventDefault();
      const newKw = imageKeywordInput.trim().replace(/,$/, '');
      if (newKw && !imageKeywords.includes(newKw) && imageKeywords.length < 4) {
        setImageKeywords([...imageKeywords, newKw]);
        setImageKeywordInput('');
      }
    }
  };

  const removeImageKeyword = (kwToRemove: string) => {
    setImageKeywords(imageKeywords.filter((kw) => kw !== kwToRemove));
  };

  const toggleSubCat = (subName: string) => {
    if (selectedSubCats.includes(subName)) {
      setSelectedSubCats(selectedSubCats.filter((item) => item !== subName));
    } else if (selectedSubCats.length < 5) {
      setSelectedSubCats([...selectedSubCats, subName]);
    } else {
      showToast('You can select at most 5 sub-categories.', 'error');
    }
  };

  const handleAutoGenerateSeo = () => {
    const cleanHtml = computeCleanEditorHtml();
    const plainBody = (
      editorRef.current?.innerText || cleanHtml.replace(/<[^>]+>/g, ' ')
    )
      .replace(/\s+/g, ' ')
      .trim();

    const baseSummary = subtitle.trim() || plainBody.slice(0, 350);
    setCardSummary(baseSummary);

    if (title.trim()) {
      const stopWords = new Set([
        'the',
        'and',
        'for',
        'with',
        'that',
        'this',
        'from',
        'into',
        'over',
        'amid',
        'what',
        'when',
        'where',
        'why',
        'how',
      ]);
      const words = title
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3 && !stopWords.has(w.toLowerCase()));
      setFocusKeyword(words.slice(0, 2).join(' ') || mainCategory);
    }

    const baseMeta =
      subtitle.trim() || cardSummary.trim() || plainBody || title.trim();
    setMetaDescription(baseMeta.slice(0, 158));
    showToast('SEO metadata generated from article');
  };

  const handleApproveAndPublish = async () => {
    if (isProcessing) return;

    const currentHtml = computeCleanEditorHtml();
    const plainText = (
      editorRef.current?.innerText || currentHtml.replace(/<[^>]+>/g, ' ')
    )
      .replace(/\s+/g, ' ')
      .trim();

    const effectiveCover = imageUrl.trim() || extractFirstImageSrc(currentHtml);

    if (!title.trim()) {
      showToast('Headline is required to publish.', 'error');
      return;
    }
    if (!plainText) {
      showToast('Article body cannot be empty.', 'error');
      return;
    }
    if (!effectiveCover) {
      showToast(
        'At least one cover or inline image is required before publishing.',
        'error'
      );
      return;
    }

    setIsProcessing('publish');
    try {
      const res = await fetch(
        `${API_BASE_URL}/posts/${encodeURIComponent(postId)}`,
        {
          method: 'PUT',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: title.trim(),
            subtitle: subtitle.trim(),
            content: currentHtml,
            mainCategory,
            selectedSubCats,
            tags,
            cardSummary: cardSummary.trim() || subtitle.trim(),
            focusKeyword: focusKeyword.trim(),
            metaDescription: metaDescription.trim(),
            readDuration: Math.max(1, Number(readDuration) || 5),
            keyword1: keyword1.trim(),
            keyword2: keyword2.trim(),
            imageUrl: effectiveCover,
            placement: placement || 'archive',
            newsletterBanner,
            targetEmails,
            status: 'published',
          }),
        }
      );

      if (res.status === 401) {
        clearAuthSession();
        router.replace('/login');
        return;
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.message || 'Failed to publish article.', 'error');
        return;
      }

      setPostStatus('published');
      if (data.slug) setPostSlug(data.slug);
      showToast(
        postStatus === 'published'
          ? 'Article updated and published.'
          : 'Article approved and published!'
      );
      router.push('/admin/dashboard?tab=publishedPosts');
    } catch {
      showToast('Network error while publishing article.', 'error');
    } finally {
      setIsProcessing(null);
    }
  };

  const handleRejectSubmit = async (e?: React.FormEvent) => {
    if (e?.preventDefault) e.preventDefault();
    if (isProcessing) return;

    setIsProcessing('reject');
    try {
      const currentHtml = computeCleanEditorHtml();
      const effectiveCover = imageUrl.trim() || extractFirstImageSrc(currentHtml);

      const res = await fetch(
        `${API_BASE_URL}/posts/${encodeURIComponent(postId)}`,
        {
          method: 'PUT',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: title.trim() || 'Untitled Submission',
            subtitle: subtitle.trim(),
            content: currentHtml,
            mainCategory,
            selectedSubCats,
            tags,
            cardSummary: cardSummary.trim() || subtitle.trim(),
            focusKeyword: focusKeyword.trim(),
            metaDescription: metaDescription.trim(),
            readDuration: Math.max(1, Number(readDuration) || 5),
            keyword1: keyword1.trim(),
            keyword2: keyword2.trim(),
            imageUrl: effectiveCover,
            placement: 'archive',
            newsletterBanner,
            targetEmails,
            status: 'rejected',
            rejectionReason: rejectionReason.trim() || null,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.message || 'Failed to reject submission.', 'error');
        return;
      }

      showToast(
        postStatus === 'published'
          ? 'Article rejected and moved to writer dashboard.'
          : 'Article rejected and returned to queue.'
      );
      setRejectModalOpen(false);
      router.push(
        postStatus === 'published'
          ? '/admin/dashboard?tab=publishedPosts'
          : '/admin/dashboard?tab=overview'
      );
    } catch {
      showToast('Network error while rejecting submission.', 'error');
    } finally {
      setIsProcessing(null);
    }
  };

  // Unified list of all BBC categories & subcategories, hiding the currently selected Main Category
  const availableSubCatOptions = useMemo(
    () =>
      BBC_ALL_CATEGORY_OPTIONS.filter(
        (cat) => cat.toLowerCase() !== mainCategory.toLowerCase()
      ),
    [mainCategory]
  );

  if (!authChecked || loadingPost || !user) {
    return <SkeletonPage />;
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white border border-gray-200 rounded-xl p-8 max-w-md w-full shadow-sm space-y-4">
          <div className="text-xs font-bold uppercase tracking-widest text-[#e3120b]">
            Review Desk Error
          </div>
          <h1 className="font-serif font-bold text-2xl text-[#131a26]">
            Unable to Open Submission
          </h1>
          <p className="text-sm text-gray-600">{loadError}</p>
          <Link
            href="/admin/dashboard?tab=overview"
            className="inline-block px-5 py-2.5 bg-[#131a26] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
          >
            ← Back to Admin Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const resolvedCover = resolveMediaUrl(imageUrl);
  const previewInlineImgs = extractAllImageSrcs(previewContent).map((src) =>
    resolveMediaUrl(src)
  );
  const showSeparatePreviewHero = Boolean(
    resolvedCover && !previewInlineImgs.includes(resolvedCover)
  );
  const backTarget =
    postStatus === 'published'
      ? '/admin/dashboard?tab=publishedPosts'
      : '/admin/dashboard?tab=overview';

  return (
    <>
      <div
        className={`min-h-screen flex flex-col bg-[#f8f9fa] font-sans ${
          isPreview ? 'hidden' : ''
        }`}
      >
        {/* Top Dark Studio Bar (Matches Economist Clone Editor Header) */}
        <header className="w-full bg-[#131a26] text-white flex items-center justify-between px-4 md:px-6 py-3 sticky top-0 z-[100] shadow-sm gap-3">
          <div className="flex items-center gap-3 md:gap-4 overflow-x-auto custom-scrollbar-hide min-w-0">
            <button
              type="button"
              onClick={() => router.push(backTarget)}
              className="flex items-center gap-2 text-xs font-bold text-gray-300 hover:text-white uppercase tracking-wider flex-shrink-0 cursor-pointer"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span className="hidden sm:inline">Back to Admin</span>
            </button>

            <div className="h-4 w-px bg-gray-600 hidden sm:block shrink-0" />

            <span
              className={`hidden sm:inline-flex text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-sm flex-shrink-0 ${
                postStatus === 'published'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : postStatus === 'rejected'
                  ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {postStatus === 'published'
                ? 'Live Published'
                : postStatus === 'rejected'
                ? 'Rejected'
                : 'Pending Review'}
            </span>

            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-300 truncate hidden md:block">
              {title.trim()
                ? `${postStatus === 'published' ? 'EDITING' : 'REVIEWING'}: ${
                    title.trim().length > 48
                      ? `${title.trim().substring(0, 48)}...`
                      : title.trim()
                  }`
                : 'EDITORIAL DESK'}
              {' · '}
              <span className="text-gray-400 font-normal normal-case">
                by {authorInfo.name}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2 md:gap-2.5 flex-shrink-0">
            {postStatus === 'published' && postSlug && (
              <Link
                href={`/news/articles/${encodeURIComponent(postSlug)}`}
                target="_blank"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-gray-200 hover:text-white uppercase tracking-wider px-3 py-2 bg-[#1f2937] hover:bg-[#2a3441] border border-gray-700 rounded transition-colors"
              >
                View Live ↗
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                const cleanHtml = computeCleanEditorHtml();
                if (!hasSeparateManualCoverRef.current && !imageUrl.trim()) {
                  setImageUrl(extractFirstImageSrc(cleanHtml));
                }
                setPreviewContent(cleanHtml);
                selectFigure(null);
                setSlashMenuOpen(false);
                setIsPreview(true);
              }}
              className="flex items-center gap-2 text-xs font-bold text-gray-200 hover:text-white uppercase tracking-wider px-3 md:px-4 py-2 bg-[#1f2937] hover:bg-[#2a3441] border border-gray-700 rounded transition-colors cursor-pointer"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span className="hidden sm:inline">Preview</span>
            </button>

            <button
              type="button"
              disabled={isProcessing !== null}
              onClick={() => {
                setRejectionReason('');
                setRejectModalOpen(true);
              }}
              className="text-xs font-bold text-[#fca5a5] hover:text-white uppercase tracking-wider px-3 md:px-4 py-2 bg-[#1f2937] hover:bg-red-950/70 border border-red-900/60 rounded transition-colors disabled:opacity-60 cursor-pointer"
            >
              Reject
            </button>

            <button
              type="button"
              disabled={isProcessing !== null}
              onClick={handleApproveAndPublish}
              className="bg-[#e8561a] hover:bg-[#cf4812] text-white font-bold text-xs px-3.5 md:px-5 py-2 rounded transition-colors flex items-center gap-2 uppercase tracking-wider shadow-sm disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isProcessing === 'publish' ? (
                <Spinner className="w-3.5 h-3.5" />
              ) : (
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              <span className="sm:hidden">Publish</span>
              <span className="hidden sm:inline">
                {postStatus === 'published'
                  ? 'Update & Publish'
                  : 'Approve & Publish'}
              </span>
            </button>
          </div>
        </header>

        {/* Rejection Note Banner if previously rejected */}
        {postStatus === 'rejected' && rejectionReason && (
          <div className="px-4 sm:px-6 py-3 text-xs bg-amber-50 border-b border-amber-200 text-amber-950">
            <div className="max-w-[1380px] mx-auto">
              <span className="font-bold uppercase tracking-wider text-[10px] text-[#e3120b] block mb-0.5">
                Previous Rejection Note
              </span>
              <p className="leading-relaxed">{rejectionReason}</p>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 max-w-md px-5 py-3 rounded-lg shadow-xl font-bold text-[13px] z-[999] flex items-center gap-3 ${
              toast.type === 'error'
                ? 'bg-[#b91c1c] text-white'
                : 'bg-[#0f0f0f] text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#4ade80"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#fecaca"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Main Studio Workspace (Identical Layout to Economist Clone /writer/new-post) */}
        <div
          className={`flex-1 max-w-[1380px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-7 flex flex-col lg:flex-row items-start gap-4 ${
            !isSidebarVisible ? 'justify-center' : ''
          }`}
        >
          {/* Left Column: Editor Card + Floating Sidebar Toggle */}
          <div
            className={`flex-1 w-full min-w-0 flex items-start gap-2.5 ${
              !isSidebarVisible ? 'max-w-[920px]' : ''
            }`}
          >
            {/* White Editor Card */}
            <div className="flex-1 min-w-0 bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col min-h-[700px] relative">
              {/* Pill Formatting Toolbar Inside White Card */}
              <div className="sticky top-[70px] z-[40] mx-3 sm:mx-6 mt-5 px-2.5 py-1.5 flex flex-wrap sm:flex-nowrap items-center gap-0.5 sm:gap-1 sm:overflow-x-auto custom-scrollbar-hide bg-[#f8f9fa]/95 backdrop-blur-sm border border-gray-200 rounded-xl shadow-xs">
                <button
                  type="button"
                  onClick={() => execCommand('undo')}
                  title="Undo"
                  className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-200/60 rounded transition-colors cursor-pointer shrink-0"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 7v6h6" />
                    <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => execCommand('redo')}
                  title="Redo"
                  className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-200/60 rounded transition-colors cursor-pointer shrink-0"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 7v6h-6" />
                    <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 3.7" />
                  </svg>
                </button>

                <div className="w-px h-5 bg-gray-200 mx-1.5 shrink-0" />

                <button
                  type="button"
                  onClick={() => execCommand('bold')}
                  title="Bold"
                  className={`p-1.5 font-serif text-[17px] font-bold rounded w-8 text-center transition-colors cursor-pointer shrink-0 ${
                    activeFormats.bold
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-700 hover:bg-gray-200/50'
                  }`}
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={() => execCommand('italic')}
                  title="Italic"
                  className={`p-1.5 font-serif text-[17px] italic rounded w-8 text-center transition-colors cursor-pointer shrink-0 ${
                    activeFormats.italic
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-700 hover:bg-gray-200/50'
                  }`}
                >
                  I
                </button>
                <button
                  type="button"
                  onClick={() => execCommand('underline')}
                  title="Underline"
                  className={`p-1.5 font-serif text-[17px] underline rounded w-8 text-center transition-colors cursor-pointer shrink-0 ${
                    activeFormats.underline
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-700 hover:bg-gray-200/50'
                  }`}
                >
                  U
                </button>

                <div className="w-px h-5 bg-gray-200 mx-1.5 shrink-0" />

                <button
                  type="button"
                  onClick={handleIncreaseFontSize}
                  title="Increase Font Size / Drop Cap"
                  className="p-1.5 text-gray-700 hover:bg-gray-200/50 rounded flex items-start cursor-pointer shrink-0"
                >
                  <span className="font-serif text-[17px] leading-none font-medium">
                    A
                  </span>
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="#3b82f6"
                    className="ml-0.5 mt-0.5"
                  >
                    <polygon points="12 6 20 18 4 18" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={handleDecreaseFontSize}
                  title="Decrease Font Size"
                  className="p-1.5 text-gray-700 hover:bg-gray-200/50 rounded flex items-start cursor-pointer shrink-0"
                >
                  <span className="font-serif text-[15px] leading-none mt-[2px]">
                    A
                  </span>
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="#3b82f6"
                    className="ml-0.5 mt-0.5"
                  >
                    <polygon points="12 18 20 6 4 6" />
                  </svg>
                </button>

                <div className="w-px h-5 bg-gray-200 mx-1.5 shrink-0" />

                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    saveRangeNow();
                  }}
                  onClick={handleOpenLinkModal}
                  title="Insert Link"
                  className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-200/50 rounded transition-colors cursor-pointer shrink-0"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => execCommand('insertUnorderedList')}
                  title="Bullet List"
                  className={`p-2 rounded transition-colors cursor-pointer shrink-0 ${
                    activeFormats.ul
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200/50'
                  }`}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <line x1="3" y1="6" x2="3.01" y2="6" />
                    <line x1="3" y1="12" x2="3.01" y2="12" />
                    <line x1="3" y1="18" x2="3.01" y2="18" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => execCommand('insertOrderedList')}
                  title="Numbered List"
                  className={`p-2 rounded transition-colors cursor-pointer shrink-0 ${
                    activeFormats.ol
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200/50'
                  }`}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="10" y1="6" x2="21" y2="6" />
                    <line x1="10" y1="12" x2="21" y2="12" />
                    <line x1="10" y1="18" x2="21" y2="18" />
                    <path d="M4 6h1v4" />
                    <path d="M4 10h2" />
                    <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    execCommand(
                      'formatBlock',
                      activeFormats.blockquote ? 'P' : 'BLOCKQUOTE'
                    )
                  }
                  title="Pull Quote"
                  className={`p-2 rounded transition-colors cursor-pointer shrink-0 ${
                    activeFormats.blockquote
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200/50'
                  }`}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z" />
                    <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    execCommand('formatBlock', activeFormats.pre ? 'P' : 'PRE')
                  }
                  title="Code / Monospace Block"
                  className={`p-2 rounded transition-colors cursor-pointer shrink-0 ${
                    activeFormats.pre
                      ? 'bg-gray-200 text-gray-900'
                      : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200/50'
                  }`}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="16 18 22 12 16 6" />
                    <polyline points="8 6 2 12 8 18" />
                  </svg>
                </button>

                <div className="w-px h-5 bg-gray-200 mx-1.5 shrink-0" />

                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    saveRangeNow();
                  }}
                  onClick={() => {
                    setIsImageModalOpen(true);
                    setIsEditingImage(false);
                    setIsInsertingImage(false);
                    setModalImageUrl('');
                    setImageFileName('');
                    setImageCaption('');
                    setImageCredit('');
                    setImageKeywords([]);
                    setImageKeywordInput('');
                    setUploadedCloudSuccessMsg('');
                    setImageSize('Full-Width (100%)');
                    setImageAlignment('Center (No Wrap)');
                  }}
                  className="bg-[#fff4ed] hover:bg-[#ffe7d6] text-[#d9581a] font-bold text-[11px] uppercase tracking-widest px-3 py-1.5 rounded-lg flex items-center gap-1.5 ml-1 whitespace-nowrap transition-colors cursor-pointer shrink-0"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <span>Insert Image</span>
                </button>
              </div>

              {/* Editor Writing Surface */}
              <div className="flex-1 px-5 sm:px-10 pt-8 pb-10 flex flex-col relative">
                <textarea
                  ref={titleRef}
                  placeholder="Article Headline..."
                  rows={1}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  className="w-full text-3xl sm:text-4xl font-serif font-bold text-[#131a26] placeholder:text-gray-300 border-none outline-none focus:ring-0 mb-4 bg-transparent resize-none overflow-hidden"
                />

                <textarea
                  ref={subtitleRef}
                  placeholder="Add Subheading / Deck..."
                  rows={2}
                  value={subtitle}
                  onChange={(e) => {
                    setSubtitle(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  className="w-full text-lg sm:text-xl font-serif italic placeholder:italic text-gray-700 placeholder:text-gray-300 border-none outline-none focus:ring-0 mb-6 resize-none bg-transparent overflow-hidden"
                />

                {/* Floating Image Edit Toolbar */}
                {hasSelectedFigure && (
                  <div
                    ref={imageToolbarRef}
                    data-image-toolbar="true"
                    className="fixed z-[200] max-w-[calc(100vw-16px)] bg-[#1a1b26] text-white rounded-xl shadow-xl flex flex-wrap sm:flex-nowrap items-center justify-center px-3 sm:px-5 py-2.5 gap-2.5 sm:gap-5 border border-gray-700/60"
                    style={{
                      top: `${figurePosition.top}px`,
                      left: `${figurePosition.left}px`,
                      transform: figurePosition.transform,
                    }}
                  >
                    <div className="flex items-center gap-2 sm:gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                        Size
                      </span>
                      {(['S', 'M', 'FULL'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={(e) =>
                            handleImageAction(
                              sz === 'S'
                                ? 'SIZE_S'
                                : sz === 'M'
                                ? 'SIZE_M'
                                : 'SIZE_FULL',
                              e
                            )
                          }
                          className={`text-xs sm:text-sm font-bold cursor-pointer px-1.5 py-0.5 rounded transition-colors ${
                            selectedSizeKey === sz
                              ? 'bg-white/15 text-white'
                              : 'text-gray-300 hover:text-white'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>

                    <div className="w-px h-5 bg-gray-600" />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        title="Align Left (Wrap Text)"
                        onClick={(e) => handleImageAction('ALIGN_LEFT', e)}
                        className={`p-1 rounded cursor-pointer transition-colors ${
                          selectedAlignKey === 'LEFT'
                            ? 'bg-white/15 text-white'
                            : 'text-gray-300 hover:text-white'
                        }`}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <line x1="3" y1="6" x2="21" y2="6" />
                          <line x1="3" y1="12" x2="15" y2="12" />
                          <line x1="3" y1="18" x2="21" y2="18" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        title="Align Center"
                        onClick={(e) => handleImageAction('ALIGN_CENTER', e)}
                        className={`p-1 rounded cursor-pointer transition-colors ${
                          selectedAlignKey === 'CENTER'
                            ? 'bg-white/15 text-white'
                            : 'text-gray-300 hover:text-white'
                        }`}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <line x1="3" y1="6" x2="21" y2="6" />
                          <line x1="6" y1="12" x2="18" y2="12" />
                          <line x1="3" y1="18" x2="21" y2="18" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        title="Align Right (Wrap Text)"
                        onClick={(e) => handleImageAction('ALIGN_RIGHT', e)}
                        className={`p-1 rounded cursor-pointer transition-colors ${
                          selectedAlignKey === 'RIGHT'
                            ? 'bg-white/15 text-white'
                            : 'text-gray-300 hover:text-white'
                        }`}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <line x1="3" y1="6" x2="21" y2="6" />
                          <line x1="9" y1="12" x2="21" y2="12" />
                          <line x1="3" y1="18" x2="21" y2="18" />
                        </svg>
                      </button>
                    </div>

                    <div className="w-px h-5 bg-gray-600" />

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Move Up"
                        onClick={(e) => handleImageAction('MOVE_UP', e)}
                        className="p-1 text-gray-300 hover:text-white cursor-pointer"
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <polyline points="18 15 12 9 6 15" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        title="Move Down"
                        onClick={(e) => handleImageAction('MOVE_DOWN', e)}
                        className="p-1 text-gray-300 hover:text-white cursor-pointer"
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    </div>

                    <div className="w-px h-5 bg-gray-600" />

                    <button
                      type="button"
                      title="Edit Image"
                      onClick={(e) => handleImageAction('EDIT', e)}
                      className="p-1 text-gray-300 hover:text-white cursor-pointer"
                    >
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      title="Delete Image"
                      onClick={(e) => handleImageAction('DELETE', e)}
                      className="p-1 text-[#fca5a5] hover:text-red-400 cursor-pointer"
                    >
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                )}

                {/* ContentEditable Body + Slash Command Menu */}
                <div className="relative flex-1">
                  {isEditorEmpty && (
                    <div className="absolute left-0 top-1 text-gray-300 pointer-events-none text-lg select-none">
                      Start writing or type / for plugins
                    </div>
                  )}

                  {slashMenuOpen && filteredSlashPlugins.length > 0 && (
                    <div
                      className="absolute z-[160] w-[260px] bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 overflow-hidden"
                      style={{
                        top: `${slashCoords.top}px`,
                        left: `${slashCoords.left}px`,
                      }}
                    >
                      <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-1">
                        Insert Plugin Block
                      </div>
                      {filteredSlashPlugins.map((plugin, idx) => (
                        <button
                          key={plugin.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            executeSlashPlugin(plugin.id);
                          }}
                          className={`w-full px-3 py-2 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                            idx === slashIndex
                              ? 'bg-[#f0f5ff] text-[#1a65d6]'
                              : 'hover:bg-gray-50 text-gray-800'
                          }`}
                        >
                          <span className="w-7 h-7 rounded bg-gray-100 text-gray-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                            {plugin.badge}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">
                              {plugin.label}
                            </div>
                            <div className="text-[11px] text-gray-400 truncate">
                              {plugin.description}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  <div
                    id="bbc-editor-canvas"
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onClick={handleEditorClick}
                    onKeyDown={handleEditorKeyDown}
                    onKeyUp={() => {
                      checkFormats();
                      detectSlashCommand();
                    }}
                    onMouseUp={checkFormats}
                    onFocus={checkFormats}
                    onInput={() => {
                      checkFormats();
                      detectSlashCommand();
                    }}
                    className="bbc-article-content w-full min-h-[430px] text-[18px] leading-[1.7] font-serif text-gray-800 pt-1 pb-6 focus:ring-0 outline-none bg-transparent transition-colors break-words whitespace-pre-wrap [&_a]:text-[#e3120b] [&_a]:underline [&_a]:font-bold [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:ml-6 [&_ol]:ml-6 [&_li]:mb-1.5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#e3120b] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-4 [&_blockquote]:text-gray-600 [&_blockquote]:bg-gray-50 [&_blockquote]:py-3 [&_blockquote]:pr-4 [&_blockquote]:flow-root [&_pre]:bg-gray-100 [&_pre]:p-4 [&_pre]:rounded [&_pre]:my-4 [&_pre]:whitespace-pre-wrap [&_pre]:flow-root"
                  />
                </div>

                {tags.length > 0 && (
                  <div className="mt-8 mb-2 border-t border-gray-200 pt-6 flex flex-wrap items-center gap-2">
                    <span className="text-[12px] font-bold text-gray-400 uppercase tracking-widest mr-2">
                      TAGS:
                    </span>
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[12px] font-bold text-[#1a65d6] bg-[#f0f5ff] px-3 py-1.5 rounded uppercase tracking-wider"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar Toggle Button Beside Editor Card */}
            <button
              type="button"
              onClick={() => setIsSidebarVisible((v) => !v)}
              title="Toggle Article Settings"
              className="hidden lg:flex sticky top-[84px] shrink-0 p-1.5 bg-white text-gray-500 hover:text-gray-900 hover:bg-gray-50 border border-gray-200 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              {isSidebarVisible ? (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <line x1="15" x2="15" y1="3" y2="21" />
                  <path d="m8 9 3 3-3 3" />
                </svg>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <line x1="15" x2="15" y1="3" y2="21" />
                </svg>
              )}
            </button>
          </div>

          {/* Mobile Article Settings Toggle */}
          <button
            type="button"
            onClick={() => setIsSidebarVisible((v) => !v)}
            className="lg:hidden w-full py-2.5 px-4 bg-white border border-gray-200 rounded-xl text-xs font-bold uppercase tracking-widest text-[#131a26] flex items-center justify-between shadow-xs cursor-pointer"
          >
            <span>Article Settings</span>
            <span>{isSidebarVisible ? 'Hide ▲' : 'Show ▼'}</span>
          </button>

          {/* Right Column: Article Settings Sidebar (Economist Clone Studio Panel) */}
          {isSidebarVisible && (
            <aside className="w-full lg:w-[345px] shrink-0 bg-white flex flex-col border border-gray-200 rounded-xl shadow-sm lg:sticky lg:top-[80px] lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto custom-scrollbar">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2.5">
                <svg
                  className="text-gray-400"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <h3 className="font-bold text-xs uppercase tracking-widest text-[#131a26]">
                  Article Settings
                </h3>
              </div>

              <div className="p-5 flex-1">
                {/* Tabs */}
                <div className="flex w-full bg-gray-100/80 rounded-lg border border-gray-200/80 p-1 mb-6">
                  <button
                    type="button"
                    onClick={() => setActiveTab('DETAILS')}
                    className={`flex-1 py-1.5 text-[11px] font-bold uppercase tracking-widest rounded-md transition-all cursor-pointer ${
                      activeTab === 'DETAILS'
                        ? 'bg-white shadow-xs text-[#131a26]'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('SEO')}
                    className={`flex-1 py-1.5 text-[11px] font-bold uppercase tracking-widest rounded-md transition-all cursor-pointer ${
                      activeTab === 'SEO'
                        ? 'bg-white shadow-xs text-[#131a26]'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    SEO
                  </button>
                </div>

                {activeTab === 'DETAILS' ? (
                  <div className="space-y-6">
                    {/* Select Category (Main) */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        Select Category (Main)
                      </label>
                      <div className="relative">
                        <select
                          aria-label="Select Category (Main)"
                          value={mainCategory}
                          onChange={(e) => setMainCategory(e.target.value)}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-800 bg-white focus:outline-none focus:border-[#1a65d6] appearance-none cursor-pointer pr-9"
                        >
                          {BBC_ALL_CATEGORY_OPTIONS.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <svg
                          className="w-4 h-4 text-gray-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>

                    {/* Select Sub-Categories (Optional, Max 5) */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        Select Sub-Categories (Optional, Max 5)
                      </label>
                      <div className="border border-gray-300 rounded-lg overflow-hidden">
                        <div className="max-h-[240px] overflow-y-auto p-3 bg-white custom-scrollbar">
                          <div className="grid grid-cols-2 gap-y-2.5 gap-x-2">
                            {availableSubCatOptions.map((sub) => (
                              <label
                                key={sub}
                                className="flex items-center gap-2 cursor-pointer group min-w-0"
                                title={sub}
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedSubCats.includes(sub)}
                                  onChange={() => toggleSubCat(sub)}
                                  disabled={
                                    !selectedSubCats.includes(sub) &&
                                    selectedSubCats.length >= 5
                                  }
                                  className="w-4 h-4 text-[#1a65d6] border-gray-300 rounded focus:ring-0 cursor-pointer disabled:opacity-50 shrink-0"
                                />
                                <span
                                  className={`text-[13px] truncate ${
                                    selectedSubCats.includes(sub)
                                      ? 'text-gray-900 font-semibold'
                                      : 'text-gray-600 group-hover:text-gray-900'
                                  }`}
                                >
                                  {sub}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-2">
                        Selected: {selectedSubCats.length} / 5
                      </p>
                    </div>

                    {/* Tags */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        Tags
                      </label>
                      <div className="border border-gray-300 rounded-lg px-2.5 py-2 focus-within:border-[#1a65d6] bg-white flex flex-wrap gap-1.5 mb-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            onClick={() => removeTag(tag)}
                            className="bg-blue-50 text-blue-700 text-xs font-bold px-2 py-1 rounded cursor-pointer hover:bg-blue-100 transition-colors flex items-center gap-1"
                          >
                            {tag}
                            <svg
                              width="11"
                              height="11"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                            >
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </span>
                        ))}
                        <input
                          type="text"
                          aria-label="Article tags"
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={handleTagKeyDown}
                          placeholder={
                            tags.length === 0 ? 'Add more tags...' : ''
                          }
                          className="flex-1 min-w-[120px] text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none bg-transparent py-0.5 px-1"
                          disabled={tags.length >= 8}
                        />
                      </div>
                      <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest leading-relaxed">
                        Press enter or comma to add • Click tag to remove •{' '}
                        {tags.length} tags (max 8)
                      </p>
                    </div>

                    {/* Keywords (2 Max) */}
                    <div>
                      <label className="block text-[10.5px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                        KEYWORDS (2 MAX)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={keyword1}
                          onChange={(e) => setKeyword1(e.target.value)}
                          placeholder="1st Keyword (Red)"
                          className="w-full h-9 px-2.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
                        />
                        <input
                          type="text"
                          value={keyword2}
                          onChange={(e) => setKeyword2(e.target.value)}
                          placeholder="2nd Keyword (Blue)"
                          className="w-full h-9 px-2.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
                        />
                      </div>
                      <p className="text-[9.5px] font-mono uppercase tracking-wider text-slate-400 mt-1.5">
                        1ST KEYWORD SHOWS RED • 2ND SHOWS BLUE
                      </p>
                    </div>

                    {/* Read Duration */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        Read Duration
                      </label>
                      <input
                        type="number"
                        aria-label="Read Duration"
                        min={1}
                        max={60}
                        value={readDuration}
                        onChange={(e) => setReadDuration(e.target.value)}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-bold text-gray-800 focus:outline-none focus:border-[#1a65d6]"
                      />
                    </div>

                    {/* Homepage Placement (Under Read Duration) */}
                    <div
                      data-testid="homepage-placement-card"
                      className="border border-slate-300 rounded-xl bg-white p-4 space-y-2.5"
                    >
                      <label className="block text-[10px] font-bold text-[#c2410c] uppercase tracking-widest">
                        Homepage Placement
                      </label>
                      <div className="relative">
                        <select
                          aria-label="Homepage Placement"
                          value={placement}
                          onChange={(e) => setPlacement(e.target.value)}
                          className="w-full border border-amber-300 rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-900 bg-[#fffef7] focus:outline-none focus:border-amber-500 appearance-none cursor-pointer pr-9"
                        >
                          {BBC_PLACEMENTS.map((p) => (
                            <option key={p.key} value={p.key}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                        <svg
                          className="w-4 h-4 text-gray-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                      <p className="font-mono text-[11px] text-gray-500 leading-relaxed">
                        Select where this story will be curated on the homepage layout. Any list slots will automatically push the newest article to rank #1 and shift older items down.
                      </p>
                    </div>

                    {/* Newsletter Banner */}
                    <div data-testid="newsletter-banner-section">
                      <label className="block text-[10px] font-bold text-[#c2410c] uppercase tracking-widest mb-2">
                        Newsletter Banner
                      </label>
                      <div className="relative">
                        <select
                          aria-label="Newsletter Banner"
                          value={newsletterBanner}
                          onChange={(e) => setNewsletterBanner(e.target.value)}
                          className="w-full border border-amber-300 rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-900 bg-[#fefce8] focus:outline-none focus:border-amber-500 appearance-none cursor-pointer pr-9"
                        >
                          <option value="auto">
                            Auto — Middle of article (default)
                          </option>
                          <option value="top">
                            Top — Above article body
                          </option>
                          <option value="bottom">
                            Bottom — End of article
                          </option>
                          <option value="disabled">
                            Disabled — No signup banner
                          </option>
                        </select>
                        <svg
                          className="w-4 h-4 text-gray-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                      <p className="font-mono text-[11px] text-gray-500 leading-relaxed mt-2">
                        Where the &quot;BBC News Briefing&quot; signup banner appears inside this article.
                      </p>
                    </div>

                    {/* Targeted Email Distribution */}
                    <div
                      data-testid="targeted-email-card"
                      className="rounded-xl border border-blue-200/90 bg-[#f4f8ff] p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2">
                        <svg
                          className="w-3.5 h-3.5 text-[#1d4ed8] shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="20" height="16" x="2" y="4" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                        <span className="font-mono text-[11px] font-bold text-[#1e3a8a] uppercase tracking-wider">
                          Targeted Email Distribution
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-gray-600 leading-relaxed">
                        Add specific VIP, partner, or client emails to receive this story upon publication.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setRecipientError('');
                          setIsMailBoxOpen(true);
                        }}
                        className="w-full rounded-xl border border-blue-200 bg-white hover:bg-blue-50/70 px-4 py-2.5 flex items-center justify-center gap-2 transition-colors shadow-2xs cursor-pointer"
                      >
                        <svg
                          className="w-4 h-4 text-[#1d4ed8] shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="20" height="16" x="2" y="4" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                        <span className="font-mono text-xs font-bold text-[#1d4ed8]">
                          Mail Box
                        </span>
                        <span className="font-mono text-xs text-gray-400">
                          (
                          {targetEmails.length === 0
                            ? 'Add Recipients'
                            : `${targetEmails.length} ${
                                targetEmails.length === 1
                                  ? 'Recipient'
                                  : 'Recipients'
                              }`}
                          )
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* SEO Tab */
                  <div className="space-y-6">
                    <div>
                      <button
                        type="button"
                        onClick={handleAutoGenerateSeo}
                        className="w-full bg-[#e3120b] hover:bg-[#b80f09] text-white font-bold text-xs uppercase tracking-widest py-3 rounded-lg flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                        </svg>
                        <span>Auto-Generate SEO</span>
                      </button>
                      <p className="text-[10px] text-gray-500 font-mono mt-3 leading-relaxed">
                        Keyword &amp; meta description fill in automatically
                        from the title and content. Edit any field to override.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        Card Summary (SEO Lead)
                      </label>
                      <textarea
                        rows={3}
                        value={cardSummary}
                        onChange={(e) => setCardSummary(e.target.value)}
                        placeholder="Concise 1-2 sentence preview details."
                        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#1a65d6] resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        Focus Keyword
                      </label>
                      <input
                        type="text"
                        value={focusKeyword}
                        onChange={(e) => setFocusKeyword(e.target.value)}
                        placeholder="e.g. Global Trade"
                        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#1a65d6]"
                      />
                      {focusKeyword && (
                        <div className="mt-2 space-y-1">
                          <div
                            className={`flex items-center gap-1.5 text-[10px] font-bold ${
                              title
                                .toLowerCase()
                                .includes(focusKeyword.toLowerCase())
                                ? 'text-green-600'
                                : 'text-gray-400'
                            }`}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                            >
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                            The title includes the focus keyword.
                          </div>
                          <div
                            className={`flex items-center gap-1.5 text-[10px] font-bold ${
                              metaDescription
                                .toLowerCase()
                                .includes(focusKeyword.toLowerCase())
                                ? 'text-green-600'
                                : 'text-gray-400'
                            }`}
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                            >
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                            The meta description includes the focus keyword.
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                          Meta Description
                        </label>
                        <span
                          className={`text-[10px] font-bold ${
                            metaDescription.length > 160
                              ? 'text-[#e3120b]'
                              : 'text-gray-400'
                          }`}
                        >
                          {metaDescription.length}/160
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        value={metaDescription}
                        onChange={(e) => setMetaDescription(e.target.value)}
                        placeholder="Discover why... — the sentence shown under the title in Google."
                        className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#1a65d6] resize-none"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        Preview in Search Results
                      </label>
                      <div className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm mt-2">
                        <div className="flex items-center gap-2.5 mb-1.5">
                          <span className="inline-flex items-center gap-[2px] shrink-0">
                            <span className="w-4 h-4 bg-[#18256d] text-white font-bold text-[9px] flex items-center justify-center">
                              W
                            </span>
                            <span className="w-4 h-4 bg-[#18256d] text-white font-bold text-[9px] flex items-center justify-center">
                              S
                            </span>
                            <span className="w-4 h-4 bg-[#18256d] text-white font-bold text-[9px] flex items-center justify-center">
                              N
                            </span>
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs text-[#202124] font-semibold leading-tight">
                              Washington States News
                            </span>
                            <span className="text-[11px] text-[#4d5156] leading-tight truncate">
                              www.washingtonstatesnews.com › news › articles ›{' '}
                              {postSlug || slugPreview(title)}
                            </span>
                          </div>
                        </div>
                        <div className="text-[16px] text-[#1a0dab] font-medium hover:underline cursor-pointer mb-1 truncate">
                          {title.trim() || 'Your Article Title — BBC News'}
                        </div>
                        <div className="text-[13px] text-[#4d5156] leading-snug line-clamp-2">
                          {metaDescription.trim() ||
                            cardSummary.trim() ||
                            subtitle.trim() ||
                            'Add a meta description to control the snippet shown in search results.'}
                        </div>
                      </div>
                      <p className="text-[10px] text-gray-400 font-mono mt-3 leading-relaxed">
                        This is how the article can appear on Google. Meta
                        description drives the snippet under the link.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* Preview Mode View (Economist Clone Dark Preview Bar + Live BBC Layout) */}
      {isPreview && (
        <div className="min-h-screen flex flex-col bg-white pb-16">
          <div className="w-full bg-[#131a26] text-white flex items-center justify-between px-4 md:px-6 py-3 sticky top-0 z-[100]">
            <div className="flex items-center gap-4">
              <span className="bg-[#e3120b] text-white font-bold text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-sm">
                ADMIN PREVIEW MODE
              </span>
              <span className="hidden sm:inline text-gray-300 text-sm">
                Inspect final BBC layout before approving &amp; publishing.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isProcessing !== null}
                onClick={handleApproveAndPublish}
                className="bg-[#e8561a] hover:bg-[#cf4812] text-white font-bold text-xs px-4 py-2 rounded uppercase tracking-wider transition-colors cursor-pointer"
              >
                {postStatus === 'published'
                  ? 'Update & Publish'
                  : 'Approve & Publish'}
              </button>
              <button
                type="button"
                onClick={() => setIsPreview(false)}
                className="text-white hover:text-gray-300 flex items-center gap-2 text-xs md:text-sm font-bold border border-gray-700 px-4 py-2 rounded transition-colors cursor-pointer"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                EXIT PREVIEW
              </button>
            </div>
          </div>

          <article className="max-w-[1000px] mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-8">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider mb-3">
              <span className="text-[#bb1919]">{mainCategory}</span>
            </div>

            <h1 className="font-serif font-bold text-3xl sm:text-4xl md:text-[42px] leading-[1.18] text-neutral-900 mb-3">
              {title.trim() || 'Headline preview'}
            </h1>

            {subtitle.trim() && (
              <p className="font-serif text-lg sm:text-xl text-neutral-600 leading-relaxed mb-4">
                {subtitle}
              </p>
            )}

            <AuthorProfile
              authorId={authorInfo.id}
              authorName={authorInfo.name}
              authorBio={authorInfo.bio}
              authorPhoto={resolveMediaUrl(authorInfo.photo)}
              authorLinkedin={authorInfo.linkedin}
              publishDate="Editorial Preview"
              readTime={`${readDuration || '5'} min read`}
              disableLinks={true}
              forceShowSave={true}
              article={{
                slug: postSlug || slugPreview(title),
                title: title.trim() || 'Preview',
                image: resolvedCover,
                imageUrl: resolvedCover,
                category: mainCategory,
                date: 'Editorial Preview',
                author: authorInfo.name,
              }}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mt-6">
              <div className="lg:col-span-8 min-w-0">
                {showSeparatePreviewHero && (
                  <div className="mb-6">
                    <div className="relative aspect-[16/9.5] w-full overflow-hidden bg-neutral-100 rounded-xs">
                      <img
                        src={resolvedCover}
                        alt={title || 'Cover preview'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}

                <div
                  className="bbc-article-content flow-root font-serif text-[17.5px] sm:text-[18.5px] leading-[1.7] text-neutral-800 break-words"
                  dangerouslySetInnerHTML={{ __html: previewContent }}
                />

                {tags.length > 0 && (
                  <div className="mt-8 pt-5 border-t border-neutral-200 flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-block bg-neutral-100 text-neutral-700 text-xs font-sans font-medium px-3.5 py-1.5 rounded-xs"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <ArticleSidebarAds />
            </div>
          </article>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Return Article for Revision"
          className="fixed inset-0 bg-[#0f172a]/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white rounded-xl max-w-[480px] w-full p-6 shadow-2xl border border-gray-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-serif font-bold text-[#131a26]">
                Return Article for Revision
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="text-gray-400 hover:text-black cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Add an optional note explaining what needs to be updated. You can also reject directly without adding a note.
            </p>

            <textarea
              rows={4}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Add revision note (optional)..."
              className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:border-[#1a65d6] resize-none"
            />

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isProcessing !== null}
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 border border-gray-300 rounded text-xs font-bold uppercase tracking-wider text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessing !== null}
                onClick={() => handleRejectSubmit()}
                className="px-5 py-2 bg-[#e3120b] hover:bg-[#b80f09] text-white rounded text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isProcessing === 'reject' ? (
                  <Spinner className="w-3.5 h-3.5" />
                ) : null}
                <span>Confirm Rejection</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Insert / Edit Image Modal */}
      {isImageModalOpen && (
        <div className="fixed inset-0 bg-[#0f172a]/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-[490px] w-full shadow-2xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#fafbfc]">
              <div className="flex items-center gap-2 text-[#e8561a]">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <h3 className="font-bold text-[#131a26] text-[13px] uppercase tracking-wider">
                  {isEditingImage ? 'Edit Article Image' : 'Insert Article Image'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeImageModal}
                className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[72vh]">
              <div className="mb-4">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                  Paste Image URL
                </label>
                <input
                  type="text"
                  value={modalImageUrl}
                  onChange={(e) => setModalImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#1a65d6] transition-colors"
                />
              </div>

              <div className="flex items-center gap-4 my-4">
                <div className="h-px bg-gray-200 flex-1" />
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  OR UPLOAD FILE
                </span>
                <div className="h-px bg-gray-200 flex-1" />
              </div>

              <div className="mb-5">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                  Choose Computer File
                </label>
                <div className="border border-dashed border-gray-400 rounded p-4 flex items-center justify-center bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileUpload(e.target.files[0]);
                      }
                    }}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <span className="text-sm font-mono text-gray-700 flex items-center gap-2 truncate max-w-full">
                    {isUploadingCloud ? (
                      <>
                        <Spinner className="w-4 h-4 text-gray-500" />
                        <span>Uploading...</span>
                      </>
                    ) : imageFileName ? (
                      imageFileName
                    ) : modalImageUrl ? (
                      'current_image.webp'
                    ) : (
                      'Choose File No file chosen'
                    )}
                  </span>
                </div>
                {uploadedCloudSuccessMsg && (
                  <div className="mt-2 text-[10px] font-bold text-green-600 uppercase tracking-widest flex items-center gap-1">
                    {uploadedCloudSuccessMsg}
                  </div>
                )}
              </div>

              {modalImageUrl.trim() && (
                <div className="mb-5 rounded overflow-hidden border border-gray-200 bg-gray-50">
                  <img
                    src={resolveMediaUrl(modalImageUrl.trim())}
                    alt="Image preview"
                    className="w-full h-36 object-cover"
                  />
                </div>
              )}

              <div className="mb-5">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                  Image Keyword (Max 4)
                </label>
                <div className="w-full border border-gray-300 rounded px-2 py-1.5 flex flex-wrap gap-2 items-center focus-within:border-[#1a65d6] transition-colors bg-white">
                  {imageKeywords.map((kw) => (
                    <span
                      key={kw}
                      onClick={() => removeImageKeyword(kw)}
                      className="bg-[#f0f5ff] text-[#1a65d6] text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded cursor-pointer flex items-center gap-1 hover:bg-orange-100 transition-colors"
                    >
                      {kw}
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </span>
                  ))}
                  <input
                    type="text"
                    aria-label="Image keyword"
                    value={imageKeywordInput}
                    onChange={(e) => setImageKeywordInput(e.target.value)}
                    onKeyDown={handleImageKeywordKeyDown}
                    placeholder={
                      imageKeywords.length === 0 ? 'e.g. politics, space...' : ''
                    }
                    className="flex-1 min-w-[120px] text-sm text-gray-800 focus:outline-none bg-transparent py-1 px-1"
                    disabled={imageKeywords.length >= 4}
                  />
                </div>
                <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest leading-relaxed mt-1">
                  Press enter, space, or comma to add • Click tag to remove
                </p>
              </div>

              <div className="mb-5">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                  Image Caption / Alt Text
                </label>
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Describe this image..."
                  className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#1a65d6]"
                />
              </div>

              <div className="mb-6">
                <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                  Image Credit / Source (Optional)
                </label>
                <input
                  type="text"
                  value={imageCredit}
                  onChange={(e) => setImageCredit(e.target.value)}
                  placeholder="e.g. Getty Images, AP Photo"
                  className="w-full border border-gray-300 rounded px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#1a65d6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                    Image Size
                  </label>
                  <div className="relative">
                    <select
                      aria-label="Image Size"
                      value={imageSize}
                      onChange={(e) => setImageSize(e.target.value)}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#e3120b] bg-white appearance-none cursor-pointer pr-10"
                    >
                      <option>Small (Width: 250px)</option>
                      <option>Medium (Width: 450px)</option>
                      <option>Full-Width (100%)</option>
                    </select>
                    <svg
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                    Position Alignment
                  </label>
                  <div className="relative">
                    <select
                      aria-label="Position Alignment"
                      value={imageAlignment}
                      onChange={(e) => setImageAlignment(e.target.value)}
                      className="w-full border border-gray-300 rounded px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#e3120b] bg-white appearance-none cursor-pointer pr-10"
                    >
                      <option>Left (Wrap Text Right)</option>
                      <option>Center (No Wrap)</option>
                      <option>Right (Wrap Text Left)</option>
                    </select>
                    <svg
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={closeImageModal}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-[11px] uppercase tracking-widest px-6 py-2.5 rounded transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isInsertingImage || isUploadingCloud}
                onClick={handleInsertImage}
                className="bg-[#e3120b] hover:bg-[#b80f09] text-white font-bold text-[11px] uppercase tracking-widest px-8 py-2.5 rounded transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isInsertingImage
                  ? 'INSERTING...'
                  : isEditingImage
                  ? 'Update Image'
                  : 'Insert Image'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Insert Link Modal */}
      {isLinkModalOpen && (
        <div className="fixed inset-0 bg-[#0f172a]/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <form
            onSubmit={handleApplyLink}
            className="bg-white rounded-xl max-w-[420px] w-full p-6 shadow-2xl border border-gray-200 space-y-4"
          >
            <h3 className="text-lg font-serif font-bold text-[#131a26]">
              Insert Link
            </h3>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
                Link Text
              </label>
              <input
                type="text"
                value={linkTextInput}
                onChange={(e) => setLinkTextInput(e.target.value)}
                placeholder="Highlighted phrase"
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#1a65d6]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
                Destination URL
              </label>
              <input
                type="text"
                required
                value={linkUrlInput}
                onChange={(e) => setLinkUrlInput(e.target.value)}
                placeholder="https://www.bbc.com/..."
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#1a65d6]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                className="px-4 py-2 border border-gray-300 rounded text-xs font-bold uppercase tracking-wider text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#131a26] hover:bg-black text-white rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Apply Link
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Targeted Email Distribution (Mail Box) Modal */}
      {isMailBoxOpen && (
        <div
          className="fixed inset-0 bg-[#0f172a]/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Targeted Email Distribution Mail Box"
        >
          <div className="bg-white rounded-2xl max-w-[480px] w-full shadow-2xl border border-blue-100 overflow-hidden">
            <div className="bg-[#f4f8ff] border-b border-blue-100 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-blue-100 text-[#1d4ed8] flex items-center justify-center">
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect width="20" height="16" x="2" y="4" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </span>
                <div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#1e3a8a]">
                    Mail Box — Targeted Distribution
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    VIP, partner, or client recipients for this article
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Mail Box"
                onClick={() => setIsMailBoxOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1.5">
                  Add Recipient Email(s)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Recipient Email Input"
                    value={recipientInput}
                    onChange={(e) => {
                      setRecipientInput(e.target.value);
                      if (recipientError) setRecipientError('');
                    }}
                    onKeyDown={handleRecipientKeyDown}
                    placeholder="vip@company.com, partner@firm.org"
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#1d4ed8]"
                  />
                  <button
                    type="button"
                    onClick={handleAddRecipients}
                    className="px-4 py-2 bg-[#1d4ed8] hover:bg-blue-800 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </div>
                {recipientError && (
                  <p className="text-xs text-red-600 mt-1.5 font-medium">
                    {recipientError}
                  </p>
                )}
                <p className="font-mono text-[10px] text-gray-400 mt-1.5">
                  Separate multiple addresses with commas or press Enter.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                    Recipients ({targetEmails.length})
                  </span>
                  {targetEmails.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTargetEmails([])}
                      className="text-[10px] font-bold uppercase tracking-wider text-red-600 hover:underline cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {targetEmails.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 px-4 py-6 text-center text-xs text-gray-500">
                    No targeted recipients added yet.
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto flex flex-wrap gap-2 p-3 rounded-xl border border-gray-200 bg-gray-50/60">
                    {targetEmails.map((email) => (
                      <span
                        key={email}
                        className="inline-flex items-center gap-1.5 bg-white border border-blue-200 text-[#1e3a8a] text-xs font-mono font-medium px-2.5 py-1 rounded-full shadow-2xs"
                      >
                        {email}
                        <button
                          type="button"
                          aria-label={`Remove ${email}`}
                          onClick={() => handleRemoveRecipient(email)}
                          className="text-blue-400 hover:text-red-600 cursor-pointer"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsMailBoxOpen(false)}
                className="px-5 py-2 bg-[#131a26] hover:bg-black text-white rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
