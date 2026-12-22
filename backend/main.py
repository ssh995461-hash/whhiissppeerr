from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from ytmusicapi import YTMusic

app = FastAPI(title="Whisper Music Catalogue API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)

yt = YTMusic()

@app.get("/")
def health():
    return {"app": "Whisper Music Catalogue API", "status": "ok"}

@app.get("/api/search")
def search_music(
    q: str = Query(..., min_length=2, max_length=120),
    filter: str = Query("songs", pattern="^(songs|videos|albums|artists|playlists)$"),
    limit: int = Query(25, ge=1, le=50),
):
    try:
        results = yt.search(q, filter=filter, limit=limit)
        items = []
        for item in results:
            thumbs = item.get("thumbnails") or []
            artwork = thumbs[-1].get("url") if thumbs else ""
            artists = item.get("artists") or []
            artist_names = [a.get("name", "") for a in artists if isinstance(a, dict)]
            album = item.get("album") or {}
            if isinstance(album, dict):
                album_name = album.get("name", "")
            else:
                album_name = str(album or "")
            items.append({
                "id": item.get("videoId") or item.get("browseId") or item.get("playlistId") or item.get("channelId") or item.get("title"),
                "videoId": item.get("videoId"),
                "browseId": item.get("browseId"),
                "playlistId": item.get("playlistId"),
                "title": item.get("title", "Unknown title"),
                "artist": ", ".join(artist_names) or item.get("author", ""),
                "album": album_name,
                "artworkUrl": artwork,
                "resultType": item.get("resultType", filter[:-1] if filter.endswith("s") else filter),
                "duration": item.get("duration", ""),
                "year": item.get("year", ""),
            })
        return {"results": items, "count": len(items), "query": q, "filter": filter}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"YouTube Music catalogue request failed: {str(exc)[:180]}")
