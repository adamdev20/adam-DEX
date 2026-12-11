import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getChapterPages, getChapters, getMangaDetails, getMangaList } from './api';
import './styles.css';

const readStore = (key, fallback = []) => { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch { return fallback; } };
const saveStore = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const LANGS = [{ code: 'all', label: 'All languages' }, { code: 'en', label: 'English' }, { code: 'id', label: 'Indonesia' }];
const fmt = (n) => Number(n || 0).toLocaleString();

function App() {
  const [path, setPath] = useState(location.pathname);
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('q') || '');
  const [searchText, setSearchText] = useState(query);
  const [language, setLanguage] = useState(localStorage.getItem('adamdex-language') || 'all');
  const [saved, setSaved] = useState(() => readStore('adamdex-bookmarks'));
  const [history, setHistory] = useState(() => readStore('adamdex-history'));
  const [theme, setTheme] = useState(localStorage.getItem('adamdex-theme') || 'dark');
  const [homePopular, setHomePopular] = useState([]);
  const [homeLatest, setHomeLatest] = useState([]);
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [manga, setManga] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [chapterSearch, setChapterSearch] = useState('');
  const [chapterId, setChapterId] = useState(null);
  const [pages, setPages] = useState([]);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState('');
  const [readerMode, setReaderMode] = useState(localStorage.getItem('adamdex-reader-mode') || 'long');
  const [readerPage, setReaderPage] = useState(0);
  const [showSettings, setShowSettings] = useState(false);

  const navigate = useCallback((to) => { historyPush(to); setPath(location.pathname); window.scrollTo(0, 0); }, []);
  useEffect(() => {
    const onPop = () => { setPath(location.pathname); window.scrollTo(0, 0); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('adamdex-theme', theme); }, [theme]);
  useEffect(() => { localStorage.setItem('adamdex-language', language); }, [language]);
  useEffect(() => { saveStore('adamdex-bookmarks', saved); }, [saved]);
  useEffect(() => { saveStore('adamdex-history', history); }, [history]);

  const langCodes = useMemo(() => language === 'all' ? ['en', 'id'] : [language], [language]);
  const isHome = path === '/';
  const isLibrary = path === '/library';
  const isHistory = path === '/history';
  const detailMatch = path.match(/^\/manga\/([^/]+)$/);
  const readerMatch = path.match(/^\/read\/([^/]+)\/([^/]+)$/);
  const isExplore = path === '/explore';
  const currentMangaId = detailMatch?.[1] || readerMatch?.[1];
  const activePage = isLibrary ? 'library' : isHistory ? 'history' : isExplore ? 'explore' : 'home';

  useEffect(() => {
    if (!isHome) return;
    const controller = new AbortController();
    getMangaList({ limit: 12, order: 'followedCount' }, controller.signal).then((r) => setHomePopular(r.mangas)).catch(() => {});
    getMangaList({ limit: 12, order: 'latestUploadedChapter' }, controller.signal).then((r) => setHomeLatest(r.mangas)).catch(() => {});
    return () => controller.abort();
  }, [isHome]);

  useEffect(() => {
    if (!isExplore) return;
    const controller = new AbortController(); setLoading(true); setError('');
    getMangaList({ limit: 24, offset: page * 24, title: query || undefined, order: query ? 'relevance' : 'followedCount', languages: langCodes }, controller.signal)
      .then((r) => { setResults(r.mangas); setTotal(r.total); })
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [isExplore, query, page, langCodes]);

  useEffect(() => {
    if (!currentMangaId) { setManga(null); setChapters([]); return; }
    const controller = new AbortController(); setDetailLoading(true); setError('');
    Promise.all([getMangaDetails(currentMangaId, controller.signal), getChapters(currentMangaId, langCodes, controller.signal)])
      .then(([m, c]) => { setManga(m); setChapters(c); })
      .catch((e) => { if (e.name !== 'AbortError') setError(e.message); })
      .finally(() => setDetailLoading(false));
    return () => controller.abort();
  }, [currentMangaId, langCodes]);

  useEffect(() => {
    if (!readerMatch) { setPages([]); setChapterId(null); return; }
    const [, mangaId, id] = readerMatch;
    const controller = new AbortController(); setReaderLoading(true); setReaderError(''); setReaderPage(0); setChapterId(id);
    getChapterPages(id, controller.signal).then((items) => {
      setPages(items);
      setHistory((prev) => [{ mangaId, chapterId: id, title: manga?.title || 'Manga', cover: manga?.cover || null, updated: Date.now() }, ...prev.filter((x) => x.chapterId !== id)].slice(0, 100));
    }).catch((e) => { if (e.name !== 'AbortError') setReaderError(e.message); }).finally(() => setReaderLoading(false));
    return () => controller.abort();
  }, [path]);

  const toggleSaved = (item) => setSaved((prev) => prev.some((x) => x.id === item.id) ? prev.filter((x) => x.id !== item.id) : [{ id: item.id, title: item.title, cover: item.cover }, ...prev]);
  const doSearch = (e) => { e?.preventDefault(); setQuery(searchText.trim()); setPage(0); navigate('/explore'); const q = searchText.trim(); historyReplace(`/explore${q ? `?q=${encodeURIComponent(q)}` : ''}`); };
  const currentIndex = chapters.findIndex((c) => c.id === chapterId);
  const changeReaderMode = (mode) => { setReaderMode(mode); setReaderPage(0); localStorage.setItem('adamdex-reader-mode', mode); };
  const currentChapter = chapters.find((c) => c.id === chapterId);
  const previousChapter = currentIndex >= 0 ? chapters[currentIndex + 1] : null;
  const nextChapter = currentIndex > 0 ? chapters[currentIndex - 1] : null;

  return <div className="app-shell">
    <header className="topbar"><button className="brand" onClick={() => navigate('/')}><span className="brand-mark">A</span><span>Adam<span className="brand-accent">DEX</span><small>MANGA DISCOVERY</small></span></button>
      <nav className="main-nav"><button className={activePage === 'home' ? 'active' : ''} onClick={() => navigate('/')}>Discover</button><button className={activePage === 'explore' ? 'active' : ''} onClick={() => navigate('/explore')}>Explore</button><button className={activePage === 'library' ? 'active' : ''} onClick={() => navigate('/library')}>Library</button></nav>
      <div className="top-actions"><button className="icon-button" title="Reading history" onClick={() => navigate('/history')}>◷</button><button className="icon-button" title="Settings" onClick={() => setShowSettings(!showSettings)}>⚙</button><button className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☼' : '☾'}</button></div>
    </header>
    {showSettings && <div className="settings-pop"><strong>Preferences</strong><label>Chapter language<select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGS.map((l) => <option value={l.code} key={l.code}>{l.label}</option>)}</select></label><label>Reader layout<select value={readerMode} onChange={(e) => { setReaderMode(e.target.value); localStorage.setItem('adamdex-reader-mode', e.target.value); }}><option value="long">Vertical scroll</option><option value="paged">Paged</option></select></label><button className="text-button" onClick={() => setShowSettings(false)}>Close</button></div>}

    {isHome && <><section className="hero"><div className="hero-glow"/><div className="hero-content"><div className="eyebrow"><span className="live-dot"/> YOUR NEXT CHAPTER STARTS HERE</div><h1>Stories worth<br/><em>staying up for.</em></h1><p>Explore thousands of manga, find your next obsession, and pick up right where you left off.</p><form className="hero-search" onSubmit={doSearch}><span>⌕</span><input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search titles, authors, genres..."/><button>Search <span>↗</span></button></form><div className="hero-meta"><span>✦ Powered by MangaDex</span><span>•</span><span>English & Indonesian chapters</span></div></div><div className="hero-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-card art-card-back"><div className="art-lines"/></div><div className="art-card art-card-front"><div className="art-kanji">漫</div><div className="art-caption">FIND YOUR<br/>NEXT WORLD</div></div><div className="art-chip">DISCOVER MORE <b>↗</b></div></div></section>
      <main className="content-wrap"><section className="resume-strip"><div className="resume-icon">↗</div><div><strong>Keep your story going</strong><span>{history.length ? `You have ${history.length} recent reading ${history.length === 1 ? 'session' : 'sessions'}.` : 'Your reading history will show up here as you explore.'}</span></div><button onClick={() => navigate('/history')}>View history <b>→</b></button></section>
        <MangaSection title="Trending now" subtitle="The titles readers can't put down." items={homePopular} onOpen={(id) => navigate(`/manga/${id}`)} onExplore={() => navigate("/explore")} onSave={toggleSaved} saved={saved}/>
        <MangaSection title="Fresh chapters" subtitle="Recently updated stories to catch up on." items={homeLatest} onOpen={(id) => navigate(`/manga/${id}`)} onExplore={() => navigate("/explore")} onSave={toggleSaved} saved={saved}/>
      </main></>}

    {isExplore && <main className="content-wrap page-content"><div className="page-heading"><div><div className="eyebrow">THE CATALOG</div><h1>Explore <em>manga.</em></h1><p>Find something new to read.</p></div><span className="result-count">{fmt(total)} TITLES</span></div><form className="catalog-search" onSubmit={doSearch}><span>⌕</span><input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search manga..."/><button>Search</button></form><div className="filter-row"><div className="language-pills">{LANGS.map((l) => <button key={l.code} className={language === l.code ? 'selected' : ''} onClick={() => { setLanguage(l.code); setPage(0); }}>{l.label}</button>)}</div><span className="safe-note">◈ Safe content filter enabled</span></div>{error && <ErrorPanel message={error}/>}<MangaGrid items={results} loading={loading} onOpen={(id) => navigate(`/manga/${id}`)} onSave={toggleSaved} saved={saved}/><div className="pagination"><button disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>← Previous</button><span>Page {page + 1}</span><button disabled={(page + 1) * 24 >= total || loading} onClick={() => setPage((p) => p + 1)}>Next →</button></div></main>}

    {isLibrary && <main className="content-wrap page-content"><div className="page-heading"><div><div className="eyebrow">YOUR COLLECTION</div><h1>My <em>library.</em></h1><p>Your saved manga, ready when you are.</p></div><span className="result-count">{saved.length} SAVED</span></div>{saved.length ? <MangaGrid items={saved.map((x) => ({ ...x, coverUrl: x.cover }))} onOpen={(id) => navigate(`/manga/${id}`)} onSave={toggleSaved} saved={saved}/> : <EmptyState title="Your library is waiting." body="Save manga you love and they’ll appear here." action="Explore manga" onAction={() => navigate('/explore')}/>}</main>}
    {isHistory && <main className="content-wrap page-content"><div className="page-heading"><div><div className="eyebrow">PICK UP WHERE YOU LEFT OFF</div><h1>Reading <em>history.</em></h1><p>Your recent chapters on this device.</p></div><span className="result-count">{history.length} RECENT</span></div>{history.length ? <div className="history-list">{history.map((item) => <button className="history-row" key={item.chapterId} onClick={() => navigate(`/read/${item.mangaId}/${item.chapterId}`)}><Cover src={item.cover}/><span><strong>{item.title}</strong><small>Chapter recently read · {new Date(item.updated).toLocaleDateString()}</small></span><b>Continue →</b></button>)}</div> : <EmptyState title="Nothing here yet." body="Start reading a manga and your recent chapters will be saved here." action="Discover manga" onAction={() => navigate('/')}/>}</main>}

    {detailMatch && <main className="content-wrap page-content detail-page">{detailLoading && !manga ? <LoadingBlock/> : error ? <ErrorPanel message={error}/> : manga && <><button className="back-link" onClick={() => navigate('/explore')}>← Back to explore</button><section className="detail-hero"><div className="detail-cover"><Cover src={manga.cover} large/><span className="cover-glow"/></div><div className="detail-info"><div className="eyebrow">MANGA DETAILS</div><h1>{manga.title}</h1><div className="detail-meta"><span className={`status status-${manga.status}`}>{manga.status}</span>{manga.year && <span>{manga.year}</span>}{manga.rating && <span>★ {manga.rating.toFixed(1)}</span>}{manga.follows && <span>♧ {fmt(manga.follows)} follows</span>}</div><p className="description">{manga.description || 'No description available.'}</p><div className="contributors">{manga.authors.map((a) => <span key={a.id}>{a.role}: <b>{a.name}</b></span>)}</div><div className="tag-list">{manga.tags.slice(0, 10).map((t) => <span key={t.id}>{t.name}</span>)}</div><button className={`primary-button save-button ${saved.some((x) => x.id === manga.id) ? 'saved' : ''}`} onClick={() => toggleSaved({ id: manga.id, title: manga.title, cover: manga.cover })}>{saved.some((x) => x.id === manga.id) ? '✓ In your library' : '+ Add to library'}</button></div></section><section className="chapter-section"><div className="section-heading"><div><div className="eyebrow">START READING</div><h2>Chapters <span>({chapters.length})</span></h2></div><div className="chapter-tools"><input value={chapterSearch} onChange={(e) => setChapterSearch(e.target.value)} placeholder="Find chapter..."/><span className="language-chip">{language === 'all' ? 'EN + ID' : language.toUpperCase()}</span></div></div>{detailLoading ? <LoadingBlock/> : chapters.filter((c) => `${c.chapter} ${c.title}`.toLowerCase().includes(chapterSearch.toLowerCase())).length ? <div className="chapter-list">{chapters.filter((c) => `${c.chapter} ${c.title}`.toLowerCase().includes(chapterSearch.toLowerCase())).map((c) => <button className="chapter-row" key={c.id} onClick={() => navigate(`/read/${manga.id}/${c.id}`)}><span className="chapter-number">CH. {c.chapter}</span><span className="chapter-title">{c.title || 'Untitled chapter'}<small>{c.groups.join(', ') || 'Community upload'}</small></span><span className="chapter-lang">{c.language.toUpperCase()}</span><span className="chapter-pages">{c.pages} pages</span><b>→</b></button>)}</div> : <EmptyState title="No chapters found." body="Try switching the chapter language in preferences." action="Change language" onAction={() => setShowSettings(true)}/>}</section></>}</main>}

    {readerMatch && <main className="reader-page"><div className="reader-toolbar"><button onClick={() => navigate(`/manga/${readerMatch[1]}`)}>← Details</button><div><strong>{manga?.title || 'AdamDEX Reader'}</strong><span>{currentChapter ? `Chapter ${currentChapter.chapter}${currentChapter.title ? ` · ${currentChapter.title}` : ''}` : 'Loading chapter...'}</span></div><div className="reader-controls"><button onClick={() => changeReaderMode('long')} className={readerMode === 'long' ? 'on' : ''}>Scroll</button><button onClick={() => changeReaderMode('paged')} className={readerMode === 'paged' ? 'on' : ''}>Paged</button></div></div>{readerLoading ? <LoadingBlock/> : readerError ? <ErrorPanel message={readerError}/> : <><div className={`reader-pages ${readerMode === 'paged' ? 'paged' : ''}`}>{(readerMode === 'paged' ? pages.slice(readerPage, readerPage + 1) : pages).map((src, i) => <img key={src} src={src} alt={`Page ${readerMode === 'paged' ? readerPage + 1 : i + 1}`} loading={i < 2 ? 'eager' : 'lazy'} />)}</div>{readerMode === 'paged' && <div className="reader-page-controls"><button disabled={readerPage <= 0} onClick={() => { setReaderPage((p) => Math.max(0, p - 1)); window.scrollTo(0, 0); }}>← Previous page</button><span>Page {Math.min(readerPage + 1, pages.length)} / {pages.length}</span><button disabled={readerPage >= pages.length - 1} onClick={() => { setReaderPage((p) => Math.min(pages.length - 1, p + 1)); window.scrollTo(0, 0); }}>Next page →</button></div>}<div className="reader-bottom"><button disabled={!previousChapter} onClick={() => previousChapter && navigate(`/read/${readerMatch[1]}/${previousChapter.id}`)}>← Previous chapter</button><span>{pages.length} pages</span><button disabled={!nextChapter} onClick={() => nextChapter && navigate(`/read/${readerMatch[1]}/${nextChapter.id}`)}>Next chapter →</button></div></>}</main>}

    <footer className="site-footer"><span><b>AdamDEX</b> · Discover your next read.</span><span>Data provided by <a href="https://mangadex.org" target="_blank" rel="noreferrer">MangaDex</a>. Non-commercial fan project.</span></footer>
  </div>;
}

function historyPush(to) { window.history.pushState({}, '', to); }
function historyReplace(to) { window.history.replaceState({}, '', to); }
function Cover({ src, large = false }) { const [failed, setFailed] = useState(false); return <div className={`cover ${large ? 'cover-large' : ''}`}>{src && !failed ? <img src={src} alt="Manga cover" loading="lazy" onError={() => setFailed(true)}/> : <div className="cover-fallback">漫</div>}</div>; }
function MangaCard({ item, onOpen, onSave, saved }) { const isSaved = saved.some((x) => x.id === item.id); return <article className="manga-card"><button className="cover-button" onClick={() => onOpen(item.id)}><Cover src={item.cover || item.coverUrl}/><span className="card-overlay">View manga ↗</span></button><button className={`bookmark-button ${isSaved ? 'is-saved' : ''}`} title={isSaved ? 'Remove from library' : 'Save to library'} onClick={() => onSave({ id: item.id, title: item.title, cover: item.cover || item.coverUrl })}>{isSaved ? '♥' : '♡'}</button><button className="card-title" onClick={() => onOpen(item.id)}>{item.title}</button><div className="card-subtitle">{item.status || 'Manga'}{item.year ? ` · ${item.year}` : ''}</div></article>; }
function MangaGrid({ items = [], loading, onOpen, onSave, saved = [] }) { if (loading && !items.length) return <LoadingGrid/>; if (!items.length) return <div className="empty-inline">No manga found. Try another title or language.</div>; return <div className="manga-grid">{items.map((item) => <MangaCard key={item.id} item={item} onOpen={onOpen} onSave={onSave} saved={saved}/>)}</div>; }
function MangaSection({ title, subtitle, items, onOpen, onExplore, onSave, saved }) { return <section className="manga-section"><div className="section-heading"><div><div className="eyebrow">CURATED FOR YOU</div><h2>{title}</h2><p>{subtitle}</p></div><button className="view-all" onClick={onExplore}>Explore <b>↗</b></button></div>{items.length ? <div className="manga-grid">{items.map((item) => <MangaCard key={item.id} item={item} onOpen={onOpen} onSave={onSave} saved={saved}/>)}</div> : <LoadingGrid/>}</section>; }
function LoadingGrid() { return <div className="manga-grid">{Array.from({ length: 6 }).map((_, i) => <div className="skeleton-card" key={i}><div/><i/><i/></div>)}</div>; }
function LoadingBlock() { return <div className="loading-block"><span className="spinner"/>Loading from MangaDex...</div>; }
function ErrorPanel({ message }) { return <div className="error-panel"><b>Something went wrong</b><span>{message}</span><small>Check your connection or try again in a moment. MangaDex may also be rate-limiting requests.</small></div>; }
function EmptyState({ title, body, action, onAction }) { return <div className="empty-state"><div className="empty-symbol">⌕</div><h2>{title}</h2><p>{body}</p><button className="primary-button" onClick={onAction}>{action} →</button></div>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
