import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Music2, Search, Home, Compass, Library, Heart, Play, Pause,
  SkipBack, SkipForward, Shuffle, Repeat2, Volume2, MoreHorizontal,
  Sparkles, Moon, Sun, Headphones, Plus, X
} from 'lucide-react';

const tracks = [
  { id: 1, title: 'Midnight City', artist: 'M83', mood: 'Dreamy', color: 'cover-violet', duration: '4:03' },
  { id: 2, title: 'Ocean Eyes', artist: 'Billie Eilish', mood: 'Calm', color: 'cover-blue', duration: '3:20' },
  { id: 3, title: 'The Night We Met', artist: 'Lord Huron', mood: 'Melancholy', color: 'cover-amber', duration: '3:28' },
  { id: 4, title: 'Sunset Lover', artist: 'Petit Biscuit', mood: 'Dreamy', color: 'cover-pink', duration: '3:57' },
  { id: 5, title: 'Space Song', artist: 'Beach House', mood: 'Calm', color: 'cover-teal', duration: '5:20' },
  { id: 6, title: 'Another Love', artist: 'Tom Odell', mood: 'Melancholy', color: 'cover-red', duration: '4:04' }
];

function Cover({ track, large = false }) {
  return <div className={`cover ${track.color || 'cover-violet'} ${large ? 'cover-large' : ''}`}>
    {track.artworkUrl ? <img className="cover-artwork" src={track.artworkUrl} alt={`${track.title} cover`} /> : <><div className="cover-orb" /><Music2 size={large ? 35 : 22} strokeWidth={1.5} /></>}
  </div>;
}

export default function App() {
  const [active, setActive] = useState(tracks[0]);
  const [playing, setPlaying] = useState(false);
  const [query, setQuery] = useState('');
  const [mood, setMood] = useState('All');
  const [tab, setTab] = useState('Home');
  const [liked, setLiked] = useState(() => { try { return JSON.parse(localStorage.getItem('whisper-liked') || '[2,5]'); } catch { return [2, 5]; } });
  const [flowOpen, setFlowOpen] = useState(false);
  const [flowMessage, setFlowMessage] = useState('');
  const [lighting, setLighting] = useState(true);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchType, setSearchType] = useState('songs');
  const [catalogueStatus, setCatalogueStatus] = useState('checking');
  const [playerOpen, setPlayerOpen] = useState(false);
  const playerHost = useRef(null);
  const youtubePlayer = useRef(null);
  const [playerError, setPlayerError] = useState('');
  const [playerStatus, setPlayerStatus] = useState('');

  useEffect(() => {
        const base = (import.meta.env.VITE_CATALOGUE_API_URL || 'https://whisper-music-catalogue.onrender.com').replace(/\/$/, '');
    const controller = new AbortController();
    fetch(base + '/', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('offline'); return response.json(); })
      .then(data => setCatalogueStatus(data.status === 'ok' ? 'connected' : 'offline'))
      .catch(error => { if (error.name !== 'AbortError') setCatalogueStatus('offline'); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (!term || term.length < 2) {
      setSearchResults([]);
      setSearchError('');
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError('');
      try {
        const base = (import.meta.env.VITE_CATALOGUE_API_URL || 'https://whisper-music-catalogue.onrender.com').replace(/\/$/, '');
        const url = `${base}/api/search?q=${encodeURIComponent(term)}&filter=${encodeURIComponent(searchType)}&limit=30`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error('Catalogue service is unavailable.');
        const data = await response.json();
        if (!Array.isArray(data.results)) throw new Error('Invalid catalogue response');
        setCatalogueStatus('connected');
        setSearchResults((data.results || []).map((item, index) => ({
          id: item.id || `ytm-${index}`,
          videoId: item.videoId || '',
          browseId: item.browseId || '',
          title: item.title || 'Unknown title',
          artist: item.artist || (item.resultType === 'artists' ? 'Artist' : 'Unknown artist'),
          album: item.album || '',
          artworkUrl: item.artworkUrl || '',
          duration: item.duration || '--:--',
          color: 'cover-violet',
          resultType: item.resultType || searchType
        })));
      } catch (error) {
        if (error.name !== 'AbortError') {
          setSearchResults([]);
          setCatalogueStatus('offline');
          setSearchError('Could not reach YouTube Music. The catalogue service may be waking up; try again in a moment.');
        }
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchType]);


  useEffect(() => {
    if (!playerOpen || !active.videoId || !playerHost.current) return;
    let cancelled = false;
    setPlayerError('');
    setPlayerStatus('Loading YouTube player…');

    const loadApi = () => new Promise((resolve, reject) => {
      if (window.YT && window.YT.Player) { resolve(window.YT); return; }
      const previous = window.onYouTubeIframeAPIReady;
      const timeout = window.setTimeout(() => reject(new Error('YouTube player API did not load. Check your connection and try again.')), 18000);
      window.onYouTubeIframeAPIReady = () => {
        window.clearTimeout(timeout);
        if (typeof previous === 'function') previous();
        if (window.YT && window.YT.Player) resolve(window.YT);
        else reject(new Error('YouTube player API failed to initialise.'));
      };
      if (!document.querySelector('script[data-whisper-youtube-api]')) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        script.dataset.whisperYoutubeApi = 'true';
        script.onerror = () => { window.clearTimeout(timeout); reject(new Error('Could not load YouTube.')); };
        document.head.appendChild(script);
      }
    });

    loadApi().then(YT => {
      if (cancelled || !playerHost.current) return;
      if (youtubePlayer.current) {
        try { youtubePlayer.current.destroy(); } catch {}
        youtubePlayer.current = null;
      }
      youtubePlayer.current = new YT.Player('whisper-youtube-player', {
        width: '100%',
        height: '100%',
        videoId: active.videoId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          playsinline: 1,
          rel: 0,
          enablejsapi: 1,
          origin: window.location.origin
        },
        events: {
          onReady: event => {
            if (cancelled) return;
            const iframe = event.target.getIframe();
            if (iframe) {
              iframe.referrerPolicy = 'strict-origin-when-cross-origin';
              iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            }
            setPlayerStatus('Ready');
            event.target.playVideo();
          },
          onStateChange: event => {
            if (cancelled) return;
            if (event.data === YT.PlayerState.PLAYING) {
              setPlaying(true);
              setPlayerStatus('Playing');
            } else if (event.data === YT.PlayerState.PAUSED) {
              setPlaying(false);
              setPlayerStatus('Paused');
            } else if (event.data === YT.PlayerState.BUFFERING) {
              setPlayerStatus('Buffering…');
            } else if (event.data === YT.PlayerState.ENDED) {
              setPlaying(false);
              setPlayerStatus('Track ended');
            }
          },
          onError: event => {
            if (cancelled) return;
            setPlaying(false);
            const messages = {
              2: 'YouTube returned an invalid video ID.',
              5: 'This video cannot play in the embedded player.',
              100: 'This video is unavailable or private.',
              101: 'The video owner does not allow in-app playback.',
              150: 'The video owner does not allow in-app playback.',
              153: 'YouTube could not verify the player origin. Open Whisper from its StackBlitz preview URL.'
            };
            setPlayerError(messages[event.data] || `YouTube playback error (${event.data}).`);
            setPlayerStatus('Playback unavailable');
          },
          onAutoplayBlocked: () => {
            if (!cancelled) {
              setPlaying(false);
              setPlayerStatus('Tap Play in the YouTube player to start.');
            }
          }
        }
      });
    }).catch(error => {
      if (!cancelled) {
        setPlayerError(error.message || 'Could not start YouTube player.');
        setPlayerStatus('Player unavailable');
        setPlaying(false);
      }
    });

    return () => {
      cancelled = true;
      if (youtubePlayer.current) {
        try { youtubePlayer.current.destroy(); } catch {}
        youtubePlayer.current = null;
      }
    };
  }, [playerOpen, active.videoId]);

  const visibleTracks = useMemo(() => {
    const source = query.trim() ? searchResults : tracks;
    return source.filter(t =>
      (mood === 'All' || !query.trim() && t.mood === mood) &&
      ((tab !== 'Liked' && tab !== 'Your Library' && tab !== 'Library') || liked.includes(t.id))
    );
  }, [query, searchResults, mood, tab, liked]);

  const playTrack = async (track) => {
    // Home recommendations are display-only, so resolve them to a real catalogue video first.
    if (!track.videoId) {
      setActive(track);
      setPlaying(false);
      setPlayerOpen(true);
      try {
        const configuredBase = import.meta.env.VITE_CATALOGUE_API_URL || 'https://whisper-music-catalogue.onrender.com';
        const base = configuredBase.endsWith('/') ? configuredBase.slice(0, -1) : configuredBase;
        const searchTerm = track.title + ' ' + track.artist;
        const requestCatalogue = async (filter) => {
          const response = await fetch(`${base}/api/search?q=${encodeURIComponent(searchTerm)}&filter=${filter}&limit=12`);
          if (!response.ok) throw new Error('Catalogue unavailable');
          const data = await response.json();
          return Array.isArray(data.results) ? data.results : [];
        };
        // Some YouTube Music song entries omit videoId. Fall back to the Videos
        // catalogue for the same title/artist, which returns embeddable video IDs.
        let candidates = await requestCatalogue('songs');
        let match = candidates.find(item => item.videoId);
        if (!match) {
          candidates = await requestCatalogue('videos');
          const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
          const title = normalized(track.title);
          match = candidates.find(item => item.videoId && normalized(item.title).includes(title)) ||
            candidates.find(item => item.videoId) || null;
        }
        if (!match) throw new Error('No YouTube video ID was returned by either Songs or Videos search.');
        const resolved = {
          ...track,
          id: match.id || match.videoId,
          videoId: match.videoId,
          title: match.title || track.title,
          artist: match.artist || track.artist,
          album: match.album || '',
          artworkUrl: match.artworkUrl || track.artworkUrl || '',
          duration: match.duration || track.duration
        };
        setActive(resolved);
        setPlaying(true);
      } catch (error) {
        setPlaying(false);
        setSearchError('Whisper could not find a YouTube video ID for this selection. Try another result or search under Videos.');
      }
      return;
    }
    setActive(track);
    setPlaying(true);
    setPlayerOpen(true);
  };
  const toggleLike = (id) => setLiked(old => { const next = old.includes(id) ? old.filter(x => x !== id) : [...old, id]; try { localStorage.setItem('whisper-liked', JSON.stringify(next)); } catch {} return next; });
  const togglePlayback = () => {
    const player = youtubePlayer.current;
    if (!player || !active.videoId) {
      setPlayerOpen(true);
      setPlayerStatus('Loading player…');
      return;
    }
    if (playing) player.pauseVideo();
    else player.playVideo();
  };
  const moveTrack = (direction) => {
    const list = query.trim() ? searchResults.filter(t => t.videoId) : tracks;
    if (!list.length) { setPlaying(false); return; }
    const index = list.findIndex(t => t.id === active.id);
    const next = index < 0 ? 0 : (index + direction + list.length) % list.length;
    playTrack(list[next]);
  };
  const nextTrack = () => moveTrack(1);
  const prevTrack = () => moveTrack(-1);

  return <div className={`app-shell ${lighting ? 'mood-lighting' : ''}`}>
    <aside className="sidebar">
      <a className="brand" href="#" onClick={() => setTab('Home')}>
        <span className="brand-mark"><Music2 size={22} /></span>
        <span>whisper<span className="brand-dot">.</span><small>MUSIC, IN YOUR MOOD</small></span>
      </a>
      <div className="nav-label">MENU</div>
      {[
        [Home, 'Home'], [Compass, 'Discover'], [Library, 'Your Library'], [Heart, 'Liked']
      ].map(([Icon, label]) => <button key={label} className={`nav-item ${tab === label ? 'selected' : ''}`} onClick={() => setTab(label)}>
        <Icon size={18} />{label}
      </button>)}
      <div className="sidebar-bottom">
        <div className="flow-promo">
          <div className="flow-icon"><Sparkles size={17} /></div>
          <strong>Meet Flow</strong>
          <p>Your music companion, ready when you are.</p>
          <button onClick={() => setFlowOpen(true)}>Talk to Flow <span>↗</span></button>
        </div>
        <div className="profile-row"><div className="avatar">W</div><div><strong>Your space</strong><small>Free listening</small></div><MoreHorizontal size={18} /></div>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="mobile-brand"><Music2 size={21}/> whisper<span>.</span></div>
        <div className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search songs, artists, moods..." /><kbd>⌘ K</kbd></div><span className={`catalogue-status ${catalogueStatus}`}><i />{catalogueStatus === "connected" ? "YT Music connected" : catalogueStatus === "checking" ? "Connecting…" : "Catalogue offline"}</span>
        <div className="top-actions">
          <button className="icon-button" aria-label="Toggle mood lighting" onClick={() => setLighting(!lighting)}>{lighting ? <Moon size={18}/> : <Sun size={18}/>}</button>
          <div className="avatar small-avatar">W</div>
        </div>
      </header>

      <section className="welcome-row">
        <div><div className="eyebrow"><span className="eyebrow-line"/> YOUR SOUND, YOUR SPACE</div>
          <h1>Good evening,<br/><em>Music Lover ♡</em></h1>
          <p>Find the sound that feels like you.</p></div>
        <div className="welcome-art"><div className="art-ring ring-one"/><div className="art-ring ring-two"/><Music2 size={54}/></div>
      </section>

      <section className="mood-section">
        <div className="section-heading"><div><span className="eyebrow">TUNE INTO YOURSELF</span><h2>Choose your mood</h2></div><span className="subtle">Choose a feeling to begin</span></div>
        <div className="mood-chips">
          {['All', 'Dreamy', 'Calm', 'Melancholy'].map(item => <button key={item} onClick={() => {setMood(item); setTab('Home');}} className={mood === item ? 'mood-chip active' : 'mood-chip'}>{item === 'Dreamy' ? '✧ ' : item === 'Calm' ? '☾ ' : item === 'Melancholy' ? '⌁ ' : ''}{item}</button>)}
        </div>
        {query.trim().length >= 2 && <div className="mood-chips search-type-chips">
          {['songs', 'videos', 'albums', 'artists', 'playlists'].map(type => <button key={type} onClick={() => setSearchType(type)} className={searchType === type ? 'mood-chip active' : 'mood-chip'}>{type[0].toUpperCase() + type.slice(1)}</button>)}
        </div>}
      </section>

      {!query.trim() && <section className="featured-playlist">
        <div className="featured-copy"><span className="eyebrow">MADE FOR YOUR MOMENT</span><h2>Dreamscape</h2><p>A playlist for your late-night thoughts.</p><button onClick={() => { setMood('Dreamy'); setTab('Home'); }}>Explore playlist <Play size={15} fill="currentColor"/></button></div>
        <div className="featured-art"><div className="featured-sun"/><div className="featured-horizon"/><div className="featured-tree">✦</div></div>
      </section>}
      <section className="tracks-section">
        <div className="section-heading track-heading"><div><span className="eyebrow">{query.trim() ? 'YOUTUBE MUSIC CATALOGUE' : tab === 'Liked' || tab === 'Your Library' || tab === 'Library' ? 'SAVED FOR LATER' : tab === 'Discover' ? 'EXPLORE MUSIC' : 'YOUR DAILY SOUNDTRACK'}</span><h2>{query.trim() ? 'Search results' : tab === 'Liked' || tab === 'Your Library' ? 'Your favourites' : tab === 'Discover' ? 'Discover music' : 'Trending songs'}</h2></div><button className="text-button" onClick={() => {setTab('Discover');setMood('All');}}>Explore all <span>↗</span></button></div>
        <div className="track-grid">
          {searchLoading && <div className="search-status">Searching songs and artists…</div>}
          {searchError && <div className="search-status">{searchError}</div>}
          {!searchLoading && query.trim().length === 1 && <div className="search-status">Type at least 2 characters to search.</div>}
          {visibleTracks.map((track, i) => <article className="track-card" key={track.id}>
            <button className="art-button" onClick={() => playTrack(track)}><Cover track={track}/><span className="art-play"><Play size={19} fill="currentColor"/></span></button>
            <div className="track-meta"><div className="track-copy"><strong>{track.title}</strong><span>{track.artist}</span><span className="track-album">{track.album || (track.resultType ? `YouTube Music · ${track.resultType}` : track.mood || "Whisper selection")}</span></div>
              <button className={liked.includes(track.id) ? 'like-button liked' : 'like-button'} onClick={() => toggleLike(track.id)} aria-label="Like song"><Heart size={17} fill={liked.includes(track.id) ? 'currentColor' : 'none'}/></button>
            </div>
          </article>)}
          {!searchLoading && !searchError && query.trim().length >= 2 && visibleTracks.length === 0 && <div className="empty-state"><Music2 size={25}/><strong>No songs found</strong><span>Try a different artist or song name.</span></div>}
          {!query.trim() && visibleTracks.length === 0 && <div className="empty-state"><Music2 size={25}/><strong>No songs found</strong><span>Try another mood.</span></div>}
        </div>
      </section>

      <section className="note-card"><div className="note-symbol"><Headphones size={22}/></div><div><span className="eyebrow">A NOTE FROM WHISPER</span><h3>Some moments deserve their own soundtrack.</h3><p>Take a breath. Find a song. Stay a while.</p></div><div className="note-decoration">♫</div></section>
      <section className="artist-spotlight"><div className="artist-avatar">♫</div><div><span className="eyebrow">DISCOVER AN ARTIST</span><h3>Find your next favourite voice</h3><p>Search artists and explore their music catalogue.</p></div><button onClick={() => { setQuery('Arijit Singh'); setSearchType('artists'); }}>Discover <span>↗</span></button></section>
      <footer>WHISPER MUSIC <span>·</span> A QUIETER WAY TO FEEL EVERY SONG</footer>
    </main>

    <nav className="mobile-nav">{[[Home,'Home'],[Search,'Search'],[Library,'Library'],[Heart,'Liked']].map(([Icon,label]) => <button key={label} className={tab === label ? 'active' : ''} onClick={() => { setTab(label); if(label === 'Search') document.querySelector('.search-box input')?.focus(); }}><Icon size={19}/><span>{label}</span></button>)}</nav>
    <div className="player-bar">
      <div className="now-playing" role="button" tabIndex={0} onClick={() => setPlayerOpen(true)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") setPlayerOpen(true); }}><Cover track={active}/><div><strong>{active.title}</strong><span>{active.artist}</span></div><button className={liked.includes(active.id) ? 'like-button liked' : 'like-button'} onClick={() => toggleLike(active.id)}><Heart size={16} fill={liked.includes(active.id) ? 'currentColor' : 'none'}/></button></div>
      <div className="player-center"><div className="player-controls"><button aria-label="Shuffle"><Shuffle size={16}/></button><button onClick={prevTrack} aria-label="Previous"><SkipBack size={18} fill="currentColor"/></button><button className="play-main" onClick={togglePlayback} aria-label="Play or pause">{playing ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}</button><button onClick={nextTrack} aria-label="Next"><SkipForward size={18} fill="currentColor"/></button><button aria-label="Repeat"><Repeat2 size={16}/></button></div><div className="progress-row"><span>0:42</span><div className="progress-track"><div className="progress-fill"/></div><span>{active.duration}</span></div></div>
      <div className="player-extra"><Volume2 size={18}/><div className="volume-track"><div/></div><button onClick={() => setFlowOpen(true)} title="Open Flow"><Sparkles size={18}/></button></div>
    </div>

    {playerOpen && <div className="now-playing-screen">
      <button className="player-close" onClick={() => setPlayerOpen(false)} aria-label="Close player"><X size={22}/></button>
      <div className="full-player-content">
        <div className="full-player-art"><Cover track={active} large /></div>
        <div className="full-player-info"><span className="eyebrow">NOW PLAYING ON WHISPER</span><h2>{active.title}</h2><p>{active.artist}</p><div className="player-wave" aria-hidden="true">{Array.from({length:38},(_,i)=><i key={i} style={{height: `${12 + ((i*17)%34)}px`}} />)}</div></div>
        <div className="fullscreen-controls">
          <button onClick={prevTrack} aria-label="Previous track"><SkipBack size={23} fill="currentColor"/></button>
          <button className="fullscreen-play" onClick={togglePlayback} aria-label={playing ? "Pause" : "Play"}>{playing ? <Pause size={25} fill="currentColor"/> : <Play size={25} fill="currentColor"/>}</button>
          <button onClick={nextTrack} aria-label="Next track"><SkipForward size={23} fill="currentColor"/></button>
        </div>
        {active.videoId ? <div className="youtube-embed-wrap"><div id="whisper-youtube-player" className="youtube-player-host" ref={playerHost} />{!playing && (playerStatus === 'Ready' || playerStatus === 'Paused' || playerStatus === 'Tap Play in the YouTube player to start.') && <button type="button" className="whisper-start-audio" onClick={() => { const player = youtubePlayer.current; if (player && typeof player.playVideo === 'function') { setPlayerStatus('Starting audio…'); player.playVideo(); } }}> <Play size={17} fill="currentColor" /> Tap to start audio</button>}<div className="youtube-player-status">{playerStatus}</div>{playerError && <div className="youtube-player-error"><span>{playerError}</span><a href={`https://www.youtube.com/watch?v=${encodeURIComponent(active.videoId)}`} target="_blank" rel="noopener noreferrer">Open this track on YouTube</a></div>}</div> : <div className="player-unavailable"><Music2 size={25}/><strong>This track is being matched to a playable YouTube video.</strong><span>Try searching for the song and choosing a Songs or Videos result.</span></div>}
        <div className="full-player-actions"><button onClick={() => toggleLike(active.id)} className={liked.includes(active.id) ? 'liked' : ''}><Heart size={19} fill={liked.includes(active.id) ? 'currentColor' : 'none'}/> Like</button><button onClick={() => setPlayerOpen(false)}>Minimise player</button></div>
      </div>
    </div>}

    {flowOpen && <div className="flow-backdrop" onClick={() => setFlowOpen(false)}><section className="flow-panel" onClick={e => e.stopPropagation()}>
      <div className="flow-panel-head"><div className="flow-icon"><Sparkles size={19}/></div><div><strong>Flow</strong><span>Your music companion</span></div><button onClick={() => setFlowOpen(false)}><X size={19}/></button></div>
      <div className="flow-welcome"><div className="flow-orb"><Sparkles size={27}/></div><h2>Hey, I'm Flow.</h2><p>Tell me how you're feeling. We'll find the sound for it.</p></div>
      <div className="flow-suggestions">{['I need a calm evening','Find something dreamy','Help me discover new music'].map(s => <button key={s} onClick={() => setFlowMessage(s)}>{s} <span>↗</span></button>)}</div>
      <form className="flow-input" onSubmit={e => {e.preventDefault(); if(flowMessage.trim()) setFlowMessage('Flow is being connected. Your request: ' + flowMessage);}}><input value={flowMessage} onChange={e => setFlowMessage(e.target.value)} placeholder="Tell Flow what's on your mind..." /><button aria-label="Send message"><Plus size={19}/></button></form>
      <small className="flow-disclaimer">Flow's AI responses will be connected in a future update.</small>
    </section></div>}
  </div>;
}