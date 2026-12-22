import React, { useEffect, useMemo, useState } from 'react';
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
  const [liked, setLiked] = useState([2, 5]);
  const [flowOpen, setFlowOpen] = useState(false);
  const [flowMessage, setFlowMessage] = useState('');
  const [lighting, setLighting] = useState(true);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setSearchResults([]);
      setSearchError('');
      setSearchLoading(false);
      return;
    }
    if (term.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError('');
      try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=30&media=music`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error('Music search is temporarily unavailable.');
        const data = await response.json();
        setSearchResults((data.results || []).map((item, index) => ({
          id: item.trackId || `search-${index}`,
          title: item.trackName || 'Unknown track',
          artist: item.artistName || 'Unknown artist',
          album: item.collectionName || '',
          artworkUrl: (item.artworkUrl100 || '').replace('100x100bb', '600x600bb'),
          previewUrl: item.previewUrl || '',
          duration: item.trackTimeMillis ? `${Math.floor(item.trackTimeMillis / 60000)}:${String(Math.floor(item.trackTimeMillis / 1000) % 60).padStart(2, '0')}` : '--:--',
          color: 'cover-violet'
        })));
      } catch (error) {
        if (error.name !== 'AbortError') setSearchError('Could not reach music search. Check your connection and try again.');
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const visibleTracks = useMemo(() => {
    const source = query.trim() ? searchResults : tracks;
    return source.filter(t =>
      (mood === 'All' || !query.trim() && t.mood === mood) &&
      (tab !== 'Liked' || liked.includes(t.id))
    );
  }, [query, searchResults, mood, tab, liked]);

  const playTrack = (track) => { setActive(track); setPlaying(true); };
  const toggleLike = (id) => setLiked(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const nextTrack = () => {
    const index = tracks.findIndex(t => t.id === active.id);
    setActive(tracks[(index + 1) % tracks.length]);
    setPlaying(true);
  };
  const prevTrack = () => {
    const index = tracks.findIndex(t => t.id === active.id);
    setActive(tracks[(index - 1 + tracks.length) % tracks.length]);
    setPlaying(true);
  };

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
        <div className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search songs, artists, moods..." /><kbd>⌘ K</kbd></div>
        <div className="top-actions">
          <button className="icon-button" aria-label="Toggle mood lighting" onClick={() => setLighting(!lighting)}>{lighting ? <Moon size={18}/> : <Sun size={18}/>}</button>
          <div className="avatar small-avatar">W</div>
        </div>
      </header>

      <section className="welcome-row">
        <div><div className="eyebrow"><span className="eyebrow-line"/> YOUR SOUND, YOUR SPACE</div>
          <h1>Find your <em>frequency.</em></h1>
          <p>A little space to feel everything.</p></div>
        <div className="welcome-art"><div className="art-ring ring-one"/><div className="art-ring ring-two"/><Music2 size={54}/></div>
      </section>

      <section className="mood-section">
        <div className="section-heading"><div><span className="eyebrow">TUNE INTO YOURSELF</span><h2>What's the mood?</h2></div><span className="subtle">Choose a feeling to begin</span></div>
        <div className="mood-chips">
          {['All', 'Dreamy', 'Calm', 'Melancholy'].map(item => <button key={item} onClick={() => {setMood(item); setTab('Home');}} className={mood === item ? 'mood-chip active' : 'mood-chip'}>{item === 'Dreamy' ? '✧ ' : item === 'Calm' ? '☾ ' : item === 'Melancholy' ? '⌁ ' : ''}{item}</button>)}
        </div>
      </section>

      <section className="tracks-section">
        <div className="section-heading track-heading"><div><span className="eyebrow">{tab === 'Liked' ? 'SAVED FOR LATER' : 'PICKED FOR THIS MOMENT'}</span><h2>{tab === 'Liked' ? 'Your favourites' : 'Made for this moment'}</h2></div><button className="text-button" onClick={() => {setTab('Discover');setMood('All');}}>Explore all <span>↗</span></button></div>
        <div className="track-grid">
          {searchLoading && <div className="search-status">Searching songs and artists…</div>}
          {searchError && <div className="search-status">{searchError}</div>}
          {!searchLoading && query.trim().length === 1 && <div className="search-status">Type at least 2 characters to search.</div>}
          {visibleTracks.map((track, i) => <article className="track-card" key={track.id}>
            <button className="art-button" onClick={() => playTrack(track)}><Cover track={track}/><span className="art-play"><Play size={19} fill="currentColor"/></span></button>
            <div className="track-meta"><div className="track-copy"><strong>{track.title}</strong><span>{track.artist}</span><a className="youtube-link" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${track.title} ${track.artist}`) }`} target="_blank" rel="noreferrer">Find on YouTube ↗</a></div>
              <button className={liked.includes(track.id) ? 'like-button liked' : 'like-button'} onClick={() => toggleLike(track.id)} aria-label="Like song"><Heart size={17} fill={liked.includes(track.id) ? 'currentColor' : 'none'}/></button>
            </div>
          </article>)}
          {!searchLoading && !searchError && query.trim().length >= 2 && visibleTracks.length === 0 && <div className="empty-state"><Music2 size={25}/><strong>No songs found</strong><span>Try a different artist or song name.</span></div>}
          {!query.trim() && visibleTracks.length === 0 && <div className="empty-state"><Music2 size={25}/><strong>No songs found</strong><span>Try another mood.</span></div>}
        </div>
      </section>

      <section className="note-card"><div className="note-symbol"><Headphones size={22}/></div><div><span className="eyebrow">A NOTE FROM WHISPER</span><h3>Some moments deserve their own soundtrack.</h3><p>Take a breath. Find a song. Stay a while.</p></div><div className="note-decoration">♫</div></section>
      <footer>WHISPER MUSIC <span>·</span> A QUIETER WAY TO FEEL EVERY SONG</footer>
    </main>

    <div className="player-bar">
      <div className="now-playing"><Cover track={active}/><div><strong>{active.title}</strong><span>{active.artist}</span></div><button className={liked.includes(active.id) ? 'like-button liked' : 'like-button'} onClick={() => toggleLike(active.id)}><Heart size={16} fill={liked.includes(active.id) ? 'currentColor' : 'none'}/></button></div>
      <div className="player-center"><div className="player-controls"><button aria-label="Shuffle"><Shuffle size={16}/></button><button onClick={prevTrack} aria-label="Previous"><SkipBack size={18} fill="currentColor"/></button><button className="play-main" onClick={() => setPlaying(!playing)} aria-label="Play or pause">{playing ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}</button><button onClick={nextTrack} aria-label="Next"><SkipForward size={18} fill="currentColor"/></button><button aria-label="Repeat"><Repeat2 size={16}/></button></div><div className="progress-row"><span>0:42</span><div className="progress-track"><div className="progress-fill"/></div><span>{active.duration}</span></div></div>
      <div className="player-extra"><Volume2 size={18}/><div className="volume-track"><div/></div><button onClick={() => setFlowOpen(true)} title="Open Flow"><Sparkles size={18}/></button></div>
    </div>

    {flowOpen && <div className="flow-backdrop" onClick={() => setFlowOpen(false)}><section className="flow-panel" onClick={e => e.stopPropagation()}>
      <div className="flow-panel-head"><div className="flow-icon"><Sparkles size={19}/></div><div><strong>Flow</strong><span>Your music companion</span></div><button onClick={() => setFlowOpen(false)}><X size={19}/></button></div>
      <div className="flow-welcome"><div className="flow-orb"><Sparkles size={27}/></div><h2>Hey, I'm Flow.</h2><p>Tell me how you're feeling. We'll find the sound for it.</p></div>
      <div className="flow-suggestions">{['I need a calm evening','Find something dreamy','Help me discover new music'].map(s => <button key={s} onClick={() => setFlowMessage(s)}>{s} <span>↗</span></button>)}</div>
      <form className="flow-input" onSubmit={e => {e.preventDefault(); if(flowMessage.trim()) setFlowMessage('Flow is being connected. Your request: ' + flowMessage);}}><input value={flowMessage} onChange={e => setFlowMessage(e.target.value)} placeholder="Tell Flow what's on your mind..." /><button aria-label="Send message"><Plus size={19}/></button></form>
      <small className="flow-disclaimer">Flow's AI responses will be connected in a future update.</small>
    </section></div>}
  </div>;
}