import Hero from './components/Hero.jsx'
import AdBanner from './components/AdBanner.jsx'
import DiscordIcon, { DISCORD_URL } from './components/DiscordIcon.jsx'
import MyListDrawer, { MyListButton } from './components/MyListDrawer.jsx'
import MobileNav from './components/MobileNav.jsx'
import UpdateNotice from './components/UpdateNotice.jsx'
import NotifyPrompt from './components/NotifyPrompt.jsx'
import InstallApp from './components/InstallApp.jsx'
import { platform, resumePush } from './lib/push.js'

// Notifications only live inside the Android app; the website shows Install App instead
const IN_APP = platform() === 'android-app'
// Added to the iPhone Home Screen: iPhone needs a tap before it can ask, so it gets the notification card
const IOS_APP = platform() === 'ios-app'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './lib/api.js'
import { TITLE_PATH, titlePath } from './lib/links.js'
import Movies from './pages/Movies.jsx'
import TV from './pages/TV.jsx'
import styles from './App.module.css'

function setTitleUrl(type, item, episode) {
  const path = item ? titlePath(type, item.id, episode) : '/'
  if (window.location.pathname !== path) {
    window.history.replaceState(null, '', path + window.location.search)
  }
  setNoIndex(path !== '/')
}

// Only the homepage belongs in Google; movie and TV pages say "noindex"
function setNoIndex(on) {
  let tag = document.querySelector('meta[name="robots"]')
  if (on && !tag) {
    tag = document.createElement('meta')
    tag.name = 'robots'
    tag.content = 'noindex, nofollow'
    document.head.appendChild(tag)
  } else if (!on && tag) {
    tag.remove()
  }
}
if (TITLE_PATH.test(window.location.pathname)) setNoIndex(true)

function clearMovieSession() {
  ['search_query', 'mv_player', 'mv_details'].forEach(k => sessionStorage.removeItem(k))
}

export default function App() {
  const [tab, setTab] = useState(() => sessionStorage.getItem('cs_tab') || 'movies')
  const [homeKey, setHomeKey] = useState(0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [playRequest, setPlayRequest] = useState(null)
  const [titleOpen, setTitleOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const closeList = useCallback(() => setListOpen(false), [])
  // Read before the pages' effects run, since those update the address
  const sharedLink = useRef(window.location.pathname.match(TITLE_PATH))

  function goTab(t) {
    setTab(t)
    setPlayRequest(null)
    sessionStorage.setItem('cs_tab', t)
  }

  function goHome() {
    clearMovieSession()
    setTab('movies')
    setPlayRequest(null)
    sessionStorage.setItem('cs_tab', 'movies')
    setHomeKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Inside the app: Android's "Allow notifications?" box shows ~20 s after opening.
  // Once allowed, this phone is registered for pushes (no bell or card needed).
  useEffect(() => {
    if (!IN_APP) return
    resumePush()
    const onShow = () => document.visibilityState === 'visible' && resumePush()
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])

  // Opening a shared link like /movie/123 opens that title
  useEffect(() => {
    const match = sharedLink.current
    if (!match) return
    const [, type, id, season, episode] = match
    const load = type === 'movie' ? api.movieDetails : api.tvDetails
    load(id)
      .then(item => openItem(
        { ...item, media_type: type },
        false,
        type === 'tv' && season ? { season: Number(season), episode: Number(episode) } : null,
      ))
      .catch(() => {
        sharedLink.current = null
        window.history.replaceState(null, '', '/' + window.location.search)
      })
  }, [])

  function handleTitleOpen(type, item, episode) {
    setTitleOpen(Boolean(item))
    // Keep the shared address until that title has opened
    if (sharedLink.current) {
      if (!item || `${type}` !== sharedLink.current[1] || String(item.id) !== sharedLink.current[2]) return
      sharedLink.current = null
    }
    setTitleUrl(type, item, episode)
  }

  // Phone tab bar: which tab is lit, and what each tab does
  const mobileActive = listOpen ? 'list' : searchOpen ? 'search' : tab

  function onMobileNav(id) {
    if (id === 'list') return setListOpen(true)
    if (id === 'search') return setSearchOpen(o => !o)
    setSearchOpen(false)
    if (id === tab) window.scrollTo({ top: 0, behavior: 'smooth' }) // tap again: back to top
    else goTab(id)
  }

  // Open a title in its own tab; autoplay starts movies straight away
  // episode (TV only) plays that season/episode straight away
  function openItem(item, autoplay = false, episode = null) {
    const mediaType = item.mediaType || item.media_type
    const t = mediaType === 'movie' ? 'movies' : 'tv'
    setTab(t)
    sessionStorage.setItem('cs_tab', t)
    setPlayRequest({ item: { ...item, mediaType }, autoplay, episode, nonce: Date.now() })
  }

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.logo} onClick={goHome} aria-label="Dowatch24 – go to home">
          {/* The red D mark is the "D" of Dowatch24 */}
          <img className={styles.logoMark} src="/logo-mark.png" alt="" width="126" height="96" />
          <span className={styles.logoText}>owatch<span className={styles.logoAccent}>24</span></span>
        </button>
        {/* Phones: right side of the header (other buttons live in the tab bar). Not shown inside the app. */}
        {!IN_APP && <InstallApp className={styles.mobileBell} />}
        <div className={styles.navGroup}>
          {!IN_APP && <InstallApp />}
          <a
            className={`${styles.searchToggle} ${styles.discord}`}
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Join our Discord community"
            title="Join our Discord community"
          >
            <DiscordIcon size={18} />
          </a>
          <MyListButton className={styles.searchToggle} onClick={() => setListOpen(true)} />
          <nav className={styles.tabs}>
            <button
              className={`${styles.tab} ${tab === 'movies' ? styles.active : ''}`}
              onClick={() => goTab('movies')}
            >
              Movies
            </button>
            <button
              className={`${styles.tab} ${tab === 'tv' ? styles.active : ''}`}
              onClick={() => goTab('tv')}
            >
              TV<span className={styles.tabLong}> Series</span>
            </button>
          </nav>
          <button
            className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleOn : ''}`}
            onClick={() => setSearchOpen(o => !o)}
            aria-label={searchOpen ? 'Close search' : 'Open search'}
            aria-pressed={searchOpen}
          >
            {searchOpen ? (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            )}
          </button>
        </div>
      </header>

      <main className={styles.main}>
  <AdBanner />
  {!titleOpen && <Hero onPlay={item => openItem(item, true)} />}
  {/* Banner between the hero and Trending Now (hidden with the hero) */}
  {!titleOpen && <AdBanner className={styles.adUnderHero} />}

  {tab === 'movies'
    ? <Movies key={homeKey} showSearch={searchOpen} playRequest={playRequest} onOpen={openItem} onTitleOpen={item => handleTitleOpen('movie', item)} />
    : <TV showSearch={searchOpen} playRequest={playRequest} onOpen={openItem} onTitleOpen={(item, episode) => handleTitleOpen('tv', item, episode)} />
  }
</main>

      <footer className={styles.footer}>
  <p className={styles.footerText}>
    dowatch24 does not store any files on our server, we only link to the
    media which is hosted on 3rd party services.
  </p>

  <p className={styles.footerText}>
    © dowatch24
  </p>
</footer>
{IN_APP && <UpdateNotice />}
{(IN_APP || IOS_APP) && <NotifyPrompt />}
<MobileNav active={mobileActive} onSelect={onMobileNav} />
<MyListDrawer open={listOpen} onClose={closeList} onOpenTitle={item => openItem(item)} />
    </div>
  )
}
